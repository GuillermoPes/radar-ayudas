// Publica en el canal de Telegram (1 vez al día) las mejores convocatorias nuevas. Sin token o sin canal: no hace nada.
import { pathToFileURL } from 'node:url';
import { estaAbierta, fechaLimite, loadAll, loadState, saveState, tipoOracion, today, CCAA } from './lib/data.mjs';
import { esc } from './alerts.mjs';

const N = 6, LIMITE = 4096;
const cut = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…');
const eur = (n) => `${n.toLocaleString('es-ES', { maximumFractionDigits: 0 })} €`;
const fecha = (d) => d.split('-').reverse().join('/');

// Abiertas e ingeridas desde el último envío; primero con resumen IA, luego autónomos/pymes, luego mayor presupuesto.
export function elegir(convs, desde = '', hoy = today()) {
  const score = (c) => [c.ia ? 1 : 0, c.beneficiarios?.includes('autonomos-pymes') ? 1 : 0, c.presupuesto ?? 0];
  return convs.filter((c) => c.ingestadoEn > desde && estaAbierta(c, hoy))
    .sort((a, b) => { const x = score(a), y = score(b); return (y[0] - x[0]) || (y[1] - x[1]) || (y[2] - x[2]); })
    .slice(0, N);
}

const util = (v) => (v && v !== 'No especificado' ? v : '');

export function formato(items, site, hoy = today()) {
  const bloque = (c) => {
    const cc = CCAA.find((x) => x.slug === c.ccaa?.[0])?.nombre;
    const lim = fechaLimite(c);
    // El presupuesto oficial es corto y fiable; el texto de la IA, solo si es breve.
    const iaC = util(c.ia?.cuantia);
    const cuantia = c.presupuesto != null ? eur(c.presupuesto) : iaC && iaC.length <= 40 ? iaC : 'ver ficha';
    const plazo = c.finSolicitud ? `hasta ${fecha(c.finSolicitud)}` : util(c.ia?.plazo) || (lim ? `hasta ${fecha(lim)}` : util(tipoOracion(c.textoFin)) || 'plazo no especificado');
    return `<b>${esc(cut(tipoOracion(c.titulo), 90))}</b>\n${esc(cut(tipoOracion(c.organo), 60))}${cc ? ` · ${esc(cc)}` : ''}\n💰 ${esc(cut(cuantia, 50))} · ⏳ ${esc(cut(plazo, 50))}\n<a href="${esc(`${site}/convocatoria/${c.slug}/`)}">Ver ficha</a>`;
  };
  const cab = `<b>📡 Ayudas y subvenciones nuevas · ${fecha(hoy)}</b>`;
  const pie = `🔔 Alertas personalizadas en tu email: ${site}/alertas/`;
  const partes = items.map(bloque);
  const arma = () => [cab, ...partes, pie].join('\n\n');
  while (arma().length >= LIMITE - 100 && partes.length > 1) partes.pop();
  return arma();
}

export async function main({ fetchFn = fetch } = {}) {
  const token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHANNEL;
  if (!token || !chat) { console.log('telegram: sin TELEGRAM_BOT_TOKEN o TELEGRAM_CHANNEL, no hago nada'); return; }
  const hoy = today(), state = loadState();
  if (state.lastTelegram === hoy) { console.log('telegram: ya publicado hoy'); return; }
  const items = elegir(loadAll(), state.lastTelegramAt, hoy);
  if (!items.length) { console.log('telegram: nada nuevo que publicar'); return; }
  const site = (process.env.SITE_URL || 'https://radarayudas.pages.dev').replace(/\/$/, '');
  const text = formato(items, site, hoy);
  if (process.argv.includes('--dry')) { console.log(text); return; }
  const ahora = new Date().toISOString();
  const res = await fetchFn(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(30000),
    body: JSON.stringify({ chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.ok) throw new Error(`Telegram ${res.status}: ${j.description || 'error'}`);
  saveState({ ...loadState(), lastTelegram: hoy, lastTelegramAt: ahora });
  console.log(`telegram: enviado (message_id ${j.result?.message_id}, ${text.length} caracteres, ${items.length} ayudas)\n${text}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
