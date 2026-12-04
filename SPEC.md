# Radar de Ayudas — SPEC (contrato común para todos los agentes)

## Qué es
Web 100 % automática que publica cada día las nuevas convocatorias de ayudas y subvenciones de España
(fuente oficial BDNS), resumidas en lenguaje claro por IA, y vende **alertas personalizadas por email**
(4,99 €/mes, IVA incluido, 7 días gratis) a autónomos, pymes, asociaciones y gestorías.

Ingresos: suscripción Stripe (Payment Link). El tráfico viene del SEO: una página estática por convocatoria,
porque la web oficial es una SPA que Google apenas indexa. También se avisa a Bing por IndexNow,
y Bing alimenta ChatGPT search y Copilot.

Sin servidores: GitHub Actions (cron) → scripts Node → `dist/` estático → **Cloudflare Pages** (proyecto `radarayudas`).
No uses Netlify: el plan gratuito por créditos podría pausar otros sitios del usuario.
Stripe es la única "base de datos" de clientes. `data/` en git es la base de datos de convocatorias.

## Reglas para todos los agentes
- Node 22, ESM (`.mjs`), **cero dependencias npm** (usa `fetch`, `node:fs`, `node:test`, `node:crypto`).
- Funciona en Windows (desarrollo) y Ubuntu (CI). Rutas con `node:path`; nada de comandos de shell dentro del código.
- Ponytail: el código mínimo que funciona. Sin abstracciones especulativas. Un test `node:test` por lógica no trivial.
- **Privacidad**: nunca escribas emails, nombres ni datos de clientes en `data/`, logs ni commits.
  Para las pruebas de email usa `delivered@resend.dev`; en Stripe test, `test+radar@example.com`.
- Secretos solo por variables de entorno (en local, `.env`; en CI, secrets). Nunca en el código ni en git.
- Toca **solo los ficheros que tienes asignados**. Si necesitas cambiar un fichero de otro, dilo en tu informe.
- Textos para el usuario final en español de España, claros y sin promesas falsas: nunca garantizar que alguien obtenga una ayuda.

## Estructura y propietarios
```
package.json, .gitignore, .env.example     → AGENTE 0 (base)
src/lib/data.mjs                           → AGENTE 0 (taxonomía + store + helpers)
test/fixtures/conv/*.json, test/data.test.mjs → AGENTE 0
src/lib/bdns.mjs, src/ingest.mjs           → AGENTE A (ingesta)
src/lib/gemini.mjs, src/summarize.mjs      → AGENTE A (IA)
src/build.mjs, src/site/**                 → AGENTE B (web estática, SEO, RSS, sitemap, IndexNow)
content/*.html                             → AGENTE D (textos legales y estáticos)
src/lib/stripe.mjs, src/lib/mail.mjs       → AGENTE C (cobros y email)
src/alerts.mjs, src/setup-stripe.mjs       → AGENTE C
.github/workflows/*.yml, deploy            → AGENTE E (infra)
data/**                                    → generado por los scripts (se commitea)
dist/                                      → generado (gitignored)
```

## package.json (scripts fijos)
```json
{
  "name": "radar-ayudas", "private": true, "type": "module",
  "engines": { "node": ">=22.9" },
  "scripts": {
    "ingest": "node --env-file-if-exists=.env src/ingest.mjs",
    "summarize": "node --env-file-if-exists=.env src/summarize.mjs",
    "build": "node --env-file-if-exists=.env src/build.mjs",
    "alerts": "node --env-file-if-exists=.env src/alerts.mjs",
    "welcome": "node --env-file-if-exists=.env src/alerts.mjs --welcome",
    "setup:stripe": "node --env-file-if-exists=.env src/setup-stripe.mjs",
    "test": "node --test"
  }
}
```

## Variables de entorno
| Var | Uso | Quién |
|---|---|---|
| `SITE_URL` | URL pública sin barra final (por defecto `https://radarayudas.pages.dev`) | B, C |
| `DATA_DIR` | carpeta de datos (por defecto `data`; en los tests, `test/fixtures`) | todos |
| `BACKFILL_DAYS` | días hacia atrás que ingiere (por defecto 3) | A |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | IA (el modelo es opcional y tiene un valor por defecto en el código) | A, C |
| `STRIPE_SECRET_KEY` | sk_test_ ahora, sk_live_ cuando se active la cuenta | C |
| `PAYMENT_LINK_URL`, `PORTAL_URL` | salida de `setup:stripe`; si faltan, la web muestra "Muy pronto" en vez del botón | B, C |
| `RESEND_API_KEY`, `MAIL_FROM` | envío de email (por defecto `Radar de Ayudas <alertas@mail.auto-rpb-gps.com>`, dominio ya verificado en Resend) | C |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | despliegue en Cloudflare Pages (solo en CI y en infra) | E |
| `DRY_RUN=1` | alerts imprime los emails en vez de enviarlos | C |
| `ALERTS_TEST_TO` | si existe, todos los emails van a esta dirección | C |
| `OWNER_NAME`, `OWNER_NIF`, `OWNER_EMAIL` | datos del titular para las páginas legales (opcionales; si faltan, se muestra "—") | B, D |
| `INDEXNOW_KEY` | clave IndexNow (opcional) | B |

