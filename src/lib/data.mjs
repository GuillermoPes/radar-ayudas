// Contrato común (SPEC.md): taxonomía, almacén en ficheros y helpers.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const CCAA = [
  { slug: 'galicia', nombre: 'Galicia', nuts: 'ES11' },
  { slug: 'asturias', nombre: 'Principado de Asturias', nuts: 'ES12' },
  { slug: 'cantabria', nombre: 'Cantabria', nuts: 'ES13' },
  { slug: 'pais-vasco', nombre: 'País Vasco', nuts: 'ES21' },
  { slug: 'navarra', nombre: 'Comunidad Foral de Navarra', nuts: 'ES22' },
  { slug: 'la-rioja', nombre: 'La Rioja', nuts: 'ES23' },
  { slug: 'aragon', nombre: 'Aragón', nuts: 'ES24' },
  { slug: 'madrid', nombre: 'Comunidad de Madrid', nuts: 'ES30' },
  { slug: 'castilla-y-leon', nombre: 'Castilla y León', nuts: 'ES41' },
  { slug: 'castilla-la-mancha', nombre: 'Castilla-La Mancha', nuts: 'ES42' },
  { slug: 'extremadura', nombre: 'Extremadura', nuts: 'ES43' },
  { slug: 'cataluna', nombre: 'Cataluña', nuts: 'ES51' },
  { slug: 'comunitat-valenciana', nombre: 'Comunitat Valenciana', nuts: 'ES52' },
  { slug: 'illes-balears', nombre: 'Illes Balears', nuts: 'ES53' },
  { slug: 'andalucia', nombre: 'Andalucía', nuts: 'ES61' },
  { slug: 'region-de-murcia', nombre: 'Región de Murcia', nuts: 'ES62' },
  { slug: 'ceuta', nombre: 'Ceuta', nuts: 'ES63' },
  { slug: 'melilla', nombre: 'Melilla', nuts: 'ES64' },
  { slug: 'canarias', nombre: 'Canarias', nuts: 'ES70' },
  { slug: 'estatal', nombre: 'Ámbito estatal', nuts: 'ES' },
];

export const BENEFICIARIOS = [
  { slug: 'autonomos-pymes', nombre: 'Autónomos y pymes', patron: 'PYME Y PERSONAS FISICAS QUE DESARROLLAN ACTIVIDAD ECONOMICA' },
  { slug: 'particulares', nombre: 'Particulares', patron: 'PERSONAS FISICAS QUE NO DESARROLLAN ACTIVIDAD ECONOMICA' },
  { slug: 'entidades-sin-animo-de-lucro', nombre: 'Asociaciones y entidades sin ánimo de lucro', patron: 'PERSONAS JURIDICAS QUE NO DESARROLLAN ACTIVIDAD ECONOMICA' },
  { slug: 'grandes-empresas', nombre: 'Grandes empresas', patron: 'GRAN EMPRESA' },
  { slug: 'otros', nombre: 'Otros', patron: null },
];

// Quita tildes y pasa a mayúsculas para comparar patrones.
const sinTildes = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();

export function slugify(texto) {
  return sinTildes(texto)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function ccaaDeRegiones(regiones = [], nivel) {
  const slugs = new Set();
  if (nivel === 'ESTADO') slugs.add('estatal');
  for (const r of regiones) {
    const code = String(r).split(' - ')[0].trim().toUpperCase();
    if (code === 'ES') slugs.add('estatal');
    else if (/^ES\d{2,3}$/.test(code)) {
      const ccaa = CCAA.find((c) => c.nuts === code.slice(0, 4));
      if (ccaa) slugs.add(ccaa.slug);
    }
  }
  return [...slugs];
}

export function beneficiariosDeTextos(textos = []) {
  const slugs = new Set();
  for (const t of textos) {
    const norm = sinTildes(t);
    for (const b of BENEFICIARIOS) {
      if (b.patron && norm.includes(b.patron)) slugs.add(b.slug);
    }
  }
  return slugs.size ? [...slugs] : ['otros'];
}

export function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());
}

// DATA_DIR se lee en cada llamada, no al cargar el módulo (los tests lo cambian).
function dataDir() {
  return resolve(process.cwd(), process.env.DATA_DIR || 'data');
}

export function loadAll() {
  const dir = join(dataDir(), 'conv');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')))
    .sort((a, b) =>
      b.fechaPublicacion.localeCompare(a.fechaPublicacion) ||
      b.id.localeCompare(a.id, undefined, { numeric: true }));
}

export function load(id) {
  const file = join(dataDir(), 'conv', `${id}.json`);
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
}

export function save(conv) {
  const dir = join(dataDir(), 'conv');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${conv.id}.json`), JSON.stringify(conv, null, 1) + '\n', 'utf8');
}

export function loadState() {
  const file = join(dataDir(), 'state.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
}

export function saveState(state) {
  const dir = dataDir();
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'state.json'), JSON.stringify(state, null, 1) + '\n', 'utf8');
}

export function fechaLimite(conv) {
  return conv.finSolicitud || conv.ia?.finSolicitud || null;
}

export function estaAbierta(conv, hoy = today()) {
  const limite = fechaLimite(conv);
  if (limite) return limite >= hoy;
  if (conv.abierto != null) return conv.abierto;
  const dias = (Date.parse(hoy) - Date.parse(conv.fechaPublicacion)) / 864e5;
  return dias <= 30;
}
