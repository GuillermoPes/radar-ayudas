import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esCastellano, generateJSON } from '../src/lib/gemini.mjs';

test('esCastellano detecta catalán y gallego', () => {
  assert.equal(esCastellano({ resumen: 'Ajuts per a entitats que desenvolupen projectes amb els seus socis.', paraQuien: 'Entitats sense ànim de lucre' }), false);
  assert.equal(esCastellano({ resumen: 'Axudas para as persoas que non teñen concello e tamén o necesitan.' }), false);
  assert.equal(esCastellano({ resumen: 'Ayudas para autónomos que contraten a personas desempleadas.', paraQuien: 'Autónomos y pymes', requisitos: ['Estar al corriente de pago'] }), true);
});

test('los errores 429/red son transitorios y los de contenido (400) no', async () => {
  process.env.GEMINI_API_KEY = 'k';
  const real = globalThis.fetch;
  try {
    globalThis.fetch = async () => { throw new TypeError('fetch failed'); };
    await assert.rejects(generateJSON({ prompt: 'p', schema: {} }), (e) => e.transient === true);
    globalThis.fetch = async () => new Response(JSON.stringify({ error: { message: 'bad' } }), { status: 400 });
    await assert.rejects(generateJSON({ prompt: 'p', schema: {} }), (e) => !e.transient);
    globalThis.fetch = async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'no json' }] } }] }));
    await assert.rejects(generateJSON({ prompt: 'p', schema: {} }), (e) => !e.transient);
  } finally { globalThis.fetch = real; }
});
