# system-stock-tienda-frontend

Frontend estatico de la tienda online.

## Configuracion JavaScript

Este proyecto no usa bundler, asi que no consume `.env` en el navegador.

Usa `config.js` para exponer configuracion publica:

```js
window.STORE_CONFIG = {
  API_URL: 'https://tu-backend-publico.com',
};
```

- `config.js`: configuracion activa cargada por `index.html`
- `config.example.js`: ejemplo para despliegue

Si abres la tienda en local y `API_URL` queda vacio, `app.js` usa `http://localhost:4020` como fallback.

## Netlify

El repo ya queda listo para desplegarse como sitio estatico en Netlify:

- `publish directory`: `.`
- `build command`: vacio
- `config.js` se sirve como archivo publico desde la raiz

Produccion actual:

```js
window.STORE_CONFIG = {
  API_URL: 'https://tiendamanolo.vercel.app',
};
```

No tienes que subir `config.js` a otro panel aparte de Netlify.
Netlify lo publica automaticamente como parte del repo, igual que `index.html` o `app.js`.

Si cambias la URL del backend, solo editas `config.js` en este repo y vuelves a desplegar.
