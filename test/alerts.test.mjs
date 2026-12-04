import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DATA_DIR = 'test/fixtures';
const { candidatas, desdeDe, esc, main, parseProfile, rank, rankFallback, renderEmail } = await import('../src/alerts.mjs');
const { loadAll } = await import('../src/lib/data.mjs');

test('perfil desde custom_fields (valores sin guiones -> slugs)', () => {
  const session = { custom_fields: [
    { key: 'ccaa', dropdown: { value: 'regiondemurcia' } },
    { key: 'tipo', dropdown: { value: 'entidadessinanimodelucro' } },
    { key: 'actividad', text: { value: ' peluquería ' } },
  ] };
  assert.deepEqual(parseProfile(session, { metadata: { ccaa: 'galicia' } }),
    { ccaa: 'region-de-murcia', tipo: 'entidades-sin-animo-de-lucro', actividad: 'peluquería' });
});

test('perfil desde metadata si no hay session, y "todas"', () => {
  assert.deepEqual(parseProfile(undefined, { metadata: { ccaa: 'todas', tipo: 'autonomos-pymes', actividad: 'taller' } }),
    { ccaa: 'todas', tipo: 'autonomos-pymes', actividad: 'taller' });
});

test('candidatas: ccaa o estatal, y beneficiario', () => {
  const convs = loadAll();
  const ids = (p) => candidatas(p, convs, () => true).map((c) => c.id).sort();
  assert.deepEqual(ids({ ccaa: 'andalucia', tipo: 'autonomos-pymes' }), ['944743', '945973']);
  assert.deepEqual(ids({ ccaa: 'extremadura', tipo: 'particulares' }), ['944536', '944544']);
  assert.equal(ids({ ccaa: 'todas', tipo: 'autonomos-pymes' }).length, 3);
});

test('fallback: exige 2 coincidencias significativas, máx. 70 y sin stopwords ampliadas', () => {
  const cands = [
    { id: '1', titulo: 'Ayudas a la peluquería y estética de barrio', sectores: [] },
    { id: '2', titulo: 'Premios de fotografía', sectores: [], ia: { tags: ['cultura'] } },
  ];
  const [a, b] = rankFallback('Peluqueria de barrio', cands);
  assert.ok(a.relevancia >= 60 && a.relevancia <= 70);
  assert.equal(b.relevancia, 0);
  assert.equal(rankFallback('peluquería', [cands[0]])[0].relevancia, 0); // 1 sola coincidencia no basta
  assert.equal(rankFallback('servicios empresas general', [{ id: '3', titulo: 'Servicios para empresas en general', sectores: [] }])[0].relevancia, 0);
});

test('rank usa el fallback si la IA falla y respeta la IA si funciona', async () => {
  const cands = [{ id: '1', titulo: 'Ayudas peluquería', sectores: [] }, { id: '2', titulo: 'Otra', sectores: [] }];
  const perfil = { ccaa: 'todas', tipo: 'otros', actividad: 'peluquería' };
  const caida = await rank(perfil, cands, async () => { throw new Error('x'); });
  assert.equal(caida[0].id, '1');
  const mock = await rank(perfil, cands, async () => [{ id: '2', relevancia: 90, motivo: 'm' }]);
  assert.deepEqual(mock.map((r) => r.id), ['2', '1']);
});

test('escape del HTML en el email', () => {
  assert.equal(esc('<b>"a" & \'b\'</b>'), '&lt;b&gt;&quot;a&quot; &amp; &#39;b&#39;&lt;/b&gt;');
  const conv = { id: '1', slug: 's', titulo: '<script>alert(1)</script>', organo: 'A & B', sectores: [], ia: { resumen: '<img src=x>' } };
  const { html } = renderEmail({ titulo: 't', intro: 'i', items: [{ conv, motivo: '<i>m</i>' }] });
  assert.ok(!html.includes('<script>') && !html.includes('<img') && !html.includes('<i>m'));
  assert.ok(html.includes('&lt;script&gt;'));
});

