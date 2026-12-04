// Plantillas HTML (template literals). TODO texto que venga de los datos pasa por esc().
import { CCAA, BENEFICIARIOS, fechaLimite, tipoOracion } from '../lib/data.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const mesAnio = (hoy) => `${MESES[+hoy.slice(5, 7) - 1]} ${hoy.slice(0, 4)}`;
export const fmtFecha = (d) => (d ? `${+d.slice(8, 10)} ${MESES[+d.slice(5, 7) - 1].slice(0, 3)} ${d.slice(0, 4)}` : '');
export const fmtFechaLarga = (d) => (d ? `${+d.slice(8, 10)} de ${MESES[+d.slice(5, 7) - 1]} de ${d.slice(0, 4)}` : '');
export const eur = (n) => `${n.toLocaleString('es-ES', { maximumFractionDigits: 0 })} €`;
const cut = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');
const jsonLd = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
export const ccaaNombre = (slug) => CCAA.find((c) => c.slug === slug)?.nombre ?? slug;
export const benNombre = (slug) => BENEFICIARIOS.find((b) => b.slug === slug)?.nombre ?? slug;
export const en = (c) => (c.slug === 'estatal' ? 'de ámbito estatal' : `en ${c.nombre}`);
export const paraBen = (b) => (b.slug === 'otros' ? 'otros beneficiarios' : b.nombre.toLowerCase());

// Iconos SVG inline (trazos de Lucide, ISC: ver LICENSES.md).
const IC = {
  check: '<path d="M20 6 9 17l-5-5"/>', arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>', send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  ext: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>', spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 17v4M17 19h4"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>', cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
};
const ic = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const LOGO = `<svg class="logo" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f46e5"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#lg)"/><circle cx="16" cy="16" r="9" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.75"/><circle cx="16" cy="16" r="4" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.75"/><path d="M16 16 24 8" stroke="#fff" stroke-width="2.25" stroke-linecap="round"/></svg>`;
const FAVICON = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f46e5"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#g)"/><circle cx="16" cy="16" r="8" fill="none" stroke="#fff" stroke-width="2"/><path d="M16 16 24 8" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/></svg>')}`;
const LEGAL = [['aviso-legal', 'Aviso legal'], ['privacidad', 'Privacidad'], ['condiciones', 'Condiciones'], ['cookies', 'Cookies'], ['fuentes', 'Fuentes'], ['sobre', 'Sobre nosotros']];
const MARCA = ' | Radar de Ayudas';
// Títulos SEO de 60 caracteres como máximo: primero se quita la marca y, si aun así sobra, se recorta.
const t60 = (t) => (t.length <= 60 ? t : t.endsWith(MARCA) && t.length - MARCA.length <= 60 ? t.slice(0, -MARCA.length) : cut(t.replace(MARCA, ''), 60));

