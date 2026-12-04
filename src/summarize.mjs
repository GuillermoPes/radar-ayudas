// Resume con IA las convocatorias pendientes (ia === null).
import { loadAll, save, estaAbierta } from './lib/data.mjs';
import { downloadDoc } from './lib/bdns.mjs';
import { esCastellano, generateJSON } from './lib/gemini.mjs';

// ponytail: 250/ejecución por el RPD del free tier de Gemini; subir si se pasa a pago.
const MAX = 250;
const MAX_PDF = 8 * 1024 * 1024;
const limit = Number(process.argv.find((a) => a.startsWith('--limit='))?.slice(8)) || MAX;
const model = process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';

const S = { type: 'STRING' };
const schema = {
  type: 'OBJECT',
  properties: {
    resumen: S, paraQuien: S, cuantia: S, plazo: S,
    finSolicitud: { type: 'STRING', nullable: true },
    requisitos: { type: 'ARRAY', items: S },
    tags: { type: 'ARRAY', items: S },
  },
  required: ['resumen', 'paraQuien', 'cuantia', 'plazo', 'finSolicitud', 'requisitos', 'tags'],
};

const prompt = (c, conPdf) => `Eres un asistente que explica ayudas y subvenciones públicas españolas a autónomos y pequeños negocios.
Datos oficiales de la convocatoria (BDNS):
${JSON.stringify({
  titulo: c.titulo, organo: c.organo, nivel: c.nivel, tipo: c.tipo, beneficiarios: c.beneficiariosTexto,
  sectores: c.sectores.map((s) => s.nombre), regiones: c.regiones, presupuestoEuros: c.presupuesto,
  inicioSolicitud: c.inicioSolicitud, finSolicitud: c.finSolicitud, textoInicio: c.textoInicio, textoFin: c.textoFin,
  instrumentos: c.instrumentos, fechaPublicacion: c.fechaPublicacion,
})}
${conPdf ? 'Se adjunta el documento oficial de la convocatoria: úsalo como fuente principal.' : 'No hay documento adjunto: usa solo los datos anteriores.'}

Reglas estrictas:
- Responde SIEMPRE en castellano aunque el documento esté en catalán, valenciano, gallego o euskera.
- Las fechas oficiales (inicioSolicitud, finSolicitud, fechaPublicacion) y el presupuesto (presupuestoEuros) son datos oficiales: úsalos tal cual, sin recalcularlos ni contradecirlos. Si hay finSolicitud oficial, el plazo debe ser coherente con ella.
- NO inventes nada. Si un dato no consta, escribe "No especificado".
- resumen: 2-3 frases en español claro para un autónomo (qué financia, a quién, cuánto). Nada de marketing ni promesas.
- paraQuien: una frase corta. cuantia y plazo: texto breve.
- finSolicitud: fecha YYYY-MM-DD solo si es explícita o se calcula sin ambigüedad; si no, null.
- requisitos: como máximo 4, concretos. tags: como máximo 6, en minúsculas, una o dos palabras.`;

const pend = loadAll()
  .filter((c) => c.ia === null && (c.iaIntentos || 0) < 3)
  .sort((a, b) => estaAbierta(b) - estaAbierta(a)) // estable: dentro de cada grupo, más recientes primero
  .slice(0, Math.min(limit, MAX));

let ok = 0, fallos = 0, seguidos = 0;
for (const c of pend) {
  try {
    let pdfBase64 = null;
    const doc = c.documentos.find((d) => d.url && /\.pdf/i.test(d.nombre)) ;
    if (doc) {
      try {
        const buf = await downloadDoc(doc.url);
        if (buf.length <= MAX_PDF && buf.subarray(0, 4).toString() === '%PDF') pdfBase64 = buf.toString('base64');
      } catch { /* sin PDF: solo metadatos */ }
    }
    let r = await generateJSON({ prompt: prompt(c, !!pdfBase64), schema, pdfBase64, model });
    if (!esCastellano(r)) { // reintenta una vez; si sigue sin ser castellano, cuenta como fallo de contenido
      r = await generateJSON({ prompt: prompt(c, !!pdfBase64) + '\nIMPORTANTE: tu respuesta anterior no estaba en castellano. Escribe todo en castellano.', schema, pdfBase64, model });
      if (!esCastellano(r)) throw new Error('respuesta no castellana');
    }
    c.ia = {
      resumen: r.resumen, paraQuien: r.paraQuien, cuantia: r.cuantia, plazo: r.plazo,
      finSolicitud: c.finSolicitud || (/^\d{4}-\d{2}-\d{2}$/.test(r.finSolicitud || '') ? r.finSolicitud : null),
      requisitos: (r.requisitos || []).slice(0, 4),
      tags: (r.tags || []).slice(0, 6).map((t) => t.toLowerCase()),
      conPdf: !!pdfBase64, modelo: model, generadoEn: new Date().toISOString(),
    };
    ok++; seguidos = 0;
  } catch (e) {
    // 429/503/timeout/red: fallo del servicio, no de la convocatoria; solo el de contenido gasta intentos.
    if (!e.transient) c.iaIntentos = (c.iaIntentos || 0) + 1;
    else seguidos++;
    fallos++;
    console.error(`summarize: fallo ${c.id}: ${e.message}`);
  }
  save(c);
  if (seguidos >= 5) { console.error('summarize: 5 fallos transitorios seguidos, paro'); break; }
}
console.log(`summarize: ${ok} resumidas, ${fallos} fallos de ${pend.length}`);
