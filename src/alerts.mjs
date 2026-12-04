// Alertas por email. `--welcome` (cada hora): ayudas abiertas para suscripciones nuevas. Sin flag (diario): novedades.
import { pathToFileURL } from 'node:url';
import { BENEFICIARIOS, CCAA, estaAbierta, fechaLimite, loadAll, tipoOracion, today } from './lib/data.mjs';
import { mask, send } from './lib/mail.mjs';
import { listAll, stripe } from './lib/stripe.mjs';

const SITE = () => (process.env.SITE_URL || 'https://radarayudas.pages.dev').replace(/\/$/, '');
const MIN_REL = 60, MAX_MAIL = 15, LOTE = 60;

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Los valores de Stripe son slugs sin guiones: se vuelven a convertir a slug.
const aSlug = (v, lista, defecto) => {
  const k = norm(v).replace(/[^a-z0-9]/g, '');
  return lista.find((x) => x.slug.replace(/-/g, '') === k)?.slug ?? defecto;
};

// Perfil desde los custom_fields de la checkout session o, si no hay, de subscription.metadata.
export function parseProfile(session, sub) {
  const raw = {};
  for (const f of session?.custom_fields ?? []) raw[f.key] = f.dropdown?.value ?? f.text?.value;
  const src = Object.keys(raw).length ? raw : (sub?.metadata ?? {});
  return {
    ccaa: src.ccaa === 'todas' ? 'todas' : aSlug(src.ccaa, CCAA, 'todas'),
    tipo: aSlug(src.tipo, BENEFICIARIOS, 'otros'),
    actividad: String(src.actividad ?? '').trim(),
  };
}

// Filtra por ccaa (la del perfil, 'estatal' o todas) y beneficiario (el del perfil u 'otros').
export function candidatas(perfil, convs, pred) {
  return convs.filter((c) => pred(c)
    && (perfil.ccaa === 'todas' || c.ccaa?.includes(perfil.ccaa) || c.ccaa?.includes('estatal'))
    && (c.beneficiarios?.includes(perfil.tipo) || c.beneficiarios?.includes('otros')));
}

const STOP = new Set(('de la el los las un una y o en a al del con por para que se su sus es lo como mas pero ya mi tu sin sobre entre '
  + 'servicios servicio actividad actividades empresa empresas otros otras general ayuda ayudas subvencion subvenciones convocatoria '
  + 'proyectos proyecto programa apoyo fomento gestion desarrollo').split(' '));
const palabras = (s) => new Set(norm(s).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w)));

// Fallback sin IA: exige al menos 2 palabras significativas en común y nunca pasa de 70. ponytail: sin stemming.
export function rankFallback(actividad, cands) {
  const q = palabras(actividad);
  return cands.map((c) => {
    const txt = palabras([c.titulo, ...(c.ia?.tags ?? []), ...(c.sectores ?? []).map((s) => s.nombre)].join(' '));
    const hits = [...q].filter((w) => txt.has(w));
    return { id: c.id, relevancia: hits.length >= 2 ? Math.min(70, 40 + 10 * hits.length) : 0, motivo: hits.length >= 2 ? `Coincide con: ${hits.join(', ')}` : '' };
  });
}

const SCHEMA = {
  type: 'ARRAY',
  items: { type: 'OBJECT', properties: { id: { type: 'STRING' }, relevancia: { type: 'INTEGER' }, motivo: { type: 'STRING' } }, required: ['id', 'relevancia', 'motivo'] },
};

