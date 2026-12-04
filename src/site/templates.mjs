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

const LOGO = `<svg class="logo" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="16" r="8" fill="none" stroke="currentColor" stroke-width="2" opacity=".6"/><path d="M16 16 L27 8" stroke="#34d399" stroke-width="3" stroke-linecap="round"/><circle cx="16" cy="16" r="2.5" fill="currentColor"/></svg>`;
const LEGAL = [['aviso-legal', 'Aviso legal'], ['privacidad', 'Privacidad'], ['condiciones', 'Condiciones'], ['cookies', 'Cookies'], ['fuentes', 'Fuentes'], ['sobre', 'Sobre nosotros']];

export function layout(ctx, { title, desc, path, crumbs = [], body, ld = [], noindex = false, home = false }) {
  const url = ctx.site + path;
  const list = [['Inicio', '/'], ...crumbs];
  const bc = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: ctx.site + p })) };
  const all = [...(home ? [{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Radar de Ayudas', url: ctx.site + '/', inLanguage: 'es' }] : []), bc, ...ld];
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">${noindex ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:type" content="website"><meta property="og:locale" content="es_ES"><meta property="og:site_name" content="Radar de Ayudas"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}">
<meta name="theme-color" content="#0b2545"><link rel="icon" href="data:,">
<link rel="alternate" type="application/rss+xml" title="Radar de Ayudas" href="/rss/todas.xml">
<link rel="stylesheet" href="/assets/style.css">
${all.map(jsonLd).join('\n')}
</head><body>
<header class="top"><div class="wrap bar"><a class="brand" href="/">${LOGO}<span>Radar de Ayudas</span></a><nav aria-label="Principal"><a href="/#comunidades">Comunidades</a><a class="btn sm" href="/alertas/">Alertas</a></nav></div></header>
<main class="wrap">${body}</main>
<footer class="foot"><div class="wrap"><p>Origen de los datos: Ministerio de Hacienda (BDNS). Última actualización: ${esc(fmtFechaLarga(ctx.actualizado))}.</p><p>Radar de Ayudas es un servicio independiente; no es un organismo oficial.</p><nav aria-label="Legal">${LEGAL.map(([s, n]) => `<a href="/${s}/">${n}</a>`).join(' · ')} · <a href="/rss/todas.xml">RSS</a>${ctx.telegram ? ` · <a href="${esc(ctx.telegram)}" rel="noopener">Telegram (gratis)</a>` : ''}</nav></div></footer>
</body></html>`;
}

export const telegram = (ctx, txt = 'Las mejores convocatorias nuevas, cada día y sin coste.') => (ctx.telegram ? `<aside class="cta tg"><p><strong>Gratis: síguenos en Telegram.</strong> ${txt}</p><a href="${esc(ctx.telegram)}" rel="noopener">Abrir el canal</a></aside>` : '');
export const cta = () => `<aside class="cta"><p><strong>¿Te lo vas a perder?</strong> Recibe por email solo las ayudas que encajan con tu negocio.</p><a href="/alertas/">Ver las alertas</a></aside>`;

export function plazo(c, hoy) {
  const f = fechaLimite(c);
  if (!c.open) return { txt: f ? `Cerrada el ${fmtFecha(f)}` : 'Plazo cerrado', cls: 'off' };
  if (!f) return { txt: c.textoFin ? 'Plazo: ver bases' : 'Plazo no especificado', cls: '' };
  const dias = Math.round((Date.parse(f) - Date.parse(hoy)) / 864e5);
  return { txt: `Hasta el ${fmtFecha(f)}`, cls: dias <= 7 ? 'warn' : '' };
}

function badges(ctx, c) {
  const p = plazo(c, ctx.hoy);
  const b = [];
  if (c.ccaa[0]) b.push(`<li>${esc(ccaaNombre(c.ccaa[0]))}</li>`);
  if (c.beneficiarios[0]) b.push(`<li>${esc(benNombre(c.beneficiarios[0]))}</li>`);
  b.push(`<li class="${p.cls}">${esc(p.txt)}</li>`);
  if (c.presupuesto) b.push(`<li>${esc(eur(c.presupuesto))}</li>`);
  return `<ul class="badges">${b.join('')}</ul>`;
}

export const card = (ctx, c) => `<article class="card"><h3><a href="/convocatoria/${esc(c.slug)}/">${esc(cut(tipoOracion(c.titulo), 180))}</a></h3><p class="org">${esc(tipoOracion(c.organo))} ·${esc(fmtFecha(c.fechaPublicacion))}</p>${badges(ctx, c)}</article>`;
export const cards = (ctx, items) => (items.length ? `<div class="cards">${items.map((c) => card(ctx, c)).join('')}</div>` : '<p>Todavía no hay convocatorias en esta categoría. Vuelve pronto: se actualiza cada día.</p>');

export function listPage(ctx, { h1, title, desc, path, crumbs, items, total, abiertas = items.filter((c) => c.open).length, extra = '' }) {
  return layout(ctx, {
    title, desc, path, crumbs, noindex: !items.length,
    body: `<h1>${esc(h1)}</h1><p class="lead">${total} convocatorias recientes, ${abiertas} con el plazo abierto. Ordenadas: primero las abiertas.</p>${cards(ctx, items)}${cta()}${extra}`,
  });
}

export function detailPage(ctx, c0) {
  const c = { ...c0, titulo: tipoOracion(c0.titulo), organo: tipoOracion(c0.organo), textoFin: tipoOracion(c0.textoFin) }; // solo para mostrar
  const p = plazo(c, ctx.hoy);
  const ia = c.ia;
  const f = fechaLimite(c);
  const desc = cut(ia?.resumen || `${c.titulo}. Convocada por ${c.organo}.`, 155);
  const fila = (k, v) => (v ? `<dt>${k}</dt><dd>${v}</dd>` : '');
  const lista = (a) => esc((a || []).join('; '));
  const links = [[c.urlOficial, 'Ficha oficial en la BDNS'], [c.urlBases, 'Bases reguladoras'], [c.urlSede, 'Sede electrónica']].filter(([u]) => /^https?:\/\//.test(u));
  const bloqueIa = ia
    ? `<section class="ia"><h2>En resumen</h2><p>${esc(ia.resumen)}</p><dl>${fila('Para quién', esc(ia.paraQuien))}${fila('Cuantía', esc(ia.cuantia))}${fila('Plazo', (c.finSolicitud ? `<strong>Plazo oficial: hasta ${esc(fmtFecha(c.finSolicitud))}</strong><br>` : '') + esc(ia.plazo))}</dl>${ia.requisitos?.length ? `<h3>Requisitos</h3><ul>${ia.requisitos.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}<p class="aviso">Resumen generado con IA. Comprueba siempre las bases oficiales.</p></section>`
    : '';
  const ld = {
    '@context': 'https://schema.org', '@type': 'MonetaryGrant', name: c.titulo, description: desc, url: `${ctx.site}/convocatoria/${c.slug}/`,
    funder: { '@type': 'GovernmentOrganization', name: c.organo },
    ...(c.presupuesto ? { amount: { '@type': 'MonetaryAmount', currency: 'EUR', value: c.presupuesto } } : {}),
  };
  const ccaaSlug = c.ccaa[0];
  return layout(ctx, {
    title: `${cut(c.titulo, 75)} | Radar de Ayudas`, desc, path: `/convocatoria/${c.slug}/`, ld: [ld],
    crumbs: [...(ccaaSlug ? [[ccaaNombre(ccaaSlug), `/ayudas/${ccaaSlug}/`]] : []), [cut(c.titulo, 60), `/convocatoria/${c.slug}/`]],
    body: `<article class="detail"><h1>${esc(c.titulo)}</h1><p class="org">${esc(c.organo)}</p>${badges(ctx, c)}${bloqueIa}
<section><h2>Datos clave</h2><dl>${fila('Nº de convocatoria', esc(c.id))}${fila('Órgano convocante', esc(c.organo))}${fila('Ámbito', esc(c.nivel))}${fila('Publicada', esc(fmtFechaLarga(c.fechaPublicacion)))}${fila('Inicio de solicitudes', esc(fmtFechaLarga(c.inicioSolicitud)))}${fila('Fin de solicitudes', esc(fmtFechaLarga(f)) || esc(c.textoFin))}${fila('Presupuesto', c.presupuesto ? esc(eur(c.presupuesto)) : '')}${fila('Tipo', esc(c.tipo))}${fila('Instrumento', lista(c.instrumentos))}${fila('Beneficiarios', lista(c.beneficiariosTexto))}${fila('Territorio', lista(c.regiones.map((r) => r.replace(/^\w+ - /, ''))))}${fila('Sectores', lista(c.sectores.map((s) => s.nombre)))}</dl></section>
<section><h2>Enlaces oficiales</h2><ul>${links.map(([u, n]) => `<li><a href="${esc(u)}" rel="noopener nofollow" target="_blank">${n}</a></li>`).join('')}</ul></section>${cta()}</article>`,
  });
}

export function homePage(ctx, { recientes, abiertas, stats }) {
  const ccaaLinks = CCAA.map((c) => `<li><a href="/ayudas/${c.slug}/">${esc(c.nombre)}</a></li>`).join('');
  const benLinks = BENEFICIARIOS.filter((b) => b.slug !== 'otros').map((b) => `<li><a href="/para/${b.slug}/">${esc(b.nombre)}</a></li>`).join('');
  return layout(ctx, {
    home: true, path: '/',
    title: `Ayudas y subvenciones abiertas hoy en España · ${mesAnio(ctx.hoy)} | Radar de Ayudas`,
    desc: `Todas las convocatorias de ayudas y subvenciones de España explicadas en lenguaje claro. ${stats.abiertas} abiertas ahora y ${stats.mes} publicadas en los últimos 30 días.`,
    body: `<section class="hero"><h1>Ayudas y subvenciones de España, explicadas en claro</h1><p class="lead">${stats.abiertas} convocatorias abiertas ahora · ${stats.mes} publicadas en los últimos 30 días. Datos oficiales de la BDNS. Resumen con IA ya disponible en ${stats.conIa} de las ${stats.total} convocatorias; el resto se va completando cada día.</p><a class="btn" href="/alertas/">Recibe las que encajan con tu negocio</a></section>
${telegram(ctx)}<h2>Últimas convocatorias publicadas</h2>${cards(ctx, recientes)}<h2>Abiertas ahora</h2>${cards(ctx, abiertas)}
<h2 id="comunidades">Por comunidad autónoma</h2><ul class="chips">${ccaaLinks}</ul><h2>Por tipo de beneficiario</h2><ul class="chips">${benLinks}</ul>${cta()}`,
  });
}

// Ejemplo con una convocatoria REAL reciente que ya tiene resumen de IA (sin cifras inventadas).
const ejemploEmail = (ctx, c) => {
  if (!c?.ia) return '';
  const lim = c.finSolicitud ? `Plazo oficial: hasta el ${fmtFechaLarga(c.finSolicitud)}` : `Plazo: ${c.ia.plazo}`;
  return `<section><h2>Así es un email</h2><div class="mail" aria-label="Ejemplo de email con una convocatoria real"><p class="small">Ejemplo con una convocatoria real publicada recientemente</p><hr><p><strong><a href="/convocatoria/${esc(c.slug)}/">${esc(cut(tipoOracion(c.titulo), 160))}</a></strong><br><span class="small">${esc(tipoOracion(c.organo))}</span></p><p>${esc(c.ia.resumen)}</p><p>${esc(lim)}<br>Cuantía: ${esc(c.ia.cuantia)}</p><p class="small">Resumen generado con IA. Comprueba siempre las bases oficiales. <u>Gestionar suscripción</u></p></div></section>`;
};

export function alertasPage(ctx, stats) {
  const boton = ctx.payment
    ? `<a class="btn big" href="${esc(ctx.payment)}">Probar 7 días gratis · después 4,99 €/mes</a>`
    : `<button class="btn big" disabled>Muy pronto</button><p class="small">Mientras tanto, sigue las novedades por <a href="/rss/todas.xml">RSS</a>.</p>`;
  const faq = [
    ['¿De dónde salen las convocatorias?', 'De la Base de Datos Nacional de Subvenciones (BDNS), del Ministerio de Hacienda. Es la fuente oficial. Un sistema de IA las resume, pero siempre enlazamos las bases oficiales.'],
    ['¿Me garantizáis que me concederán una ayuda?', 'No. Te avisamos de que existe una convocatoria y te explicamos en claro de qué va. La concesión depende solo de la Administración y de que cumplas sus requisitos. No tramitamos solicitudes.'],
    ['¿Cómo cancelo?', `Cuando quieras, en un clic desde el enlace de gestión de suscripción que va en cada email${ctx.portal ? ` o desde <a href="${esc(ctx.portal)}">aquí</a>` : ''}. Si cancelas durante los 7 días de prueba, no pagas nada.`],
    ['¿Para quién es?', 'Para autónomos, pymes, asociaciones y entidades sin ánimo de lucro, y gestorías que quieran vigilar ayudas para sus clientes.'],
    ['¿Qué datos pedís?', 'Tu email, tu comunidad autónoma, tu tipo de entidad y una frase sobre tu actividad. El pago lo gestiona Stripe; nosotros no vemos tu tarjeta.'],
  ];
  return layout(ctx, {
    path: '/alertas/', crumbs: [['Alertas', '/alertas/']],
    title: 'Alertas de ayudas y subvenciones por email · 4,99 €/mes | Radar de Ayudas',
    desc: 'Cada mañana, solo las subvenciones que encajan con tu negocio, en tu bandeja de entrada. 7 días gratis, cancela cuando quieras.',
    body: `<section class="hero"><h1>Que no se te escape ninguna ayuda para tu negocio</h1><p class="lead">Recibe por email solo las convocatorias que encajan con tu comunidad, tu tipo de entidad y tu actividad.</p></section>
<section><h2>El problema</h2><p>De media se publican unas <strong>${stats.media}</strong> convocatorias nuevas al día (${stats.dias < 30 ? `media de los últimos ${stats.dias} días con datos` : 'media de los últimos 30 días'}). En los últimos 30 días hemos registrado <strong>${stats.mes}</strong> y ahora mismo hay <strong>${stats.abiertas}</strong> abiertas. La web oficial es difícil de usar, los textos son largos y los plazos corren. Es fácil enterarse tarde.</p></section>
<section><h2>Cómo funciona</h2><ol class="steps"><li><strong>Cuéntanos tu perfil.</strong> Comunidad, tipo de entidad y una frase sobre tu actividad.</li><li><strong>Vigilamos la BDNS cada día.</strong> La IA ordena las nuevas por relevancia para ti.</li><li><strong>Te avisamos por email.</strong> Un resumen claro de cada ayuda, con el plazo y el enlace oficial.</li></ol></section>
${ejemploEmail(ctx, stats.ejemplo)}
<section class="price"><h2>Precio</h2><p class="amount"><strong>4,99 €/mes</strong> IVA incluido · 7 días gratis · cancela cuando quieras</p>${boton}${ctx.portal ? `<p><a href="${esc(ctx.portal)}">Ya soy cliente: gestionar suscripción</a></p>` : ''}</section>
${telegram(ctx, 'Si prefieres algo gratuito, publicamos cada día las mejores convocatorias nuevas en nuestro canal.')}<section><h2>Preguntas frecuentes</h2>${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</section>`,
  });
}

export function legalPage(ctx, name, html) {
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1].replace(/<[^>]+>/g, '') ?? name;
  const p = html.match(/<p>([\s\S]*?)<\/p>/)?.[1].replace(/<[^>]+>/g, '') ?? h1;
  return layout(ctx, { title: `${h1} | Radar de Ayudas`, desc: cut(p, 155), path: `/${name}/`, crumbs: [[h1, `/${name}/`]], body: `<article class="legal">${html}</article>` });
}

export const notFoundPage = (ctx) => layout(ctx, { title: 'Página no encontrada | Radar de Ayudas', desc: 'La página que buscas no existe.', path: '/404.html', noindex: true, body: `<h1>Página no encontrada</h1><p>Prueba desde la <a href="/">portada</a> o mira las <a href="/#comunidades">ayudas por comunidad</a>.</p>` });
