# QuizCloud

Aplicación web para crear y responder cuestionarios por grupos académicos, con límite de tiempo y calificación automática en el servidor.

## Qué hace
- **Profesores:** crean cuentas, administran grupos con código de invitación de 6 caracteres, diseñan cuestionarios con tiempo límite y puntaje por pregunta, y revisan los resultados de sus alumnos filtrados por grupo.
- **Estudiantes:** se unen a grupos mediante código, consultan sus exámenes pendientes, responden con un temporizador en pantalla (con envío automático si se acaba el tiempo) y revisan el desglose de aciertos y respuestas correctas al terminar.
- **Seguridad básica:** autenticación con JWT y `bcryptjs`, las respuestas correctas nunca se envían al navegador antes de contestar, un alumno solo tiene un intento por examen y los intentos guardados no se pueden modificar ni borrar.

## Stack Tecnológico
- **Frontend:** Nuxt 4, Vue 3, TypeScript, Tailwind CSS y Pinia (`apps/web`)
- **Backend:** Node.js 22, Express 5, TypeScript (`apps/api`)
- **Base de Datos:** PostgreSQL 16 con migraciones y datos iniciales (`database/`)
- **Contenedores y Nube:** Docker Compose (local), Render (API + PostgreSQL), Netlify (Frontend) y GitHub Actions (CI)

## Estructura del proyecto
```text
├── apps/
│   ├── api/            # Backend Express + TypeScript y pruebas (tests/api.test.mjs)
│   └── web/            # Frontend Nuxt + Vue + Tailwind
├── database/
│   ├── migrations/     # 01_schema.sql y 02_groups_auth.sql
│   └── seeds/          # 02_seed.sql (usuarios y quiz inicial)
├── docker/             # api.Dockerfile y web.Dockerfile
├── docs/               # Documentación de arquitectura, API y backlog
├── compose.yaml        # Orquestación local (postgres, api, web)
├── netlify.toml        # Build del frontend en Netlify
└── render.yaml         # Infraestructura de API y PostgreSQL en Render
```

## Ejecución en entorno local

### Opción 1: Con Docker Compose (recomendada)
1. Copiar variables de entorno:
   ```bash
   cp .env.example .env
   ```
2. Levantar los tres servicios (`postgres`, `api` y `web`):
   ```bash
   docker compose up --build
   ```
3. Verificar salud de la API: `http://localhost:4000/api/health`
4. Abrir la aplicación web: `http://localhost:3000`

### Opción 2: Modo desarrollo sin Docker
Asegúrate de tener una instancia de PostgreSQL 16 corriendo (con el esquema de `database/migrations/` aplicado) y luego inicia ambos servicios desde la raíz:

```bash
# Terminal 1 - Backend
npm --prefix apps/api install
npm run dev:api

# Terminal 2 - Frontend
npm --prefix apps/web install
npm run dev:web
```

### Pruebas de la API
Con PostgreSQL activo y las variables de conexión configuradas:
```bash
npm --prefix apps/api test
```

## Variables de entorno
En `.env.example` vienen los valores base para desarrollo local:
- `DATABASE_URL`: cadena de conexión a PostgreSQL (si no se define, `db.ts` usa `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`).
- `PORT`: puerto del servidor Express (por defecto `4000`).
- `CORS_ORIGIN`: origen permitido para el frontend (`http://localhost:3000` en local).
- `NUXT_PUBLIC_API_BASE`: URL de la API que consume el frontend (`http://localhost:4000` en local).
- `JWT_SECRET`: clave para firmar tokens JWT (recomendado definirla explícitamente en producción).

## Documentación adicional
- [Arquitectura del sistema](docs/architecture.md)
- [Referencia de la API](docs/api.md)
- [Backlog y roadmap](docs/backlog.md)