## Esquema de una convocatoria — `data/conv/<id>.json`
```jsonc
{
  "id": "946856",                     // numeroConvocatoria (string)
  "slug": "subvenciones-tercera-edad-2026-fuente-alamo-946856", // ascii, kebab, ≤ 80 caracteres + "-<id>"
  "titulo": "Convocatoria de concesión de subvenciones ...",
  "organo": "AYUNTAMIENTO DE FUENTE ÁLAMO DE MURCIA", // el nivel más específico no vacío (nivel3 > nivel2 > nivel1)
  "nivel": "LOCAL",                   // ESTADO | AUTONOMICA | LOCAL | OTROS
  "fechaPublicacion": "2026-12-03",   // fechaRecepcion (YYYY-MM-DD)
  "inicioSolicitud": null,            // YYYY-MM-DD | null
  "finSolicitud": null,               // YYYY-MM-DD | null (el que da la API)
  "textoInicio": null, "textoFin": "10 días naturales desde la publicación en el BORM",
  "abierto": true,                    // boolean | null (campo `abierto` de la API)
  "beneficiarios": ["entidades-sin-animo-de-lucro"],  // slugs de BENEFICIARIOS
  "beneficiariosTexto": ["PERSONAS JURÍDICAS QUE NO DESARROLLAN ACTIVIDAD ECONÓMICA"],
  "sectores": [{ "codigo": "T", "nombre": "OTROS SERVICIOS" }], // tal cual la API (es CNAE-2025: secciones A–V)
  "regiones": ["ES62 - REGION DE MURCIA"],
  "ccaa": ["region-de-murcia"],       // slugs de CCAA; ["estatal"] si es de ámbito estatal; [] si no se sabe
  "presupuesto": 5250,                // número en € | null
  "tipo": "Concurrencia competitiva - canónica",
  "instrumentos": ["SUBVENCIÓN Y ENTREGA DINERARIA SIN CONTRAPRESTACIÓN"],
  "urlBases": "https://...",          // | null
  "urlSede": "https://...",           // | null
  "urlOficial": "https://www.infosubvenciones.es/bdnstrans/GE/es/convocatorias/946856",
  "documentos": [{ "id": "123", "nombre": "extracto.pdf", "url": "https://..." }],
  "ingestadoEn": "2026-12-04T07:15:00.000Z",
  "ia": null,                         // o el objeto de abajo cuando ya está resumida
  "iaIntentos": 0
}
```
Objeto `ia`:
```jsonc
{
  "resumen": "2-3 frases claras: qué financia, a quién y cuánto.",
  "paraQuien": "Asociaciones de mayores de Fuente Álamo.",
  "cuantia": "5.250 € en total" ,      // o "No especificado"
  "plazo": "10 días naturales desde su publicación en el BORM", // o "No especificado"
  "finSolicitud": "2026-12-17",        // YYYY-MM-DD solo si se puede deducir con seguridad; si no, null
  "requisitos": ["...", "..."],        // como máximo 4
  "tags": ["asociaciones", "mayores"], // como máximo 6, en minúsculas
  "conPdf": true,
  "modelo": "gemini-...",
  "generadoEn": "2026-12-04T07:20:00.000Z"
}
```

