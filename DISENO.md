# Guía de diseño común (Radar de Ayudas, Horas Baratas, Gasolineras Baratas y las webs que vengan)

Objetivo: que parezcan productos de 2026 (referencias: Stripe, Linear, Revolut, Idealista nuevo), no webs de 2005.
Que den confianza, se lean bien en el móvil y respondan **la pregunta del usuario sin hacer scroll**.

## Restricciones (no negociables)
- Cero dependencias npm en el build. Solo HTML, CSS y JS a mano. JS únicamente como mejora progresiva: sin JS, la web funciona y se lee.
- Sin fuentes web. Usa la pila del sistema: `ui-sans-serif, system-ui, -apple-system, "Segoe UI Variable Text", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`.
  Para cifras: `font-variant-numeric: tabular-nums`.
- Iconos SVG inline (trazos de 1.75 px, 20–24 px). Si copias trazados de Lucide (ISC), añade la licencia en `LICENSES.md`.
- Rendimiento: Lighthouse ≥ 95 en móvil en las cuatro categorías, CLS < 0,02, CSS crítico inline o un solo `style.css` de menos de 25 KB.
  Las librerías pesadas (mapas) se cargan en diferido, solo cuando hacen falta.
- Mantén las URL actuales, los títulos SEO (≤ 60 caracteres), la meta description, el JSON-LD, el sitemap y las atribuciones legales.

## Sistema visual
- Ancho máximo de 1120 px y padding lateral de `clamp(16px, 4vw, 32px)`. Espaciado en escala de 4: 4, 8, 12, 16, 24, 32, 48, 64, 96.
- Radios: 10 px (botones e inputs), 16 px (tarjetas) y 24 px (bloques hero).
- Sombras suaves en capas: `0 1px 2px rgb(0 0 0 / .04), 0 8px 24px rgb(0 0 0 / .06)`.
- Bordes: 1 px a un 8 % de opacidad.
- Neutros slate (`#0f172a` texto, `#475569` secundario, `#f8fafc` fondo y `#fff` tarjetas).
- Modo oscuro automático con `prefers-color-scheme` (fondo `#0b1220`, tarjetas `#111a2e`). Usa variables CSS y `color-mix()`.
- Un color de acento por producto, con su degradado:
  - Radar de Ayudas: índigo → violeta (`#4f46e5` → `#7c3aed`).
  - Horas Baratas: verde energía → lima (`#059669` → `#65a30d`). Para la escala de precios usa verde barato, ámbar medio y rojo caro.
  - Gasolineras Baratas: azul petróleo (`#0e7490` → `#0891b2`), con naranja `#ea580c` para destacar el precio más bajo.
  - Webs de chollos o afiliación: rojo coral (`#e11d48` → `#f97316`).
- Tipografía con escala fluida:
  - h1: `clamp(2rem, 5vw, 3.25rem)`, peso 800, tracking -0.02em.
  - h2: `clamp(1.4rem, 3vw, 2rem)`.
  - Cuerpo: 1.0625rem con interlineado 1.6.
  - Cifras grandes: 2.5–4rem, peso 800.

## Componentes
- **Cabecera:** sticky y translúcida (`backdrop-filter: blur(12px)`), con logotipo SVG propio (símbolo y nombre), navegación corta y un CTA a la derecha. En el móvil, el menú usa `<details>`.
- **Hero:** titular que da la respuesta, por ejemplo «La hora más barata hoy: 14:00–15:00 · 0,081 €/kWh».
  - Debajo, un subtítulo y 1–2 botones.
  - Fondo con un degradado radial sutil del acento, sin fotos de stock.
- **Tarjetas de dato:** etiqueta pequeña en mayúsculas, cifra grande, variación con flecha y color, y una línea de contexto.
- **Listas y rankings:** tarjetas o filas con buen espaciado. Las tablas se convierten en tarjetas por debajo de 640 px.
  Usa chips o badges para el estado («Abierta», «Cierra en 3 días» o «Más barata»).
- **Botones:** de 44 px de alto como mínimo. Primario relleno con el acento, secundario con borde y ghost.
  El foco visible es `outline: 3px solid color-mix(in srgb, var(--accent) 45%, transparent)`.
- **Gráficos SVG:** barras con radio de 4 px, color según el valor, hora actual resaltada, ejes discretos y `<title>` para la accesibilidad.
  Los negativos van por debajo de la línea base.
- **FAQ** con `<details>`. Migas de pan. Pie a 3–4 columnas con la fuente de datos, la fecha de actualización, los enlaces legales y las otras webs del proyecto.
- **Bloques de publicidad y afiliación:**
  - Llevan siempre la etiqueta «Publicidad» o «Enlace de afiliado» y tienen la altura reservada (sin CLS).
  - Solo se renderizan si su variable de entorno está definida.
  - Los enlaces de afiliado llevan `rel="sponsored nofollow noopener"`.
- **Microinteracciones:** transiciones de 150–200 ms. Respeta `prefers-reduced-motion`.

## Contenido
- Español de España, tuteo, frases cortas. Primero el dato y después la explicación.
- Fechas y números con `Intl` en `es-ES`. Importes con dos o tres decimales según el producto, iguales en la web y en Telegram.
- Accesibilidad: `lang="es"`, landmarks, enlace «Saltar al contenido», contraste ≥ 4,5:1 y textos alternativos.

## Control de calidad antes de dar por terminado
- `npm test` en verde y build local sin errores.
- Revisión visual a 375 px y a 1280 px, en claro y en oscuro: nada se desborda, nada se solapa y no hay scroll horizontal.
- Tras el deploy, HTTP 200 en la portada y en 3–4 páginas tipo, y validar que el HTML no tiene etiquetas rotas.
