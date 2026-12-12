# TikTok Feed CDN

Este proyecto tiene dos partes:

1. `tiktok-feed.js`: frontend que puedes publicar en GitHub y cargar desde jsDelivr.
2. `server.js`: backend que consulta la API oficial de TikTok. Debe estar publicado en un servidor con HTTPS; **no** debe subirse al CDN con secretos.

## Publicar el script como CDN

Sube `tiktok-feed.js` a un repositorio público de GitHub. Después puedes cargarlo así:

```html
<div id="tiktok-feed"></div>

<script src="https://cdn.jsdelivr.net/gh/TU_USUARIO/TU_REPOSITORIO@main/tiktok-feed.js"></script>
<script>
  TikTokFeed.init({
    selector: '#tiktok-feed',
    endpoint: 'https://tu-backend.com/api/tiktok/videos',
    columns: 3,
    refreshMs: 300000
  });
</script>
```

También puedes fijar una versión para evitar cambios inesperados:

```html
<script src="https://cdn.jsdelivr.net/gh/TU_USUARIO/TU_REPOSITORIO@v1.0.0/tiktok-feed.js"></script>
```

## Backend

El backend de Node consulta TikTok y guarda el OAuth token en el servidor:

```bash
cp .env.example .env
npm start
```

Para producción, configura `TIKTOK_REDIRECT_URI` con una URL HTTPS pública y registra esa misma URL en TikTok for Developers. Autoriza la cuenta una vez visitando `/auth/tiktok`.

GitHub Pages/jsDelivr solo distribuyen archivos estáticos: no pueden ejecutar OAuth ni ocultar `TIKTOK_CLIENT_SECRET`. Por eso el `endpoint` debe apuntar al backend publicado por separado.
