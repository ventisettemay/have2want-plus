let base44 = null;
try {
  const moduleName = '@base44/sdk';
  const mod = await import(moduleName);
  base44 = (mod.default || mod).createClient({
    apiKey: "H2W-PROD-KEY-2026",
    environment: "production"
  });
} catch (e) {
  console.warn('[Base44] SDK non disponibile:', e?.message);
}
export { base44 };
