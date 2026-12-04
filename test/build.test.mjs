import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tmp = mkdtempSync(join(tmpdir(), 'radar-'));
const data = join(tmp, 'data');
cpSync('test/fixtures', data, { recursive: true });
// Inyecta HTML en un título para comprobar esc().
const f = join(data, 'conv', readdirSync(join(data, 'conv'))[0]);
const conv = JSON.parse(readFileSync(f, 'utf8'));
conv.titulo = 'Ayuda <script>alert(1)</script> & más';
writeFileSync(f, JSON.stringify(conv));

const run = (out, extra = {}) => execFileSync(process.execPath, ['src/build.mjs'], {
  env: { ...process.env, DATA_DIR: data, OUT_DIR: out, PAYMENT_LINK_URL: '', INDEXNOW_KEY: '', ...extra }, stdio: 'pipe',
});
const out = join(tmp, 'dist');
run(out);
const rd = (p) => readFileSync(join(out, p), 'utf8');

test('genera portada, detalle, alertas, sitemap y RSS', () => {
  for (const p of ['index.html', 'alertas/index.html', 'sitemap.xml', 'rss/todas.xml', 'robots.txt', '404.html', 'aviso-legal/index.html']) assert.ok(existsSync(join(out, p)), p);
  const slug = conv.slug;
  assert.ok(existsSync(join(out, 'convocatoria', slug, 'index.html')));
  assert.match(rd('sitemap.xml'), new RegExp(`/convocatoria/${slug}/`));
  assert.match(rd('rss/todas.xml'), /<item>/);
});

test('esc() neutraliza el HTML de los datos', () => {
  const html = rd(`convocatoria/${conv.slug}/index.html`) + rd('index.html') + rd('rss/todas.xml');
  assert.ok(!html.includes('<script>alert(1)'));
  assert.ok(html.includes('&lt;script&gt;alert(1)'));
});

test('sin PAYMENT_LINK_URL el botón está deshabilitado', () => {
  assert.match(rd('alertas/index.html'), /<button class="btn big" disabled>Muy pronto<\/button>/);
  const out2 = join(tmp, 'dist2');
  run(out2, { PAYMENT_LINK_URL: 'https://buy.stripe.com/test_x' });
  const h = readFileSync(join(out2, 'alertas/index.html'), 'utf8');
  assert.match(h, /href="https:\/\/buy\.stripe\.com\/test_x"/);
  assert.ok(!h.includes('disabled'));
});
