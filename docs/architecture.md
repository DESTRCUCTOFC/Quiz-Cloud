# Arquitectura del Sistema — QuizCloud

QuizCloud está pensado como una aplicación web de tres capas organizada en un monorepo ligero, separando claramente el cliente en Nuxt, la lógica de negocio y calificación en Express, y la persistencia relacional en PostgreSQL.

## Diagrama general

```mermaid
flowchart LR
    U[Navegador: Profesor / Estudiante] -->|HTTPS / REST + JWT| W[Frontend Web\nNuxt 4 + Vue 3 + Tailwind\nNetlify / Docker :3000]
    W -->|Fetch JSON /api/*| A[Backend API\nExpress 5 + TypeScript\nRender / Docker :4000]
    A -->|SQL + Transacciones pg| D[(Base de Datos\nPostgreSQL 16\nRender / Docker :5432)]
```

---

## Capas de la aplicación

### 1. Frontend Web (`apps/web`)
- **Tecnologías:** Nuxt 4 (activado mediante `compatibilityVersion: 4` sobre `nuxt ^3.15.0`), Vue 3, TypeScript, Tailwind CSS y Pinia.
- **Configuración de API:** consume la URL del backend desde `runtimeConfig.public.apiBase` (`NUXT_PUBLIC_API_BASE`, por defecto `http://localhost:4000`).
- **Manejo de sesión:** al iniciar sesión o registrarse, guarda el token JWT y los datos del usuario en `sessionStorage` (`quizcloud_token` y `quizcloud_user`). Esto permite probar distintos usuarios en pestañas separadas sin que se pisen entre sí.
- **Flujo por rol (`apps/web/app/app.vue`):**
  - **Profesor:** crea y elimina grupos (cada uno con su código), entra a la vista de cada grupo, arma cuestionarios con puntaje y tiempo límite por examen, y consulta los resultados filtrados por grupo.
  - **Estudiante:** se une a grupos mediante código, ve qué exámenes tiene pendientes o ya contestados, resuelve el cuestionario con un temporizador regresivo (`MM:SS`) que envía el intento automáticamente al llegar a `00:00`, y revisa la retroalimentación de cada pregunta.

### 2. Backend API (`apps/api`)
- **Tecnologías:** Node.js 22, Express 5, TypeScript, `pg`, `bcryptjs` y `jsonwebtoken`.
- **Estructura del código:**
  - `src/index.ts`: ejecuta `initDatabase()` y levanta el servidor HTTP en `PORT` (por defecto `4000`).
  - `src/db.ts`: configura el `Pool` de PostgreSQL soportando tanto `DATABASE_URL` (con SSL automático en Render) como variables individuales (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) para local. También contiene `initDatabase()` para aplicar de forma idempotente las columnas y tablas agregadas en la evolución del proyecto.
  - `src/app.ts`: define los middlewares (`cors`, `express.json`), validación de JWT (`verificarToken`), control de acceso por rol/propiedad y todos los endpoints REST.
- **Pruebas automatizadas (`apps/api/tests/api.test.mjs`):** suite con el runner nativo `node:test` que levanta la app Express en un puerto libre y verifica contra PostgreSQL real el healthcheck, rechazo `401` sin token, registro, creación/unión a grupos, ocultamiento de respuestas correctas, calificación en servidor e inmutabilidad de intentos.

### 3. Base de datos (`database/`)
PostgreSQL 16 almacena la información en seis tablas principales:

- `users`: cuentas de profesores y alumnos (`role` restringido a `'teacher' | 'student'`, más `password_hash`).
- `groups`: grupos creados por profesores, identificados por un `code` único.
- `group_members`: relación muchos a muchos entre `groups` y `users` (con restricción `UNIQUE (group_id, student_id)`).
- `quizzes`: exámenes asociados a un `teacher_id` y a un `group_id`, con `time_limit_minutes`.
- `questions` y `options`: preguntas con su peso en puntos y sus opciones (solo una marcada con `is_correct = TRUE`).
- `attempts` y `answers`: registro del intento calificado y la opción elegida por el estudiante en cada pregunta.

Los scripts SQL viven en `database/migrations/01_schema.sql`, `database/migrations/02_groups_auth.sql` y `database/seeds/02_seed.sql`.

---

## Decisiones de diseño importantes

1. **Calificación e integridad del examen en el servidor:** `GET /api/quizzes/:id` omite el campo `is_correct` en la respuesta. Cuando el estudiante envía sus opciones, `POST /api/attempts` consulta las respuestas correctas dentro de una transacción SQL en el backend, calcula el puntaje sobre 100 y guarda `attempts` + `answers` de forma atómica.
2. **Un intento por examen e inmutabilidad:** un estudiante no puede volver a abrir ni enviar un cuestionario que ya contestó (`409`). Además, las peticiones `PUT`, `PATCH` y `DELETE` sobre `/api/attempts/:attemptId` responden `403` para que las calificaciones registradas no puedan alterarse.
3. **Migración incremental sin romper datos previos:** `initDatabase()` aplica `CREATE TABLE IF NOT EXISTS` y `ADD COLUMN IF NOT EXISTS` al arrancar el backend, y `/api/auth/register` permite activar cuentas antiguas que no tenían `password_hash`.

---

## Entorno local, nube y CI

- **Docker Compose (`compose.yaml`):** levanta `postgres:16-alpine` (cargando `01_schema.sql` y `02_seed.sql` al inicializar el volumen `pgdata`), `api` (`docker/api.Dockerfile`) y `web` (`docker/web.Dockerfile`).
- **Despliegue en la nube:**
  - **Backend + DB en Render (`render.yaml`):** define la base `quizcloud-db` y el servicio Docker `quizcloud-api` conectando `DATABASE_URL` automáticamente con SSL habilitado.
  - **Frontend en Netlify (`netlify.toml`):** compila `apps/web` (`npm run build`) y publica la carpeta `dist`.
- **Integración Continua (`.github/workflows/ci.yml`):** en cada `push` o `pull_request` a `master` y `develop`, GitHub Actions ejecuta en Node 22 el chequeo de backend (`install`, `lint`, `typecheck`, `build`) y frontend (`install`, `lint`, `build`).
