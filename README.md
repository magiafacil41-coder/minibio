# MiniBio (@koorzha)

Link in bio minimalista y rápido con **distintos tipos de grid de botones**, **widgets interactivos** y un apartado **`/analytics`** estilo Beacons.ai conectado a **Cloudflare Workers + D1**.

## Estructura

- `public/index.html` — Página principal con Bento Grid, Lista clásica, Grid 2×2, Grid 3×N y widgets interactivos.
- `public/analytics.html` — Panel de analíticas (solo lectura) con tráfico, clics, CTR, rendimiento por grid, orígenes, dispositivos, países e interacciones recientes.
- `public/style.css` — Estilos responsivos (oscuro moderno).
- `public/app.js` — Tracking de visitas/clics (`sendBeacon`), reacciones y encuesta en vivo.
- `public/analytics.js` — Carga y renderizado de métricas desde `/api/analytics`.
- `src/worker.js` — Backend en Cloudflare Workers + D1 API (`/api/track`, `/api/widgets`, `/api/vote`, `/api/analytics`).
- `schema.sql` — Esquema SQL para Cloudflare D1.
- `wrangler.jsonc` — Configuración de Cloudflare Workers + Assets + D1.

## En producción

- Sitio: `https://minibio.koorzha.workers.dev`
- Analytics: `https://minibio.koorzha.workers.dev/analytics`