export async function rank(perfil, cands, gen) {
  const out = [];
  for (let i = 0; i < cands.length; i += LOTE) {
    const lote = cands.slice(i, i + LOTE);
    try {
      const lista = lote.map((c) => ({
        id: c.id, titulo: c.titulo, organo: c.organo,
        ...(c.ia ? { resumen: c.ia.resumen, paraQuien: c.ia.paraQuien, tags: c.ia.tags }
          : { beneficiarios: c.beneficiariosTexto, sectores: (c.sectores ?? []).map((s) => s.nombre) }),
      }));
      const prompt = `Eres un asistente que filtra ayudas y subvenciones españolas para un suscriptor.
Actividad del suscriptor: "${perfil.actividad || 'no indicada'}".
Perfil: comunidad autónoma "${perfil.ccaa}", tipo "${perfil.tipo}".
Para cada convocatoria devuelve su id, una relevancia de 0 a 100 (100 = encaja claramente con la actividad y el perfil; 0 = nada que ver) y un motivo de 15 palabras como máximo, en español, que explique por qué le encaja.
Sé estricto: no des más de 60 si no hay una relación clara con la actividad. Convocatorias:
${JSON.stringify(lista)}`;
      const res = await gen({ prompt, schema: SCHEMA });
      if (!Array.isArray(res)) throw new Error('respuesta no es una lista');
      const ids = new Set(lote.map((c) => c.id));
      const dados = new Map(res.filter((r) => ids.has(String(r.id))).map((r) => [String(r.id), r]));
      out.push(...lote.map((c) => ({ id: c.id, relevancia: Number(dados.get(c.id)?.relevancia) || 0, motivo: String(dados.get(c.id)?.motivo ?? '') })));
    } catch (e) {
      console.warn(`IA no disponible (${e.message}); uso palabras clave`);
      out.push(...rankFallback(perfil.actividad, lote));
    }
  }
  return out.sort((a, b) => b.relevancia - a.relevancia);
}

const eur = (n) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
const fecha = (d) => d.split('-').reverse().join('/');

function datos(c) {
  const lim = fechaLimite(c);
  const iaPlazo = c.ia?.plazo && c.ia.plazo !== 'No especificado' ? c.ia.plazo : '';
  return {
    url: `${SITE()}/convocatoria/${c.slug}/`,
    resumen: c.ia?.resumen || 'Resumen aún no disponible',
    // Si hay fecha OFICIAL, va por delante del texto de la IA.
    plazoLabel: c.finSolicitud ? 'Plazo oficial' : 'Plazo',
    plazo: c.finSolicitud
      ? `hasta ${fecha(c.finSolicitud)}${iaPlazo ? ` · ${iaPlazo}` : ''}`
      : iaPlazo || (lim ? `hasta el ${fecha(lim)}` : tipoOracion(c.textoFin) || 'No especificado'),
    cuantia: c.ia?.cuantia && c.ia.cuantia !== 'No especificado' ? c.ia.cuantia : c.presupuesto != null ? eur(c.presupuesto) : 'No especificado',
  };
}

