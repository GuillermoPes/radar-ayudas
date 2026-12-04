// Interruptor de cobro: node --env-file=.env src/go-live.mjs
// Requiere STRIPE_SECRET_KEY=sk_live_... en .env. Crea producto/precio/link/portal LIVE,
// sube los secrets a GitHub (por stdin) y relanza el workflow diario.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const REPO = 'GuillermoPes/radar-ayudas';
// Los datos del titular son obligatorios para vender: se comprueban antes de tocar nada.
const owner = ['OWNER_NAME', 'OWNER_NIF', 'OWNER_EMAIL'].filter((k) => !process.env[k]);
if (owner.length) {
  console.error(`Faltan en .env: ${owner.join(', ')}. Son obligatorios para las páginas legales antes de cobrar.`);
  process.exit(1);
}
if (!process.env.STRIPE_SECRET_KEY?.startsWith('sk_live_')) {
  console.error(`STRIPE_SECRET_KEY en .env no empieza por sk_live_.
1. Activa tu cuenta en dashboard.stripe.com (datos de negocio y cuenta bancaria).
2. Desarrolladores > Claves de API (modo real, no test) > copia la "Clave secreta" (sk_live_...).
3. Pegala en .env como STRIPE_SECRET_KEY=sk_live_... y vuelve a ejecutar: npm run go-live`);
  process.exit(1);
}
// setup-stripe lee .env y escribe PAYMENT_LINK_URL y PORTAL_URL (live)
execFileSync(process.execPath, ['--env-file=.env', 'src/setup-stripe.mjs'], { stdio: 'inherit' });
const env = parseEnv(readFileSync('.env', 'utf8'));
for (const k of ['STRIPE_SECRET_KEY', 'PAYMENT_LINK_URL', 'PORTAL_URL', 'OWNER_NAME', 'OWNER_NIF', 'OWNER_EMAIL']) {
  if (!env[k]) { console.error(`Falta ${k} en .env`); process.exit(1); }
  execFileSync('gh', ['secret', 'set', k, '--repo', REPO], { input: env[k], stdio: ['pipe', 'ignore', 'inherit'] });
  console.log('secret subido:', k);
}
execFileSync('gh', ['workflow', 'run', 'daily.yml', '--repo', REPO], { stdio: 'inherit' });
console.log('Listo: la web se reconstruye con el boton de pago activo.');
