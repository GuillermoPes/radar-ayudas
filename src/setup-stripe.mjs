// Crea (idempotente) producto, precio, Payment Link y portal de facturación; escribe sus URLs en .env.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { BENEFICIARIOS, CCAA } from './lib/data.mjs';
import { listAll, stripe } from './lib/stripe.mjs';

const SITE = (process.env.SITE_URL || 'https://radarayudas.pages.dev').replace(/\/$/, '');
const APP = { app: 'radarayudas' };
const LOOKUP = 'radar_mensual_499';
const sinGuiones = (s) => s.replace(/-/g, '');

// Product + Price
let [price] = (await stripe('GET', '/v1/prices', { 'lookup_keys': [LOOKUP], active: true })).data;
if (!price) {
  let product = (await listAll('/v1/products', { active: true })).find((p) => p.metadata?.app === APP.app);
  product ??= await stripe('POST', '/v1/products', { name: 'Radar de Ayudas · Alertas personalizadas', metadata: APP });
  price = await stripe('POST', '/v1/prices', {
    product: product.id, currency: 'eur', unit_amount: 499, tax_behavior: 'inclusive',
    recurring: { interval: 'month' }, lookup_key: LOOKUP, metadata: APP,
  });
  console.log('Price creado', price.id);
}

// Payment Link
const opt = (label, value) => ({ label, value });
const dropdown = (key, label, options) => ({ key, label: { type: 'custom', custom: label }, type: 'dropdown', optional: false, dropdown: { options } });
const linkParams = (terms) => ({
  'line_items': [{ price: price.id, quantity: 1 }],
  subscription_data: { trial_period_days: 7, metadata: APP },
  metadata: APP,
  allow_promotion_codes: true,
  after_completion: { type: 'hosted_confirmation', hosted_confirmation: { custom_message: '¡Listo! En breve (normalmente en menos de una hora) recibirás por email las ayudas abiertas que encajan contigo. Mira también en spam.' } },
  custom_text: { submit: { message: 'Prueba 7 días gratis. Cancela cuando quieras desde el enlace de cada email.' } },
  ...(terms ? { consent_collection: { terms_of_service: 'required' } } : {}),
  custom_fields: [
    dropdown('ccaa', 'Tu comunidad autónoma', [
      ...CCAA.filter((c) => c.slug !== 'estatal').map((c) => opt(c.nombre, sinGuiones(c.slug))),
      opt('Toda España (todas las comunidades)', 'todas'),
    ]),
    dropdown('tipo', 'Eres…', BENEFICIARIOS.filter((b) => b.slug !== 'otros').map((b) => opt(b.nombre, sinGuiones(b.slug)))),
    { key: 'actividad', label: { type: 'custom', custom: '¿A qué te dedicas? (ej: peluquería)' }, type: 'text', optional: false, text: { maximum_length: 200 } },
  ],
});

let link = (await listAll('/v1/payment_links', { active: true })).find((l) => l.metadata?.app === APP.app);
if (!link) {
  try {
    link = await stripe('POST', '/v1/payment_links', linkParams(true));
  } catch (e) {
    if (!/terms of service/i.test(e.message)) throw e;
    console.warn('AVISO: sin consent_collection (falta la URL de términos en la cuenta de Stripe).');
    link = await stripe('POST', '/v1/payment_links', linkParams(false));
  }
  console.log('Payment Link creado', link.id);
} else {
  // Un link ya creado conserva su mensaje final antiguo: se actualiza.
  link = await stripe('POST', `/v1/payment_links/${link.id}`, { after_completion: linkParams(false).after_completion });
}

// Portal
const portalParams = {
  business_profile: { privacy_policy_url: `${SITE}/privacidad/`, terms_of_service_url: `${SITE}/condiciones/` },
  features: {
    subscription_cancel: { enabled: true, mode: 'at_period_end' },
    payment_method_update: { enabled: true },
    invoice_history: { enabled: true },
    customer_update: { enabled: true, allowed_updates: ['email'] },
  },
  login_page: { enabled: true },
};
let portal = (await listAll('/v1/billing_portal/configurations')).find((c) => c.metadata?.app === APP.app);
portal = portal
  ? await stripe('POST', `/v1/billing_portal/configurations/${portal.id}`, portalParams)
  : await stripe('POST', '/v1/billing_portal/configurations', { ...portalParams, metadata: APP });

// .env: sustituye la línea si existe, si no la añade.
function setEnv(vars) {
  let txt = existsSync('.env') ? readFileSync('.env', 'utf8') : '';
  for (const [k, v] of Object.entries(vars)) {
    const re = new RegExp(`^${k}=.*$`, 'm');
    txt = re.test(txt) ? txt.replace(re, `${k}=${v}`) : `${txt}${txt && !txt.endsWith('\n') ? '\n' : ''}${k}=${v}\n`;
  }
  writeFileSync('.env', txt, 'utf8');
}
setEnv({ PAYMENT_LINK_URL: link.url, PORTAL_URL: portal.login_page?.url ?? '' });
console.log(`PAYMENT_LINK_URL=${link.url}\nPORTAL_URL=${portal.login_page?.url}`);