## `src/lib/data.mjs` (contrato que importan A, B y C)
```js
export const CCAA          // [{ slug, nombre, nuts }] — 19 territorios + { slug:'estatal', nombre:'Ámbito estatal', nuts:'ES' }
export const BENEFICIARIOS // [{ slug, nombre, patron }]: autonomos-pymes, particulares,
                           //   entidades-sin-animo-de-lucro, grandes-empresas, otros (el patrón se compara en mayúsculas y sin tildes)
export function slugify(texto)            // ascii kebab-case, sin tildes
export function ccaaDeRegiones(regiones, nivel) // → slugs (NUTS ES11..ES70 → CCAA; "ES" o nivel ESTADO → 'estatal')
export function beneficiariosDeTextos(textos)   // → slugs
export function loadAll()                 // → Convocatoria[] (DATA_DIR/conv/*.json), ordenadas por fechaPublicacion desc y luego id desc
export function load(id)                  // → Convocatoria | null
export function save(conv)                // escribe DATA_DIR/conv/<id>.json (JSON con 1 espacio de sangría)
export function loadState() / saveState(state) // DATA_DIR/state.json → { lastIngest?, lastAlerts? } (ISO)
export function fechaLimite(conv)         // conv.finSolicitud || conv.ia?.finSolicitud || null
export function estaAbierta(conv, hoy = today()) // si hay fechaLimite: fechaLimite >= hoy; si no: conv.abierto ?? (publicada hace ≤ 30 días)
export function today()                   // 'YYYY-MM-DD' en Europe/Madrid
```
Valores de los desplegables de Stripe = slug sin guiones (Stripe solo admite valores alfanuméricos), por ejemplo `regiondemurcia` o `autonomospymes`.

## Fuente BDNS (verificado en vivo el 4-dic-2026)
- Listado: `GET https://www.infosubvenciones.es/bdnstrans/api/convocatorias/ultimas?page=0&pageSize=500` → `{ content:[...], ... }`, ordenado por fecha descendente.
- Detalle: `GET https://www.infosubvenciones.es/bdnstrans/api/convocatorias?numConv=<id>`
- Unas 50-80 convocatorias nuevas por día hábil. Hay que ser educado: como mucho 1 petición/s y un User-Agent `RadarAyudas/1.0 (+SITE_URL)`.
- Atribución obligatoria (verificada) en el pie de TODAS las páginas: "Origen de los datos: Ministerio de Hacienda (BDNS)", con la fecha de la última actualización.
  No hay que insinuar que el Ministerio respalda el sitio ni alterar el sentido de la información. Solo se usan convocatorias, nunca concesiones a personas.

## Web (`dist/`) — URLs
- `/` portada: las últimas, las abiertas, el contador y una llamada a /alertas/
- `/ayudas/<ccaa>/` (20 páginas) y `/ayudas/<ccaa>/<beneficiario>/` (combinaciones con datos)
- `/para/<beneficiario>/`, `/sector/<slugify(nombre)>/` (sectores sacados de los datos)
- `/convocatoria/<slug>/`: una por convocatoria, con el resumen de IA, los datos clave, los enlaces oficiales y una llamada a la acción
- `/alertas/`: landing de venta (cómo funciona, precio, FAQ, botón con PAYMENT_LINK_URL y gestión con PORTAL_URL)
- `/aviso-legal/`, `/privacidad/`, `/condiciones/`, `/cookies/`, `/fuentes/`, `/sobre/` (desde `content/*.html`)
- `/rss/todas.xml`, `/rss/<ccaa>.xml`, `/sitemap.xml` (índice si hay más de 45 000 URLs), `/robots.txt`, `/404.html`, `/llms.txt`
- **Límite de Cloudflare Pages Free: 20 000 ficheros por despliegue.** Solo se generan páginas para las 17 000 convocatorias más recientes; todas las abiertas entran siempre.
  Comentario `ponytail:` en el código: pasar a Workers Paid (5 $/mes, 100 000 ficheros) cuando los ingresos lo cubran.
- Sin cookies, sin analítica y sin JS imprescindible. Mobile first. Aviso en cada resumen: "Resumen generado con IA. Comprueba siempre las bases oficiales."

## Alertas (Stripe es la base de datos)
- Payment Link: suscripción de 4,99 €/mes, 7 días de prueba, solo tarjeta, 3 custom fields:
  `ccaa` (desplegable: las 19 comunidades más `todas`), `tipo` (desplegable: los slugs de BENEFICIARIOS sin `otros`) y `actividad` (texto: "Describe tu actividad, p. ej. peluquería en Valencia").
- Diario (`npm run alerts`): suscripciones `active|trialing` → perfil sacado de los custom_fields de la checkout session que creó la suscripción
  → candidatas = convocatorias con `ingestadoEn > state.lastAlerts` que coinciden en ccaa (o estatal, o `todas`) y en beneficiario (o `otros`)
  → la IA ordena por relevancia para la `actividad` → se envía un email con las de relevancia ≥ 60 (máximo 15). Si no hay ninguna, no se envía nada, salvo los lunes, que se manda un resumen semanal breve.
- Bienvenida (`npm run welcome`, cada hora): suscripciones sin `metadata.welcome_sent` → email con las ayudas ABIERTAS que encajan (últimos 45 días) → se marca `welcome_sent`.
- Todos los emails llevan el enlace PORTAL_URL para gestionar o cancelar, la cabecera List-Unsubscribe y las mismas advertencias legales.
