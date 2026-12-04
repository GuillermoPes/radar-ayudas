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

test('sin PAYMENT_LINK_URL el botón está deshabilitado; los enlaces /test_ se tratan como vacíos', () => {
  assert.match(rd('alertas/index.html'), /<button class="btn lg" disabled>Muy pronto<\/button>/);
  const out2 = join(tmp, 'dist2');
  run(out2, { PAYMENT_LINK_URL: 'https://buy.stripe.com/test_x', PORTAL_URL: 'https://billing.stripe.com/p/login/test_y' });
  const h = readFileSync(join(out2, 'alertas/index.html'), 'utf8');
  assert.ok(!h.includes('test_') && h.includes('disabled'));
});

const OWNER = { OWNER_NAME: 'Ana Pérez', OWNER_NIF: '12345678Z', OWNER_EMAIL: 'ana@example.com' };
test('si se vende, el build exige OWNER_*; con ellos pone el enlace', () => {
  const live = { PAYMENT_LINK_URL: 'https://buy.stripe.com/live_x' };
  assert.throws(() => run(join(tmp, 'd3'), live), (e) => /OWNER_EMAIL/.test(String(e.stderr)));
  const out4 = join(tmp, 'd4');
  run(out4, { ...live, ...OWNER, TELEGRAM_CHANNEL_URL: 'https://t.me/x' });
  const h = readFileSync(join(out4, 'alertas/index.html'), 'utf8');
  assert.match(h, /href="https:\/\/buy\.stripe\.com\/live_x"/);
  assert.match(h, /Probar 7 días gratis · después 4,99 €\/mes/);
  assert.match(h, /https:\/\/t\.me\/x/);
  assert.match(readFileSync(join(out4, 'aviso-legal/index.html'), 'utf8'), /mailto:ana@example\.com/);
});

test('sin OWNER_EMAIL no hay enlace mailto en las páginas legales', () => {
  for (const p of ['aviso-legal', 'privacidad', 'condiciones', 'cookies', 'sobre']) assert.ok(!rd(`${p}/index.html`).includes('mailto:'), p);
});

test('portada sin /para/otros/ y alertas con ejemplo real', () => {
  assert.ok(!rd('index.html').includes('/para/otros/'));
  assert.match(rd('alertas/index.html'), /Ejemplo con una convocatoria real/);
});

test('títulos <= 60 caracteres, GSC solo en portada y CSS < 25 KB', () => {
  const out5 = join(tmp, 'd5');
  run(out5, { GSC_VERIFICATION: 'abc123' });
  const rd5 = (p) => readFileSync(join(out5, p), 'utf8');
  assert.match(rd5('index.html'), /<meta name="google-site-verification" content="abc123">/);
  assert.ok(!rd5('alertas/index.html').includes('google-site-verification'));
  for (const p of ['index.html', 'alertas/index.html', `convocatoria/${conv.slug}/index.html`, 'ayudas/extremadura/index.html']) {
    const t = rd5(p).match(/<title>(.*?)<\/title>/)[1].replace(/&[a-z#0-9]+;/g, 'x');
    assert.ok(t.length <= 60, `${p}: ${t.length}`);
  }
  assert.ok(readFileSync(join(out5, 'assets/style.css')).length < 25000);
});
