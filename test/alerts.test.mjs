import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.DATA_DIR = 'test/fixtures';
const { candidatas, esc, parseProfile, rank, rankFallback, renderEmail } = await import('../src/alerts.mjs');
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

test('fallback por palabras clave sin tildes ni stopwords', () => {
  const cands = [
    { id: '1', titulo: 'Ayudas a la peluquería y estética', sectores: [] },
    { id: '2', titulo: 'Premios de fotografía', sectores: [], ia: { tags: ['cultura'] } },
  ];
  const [a, b] = rankFallback('Peluqueria de barrio', cands);
  assert.ok(a.relevancia >= 60);
  assert.equal(b.relevancia, 0);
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
