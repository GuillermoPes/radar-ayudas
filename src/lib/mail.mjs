// Envío por Resend (REST). ponytail: el free tier son 100 emails/día; mejorar el plan con más de 80 suscriptores.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

let n = 0;

export const mask = (e) => String(e).replace(/^(.).*@/, '$1***@');

export async function send({ to, subject, html, text, headers }) {
  const dest = process.env.ALERTS_TEST_TO || to;
  if (process.env.DRY_RUN === '1') {
    const dir = join(process.cwd(), 'out', 'emails');
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}-${++n}.html`);
    writeFileSync(file, html, 'utf8');
    console.log(`[dry-run] ${mask(dest)} · ${subject} · ${file}`);
    return { id: 'dry-run' };
  }
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error('Falta RESEND_API_KEY');
  if (!process.env.MAIL_FROM) throw new Error('Falta MAIL_FROM');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST', signal: AbortSignal.timeout(30000),
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.MAIL_FROM,
      to: [dest], subject, html, text, headers,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Resend ${res.status}: ${json.message || json.name || 'error'}`);
  console.log(`Enviado a ${mask(dest)} · ${subject} · id ${json.id}`);
  return json;
}
