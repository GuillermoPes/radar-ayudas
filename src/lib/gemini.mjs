// Cliente mínimo de Gemini (REST v1beta) con salida JSON estructurada.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ponytail: throttle global de 1 llamada cada 4 s (free tier); en memoria de un proceso.
let next = 0;
async function throttle() {
  const wait = next - Date.now();
  next = Math.max(Date.now(), next) + 4000;
  if (wait > 0) await sleep(wait);
}

export async function generateJSON({ prompt, schema, pdfBase64 = null, model = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest' }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('Falta GEMINI_API_KEY');
  const parts = [{ text: prompt }];
  if (pdfBase64) parts.push({ inline_data: { mime_type: 'application/pdf', data: pdfBase64 } });
  const body = JSON.stringify({
    contents: [{ role: 'user', parts }],
    generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.2 },
  });
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  for (let i = 0; ; i++) {
    await throttle();
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body });
    if ((res.status === 429 || res.status === 503) && i < 2) { await sleep(10000 * (i + 1)); continue; }
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${j.error?.message || 'error'}`);
    const text = j.candidates?.[0]?.content?.parts?.map((p) => p.text).join('');
    if (!text) throw new Error(`Gemini sin texto (${j.candidates?.[0]?.finishReason || j.promptFeedback?.blockReason || '?'})`);
    try { return JSON.parse(text); } catch { throw new Error('Gemini devolvió JSON inválido'); }
  }
}
