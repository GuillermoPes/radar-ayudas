// Cliente mínimo de Stripe por REST (sin SDK).
// Codifica objetos/arrays anidados como a[b][0][c]=v; omite null/undefined.
export function encode(params = {}, prefix = '', out = []) {
  for (const [k, v] of Object.entries(params)) {
    if (v == null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') encode(v, key, out);
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(v)}`);
  }
  return out;
}

export async function stripe(method, path, params = {}) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('Falta STRIPE_SECRET_KEY');
  const body = encode(params).join('&');
  const get = method === 'GET' || method === 'DELETE';
  const res = await fetch(`https://api.stripe.com${path}${get && body ? `?${body}` : ''}`, {
    method, signal: AbortSignal.timeout(30000),
    headers: { Authorization: `Bearer ${key}`, ...(get ? {} : { 'Content-Type': 'application/x-www-form-urlencoded' }) },
    body: get ? undefined : body,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Stripe ${method} ${path} ${res.status}: ${json.error?.message || 'error'}`);
  return json;
}

// Pagina con starting_after hasta agotar has_more.
export async function listAll(path, params = {}) {
  const all = [];
  let after;
  for (;;) {
    const page = await stripe('GET', path, { limit: 100, ...params, starting_after: after });
    all.push(...page.data);
    if (!page.has_more || !page.data.length) return all;
    after = page.data.at(-1).id;
  }
}
