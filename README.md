# Sistema de Gestión y Control de Inventarios Cloud

Aplicación web *full-stack* en la nube para la gestión y control de inventarios en pequeñas empresas (bodega única), desarrollada para el programa **Programación de Aplicaciones y Servicios para la Nube — SENA (Ficha 3466384, Centro de Materiales y Ensayos)**.

* **Aprendiz:** Julián Camilo Zamudio López

* **Instructor:** Álvaro Esteban Betancourt Matoma

* **Repositorio:** [https://github.com/JuliZamudio/sistema-inventarios-cloud](https://www.google.com/search?q=https%3A%2F%2Fgithub.com%2FJuliZamudio%2Fsistema-inventarios-cloud)

* **Aplicación en producción (Render):** [https://sistema-inventarios-cloud.onrender.com](https://www.google.com/search?q=https%3A%2F%2Fsistema-inventarios-cloud.onrender.com)

## Alcance funcional (Línea Base v1.0)

* **Bodega única** accesible vía navegador web (`RNF-09`).

* **Dos roles estáticos:** `Administrador` y `Auxiliar de Bodega` (`RF-02`).

* **Módulos implementados:** Autenticación JWT (`RF-01`), Gestión de usuarios (`RF-02`), Catálogo de productos (`RF-03`) con carga de imagen (`JPG/JPEG`, `PNG` o `WebP`, máximo **2 MB**, `RF-08` / `RNF-12`), Movimientos de `ENTRADA` y `SALIDA` (`RF-04`), Alertas de stock bajo (`RF-05`), Reportes consolidados (`RF-06`) y Respaldos JSON bajo demanda + respaldo semanal automático (`RF-09` / `RNF-11`).

* **Exclusiones v1.0:** ventas, facturación, carrito de compras, gestión de clientes, pasarelas de pago, contabilidad externa, multi-bodega y aplicaciones móviles nativas.

## Stack tecnológico

* **Backend:** [Node.js](https://www.google.com/search?q=https%3A%2F%2Fnodejs.org%2Flearn%2Fgetting-started%2Fintroduction-to-nodejs), [Express](https://www.google.com/search?q=https%3A%2F%2Fexpressjs.com%2Fes%2F), `bcryptjs`, `jsonwebtoken`, `multer`, `helmet`, `cors`, `dotenv`.

* **Base de datos y almacenamiento en la nube:** [Supabase](https://supabase.com/docs) ([PostgreSQL](https://www.google.com/search?q=https%3A%2F%2Fwww.postgresql.org%2Fdocs%2F) con RLS y Object Storage bucket `productos-imagenes`). Incluye respaldo automático en memoria cuando no hay variables de entorno configuradas (ideal para CI/CD).

* **Frontend:** HTML5, [CSS](https://www.google.com/search?q=https%3A%2F%2Fdeveloper.mozilla.org%2Fes%2Fdocs%2FWeb%2FCSS), [Materialize CSS](https://materializecss.com/) (v1.0.0), Material Icons y JavaScript estándar mediante [Fetch API](https://www.google.com/search?q=https%3A%2F%2Fdeveloper.mozilla.org%2Fen-US%2Fdocs%2FWeb%2FAPI%2FFetch_API).

* **Pruebas y DevOps:** `node:test`, [Postman](https://www.postman.com/downloads/), [Docker](https://docs.docker.com/desktop/setup/install/windows-install/), Nginx, GitHub Actions y [Render](https://render.com/).

## Estructura del proyecto

```
sistema-inventarios-cloud/
├── public/
│   ├── css/styles.css          # Estilos institucionales y miniaturas
│   ├── js/app.js               # Cliente Fetch API, JWT, roles y DOM Materialize
│   └── index.html              # Interfaz web responsiva (SPA ligera)
├── src/
│   ├── config/supabase.js      # Cliente Supabase (PostgreSQL + Storage)
│   ├── middlewares/auth.js     # Verificación JWT y control por rol estático
│   ├── services/dataService.js # Capa de datos (Supabase + fallback en memoria)
│   ├── app.js                  # Servidor Express, rutas RESTful y archivos estáticos
│   └── server.js               # Arranque del servidor HTTP
├── tests/
│   └── api.test.js             # Pruebas automatizadas end-to-end (node:test)
├── postman/
│   └── Inventarios_Cloud_GA6.postman_collection.json
├── .env.example                # Plantilla de variables de entorno
├── Dockerfile                  # Imagen de producción
├── docker-compose.yml          # Orquestación con Nginx y 2 réplicas
└── package.json

```

## Endpoints principales de la API RESTful

* `GET /health` — Estado del servicio y modo de almacenamiento (`supabase` o `memory`).

* `POST /api/v1/auth/seed-demo` — Crea usuarios iniciales de demostración si la tabla está vacía.

* `POST /api/v1/auth/login` — Autenticación y emisión de token JWT.

* `GET | POST | PUT /api/v1/usuarios` — Administración de usuarios y roles (solo `Administrador`).

* `GET | POST | PUT | DELETE /api/v1/productos` — CRUD de productos en bodega única.

* `POST /api/v1/productos/:id/imagen` — Carga de imagen (`<= 2 MB`) a Supabase Storage.

* `GET | POST /api/v1/movimientos` — Historial y registro de entradas/salidas con actualización de stock.

* `GET /api/v1/alertas` — Productos con stock actual igual o menor al mínimo.

* `GET /api/v1/reportes` — Resumen consolidado de inventario.

* `GET /api/v1/respaldos/exportar` y `POST /api/v1/respaldos/importar` — Respaldo y validación JSON (solo `Administrador`).

## Ejecución local

1. Instalar dependencias:

   ```
   npm install
   
   ```

2. Copiar `.env.example` a `.env` y completar tus credenciales de Supabase (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET`). *(Si no configuras `.env`, la aplicación arrancará automáticamente en modo memoria para pruebas locales).*

3. Ejecutar pruebas automatizadas:

   ```
   npm test
   
   ```

4. Iniciar el servidor y abrir `http://localhost:3000` en el navegador:

   ```
   npm run dev
   
   ```

## Cuentas de demostración

* **Administrador:** `admin@inventario.com` / `Admin123*`

* **Auxiliar de Bodega:** `auxiliar@inventario.com` / `Auxiliar123*`