export function layout(ctx, { title, desc, path, crumbs = [], body, ld = [], noindex = false, home = false }) {
  title = t60(title);
  const url = ctx.site + path;
  const list = [['Inicio', '/'], ...crumbs];
  const bc = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: ctx.site + p })) };
  const all = [...(home ? [{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Radar de Ayudas', url: ctx.site + '/', inLanguage: 'es' }] : []), bc, ...ld];
  const migas = crumbs.length ? `<nav aria-label="Migas de pan"><ol class="crumbs">${list.map(([n, p], i) => `<li>${i === list.length - 1 ? `<span aria-current="page">${esc(n)}</span>` : `<a href="${esc(p)}">${esc(n)}</a>`}</li>`).join('')}</ol></nav>` : '';
  const links = '<a href="/#abiertas">Abiertas</a><a href="/#comunidades">Comunidades</a><a href="/#como">Cómo funciona</a><a class="btn sm" href="/alertas/">Recibir alertas</a>';
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">${noindex ? '<meta name="robots" content="noindex">' : ''}${home && ctx.gsc ? `<meta name="google-site-verification" content="${esc(ctx.gsc)}">` : ''}
<meta property="og:type" content="website"><meta property="og:locale" content="es_ES"><meta property="og:site_name" content="Radar de Ayudas"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}">
<meta name="theme-color" content="#4f46e5"><link rel="icon" href="${FAVICON}">
<link rel="alternate" type="application/rss+xml" title="Radar de Ayudas" href="/rss/todas.xml">
<link rel="stylesheet" href="/assets/style.css">
${all.map(jsonLd).join('\n')}
</head><body>
<a class="skip" href="#main">Saltar al contenido</a>
<header class="top"><div class="wrap bar"><a class="brand" href="/">${LOGO}<span>Radar de Ayudas</span></a><nav class="nav" aria-label="Principal">${links}</nav><details class="menu"><summary aria-label="Menú">${ic('menu')}</summary><nav aria-label="Menú móvil">${links}</nav></details></div></header>
<main id="main" class="wrap">${migas}${body}</main>
<footer class="foot"><div class="wrap"><div class="foot-g">
<div><a class="brand" href="/">${LOGO}<span>Radar de Ayudas</span></a><p>Alertas de ayudas y subvenciones por email, con la fuente oficial siempre a un clic.</p></div>
<div><h2>Explora</h2><ul><li><a href="/#abiertas">Ayudas abiertas</a></li><li><a href="/#comunidades">Por comunidad</a></li><li><a href="/para/autonomos-pymes/">Autónomos y pymes</a></li><li><a href="/alertas/">Alertas por email</a></li></ul></div>
<div><h2>Legal</h2><ul>${LEGAL.map(([sl, n]) => `<li><a href="/${sl}/">${n}</a></li>`).join('')}</ul></div>
<div><h2>Datos</h2><p>Origen de los datos: Ministerio de Hacienda (BDNS). Última actualización: ${esc(fmtFechaLarga(ctx.actualizado))}.</p><ul><li><a href="/rss/todas.xml">RSS</a></li>${ctx.telegram ? `<li><a href="${esc(ctx.telegram)}" rel="noopener">Telegram (gratis)</a></li>` : ''}</ul></div>
</div><p class="foot-b">Radar de Ayudas es un servicio independiente; no es un organismo oficial.</p></div></footer>
</body></html>`;
}

export const telegram = (ctx, txt = 'Las mejores convocatorias nuevas, cada día y sin coste.') => (ctx.telegram ? `<aside class="tg"><span class="ic">${ic('send')}</span><div class="tx"><strong>Gratis: síguenos en Telegram</strong><span>${txt}</span></div><a class="btn sm" href="${esc(ctx.telegram)}" rel="noopener">Abrir el canal</a></aside>` : '');
export const cta = () => `<aside class="cta"><div><h2>Que no se te escape ninguna</h2><p>Recibe por email solo las ayudas que encajan con tu comunidad y tu actividad.</p></div><a class="btn" href="/alertas/">Ver las alertas ${ic('arrow')}</a></aside>`;

export function plazo(c, hoy) {
  const f = fechaLimite(c);
  if (!c.open) return { txt: f ? `Cerró el ${fmtFecha(f)}` : 'Plazo cerrado', chip: 'Cerrada', cls: 'off' };
  if (!f) return { txt: c.textoFin ? 'Ver bases' : 'No especificado', chip: 'Abierta', cls: 'ok' };
  const d = Math.round((Date.parse(f) - Date.parse(hoy)) / 864e5);
  const chip = d <= 0 ? 'Cierra hoy' : d === 1 ? 'Cierra mañana' : d <= 14 ? `Cierra en ${d} días` : 'Abierta';
  return { txt: `hasta el ${fmtFecha(f)}`, chip, cls: d <= 7 ? 'warn' : 'ok' };
}

const util = (v) => (v && v !== 'No especificado' ? v : '');
export const cuantia = (c) => (c.presupuesto ? eur(c.presupuesto) : util(c.ia?.cuantia));

export const card = (ctx, c) => {
  const p = plazo(c, ctx.hoy);
  const q = cuantia(c);
  return `<article class="card"><div class="row"><span class="chip ${p.cls}">${esc(p.chip)}</span>${c.ccaa[0] ? `<span class="chip">${esc(ccaaNombre(c.ccaa[0]))}</span>` : ''}</div><h3><a href="/convocatoria/${esc(c.slug)}/">${esc(cut(tipoOracion(c.titulo), 180))}</a></h3><p class="org">${esc(tipoOracion(c.organo))}</p>${c.ia?.resumen ? `<p class="sum">${esc(c.ia.resumen)}</p>` : ''}<p class="meta"><span>Cuantía <b>${esc(cut(q || 'Ver bases', 40))}</b></span><span>Plazo <b>${esc(p.txt)}</b></span></p></article>`;
};
export const cards = (ctx, items) => (items.length ? `<div class="cards">${items.map((c) => card(ctx, c)).join('')}</div>` : '<p class="empty">Todavía no hay convocatorias en esta categoría. Vuelve pronto: se actualiza cada día.</p>');

export function listPage(ctx, { h1, title, desc, path, crumbs, items, total, abiertas = items.filter((c) => c.open).length, extra = '', filtros = '' }) {
  return layout(ctx, {
    title, desc, path, crumbs, noindex: !items.length,
    body: `<section class="hero sm"><h1>${esc(h1)}</h1><p class="lead">Datos oficiales de la BDNS explicados en claro, con la fuente a un clic.</p></section>
<div class="count"><span class="chip ok"><b>${abiertas}</b> abiertas</span><span><b>${total}</b> convocatorias recientes · ordenadas por cierre más próximo</span></div>${filtros}${cards(ctx, items)}${total > items.length ? `<p class="fine">Mostrando las ${items.length} primeras de ${total}. Suscríbete para recibir el resto de las que encajan contigo.</p>` : ''}${cta()}${extra}`,
  });
}

export function detailPage(ctx, c0) {
  const c = { ...c0, titulo: tipoOracion(c0.titulo), organo: tipoOracion(c0.organo), textoFin: tipoOracion(c0.textoFin) }; // solo para mostrar
  const p = plazo(c, ctx.hoy);
  const ia = c.ia;
  const f = fechaLimite(c);
  const desc = cut(ia?.resumen || `${c.titulo}. Convocada por ${c.organo}.`, 155);
  const fila = (k, v) => (v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '');
  const lista = (a) => esc((a || []).join('; '));
  const links = [[c.urlOficial, 'Ficha oficial en la BDNS'], [c.urlBases, 'Bases reguladoras'], [c.urlSede, 'Sede electrónica']].filter(([u]) => /^https?:\/\//.test(u));
  const docs = (c.documentos || []).filter((d) => /^https?:\/\//.test(d.url)).slice(0, 8);
  const quien = util(ia?.paraQuien) || c.beneficiarios.map(benNombre).join(', ');
  const bloqueIa = ia
    ? `<section class="blk-s ia"><span class="ia-t">${ic('spark')}Resumen generado con IA</span><h2>En resumen</h2><p>${esc(ia.resumen)}</p><dl class="kv">${fila('Para quién', esc(ia.paraQuien))}${fila('Cuantía', esc(ia.cuantia))}${fila('Plazo', (c.finSolicitud ? `<strong>Plazo oficial: hasta ${esc(fmtFecha(c.finSolicitud))}</strong><br>` : '') + esc(ia.plazo))}</dl>${ia.requisitos?.length ? `<h3>Requisitos</h3><ul class="ic-list">${ia.requisitos.map((r) => `<li>${ic('check')}<span>${esc(r)}</span></li>`).join('')}</ul>` : ''}<p class="aviso">Resumen generado con IA. Comprueba siempre las bases oficiales.</p></section>`
    : '';
  const ld = {
    '@context': 'https://schema.org', '@type': 'MonetaryGrant', name: c.titulo, description: desc, url: `${ctx.site}/convocatoria/${c.slug}/`,
    funder: { '@type': 'GovernmentOrganization', name: c.organo },
    ...(c.presupuesto ? { amount: { '@type': 'MonetaryAmount', currency: 'EUR', value: c.presupuesto } } : {}),
  };
  const ccaaSlug = c.ccaa[0];
  const oficial = /^https?:\/\//.test(c.urlOficial) ? `<a class="btn" href="${esc(c.urlOficial)}" rel="noopener nofollow" target="_blank">Ir a la fuente oficial ${ic('ext')}</a>` : '';
  const bases = /^https?:\/\//.test(c.urlBases) ? `<a class="btn sec" href="${esc(c.urlBases)}" rel="noopener nofollow" target="_blank">Bases reguladoras</a>` : '';
  return layout(ctx, {
    title: `${cut(c.titulo, 75)} | Radar de Ayudas`, desc, path: `/convocatoria/${c.slug}/`, ld: [ld],
    crumbs: [...(ccaaSlug ? [[ccaaNombre(ccaaSlug), `/ayudas/${ccaaSlug}/`]] : []), [cut(c.titulo, 60), `/convocatoria/${c.slug}/`]],
    body: `<div class="det"><article>
<section class="sum-card"><span class="chip ${p.cls}">${esc(p.chip)}</span><h1>${esc(c.titulo)}</h1><p class="org">${esc(c.organo)}</p>
<dl class="facts"><div><dt>Plazo oficial</dt><dd>${esc(f ? fmtFecha(f) : cut(c.textoFin || 'Ver bases', 60))}</dd></div><div><dt>Cuantía</dt><dd>${esc(cut(cuantia(c) || 'Ver bases', 50))}</dd></div><div><dt>Para quién</dt><dd>${esc(cut(quien || 'Ver bases', 60))}</dd></div><div><dt>Estado</dt><dd>${esc(p.chip)}</dd></div></dl>
<div class="row">${oficial}${bases}</div></section>
${bloqueIa}
${docs.length ? `<section class="blk-s"><h2>Documentos</h2><ul class="ic-list doc">${docs.map((d) => `<li>${ic('file')}<a href="${esc(d.url)}" rel="noopener nofollow" target="_blank">${esc(d.nombre)}</a></li>`).join('')}</ul></section>` : ''}
<section class="blk-s"><h2>Datos clave</h2><dl class="kv">${fila('Nº de convocatoria', esc(c.id))}${fila('Órgano convocante', esc(c.organo))}${fila('Ámbito', esc(c.nivel))}${fila('Publicada', esc(fmtFechaLarga(c.fechaPublicacion)))}${fila('Inicio de solicitudes', esc(fmtFechaLarga(c.inicioSolicitud)))}${fila('Fin de solicitudes', esc(fmtFechaLarga(f)) || esc(c.textoFin))}${fila('Presupuesto', c.presupuesto ? esc(eur(c.presupuesto)) : '')}${fila('Tipo', esc(c.tipo))}${fila('Instrumento', lista(c.instrumentos))}${fila('Beneficiarios', lista(c.beneficiariosTexto))}${fila('Territorio', lista(c.regiones.map((r) => r.replace(/^\w+ - /, ''))))}${fila('Sectores', lista(c.sectores.map((s) => s.nombre)))}</dl></section>
<section class="blk-s"><h2>Enlaces oficiales</h2><ul class="ic-list doc">${links.map(([u, n]) => `<li>${ic('ext')}<a href="${esc(u)}" rel="noopener nofollow" target="_blank">${n}</a></li>`).join('')}</ul></section>
</article><aside class="side"><div class="box"><h2>Recibe ayudas como esta</h2><p>Te avisamos por email de las convocatorias que encajan con tu comunidad y tu actividad. 7 días gratis.</p><a class="btn blk" href="/alertas/">Probar 7 días gratis</a><p class="fine">Después 4,99 €/mes. Cancela cuando quieras.</p></div></aside></div>`,
  });
}

export function homePage(ctx, { recientes, abiertas, stats }) {
  const ccaaLinks = CCAA.map((c) => `<li><a href="/ayudas/${c.slug}/">${esc(c.nombre)}</a></li>`).join('');
  const benLinks = BENEFICIARIOS.filter((b) => b.slug !== 'otros').map((b) => `<li><a href="/para/${b.slug}/">${esc(b.nombre)}</a></li>`).join('');
  const faq = [
    ['¿De dónde salen los datos?', 'De la Base de Datos Nacional de Subvenciones (BDNS), del Ministerio de Hacienda. Cada ficha enlaza la convocatoria oficial.'],
    ['¿Quién resume las convocatorias?', 'Un sistema de inteligencia artificial, y siempre lo indicamos. Puede equivocarse: comprueba las bases oficiales antes de solicitar.'],
    ['¿Cuánto cuestan las alertas?', '4,99 €/mes con IVA incluido, con 7 días de prueba. Cancelas cuando quieras desde el enlace de cada email.'],
    ['¿Tramitáis las solicitudes?', 'No. Te avisamos y te lo explicamos en claro; la solicitud se presenta siempre ante el organismo convocante. No garantizamos que obtengas una ayuda.'],
  ];
  return layout(ctx, {
    home: true, path: '/',
    title: `Ayudas y subvenciones abiertas hoy en España · ${mesAnio(ctx.hoy)} | Radar de Ayudas`,
    desc: `Todas las convocatorias de ayudas y subvenciones de España explicadas en lenguaje claro. ${stats.abiertas} abiertas ahora y ${stats.mes} publicadas en los últimos 30 días.`,
    body: `<section class="hero"><span class="eyebrow">${ic('bell')}Alertas de ayudas y subvenciones</span><h1>Que no se te escape ninguna ayuda</h1>
<div class="stats"><div class="stat"><b>${stats.abiertas.toLocaleString('es-ES')}</b><span>ayudas abiertas ahora</span></div><div class="stat"><b>${stats.semana.toLocaleString('es-ES')}</b><span>nuevas esta semana</span></div></div>
<p class="lead">Te avisamos por email de las que encajan con tu comunidad y tu actividad.</p>
<div class="acts"><a class="btn lg" href="/alertas/">Recibir alertas ${ic('arrow')}</a><a class="btn lg sec" href="#abiertas">Ver ayudas abiertas</a></div>
<p class="fine">7 días gratis · después 4,99 €/mes · cancela cuando quieras. Datos oficiales de la BDNS.</p></section>
<section id="comunidades"><h2>Filtra por tu comunidad y tu perfil</h2><p class="lbl">Comunidad autónoma</p><ul class="chips">${ccaaLinks}</ul><p class="lbl">Tipo de beneficiario</p><ul class="chips">${benLinks}</ul></section>
<section id="como"><h2>Cómo funciona</h2><ol class="steps"><li><strong>Cuéntanos tu perfil</strong><span>Comunidad, tipo de entidad y una frase sobre tu actividad.</span></li><li><strong>Vigilamos la BDNS cada día</strong><span>La IA ordena las nuevas por relevancia para ti.</span></li><li><strong>Te avisamos por email</strong><span>Un resumen claro de cada ayuda, con el plazo y el enlace oficial.</span></li></ol></section>
<section id="abiertas"><div class="sec-h"><h2>Abiertas ahora</h2><span class="fine">Las que cierran antes, primero</span></div>${cards(ctx, abiertas)}</section>
<section><h2>Últimas convocatorias publicadas</h2>${cards(ctx, recientes)}<p class="fine">Resumen con IA ya disponible en ${stats.conIa} de las ${stats.total} convocatorias; el resto se va completando cada día.</p></section>
${telegram(ctx)}
<section><h2>Preguntas frecuentes</h2>${faq.map(([q, a]) => `<details class="q"><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>${cta()}`,
  });
}

// Ejemplo con una convocatoria REAL reciente que ya tiene resumen de IA (sin cifras inventadas).
const ejemploEmail = (ctx, c) => {
  if (!c?.ia) return '';
  const lim = c.finSolicitud ? `Plazo oficial: hasta el ${fmtFechaLarga(c.finSolicitud)}` : `Plazo: ${c.ia.plazo}`;
  return `<section><h2>Así es un email</h2><div class="mail" role="img" aria-label="Ejemplo de email con una convocatoria real"><div class="mail-h"><i></i><i></i><i></i><span>&nbsp;Radar de Ayudas · Nuevas ayudas para ti</span></div><div class="mail-b"><div class="mail-brand">Radar de Ayudas</div><div class="mail-c"><p class="s">Ejemplo con una convocatoria real publicada recientemente</p><p><a href="/convocatoria/${esc(c.slug)}/">${esc(cut(tipoOracion(c.titulo), 160))}</a><br><span class="s">${esc(tipoOracion(c.organo))}</span></p><p class="why"><strong>Por qué te encaja:</strong> coincide con tu comunidad y tu actividad.</p><p>${esc(cut(c.ia.resumen, 260))}</p><div class="k"><span><strong>${c.finSolicitud ? 'Plazo oficial' : 'Plazo'}:</strong> ${esc(lim.replace(/^Plazo( oficial)?: /, ''))}</span><span><strong>Cuantía:</strong> ${esc(cut(c.ia.cuantia, 80))}</span></div><p class="s" style="margin-top:12px">Resumen generado con IA. Comprueba siempre las bases oficiales. Gestionar suscripción</p></div></div></div></section>`;
};

export function alertasPage(ctx, stats) {
  const boton = ctx.payment
    ? `<a class="btn lg" href="${esc(ctx.payment)}">Probar 7 días gratis · después 4,99 €/mes</a>`
    : `<button class="btn lg" disabled>Muy pronto</button><p class="fine">Mientras tanto, sigue las novedades por <a href="/rss/todas.xml">RSS</a>.</p>`;
  const incluye = ['Solo las ayudas que encajan con tu comunidad, tu tipo de entidad y tu actividad', 'Resumen claro de cada convocatoria, con el plazo oficial y la cuantía', 'Enlace directo a la fuente oficial y a las bases', 'Aviso cada vez que hay novedades y un resumen semanal', 'Gestión y cancelación en un clic desde cada email'];
  const faq = [
    ['¿Cuánto cuesta y qué incluye la prueba?', '7 días gratis. Después, 4,99 €/mes con IVA incluido. El pago lo gestiona Stripe; nosotros no vemos tu tarjeta.'],
    ['¿Cómo cancelo?', `Cuando quieras, en un clic desde el enlace de gestión de suscripción que va en cada email${ctx.portal ? ` o desde <a href="${esc(ctx.portal)}">aquí</a>` : ''}. Si cancelas durante los 7 días de prueba, no pagas nada.`],
    ['¿Hay permanencia o devoluciones?', 'No hay permanencia. Al cancelar, el servicio sigue activo hasta el final del periodo ya pagado.'],
    ['¿De dónde salen las convocatorias?', 'De la Base de Datos Nacional de Subvenciones (BDNS), del Ministerio de Hacienda. Es la fuente oficial. Un sistema de IA las resume, pero siempre enlazamos las bases oficiales.'],
    ['¿Me garantizáis que me concederán una ayuda?', 'No. Te avisamos de que existe una convocatoria y te explicamos en claro de qué va. La concesión depende solo de la Administración y de que cumplas sus requisitos. No tramitamos solicitudes.'],
    ['¿Para quién es?', 'Para autónomos, pymes, asociaciones y entidades sin ánimo de lucro, y gestorías que quieran vigilar ayudas para sus clientes.'],
    ['¿Qué datos pedís?', 'Tu email, tu comunidad autónoma, tu tipo de entidad y una frase sobre tu actividad.'],
  ];
  return layout(ctx, {
    path: '/alertas/', crumbs: [['Alertas', '/alertas/']],
    title: 'Alertas de ayudas y subvenciones por email · 4,99 €/mes | Radar de Ayudas',
    desc: 'Cada mañana, solo las subvenciones que encajan con tu negocio, en tu bandeja de entrada. 7 días gratis, cancela cuando quieras.',
    body: `<section class="hero"><span class="eyebrow">${ic('bell')}Alertas por email</span><h1>Que no se te escape ninguna ayuda para tu negocio</h1><p class="lead">Recibe por email solo las convocatorias que encajan con tu comunidad, tu tipo de entidad y tu actividad.</p>
<div class="price-wrap"><div class="price"><div><span class="tag">Radar de Ayudas</span><p class="amount">4,99 €<small> /mes</small></p><p><strong>Probar 7 días gratis</strong> · después 4,99 €/mes · cancela cuando quieras</p><p class="fine" style="text-align:left;margin:0">IVA incluido. Pago seguro con Stripe.</p>${boton}${ctx.portal ? `<p class="fine"><a href="${esc(ctx.portal)}">Ya soy cliente: gestionar suscripción</a></p>` : ''}</div></div>
<div><h2 style="margin:0 0 16px;font-size:1.25rem">Qué incluye</h2><ul class="ic-list">${incluye.map((t) => `<li>${ic('check')}<span>${t}</span></li>`).join('')}</ul></div></div></section>
<section><h2>El problema</h2><p>La web oficial es difícil de usar, los textos son largos y los plazos corren. Es fácil enterarse tarde.</p><div class="stat-row"><div class="stat"><b>${stats.media}</b><span>convocatorias nuevas al día de media (${stats.dias < 30 ? `últimos ${stats.dias} días con datos` : 'últimos 30 días'})</span></div><div class="stat"><b>${stats.mes.toLocaleString('es-ES')}</b><span>registradas en los últimos 30 días</span></div><div class="stat"><b>${stats.abiertas.toLocaleString('es-ES')}</b><span>abiertas ahora mismo</span></div></div></section>
<section><h2>Cómo funciona</h2><ol class="steps"><li><strong>Cuéntanos tu perfil</strong><span>Comunidad, tipo de entidad y una frase sobre tu actividad.</span></li><li><strong>Vigilamos la BDNS cada día</strong><span>La IA ordena las nuevas por relevancia para ti.</span></li><li><strong>Te avisamos por email</strong><span>Un resumen claro de cada ayuda, con el plazo y el enlace oficial.</span></li></ol></section>
${ejemploEmail(ctx, stats.ejemplo)}
${telegram(ctx, 'Si prefieres algo gratuito, publicamos cada día las mejores convocatorias nuevas en nuestro canal.')}<section><h2>Preguntas frecuentes</h2>${faq.map(([q, a]) => `<details class="q"><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>`,
  });
}

export function legalPage(ctx, name, html) {
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1].replace(/<[^>]+>/g, '') ?? name;
  const p = html.match(/<p>([\s\S]*?)<\/p>/)?.[1].replace(/<[^>]+>/g, '') ?? h1;
  return layout(ctx, { title: `${h1} | Radar de Ayudas`, desc: cut(p, 155), path: `/${name}/`, crumbs: [[h1, `/${name}/`]], body: `<article class="legal">${html}</article>` });
}

export const notFoundPage = (ctx) => layout(ctx, { title: 'Página no encontrada | Radar de Ayudas', desc: 'La página que buscas no existe.', path: '/404.html', noindex: true, body: `<section class="hero sm"><h1>Página no encontrada</h1><p class="lead">Prueba desde la <a href="/">portada</a> o mira las <a href="/#comunidades">ayudas por comunidad</a>.</p></section>` });
