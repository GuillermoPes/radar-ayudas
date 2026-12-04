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

// Comunidad y provincias (sin tildes, minúsculas), separadas por comas -> CCAA. Sirve para inferir desde el órgano convocante.
const TOPONIMOS = {
  galicia: 'galicia,xunta,a coruna,la coruna,lugo,ourense,orense,pontevedra',
  asturias: 'asturias',
  cantabria: 'cantabria',
  'pais-vasco': 'pais vasco,euskadi,araba,alava,bizkaia,vizcaya,gipuzkoa,guipuzcoa',
  navarra: 'navarra,nafarroa',
  'la-rioja': 'la rioja',
  aragon: 'aragon,huesca,teruel,zaragoza',
  madrid: 'madrid',
  'castilla-y-leon': 'castilla y leon,avila,burgos,leon,palencia,salamanca,segovia,soria,valladolid,zamora',
  'castilla-la-mancha': 'castilla la mancha,albacete,ciudad real,cuenca,guadalajara,toledo',
  extremadura: 'extremadura,badajoz,caceres',
  cataluna: 'cataluna,catalunya,barcelona,girona,gerona,lleida,lerida,tarragona',
  'comunitat-valenciana': 'comunitat valenciana,comunidad valenciana,generalitat valenciana,alicante,alacant,castellon,castello,valencia',
  'illes-balears': 'illes balears,baleares,mallorca,menorca,ibiza,eivissa,formentera',
  andalucia: 'andalucia,almeria,cadiz,cordoba,granada,huelva,jaen,malaga,sevilla',
  'region-de-murcia': 'region de murcia,murcia',
  ceuta: 'ceuta',
  melilla: 'melilla',
  canarias: 'canarias,las palmas,santa cruz de tenerife,tenerife,lanzarote,fuerteventura,gran canaria',
};
const flat = (s) => ` ${sinTildes(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;

// 'estatal' SOLO si el órgano es de nivel ESTADO. Orden: NUTS concreto (ES11..ES70) > comunidad/provincia en el órgano > [].
// `organos` = [nivel2, nivel3] (o el órgano ya resuelto). Ambiguo (varias comunidades) -> [].
export function ccaaDeRegiones(regiones = [], nivel, organos = []) {
  const slugs = new Set();
  for (const r of regiones) {
    let code = String(r).split(' - ')[0].trim().toUpperCase();
    if (code === 'ES3' || code === 'ES7') code += '0'; // NUTS1 de una sola comunidad: Madrid y Canarias
    const ccaa = /^ES\d{2,3}$/.test(code) && CCAA.find((c) => c.nuts === code.slice(0, 4));
    if (ccaa) slugs.add(ccaa.slug);
  }
  if (slugs.size) return [...slugs];
  if (nivel === 'ESTADO') return ['estatal'];
  const txt = flat([].concat(organos).join(' '));
  for (const [slug, nombres] of Object.entries(TOPONIMOS)) {
    if (nombres.split(',').some((n) => txt.includes(` ${n} `))) slugs.add(slug);
  }
  return slugs.size === 1 ? [...slugs] : [];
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

// Solo para mostrar: si el texto viene mayoritariamente en MAYÚSCULAS lo pasa a tipo oración, conservando siglas cortas.
// Nombres propios: tras "Ayuntamiento de", "Diputación de", etc. se pone Mayúscula Inicial a cada palabra hasta una preposición/verbo que corta el nombre.
// ponytail: heurística simple (lista de cortes); un topónimo que contenga una de esas palabras se corta antes. Resto de nombres propios queda en minúscula.
const ENTES = 'ayuntamiento|diputación|comunidad|consell|cabildo|junta|gobierno|consejo|mancomunidad|cámara|universidad|fundación';
const NEXO = new Set('de del la las los el y e i d'.split(' '));
const CORTE = new Set('para por con en a al sobre que se mediante durante hasta desde según como o u destinadas destinados destinada destinado dirigidas dirigidos'.split(' '));
const NOMBRE = new RegExp(String.raw`\b(?:${ENTES}) (?:de la |de los |de las |del |de |d')((?:[\p{L}'’-]+ ?)+)`, 'giu');
const propios = (t) => t.replace(NOMBRE, (m, run) => {
  const ws = run.split(' '); let i = 0;
  while (i < ws.length && !CORTE.has(ws[i])) i++;
  const nombre = ws.slice(0, i).map((w, k) => (NEXO.has(w) && k > 0 ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
  const pre = m.slice(0, m.length - run.length);
  return pre.charAt(0).toUpperCase() + pre.slice(1) + nombre + (i < ws.length ? ' ' + ws.slice(i).join(' ') : '');
});
const SIGLAS = new Set('UE EU ONG ONU SEPE CSIC ICO ICEX IVA IRPF FEDER FSE FEADER INE TIC PYME PYMES I+D I+D+I'.split(' '));
export function tipoOracion(s) {
  s = String(s ?? '');
  const letras = s.match(/\p{L}/gu) || [];
  if (letras.length < 3 || letras.filter((l) => l !== l.toLowerCase()).length / letras.length < 0.7) return s;
  const t = s.replace(/[\p{L}.+]+/gu, (w) => {
    const sigla = w.length >= 2 && w.length <= 5 && (SIGLAS.has(w) || /\./.test(w) || !/[aeiouáéíóúAEIOUÁÉÍÓÚ]/.test(w));
    return sigla ? w : w.toLowerCase();
  });
  return propios(t).replace(/^\p{L}/u, (b) => b.toUpperCase());
}
