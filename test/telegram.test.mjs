import { test } from 'node:test';
import assert from 'node:assert/strict';
import { elegir, formato } from '../src/telegram.mjs';

const hoy = '2026-12-04';
const c = (id, o = {}) => ({ id, slug: `s-${id}`, titulo: `Ayuda ${id} <b>`, organo: 'ORGANO', ccaa: ['galicia'], beneficiarios: ['otros'], presupuesto: 1000, finSolicitud: '2026-12-30', ingestadoEn: '2026-12-04T05:00:00Z', ia: null, ...o });

test('elegir: abiertas, desde el último envío; ia, autónomos y presupuesto, máx. 6', () => {
  const convs = [
    c('1'), c('2', { ia: { cuantia: 'x' } }), c('3', { beneficiarios: ['autonomos-pymes'], presupuesto: 5 }), c('4', { presupuesto: 9e6 }),
    c('5', { finSolicitud: '2026-12-01' }), c('6', { ingestadoEn: '2026-12-01T00:00:00Z' }), c('7'), c('8'), c('9'),
  ];
  const r = elegir(convs, '2026-12-03T00:00:00Z', hoy);
  assert.equal(r.length, 6);
  assert.deepEqual(r.slice(0, 3).map((x) => x.id), ['2', '3', '4']);
  assert.ok(!r.some((x) => ['5', '6'].includes(x.id)));
});

test('formato: HTML escapado, enlace, pie y menos de 4096 caracteres', () => {
  const items = Array.from({ length: 6 }, (_, i) => c(String(i), { titulo: 'X'.repeat(500), ia: { cuantia: 'Y'.repeat(500), plazo: 'No especificado' } }));
  const t = formato(items, 'https://x.test', hoy);
  assert.ok(t.length < 4096);
  assert.match(t, /🔔 Alertas personalizadas en tu email: https:\/\/x\.test\/alertas\/$/);
  assert.match(formato([c('1')], 'https://x.test', hoy), /<b>Ayuda 1 &lt;b&gt;<\/b>\nOrgano · Galicia\n💰 1000 € · ⏳ hasta 30\/12\/2026\n<a href="https:\/\/x\.test\/convocatoria\/s-1\/">/);
});
