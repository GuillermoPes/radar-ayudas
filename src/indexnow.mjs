// Envía a IndexNow las URLs preparadas por el build (out/indexnow.json). Sin clave, no hace nada.
import { existsSync, readFileSync } from 'node:fs';

if (!process.env.INDEXNOW_KEY || !existsSync('out/indexnow.json')) process.exit(0);
const { host, key, keyLocation, urlList } = JSON.parse(readFileSync('out/indexnow.json', 'utf8'));
const urls = [...new Set(urlList)].slice(0, 10000);
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST', signal: AbortSignal.timeout(30000),
  headers: { 'content-type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host, key, keyLocation, urlList: urls }),
});
console.log(`indexnow: ${urls.length} URLs -> HTTP ${res.status}`);
if (!res.ok && res.status !== 202) process.exit(1);