// Devuelve { html, text } con estilos inline. items = [{conv, motivo}]
export function renderEmail({ titulo, intro, items }) {
  const portal = process.env.PORTAL_URL || '';
  const aviso = 'Resúmenes generados con IA: comprueba siempre las bases oficiales.';
  const origen = 'Origen de los datos: Ministerio de Hacienda (BDNS)';
  const gestion = 'Gestiona o cancela tu suscripción';
  const titular = [process.env.OWNER_NAME, process.env.OWNER_EMAIL].filter(Boolean).join(' · ');
  const bloques = items.map(({ conv: c, motivo }) => ({ c, motivo, d: datos(c) }));
  const F = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
  const fila = (k, v) => `<tr><td style="${F}font-size:12px;line-height:18px;color:#64748b;padding:2px 12px 2px 0;white-space:nowrap;" valign="top">${k}</td><td style="${F}font-size:13px;line-height:18px;color:#0f172a;font-weight:600;padding:2px 0;" valign="top">${esc(v)}</td></tr>`;
  const tarjeta = ({ c, motivo, d }) => `<tr><td style="padding:0 0 12px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;"><tr><td style="padding:18px 20px;">
<a href="${esc(d.url)}" style="${F}font-size:17px;line-height:24px;font-weight:700;color:#1e1b4b;text-decoration:none;">${esc(tipoOracion(c.titulo))}</a>
<div style="${F}font-size:13px;line-height:18px;color:#64748b;padding:4px 0 10px;">${esc(tipoOracion(c.organo))}</div>
${motivo ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="${F}background:#eef2ff;border-radius:8px;padding:8px 12px;font-size:13px;line-height:19px;color:#3730a3;"><strong>Por qué te encaja:</strong> ${esc(motivo)}</td></tr></table><div style="height:10px;line-height:10px;font-size:10px;">&nbsp;</div>` : ''}
<div style="${F}font-size:14px;line-height:21px;color:#334155;padding:0 0 12px;">${esc(d.resumen)}</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #e2e8f0;width:100%;"><tr><td style="padding-top:10px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0">${fila(d.plazoLabel, d.plazo)}${fila('Cuantía', d.cuantia)}</table></td></tr></table>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:14px;"><tr><td bgcolor="#4f46e5" style="border-radius:8px;background:#4f46e5;"><a href="${esc(d.url)}" style="${F}display:inline-block;padding:10px 18px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:8px;">Ver ficha completa &rarr;</a></td></tr></table>
</td></tr></table></td></tr>`;
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(titulo)}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f1f5f9;font-size:1px;line-height:1px;">${esc(intro)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f1f5f9;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
<tr><td bgcolor="#4f46e5" style="background:#4f46e5;background-image:linear-gradient(135deg,#4f46e5,#7c3aed);border-radius:12px 12px 0 0;padding:20px 24px;${F}font-size:18px;font-weight:800;color:#ffffff;letter-spacing:-0.2px;">&#9673;&nbsp; Radar de Ayudas</td></tr>
<tr><td style="background:#ffffff;border:1px solid #e2e8f0;border-top:0;border-radius:0 0 12px 12px;padding:24px;">
<h1 style="${F}font-size:22px;line-height:28px;margin:0 0 8px;color:#0f172a;">${esc(titulo)}</h1>
<p style="${F}font-size:15px;line-height:23px;margin:0;color:#475569;">${esc(intro)}</p></td></tr>
<tr><td style="height:16px;line-height:16px;font-size:16px;">&nbsp;</td></tr>
${bloques.map(tarjeta).join('')}
<tr><td style="${F}padding:12px 8px 0;font-size:12px;line-height:18px;color:#64748b;text-align:center;">${portal ? `<a href="${esc(portal)}" style="color:#4338ca;">${gestion}</a><br>` : ''}${esc(aviso)}<br>${esc(origen)}${titular ? `<br>Radar de Ayudas · ${esc(titular)}` : ''}</td></tr>
</table></td></tr></table></body></html>`;
  const text = [titulo, '', intro, '',
    ...bloques.flatMap(({ c, motivo, d }) => [tipoOracion(c.titulo), tipoOracion(c.organo), motivo && `Por qué te encaja: ${motivo}`, d.resumen, `${d.plazoLabel}: ${d.plazo}`, `Cuantía: ${d.cuantia}`, d.url, '']),
    portal && `${gestion}: ${portal}`, aviso, origen, titular && `Radar de Ayudas · ${titular}`].filter((x) => x || x === '').join('\n');
  return { html, text };
}

async function perfilDe(sub, api) {
  const { data } = await api.stripe('GET', '/v1/checkout/sessions', { subscription: sub.id, limit: 1 });
  return parseProfile(data[0], sub);
}

// Candidatas de un suscriptor: ingeridas después de su último aviso (o de su alta, lo que sea más tarde).
export const desdeDe = (sub) => [sub.metadata?.last_alert_at, new Date(sub.created * 1000).toISOString()].filter(Boolean).sort().at(-1);

