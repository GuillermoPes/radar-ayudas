// Ingesta diaria: baja las convocatorias nuevas de la BDNS a data/conv.
import { load, save, loadState, saveState, today } from './lib/data.mjs';
import { listLatest, getDetail, normalize } from './lib/bdns.mjs';

const days = Number(process.env.BACKFILL_DAYS) || 3;
const corte = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
const t0 = new Date().toISOString();
let nuevas = 0, errores = 0;

try {
  // ponytail: las páginas van por fecha desc; paramos en la primera página con fechas < corte.
  for (let page = 0; ; page++) {
    const { content = [], last } = await listLatest(page);
    for (const item of content) {
      if (item.fechaRecepcion < corte) continue;
      const id = String(item.numeroConvocatoria);
      if (load(id)) continue;
      try {
        save(normalize(await getDetail(id), new Date().toISOString()));
        nuevas++;
      } catch (e) {
        errores++;
        console.error(`ingest: fallo ${id}: ${e.message}`);
      }
    }
    if (last || !content.length || content.at(-1).fechaRecepcion < corte) break;
  }
} catch (e) {
  console.error(`ingest: la API falla: ${e.message}`);
  process.exit(1);
}
saveState({ ...loadState(), lastIngest: t0 });
console.log(`ingest: ${nuevas} nuevas, ${errores} errores (desde ${corte}, hoy ${today()})`);
