# Radar de Ayudas: guía del dueño

Web: https://radarayudas.pages.dev · Código y datos: https://github.com/GuillermoPes/radar-ayudas

## Qué hace solo (hora de España aprox.; el cron va en UTC)
- **Cada día ~06:30-07:30** (workflow `daily`): descarga las convocatorias nuevas de la BDNS, las resume con IA (hasta 250 por ejecución, primero las abiertas), reconstruye la web, la publica en Cloudflare Pages, avisa a Bing (IndexNow), envía las alertas a los suscriptores y guarda `data/` en git.
- **Cada hora, minuto 7** (workflow `welcome`): manda el email de bienvenida con las ayudas abiertas a cada nuevo suscriptor.
- Hasta el go-live el botón de pago sale como "Muy pronto".

## Empezar a cobrar (pasos exactos)
1. Activa tu cuenta en https://dashboard.stripe.com (datos del negocio, cuenta bancaria, verificación de identidad).
2. En Stripe: Configuración > Datos públicos / Facturación: pon la URL de términos `https://radarayudas.pages.dev/condiciones/` y la de privacidad `https://radarayudas.pages.dev/privacidad/`.
3. En Stripe, con el modo real activo: Desarrolladores > Claves de API > copia la clave secreta `sk_live_...` y ponla en `.env` como `STRIPE_SECRET_KEY=`.
4. Rellena en `.env`: `OWNER_NAME`, `OWNER_NIF`, `OWNER_EMAIL` (salen en el aviso legal).
5. Ejecuta `npm run go-live`. Crea producto, precio (4,99 €/mes, 7 días gratis), Payment Link y portal reales, sube los secrets a GitHub y relanza la web con el botón activo.

## Dónde ver los ingresos
dashboard.stripe.com (modo real): Pagos, Suscripciones y Clientes. Stripe es la única base de datos de clientes.

## Costes
0 €: GitHub Actions (repo público), Cloudflare Pages, Gemini (capa gratuita) y Resend (capa gratuita). Solo pagas las comisiones de Stripe por cobro.

## Límites
- Resend gratis: 100 emails/día. Con más suscriptores hay que pasar a un plan de pago.
- Cloudflare Pages gratis: 20.000 ficheros por despliegue (la web ya limita a las 17.000 convocatorias más recientes). Alternativa: Workers Paid, 5 $/mes.
- Gemini: cuota diaria gratuita; los resúmenes pendientes se hacen en días siguientes.

## Si GitHub avisa de que un workflow ha fallado
1. Abre el enlace del email (pestaña Actions) y mira qué paso salió en rojo.
2. Casi siempre es temporal (BDNS o Gemini caídos): pulsa "Re-run failed jobs" o espera a mañana; los datos no se pierden.
3. Si falla dos días seguidos, o el error menciona un secret o token (Stripe, Resend, Cloudflare), renueva esa clave y actualízala en Settings > Secrets and variables > Actions del repositorio.