test('email: plazo oficial por delante, sin IA "Resumen aún no disponible" y pie del titular', () => {
  process.env.OWNER_NAME = 'Ana Pérez'; process.env.OWNER_EMAIL = 'ana@example.com';
  const base = { id: '1', slug: 's', titulo: 'T', organo: 'O', sectores: [] };
  const { html } = renderEmail({ titulo: 't', intro: 'i', items: [
    { conv: { ...base, finSolicitud: '2026-12-31', ia: { resumen: 'r', plazo: '10 días' } } },
    { conv: { ...base, id: '2', beneficiariosTexto: ['PYME'] } },
  ] });
  delete process.env.OWNER_NAME; delete process.env.OWNER_EMAIL;
  assert.match(html, /Plazo oficial[\s\S]*hasta 31\/12\/2026 · 10 días/);
  assert.match(html, /Resumen aún no disponible/);
  assert.ok(!html.includes('PYME') && html.includes('Ana Pérez') && html.includes('ana@example.com'));
});

// Stripe falso: una suscripción con bienvenida enviada, creada el 1-dic.
const fakeApi = () => {
  const posts = [];
  const sub = { id: 'sub_1', status: 'active', created: Date.parse('2026-12-01T00:00:00Z') / 1000, customer: { email: 'delivered@resend.dev' }, metadata: { app: 'radarayudas', welcome_sent: '2026-12-01' } };
  return { posts, sub, api: {
    listAll: async () => [sub],
    stripe: async (m, path, p) => { if (m === 'POST') posts.push({ path, ...p }); return { data: [{ custom_fields: [{ key: 'ccaa', dropdown: { value: 'todas' } }, { key: 'tipo', dropdown: { value: 'autonomospymes' } }, { key: 'actividad', text: { value: 'arte' } }] }] }; },
  } };
};
const gen = async () => [{ id: '944743', relevancia: 90, motivo: 'm' }, { id: '945973', relevancia: 90, motivo: 'm' }];

test('estado por suscriptor: last_alert_at no avanza si el envío falla y avanza si funciona', async () => {
  process.env.PORTAL_URL = 'https://billing.example.com/p/login/live_x';
  const a = fakeApi();
  assert.equal(desdeDe(a.sub), '2026-12-01T00:00:00.000Z');
  await main({ welcome: false, gen, sender: async () => { throw new Error('resend caído'); }, api: a.api });
  assert.equal(a.posts.length, 0);
  const enviados = [];
  const b = fakeApi();
  await main({ welcome: false, gen, sender: async (m) => { enviados.push(m); }, api: b.api });
  assert.equal(enviados.length, 1);
  assert.equal(b.posts.length, 1);
  assert.match(b.posts[0].metadata.last_alert_at, /^\d{4}-\d\d-\d\dT/);
  // con last_alert_at posterior a todo lo ingerido, no hay candidatas
  const c = fakeApi(); c.sub.metadata.last_alert_at = '2026-12-05T00:00:00.000Z';
  const otros = [];
  await main({ welcome: false, gen, sender: async (m) => { otros.push(m); }, api: c.api });
  assert.ok(otros.every((m) => /Resumen semanal/.test(m.subject)));
});

test('bienvenida: reserva welcome_sent y last_alert_at antes de enviar y los libera si falla', async () => {
  const a = fakeApi(); delete a.sub.metadata.welcome_sent;
  await main({ welcome: true, gen, sender: async () => { throw new Error('x'); }, api: a.api });
  assert.equal(a.posts.length, 2);
  assert.ok(a.posts[0].metadata.welcome_sent && a.posts[0].metadata.last_alert_at);
  assert.equal(a.posts[1].metadata.welcome_sent, '');
});

test('sin PORTAL_URL no se envía nada (salvo DRY_RUN)', async () => {
  delete process.env.PORTAL_URL;
  const a = fakeApi(); let n = 0;
  await main({ welcome: false, gen, sender: async () => { n++; }, api: a.api });
  assert.equal(n, 0);
});
