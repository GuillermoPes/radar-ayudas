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
    let res;
    try {
      res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body, signal: AbortSignal.timeout(90000) });
    } catch (e) { throw Object.assign(new Error(`Gemini red/timeout: ${e.name}`), { transient: true }); }
    if ((res.status === 429 || res.status === 503) && i < 2) { await sleep(10000 * (i + 1)); continue; }
    const j = await res.json().catch(() => ({}));
    // transient = fallo del servicio, no del contenido: no debe gastar intentos de la convocatoria.
    if (!res.ok) throw Object.assign(new Error(`Gemini ${res.status}: ${j.error?.message || 'error'}`), { transient: res.status === 429 || res.status >= 500 });
    const text = j.candidates?.[0]?.content?.parts?.map((p) => p.text).join('');
    if (!text) throw new Error(`Gemini sin texto (${j.candidates?.[0]?.finishReason || j.promptFeedback?.blockReason || '?'})`);
    try { return JSON.parse(text); } catch { throw new Error('Gemini devolvió JSON inválido'); }
  }
}

// Heurística: palabras catalanas, gallegas o vascas muy frecuentes que no existen en castellano.
const NO_ES = /(?<!\p{L})(els|amb|dels|pels|aquest|aquesta|aquests|també|només|són|serà|ajuts|entitats|projectes|tamén|axudas|concello|non|ou|eta|dirulaguntzak|persoas|per a)(?!\p{L})|[àèòç·]|\p{L}(ció|cions|cións|ións)(?!\p{L})/giu;
export function esCastellano(ia) {
  const txt = [ia?.resumen, ia?.paraQuien, ia?.cuantia, ia?.plazo, ...(ia?.requisitos ?? [])].join(' ');
  return (txt.match(NO_ES) || []).length < 2;
}
