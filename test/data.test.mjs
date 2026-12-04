import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  slugify, ccaaDeRegiones, beneficiariosDeTextos, estaAbierta, loadAll, load, save,
} from '../src/lib/data.mjs';

test('slugify quita tildes y deja kebab-case', () => {
  assert.equal(slugify('Región de Murcia — Ñandú 2026!'), 'region-de-murcia-nandu-2026');
});

test('ccaaDeRegiones mapea NUTS a CCAA y ámbito estatal', () => {
  assert.deepEqual(ccaaDeRegiones(['ES62 - REGION DE MURCIA'], 'AUTONOMICA'), ['region-de-murcia']);
  assert.deepEqual(ccaaDeRegiones(['ES618 - SEVILLA'], 'AUTONOMICA'), ['andalucia']);
  assert.deepEqual(ccaaDeRegiones(['ES - ESPAÑA'], 'LOCAL'), ['estatal']);
  assert.deepEqual(ccaaDeRegiones(['ES41 - LEON', 'ES418 - LEON'], 'LOCAL'), ['castilla-y-leon']);
  assert.deepEqual(ccaaDeRegiones(['XXXX - TODO EL MUNDO'], 'OTROS'), []);
  assert.deepEqual(ccaaDeRegiones(['ES - ESPAÑA'], 'ESTADO'), ['estatal']);
  assert.deepEqual(ccaaDeRegiones([], 'ESTADO'), ['estatal']);
});

test('beneficiariosDeTextos compara sin tildes y cae en otros', () => {
  assert.deepEqual(
    beneficiariosDeTextos(['PYME Y PERSONAS FÍSICAS QUE DESARROLLAN ACTIVIDAD ECONÓMICA']),
    ['autonomos-pymes'],
  );
  assert.deepEqual(
    beneficiariosDeTextos(['PERSONAS JURÍDICAS QUE NO DESARROLLAN ACTIVIDAD ECONÓMICA']),
    ['entidades-sin-animo-de-lucro'],
  );
  assert.deepEqual(beneficiariosDeTextos(['ALGO RARO']), ['otros']);
});

test('estaAbierta usa la fecha límite y, si no hay, el campo abierto', () => {
  const base = { fechaPublicacion: '2026-12-01', abierto: null, ia: null };
  assert.equal(estaAbierta({ ...base, finSolicitud: '2026-12-22' }, '2026-12-04'), true);
  assert.equal(estaAbierta({ ...base, finSolicitud: '2026-12-22' }, '2026-12-23'), false);
  assert.equal(estaAbierta({ ...base, abierto: true }, '2026-12-04'), true);
  assert.equal(estaAbierta({ ...base, abierto: false }, '2026-12-04'), false);
  assert.equal(estaAbierta({ ...base, finSolicitud: null, fechaPublicacion: '2026-10-01' }, '2026-12-04'), false);
});

test('loadAll y load leen DATA_DIR=test/fixtures', () => {
  process.env.DATA_DIR = 'test/fixtures';
  const all = loadAll();
  assert.equal(all.length, 4);
  for (let i = 1; i < all.length; i++) {
    assert.ok(all[i - 1].fechaPublicacion >= all[i].fechaPublicacion);
  }
  assert.equal(load('944743').ccaa[0], 'estatal');
  assert.equal(load('no-existe'), null);
});

test('save crea la carpeta y escribe el JSON', () => {
  process.env.DATA_DIR = 'test/fixtures';
  const conv = structuredClone(load('944743'));
  process.env.DATA_DIR = join(mkdtempSync(join(tmpdir(), 'radar-data-')), 'nuevo');
  save(conv);
  assert.equal(load('944743').slug, conv.slug);
});