export async function main({ welcome = process.argv.includes('--welcome'), gen, sender = send, api = { listAll, stripe } } = {}) {
  const inicio = new Date();
  const dry = process.env.DRY_RUN === '1';
  const hoy = today();
  if (!process.env.PORTAL_URL && !dry) { console.log('Sin PORTAL_URL: no envío nada (los emails deben llevar el enlace de gestión).'); return; }
  if (!gen) gen = (await import('./lib/gemini.mjs').then((m) => m.generateJSON).catch(() => null)) ?? (async () => { throw new Error('gemini.mjs no disponible'); });
  const convs = loadAll();
  const hace45 = new Date(Date.parse(hoy) - 45 * 864e5).toISOString().slice(0, 10);
  const hace7 = new Date(inicio - 7 * 864e5).toISOString();
  const semana = convs.filter((c) => c.ingestadoEn > hace7).length;
  const lunes = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Madrid', weekday: 'short' }).format(inicio) === 'Mon';

  // El diario salta las suscripciones sin bienvenida: esa ya cubre sus últimos 45 días y fija last_alert_at.
  const subs = (await api.listAll('/v1/subscriptions', { status: 'all', expand: ['data.customer'] }))
    .filter((s) => ['active', 'trialing'].includes(s.status) && s.metadata?.app === 'radarayudas' && (welcome ? !s.metadata.welcome_sent : s.metadata.welcome_sent));
  console.log(`${welcome ? 'Bienvenida' : 'Diario'}: ${subs.length} suscripciones`);

  let enviados = 0;
  for (const sub of subs) {
    const email = sub.customer?.email;
    const marca = inicio.toISOString();
    let reservada = false;
    try {
      if (!email) throw new Error('suscripción sin email');
      const desde = desdeDe(sub);
      const pred = welcome ? (c) => estaAbierta(c, hoy) && c.fechaPublicacion >= hace45 : (c) => c.ingestadoEn > desde && estaAbierta(c, hoy);
      const perfil = await perfilDe(sub, api);
      const cands = candidatas(perfil, convs, pred);
      const buenas = (await rank(perfil, cands, gen)).filter((r) => r.relevancia >= MIN_REL).slice(0, MAX_MAIL);
      const porId = new Map(cands.map((c) => [c.id, c]));
      const items = buenas.map((r) => ({ conv: porId.get(r.id), motivo: r.motivo }));
      const act = perfil.actividad || 'tu perfil';
      let msg;
      if (welcome) {
        msg = items.length
          ? { subject: `Tus primeras ayudas abiertas (${items.length})`, titulo: 'Ayudas abiertas que pueden encajar contigo', intro: `Hemos revisado las convocatorias abiertas de los últimos 45 días para «${act}». Estas son las que mejor encajan.` }
          : { subject: 'Bienvenido a Radar de Ayudas', titulo: 'Ya estás dentro', intro: `Ahora mismo no hay convocatorias abiertas que encajen claramente con «${act}». Te escribiremos en cuanto aparezcan nuevas.` };
        // Se reserva ANTES de enviar: así el diario no repite estas ayudas. Si el envío falla se libera welcome_sent.
        if (!dry) { await api.stripe('POST', `/v1/subscriptions/${sub.id}`, { metadata: { welcome_sent: hoy, last_alert_at: marca } }); reservada = true; }
      } else if (items.length) {
        msg = { subject: `${items.length} ayudas nuevas que pueden encajar contigo`, titulo: 'Nuevas ayudas para ti', intro: `Convocatorias nuevas que pueden encajar con «${act}».` };
      } else if (lunes) {
        msg = { subject: 'Resumen semanal de Radar de Ayudas', titulo: 'Resumen semanal', intro: `En los últimos 7 días se han registrado ${semana} convocatorias nuevas. Desde tu último aviso, ninguna encaja claramente con «${act}».` };
      }
      if (msg) {
        const { html, text } = renderEmail({ ...msg, items });
        await sender({ to: email, subject: msg.subject, html, text, headers: process.env.PORTAL_URL ? { 'List-Unsubscribe': `<${process.env.PORTAL_URL}>` } : undefined });
        enviados++;
      }
      // Solo tras un envío correcto (o tras evaluar sin nada que enviar) avanza last_alert_at.
      if (!welcome && !dry) await api.stripe('POST', `/v1/subscriptions/${sub.id}`, { metadata: { last_alert_at: marca } });
    } catch (e) {
      console.error(`Error con ${email ? mask(email) : sub.id}: ${e.message}`);
      if (reservada) await api.stripe('POST', `/v1/subscriptions/${sub.id}`, { metadata: { welcome_sent: '' } }).catch(() => {}); // best effort
    }
  }
  console.log(`Emails enviados: ${enviados}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
