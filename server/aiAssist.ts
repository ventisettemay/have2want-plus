// Gemini assist proxy shared by Express and Cloudflare Worker.
// It uses the public REST API instead of a Node-only SDK so the same code runs
// on both runtimes. If the key is missing the route fails closed with 503.

export interface AiAssistEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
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
    text?: string;
    error?: string;
  };
}

const MAX_PROMPT_CHARS = 20000;
const MAX_IMAGE_BASE64_CHARS = 12 * 1024 * 1024;

export async function runGeminiAssist(
  env: AiAssistEnv,
  input: AiAssistInput,
  fetchImpl: typeof fetch = globalThis.fetch
): Promise<AiAssistResult> {
  const apiKey = typeof env.GEMINI_API_KEY === 'string' ? env.GEMINI_API_KEY.trim() : '';
  if (!apiKey) {
    return {
      status: 503,
      body: {
        success: false,
        configured: false,
        error: 'GEMINI_API_KEY non configurata. Imposta il secret lato server per abilitare AI assist.',
      },
    };
  }

  const prompt = typeof input.prompt === 'string' ? input.prompt.trim() : '';
  if (!prompt) {
    return {
      status: 400,
      body: { success: false, configured: true, error: 'prompt obbligatorio.' },
    };
  }
  if (prompt.length > MAX_PROMPT_CHARS) {
    return {
      status: 413,
      body: {
        success: false,
        configured: true,
        error: `prompt troppo lungo (massimo ${MAX_PROMPT_CHARS} caratteri).`,
      },
    };
  }
  if (input.imageBase64 && input.imageBase64.length > MAX_IMAGE_BASE64_CHARS) {
    return {
      status: 413,
      body: { success: false, configured: true, error: 'Immagine troppo grande (massimo 8 MB).' },
    };
  }

  const model = (env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
  const parts: any[] = [{ text: prompt }];
  if (input.imageBase64) {
    parts.push({
      inlineData: {
        mimeType: input.mimeType || 'image/jpeg',
        data: input.imageBase64,
      },
    });
  }

  const payload: any = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature: Number.isFinite(Number(input.temperature))
        ? Math.min(1, Math.max(0, Number(input.temperature)))
        : 0.4,
    },
  };
  if (input.system) {
    payload.systemInstruction = { parts: [{ text: String(input.system).slice(0, 8000) }] };
  }

  try {
    const response = await fetchImpl(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        redirect: 'error',
      }
    );

    const data: any = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        status: 200,
        body: {
          success: false,
          configured: true,
          model,
          error: data?.error?.message || `Gemini non disponibile (HTTP ${response.status}).`,
        },
      };
    }

    const text = Array.isArray(data?.candidates?.[0]?.content?.parts)
      ? data.candidates[0].content.parts
          .map((part: any) => (typeof part?.text === 'string' ? part.text : ''))
          .join('\n')
          .trim()
      : '';

    return {
      status: 200,
      body: {
        success: true,
        configured: true,
        model,
        text,
      },
    };
  } catch {
    return {
      status: 200,
      body: {
        success: false,
        configured: true,
        model,
        error: 'Gemini temporaneamente non raggiungibile.',
      },
    };
  }
}
