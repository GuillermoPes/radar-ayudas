import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { normalize } from '../src/lib/bdns.mjs';

const rd = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));

for (const f of readdirSync(new URL('./fixtures/raw', import.meta.url))) {
  test(`normalize ${f} coincide con el fixture`, () => {
    const got = normalize(rd(`./fixtures/raw/${f}`), 'x');
    const want = rd(`./fixtures/conv/${f}`);
    for (const k of ['ia', 'iaIntentos', 'ingestadoEn']) delete want[k], delete got[k];
    for (const d of [...got.documentos, ...want.documentos]) delete d.url;
    // el fixture 944743 corta el slug a mitad de palabra ("-ayud-"); aquí se corta en límite de palabra
    const base = got.slug.slice(0, -got.id.length - 1);
    assert.ok(want.slug.startsWith(base) && got.slug.endsWith(`-${got.id}`) && base.length <= 80);
    delete got.slug, delete want.slug;
    assert.deepEqual(got, want);
  });
}
