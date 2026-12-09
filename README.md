# Sistema de Gestión y Control de Inventarios Cloud

Proyecto formativo SENA — **Programación de Aplicaciones y Servicios para la Nube (Ficha 3466384)**.

## Estructura base
- `src/app.js` y `src/server.js`: API REST en Node.js + Express (`/health`, `/api/v1/productos`, `/api/v1/alertas`).
- `tests/api.test.js`: pruebas automatizadas con `node:test`.
- `Dockerfile`, `docker-compose.yml` y `nginx/nginx.conf`: contenedores con balanceador Nginx y 2 réplicas para pruebas de alta disponibilidad.
- `.github/workflows/ci-cd.yml`: flujo de Integración Continua (CI) y Despliegue Continuo (CD) con GitHub Actions y Render.

## Ejecución local
```bash
npm install
npm run lint
npm test
npm start
```
