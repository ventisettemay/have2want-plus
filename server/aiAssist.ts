// AI assist proxy shared by Express and Cloudflare Worker.
// Fallback chain: Gemini -> Groq -> Cloudflare Workers AI -> local deterministic.
// REST calls only, so the same code runs on both runtimes.

export interface AiAssistEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  AI?: { run: (model: string, input: any) => Promise<any> };
  CF_AI_MODEL?: string;
}

export interface AiAssistInput {
  prompt: string;
  system?: string;
  imageBase64?: string;
  mimeType?: string;
  targetSection?: string;
  temperature?: number;
}

export interface AiAssistResult {
  status: number;
  body: {
    success: boolean;
    configured: boolean;
    model?: string;
    provider?: 'gemini' | 'groq' | 'workers-ai' | 'local';
    text?: string;
    error?: string;
  };
}

const MAX_PROMPT_CHARS = 20000;
const MAX_IMAGE_BASE64_CHARS = 12 * 1024 * 1024;

function clampTemperature(value: unknown): number {
  return Number.isFinite(Number(value)) ? Math.min(1, Math.max(0, Number(value))) : 0.4;
}

async function callGemini(env: AiAssistEnv, prompt: string, input: AiAssistInput, fetchImpl: typeof fetch) {
  const apiKey = typeof env.GEMINI_API_KEY === 'string' ? env.GEMINI_API_KEY.trim() : '';
  if (!apiKey) return null;
  const model = (env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
  const parts: any[] = [{ text: prompt }];
  if (input.imageBase64) {
    parts.push({ inlineData: { mimeType: input.mimeType || 'image/jpeg', data: input.imageBase64 } });
  }
  const payload: any = {
    contents: [{ role: 'user', parts }],
    generationConfig: { temperature: clampTemperature(input.temperature) },
  };
  if (input.system) payload.systemInstruction = { parts: [{ text: String(input.system).slice(0, 8000) }] };

  const response = await fetchImpl(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), redirect: 'error' }
  );
  const data: any = await response.json().catch(() => ({}));
  if (!response.ok) return { model, text: '', error: data?.error?.message || `Gemini HTTP ${response.status}` };
  const text = Array.isArray(data?.candidates?.[0]?.content?.parts)
    ? data.candidates[0].content.parts.map((p: any) => (typeof p?.text === 'string' ? p.text : '')).join('\n').trim()
    : '';
  return { model, text, error: text ? undefined : 'Gemini ha restituito testo vuoto' };
}

async function callGroq(env: AiAssistEnv, prompt: string, input: AiAssistInput, fetchImpl: typeof fetch) {
  const apiKey = typeof env.GROQ_API_KEY === 'string' ? env.GROQ_API_KEY.trim() : '';
  if (!apiKey) return null;
  const model = (env.GROQ_MODEL || 'llama-3.3-70b-versatile').trim();
  const messages: any[] = [];
  if (input.system) messages.push({ role: 'system', content: String(input.system).slice(0, 8000) });
  messages.push({ role: 'user', content: prompt });

  const response = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, messages, temperature: clampTemperature(input.temperature) }),
    redirect: 'error',
  });
  const data: any = await response.json().catch(() => ({}));
  if (!response.ok) return { model, text: '', error: data?.error?.message || `Groq HTTP ${response.status}` };
  const text = typeof data?.choices?.[0]?.message?.content === 'string' ? data.choices[0].message.content.trim() : '';
  return { model, text, error: text ? undefined : 'Groq ha restituito testo vuoto' };
}

async function callWorkersAi(env: AiAssistEnv, prompt: string, input: AiAssistInput) {
  const binding = env.AI;
  if (!binding || typeof binding.run !== 'function') return null;
  const model = (env.CF_AI_MODEL || '@cf/meta/llama-3.1-8b-instruct').trim();
  const messages: any[] = [];
  if (input.system) messages.push({ role: 'system', content: String(input.system).slice(0, 8000) });
  messages.push({ role: 'user', content: prompt });
  const data: any = await binding.run(model, { messages });
  const text = typeof data?.response === 'string' ? data.response.trim() : '';
  return { model, text, error: text ? undefined : 'Workers AI ha restituito testo vuoto' };
}

function localFallback(prompt: string, input: AiAssistInput) {
  const section = input.targetSection ? `[${input.targetSection}] ` : '';
  const compact = prompt.replace(/\s+/g, ' ').slice(0, 180);
  return `${section}${compact}`;
}

export async function runGeminiAssist(
  env: AiAssistEnv,
  input: AiAssistInput,
  fetchImpl: typeof fetch = globalThis.fetch
): Promise<AiAssistResult> {
  const prompt = typeof input.prompt === 'string' ? input.prompt.trim() : '';
  if (!prompt) {
    return { status: 400, body: { success: false, configured: true, error: 'prompt obbligatorio.' } };
  }
  if (prompt.length > MAX_PROMPT_CHARS) {
    return {
      status: 413,
      body: { success: false, configured: true, error: `prompt troppo lungo (massimo ${MAX_PROMPT_CHARS} caratteri).` },
    };
  }
  if (input.imageBase64 && input.imageBase64.length > MAX_IMAGE_BASE64_CHARS) {
    return { status: 413, body: { success: false, configured: true, error: 'Immagine troppo grande (massimo 8 MB).' } };
  }

  const errors: string[] = [];

  try {
    const gemini = await callGemini(env, prompt, input, fetchImpl);
    if (gemini?.text) {
      return { status: 200, body: { success: true, configured: true, provider: 'gemini', model: gemini.model, text: gemini.text } };
    }
    if (gemini?.error) errors.push(`Gemini: ${gemini.error}`);
  } catch {
    errors.push('Gemini: non raggiungibile');
  }

  try {
    const groq = await callGroq(env, prompt, input, fetchImpl);
    if (groq?.text) {
      return { status: 200, body: { success: true, configured: true, provider: 'groq', model: groq.model, text: groq.text } };
    }
    if (groq?.error) errors.push(`Groq: ${groq.error}`);
  } catch {
    errors.push('Groq: non raggiungibile');
  }

  try {
    const workers = await callWorkersAi(env, prompt, input);
    if (workers?.text) {
      return {
        status: 200,
        body: { success: true, configured: true, provider: 'workers-ai', model: workers.model, text: workers.text },
      };
    }
    if (workers?.error) errors.push(`Workers AI: ${workers.error}`);
  } catch {
    errors.push('Workers AI: non raggiungibile');
  }

  return {
    status: 200,
    body: {
      success: true,
      configured: false,
      provider: 'local',
      model: 'local-fallback',
      text: localFallback(prompt, input),
      error: errors.length ? errors.join(' | ') : undefined,
    },
  };
}
