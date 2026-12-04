// Generador estático: data/ -> dist/ (HTML, sitemap, RSS, robots, llms.txt, IndexNow).
import { mkdirSync, writeFileSync, readFileSync, rmSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CCAA, BENEFICIARIOS, loadAll, loadState, estaAbierta, today, slugify } from './lib/data.mjs';
import { esc, mesAnio, en, paraBen, homePage, listPage, detailPage, alertasPage, legalPage, notFoundPage } from './site/templates.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// ponytail: Cloudflare Pages Free admite 20 000 ficheros; pasar a Workers Paid (5 $/mes, 100 000) cuando los ingresos lo cubran.
const MAX_PAGINAS = 17000;
const MAX_LISTADO = 100;
const LEGALES = ['aviso-legal', 'privacidad', 'condiciones', 'cookies', 'fuentes', 'sobre'];

export function build(env = process.env) {
  const t0 = Date.now();
  const out = resolve(env.OUT_DIR || join(root, 'dist'));
  const site = (env.SITE_URL || 'https://radarayudas.pages.dev').replace(/\/+$/, '');
  const hoy = today();
  const state = loadState();
  const ctx = { site, hoy, actualizado: (state.lastIngest || hoy).slice(0, 10), payment: env.PAYMENT_LINK_URL || '', portal: env.PORTAL_URL || '' };
  const all = loadAll(); // una sola lectura; ya viene ordenada por fecha desc
  for (const c of all) c.open = estaAbierta(c, hoy);

  const hace30 = new Date(Date.parse(hoy) - 30 * 864e5).toISOString().slice(0, 10);
  const stats = { mes: all.filter((c) => c.fechaPublicacion >= hace30).length, abiertas: all.filter((c) => c.open).length };

  // Todas las abiertas + las más recientes hasta MAX_PAGINAS.
  const resto = new Set(all.filter((c) => !c.open).slice(0, Math.max(0, MAX_PAGINAS - stats.abiertas)));
  const incl = all.filter((c) => c.open || resto.has(c));
  const urls = []; // { loc, lastmod }
  const indexables = []; // listados con contenido, para IndexNow
  rmSync(out, { recursive: true, force: true });
  const w = (rel, txt) => { const f = join(out, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, txt); };
  const page = (path, html, lastmod = hoy, listado = false) => { w(`${path.slice(1)}index.html`, html); urls.push({ loc: site + path, lastmod }); if (listado) indexables.push(site + path); };
  const top = (items) => [...items.filter((c) => c.open), ...items.filter((c) => !c.open)].slice(0, MAX_LISTADO);
  const lista = (items, o) => { if (items.length) page(o.path, listPage(ctx, { ...o, items: top(items), total: items.length }), hoy, true); };

  mkdirSync(join(out, 'assets'), { recursive: true }); copyFileSync(join(root, 'src/site/style.css'), join(out, 'assets/style.css'));

  page('/', homePage(ctx, { recientes: incl.slice(0, 12), abiertas: incl.filter((c) => c.open).slice(0, 12), stats }), hoy, true);
  page('/alertas/', alertasPage(ctx, stats));
  for (const n of LEGALES) {
    const f = join(root, 'content', `${n}.html`);
    if (!existsSync(f)) continue;
    const v = { OWNER_NAME: env.OWNER_NAME || '—', OWNER_NIF: env.OWNER_NIF || '—', OWNER_EMAIL: env.OWNER_EMAIL || '—', SITE_URL: site, PRECIO: '4,99 €/mes IVA incluido', PRUEBA: '7 días' };
    page(`/${n}/`, legalPage(ctx, n, readFileSync(f, 'utf8').replace(/\{\{(\w+)\}\}/g, (m, k) => esc(v[k] ?? m))));
  }
  for (const c of incl) page(`/convocatoria/${c.slug}/`, detailPage(ctx, c), (c.ingestadoEn || c.fechaPublicacion).slice(0, 10));

  const mes = mesAnio(hoy);
  for (const cc of CCAA) {
    const delCc = incl.filter((c) => c.ccaa.includes(cc.slug));
    page(`/ayudas/${cc.slug}/`, listPage(ctx, { h1: `Ayudas y subvenciones ${en(cc)}`, title: `Ayudas y subvenciones ${en(cc)} abiertas hoy · ${mes}`, desc: `${delCc.filter((c) => c.open).length} ayudas y subvenciones ${en(cc)} con el plazo abierto en ${mes}, explicadas en claro. Fuente oficial BDNS.`, path: `/ayudas/${cc.slug}/`, crumbs: [[cc.nombre, `/ayudas/${cc.slug}/`]], items: top(delCc), total: delCc.length }), hoy, delCc.length > 0);
    for (const b of BENEFICIARIOS) {
      const sub = delCc.filter((c) => c.beneficiarios.includes(b.slug));
      lista(sub, { h1: `Ayudas para ${paraBen(b)} ${en(cc)}`, title: `Ayudas para ${paraBen(b)} ${en(cc)} abiertas hoy · ${mes}`, desc: `Subvenciones para ${paraBen(b)} ${en(cc)} abiertas en ${mes}: plazos, cuantías y requisitos en lenguaje claro.`, path: `/ayudas/${cc.slug}/${b.slug}/`, crumbs: [[cc.nombre, `/ayudas/${cc.slug}/`], [b.nombre, `/ayudas/${cc.slug}/${b.slug}/`]] });
    }
  }
  for (const b of BENEFICIARIOS) {
    lista(incl.filter((c) => c.beneficiarios.includes(b.slug)), { h1: `Ayudas y subvenciones para ${paraBen(b)}`, title: `Ayudas y subvenciones para ${paraBen(b)} abiertas hoy · ${mes}`, desc: `Convocatorias de ayudas para ${paraBen(b)} en toda España, abiertas en ${mes}, con resumen claro y enlaces oficiales.`, path: `/para/${b.slug}/`, crumbs: [[b.nombre, `/para/${b.slug}/`]] });
  }
  const sectores = new Map();
  for (const c of incl) for (const s of c.sectores) { const k = slugify(s.nombre); if (!k) continue; (sectores.get(k) || sectores.set(k, { nombre: s.nombre, items: [] }).get(k)).items.push(c); }
  for (const [k, s] of sectores) {
    const nom = s.nombre.charAt(0) + s.nombre.slice(1).toLowerCase();
    lista(s.items, { h1: `Ayudas y subvenciones: ${nom}`, title: `Ayudas y subvenciones del sector ${nom.toLowerCase()} · ${mes}`, desc: `Convocatorias de ayudas para el sector «${nom.toLowerCase()}» abiertas en ${mes}, con plazos y requisitos explicados en claro.`, path: `/sector/${k}/`, crumbs: [[nom, `/sector/${k}/`]] });
  }
  w('404.html', notFoundPage(ctx));

  // RSS
  const rss = (titulo, link, items) => `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${esc(titulo)}</title><link>${esc(link)}</link><description>${esc(titulo)}. Fuente: BDNS.</description><language>es</language>${items.slice(0, 50).map((c) => `<item><title>${esc(c.titulo)}</title><link>${esc(`${site}/convocatoria/${c.slug}/`)}</link><guid isPermaLink="true">${esc(`${site}/convocatoria/${c.slug}/`)}</guid><pubDate>${new Date(c.fechaPublicacion + 'T00:00:00Z').toUTCString()}</pubDate><description>${esc(c.ia?.resumen || `${c.titulo}. ${c.organo}.`)}</description></item>`).join('')}</channel></rss>`;
  w('rss/todas.xml', rss('Radar de Ayudas: últimas convocatorias', site + '/', incl));
  for (const cc of CCAA) w(`rss/${cc.slug}.xml`, rss(`Radar de Ayudas: ayudas ${en(cc)}`, `${site}/ayudas/${cc.slug}/`, incl.filter((c) => c.ccaa.includes(cc.slug))));

  // Sitemap (índice si hay más de 45 000 URLs). Las listas vacías (noindex) no entran.
  const vacias = new Set(CCAA.filter((cc) => !indexables.includes(`${site}/ayudas/${cc.slug}/`)).map((cc) => `${site}/ayudas/${cc.slug}/`));
  const smUrls = urls.filter((u) => !vacias.has(u.loc));
  const xml = (us) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${us.map((u) => `<url><loc>${esc(u.loc)}</loc><lastmod>${u.lastmod}</lastmod></url>`).join('')}</urlset>`;
  if (smUrls.length <= 45000) w('sitemap.xml', xml(smUrls));
  else {
    const n = Math.ceil(smUrls.length / 45000);
    for (let i = 0; i < n; i++) w(`sitemap-${i + 1}.xml`, xml(smUrls.slice(i * 45000, (i + 1) * 45000)));
    w('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Array.from({ length: n }, (_, i) => `<sitemap><loc>${site}/sitemap-${i + 1}.xml</loc><lastmod>${hoy}</lastmod></sitemap>`).join('')}</sitemapindex>`);
  }
  w('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`);
  w('llms.txt', `# Radar de Ayudas\n\n> Convocatorias de ayudas y subvenciones de España (fuente oficial: BDNS, Ministerio de Hacienda), resumidas en lenguaje claro. Servicio independiente; no es un organismo oficial. Incluye un servicio de alertas por email (4,99 €/mes IVA incluido, 7 días gratis).\n\n## Secciones\n- [Portada](${site}/): últimas convocatorias y abiertas ahora\n- [Ayudas por comunidad](${site}/ayudas/andalucia/): una página por comunidad autónoma, /ayudas/<comunidad>/\n- [Por beneficiario](${site}/para/autonomos-pymes/): autónomos y pymes, particulares, asociaciones, grandes empresas\n- Convocatorias: ${site}/convocatoria/<slug>/ con resumen, datos clave y enlaces oficiales\n- [Alertas por email](${site}/alertas/)\n- [Fuentes](${site}/fuentes/) y [Sobre nosotros](${site}/sobre/)\n- [RSS](${site}/rss/todas.xml)\n`);

  // IndexNow
  if (env.INDEXNOW_KEY) {
    const corte = Date.now() - 26 * 36e5;
    const recientes = incl.filter((c) => c.ingestadoEn && Date.parse(c.ingestadoEn) >= corte).map((c) => `${site}/convocatoria/${c.slug}/`);
    w(`${env.INDEXNOW_KEY}.txt`, env.INDEXNOW_KEY);
    mkdirSync('out', { recursive: true });
    writeFileSync(join('out', 'indexnow.json'), JSON.stringify({ host: new URL(site).host, key: env.INDEXNOW_KEY, keyLocation: `${site}/${env.INDEXNOW_KEY}.txt`, urlList: [...recientes, ...indexables] }));
  }
  console.log(`build: ${urls.length + 1} páginas (${incl.length} convocatorias de ${all.length}) en ${((Date.now() - t0) / 1000).toFixed(1)} s -> ${out}`);
  return urls.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) build();
