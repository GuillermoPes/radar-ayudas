// Cliente BDNS: throttle 1 req/s, reintentos y normalización al esquema de SPEC.md.
import { slugify, ccaaDeRegiones, beneficiariosDeTextos } from './data.mjs';

const API = 'https://www.infosubvenciones.es/bdnstrans/api/';
const SITE = process.env.SITE_URL || 'https://radarayudas.pages.dev';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ponytail: throttle en memoria de un solo proceso; basta para un cron secuencial.
let next = 0;
async function throttle() {
  const wait = next - Date.now();
  next = Math.max(Date.now(), next) + 1000;
  if (wait > 0) await sleep(wait);
}

async function get(url, json = true) {
  let err;
  for (let i = 0; i < 3; i++) {
    if (i) await sleep(2000 * 2 ** i);
    await throttle();
    try {
      const res = await fetch(url, { headers: { 'User-Agent': `RadarAyudas/1.0 (+${SITE})` }, signal: AbortSignal.timeout(json ? 30000 : 90000) });
      if (res.ok) return json ? await res.json() : Buffer.from(await res.arrayBuffer());
      err = new Error(`BDNS ${res.status} ${url}`);
      if (res.status !== 429 && res.status < 500) throw Object.assign(err, { fatal: true });
    } catch (e) {
      if (e.fatal) throw e;
      err = e; // error de red: reintenta
    }
  }
  throw err;
}

export const listLatest = (page = 0) => get(`${API}convocatorias/ultimas?page=${page}&pageSize=500`);
export const getDetail = (id) => get(`${API}convocatorias?numConv=${id}`);
// URL real de descarga (sacada del bundle de la SPA: getDocumentoConv + idDocumento).
export const docUrl = (docId) => `${API}convocatorias/documentos?idDocumento=${docId}`;
export const downloadDoc = (url) => get(url, false);

function slugTitulo(titulo, id) {
  let s = slugify(titulo);
  if (s.length > 80) {
    s = s.slice(0, 80);
    const i = s.lastIndexOf('-');
    if (slugify(titulo)[80] !== '-' && i > 0) s = s.slice(0, i); // corta en límite de palabra
  }
  return `${s.replace(/-+$/, '')}-${id}`;
}

const desc = (a) => (a || []).map((x) => x.descripcion);

export function normalize(raw, ingestadoEn) {
  const id = String(raw.codigoBDNS);
  const o = raw.organo || {};
  const nivel = ['ESTADO', 'AUTONOMICA', 'LOCAL'].includes(o.nivel1) ? o.nivel1 : 'OTROS';
  const beneficiariosTexto = desc(raw.tiposBeneficiarios).map((t) => t.trim());
  const regiones = desc(raw.regiones);
  return {
    id,
    slug: slugTitulo(raw.descripcion, id),
    titulo: raw.descripcion,
    organo: o.nivel3 || o.nivel2 || o.nivel1 || '',
    nivel,
    fechaPublicacion: raw.fechaRecepcion,
    inicioSolicitud: raw.fechaInicioSolicitud || null,
    finSolicitud: raw.fechaFinSolicitud || null,
    textoInicio: raw.textInicio || null,
    textoFin: raw.textFin || null,
    abierto: raw.abierto ?? null,
    beneficiarios: beneficiariosDeTextos(beneficiariosTexto),
    beneficiariosTexto,
    sectores: (raw.sectores || []).map((s) => ({ codigo: s.codigo, nombre: s.descripcion })),
    regiones,
    ccaa: ccaaDeRegiones(regiones, nivel, [o.nivel2, o.nivel3]),
    presupuesto: raw.presupuestoTotal ?? null,
    tipo: raw.tipoConvocatoria || null,
    instrumentos: desc(raw.instrumentos).map((t) => t.trim()),
    urlBases: raw.urlBasesReguladoras || null,
    urlSede: raw.sedeElectronica || null,
    urlOficial: `https://www.infosubvenciones.es/bdnstrans/GE/es/convocatorias/${id}`,
    documentos: (raw.documentos || []).map((d) => ({ id: String(d.id), nombre: d.nombreFic, url: docUrl(d.id) })),
    ingestadoEn,
    ia: null,
    iaIntentos: 0,
  };
}

// Resincronización: datos oficiales nuevos, conservando ia/iaIntentos/slug/ingestadoEn.
// Si cambian fechas o presupuesto, el resumen de IA queda obsoleto: ia = null para rehacerlo.
export function merge(old, fresh) {
  const cambia = ['inicioSolicitud', 'finSolicitud', 'presupuesto'].some((k) => old[k] !== fresh[k]);
  return { ...fresh, slug: old.slug, ingestadoEn: old.ingestadoEn, ia: cambia ? null : old.ia, iaIntentos: cambia ? 0 : old.iaIntentos };
}
