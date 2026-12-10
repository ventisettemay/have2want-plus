let base44 = null;
try {
  const mod = await import('@base44/sdk');
  base44 = mod.createClient({
    apiKey: "H2W-PROD-KEY-2026",
    environment: "production"
  });
} catch (e) {
  console.warn('[Base44] SDK non disponibile, funzioni Base44 disabilitate:', e?.message);
}
export { base44 };
