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
