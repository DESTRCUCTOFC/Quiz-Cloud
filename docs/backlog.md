# Backlog del Proyecto — QuizCloud

Seguimiento de entregables por iteración (Semanas 1 a 3) y mejoras identificadas para siguientes versiones.

## Semana 1 — Base del proyecto, Docker y despliegue inicial (`Hecho`)
- [x] Definir estructura de monorepo (`apps/api`, `apps/web`, `database/`, `docker/`, `docs/`).
- [x] Crear esquema inicial de PostgreSQL (`01_schema.sql`) y datos semilla (`02_seed.sql`).
- [x] Configurar contenedores para entorno local (`compose.yaml`, `docker/api.Dockerfile`, `docker/web.Dockerfile`).
- [x] Configurar despliegue en nube: Render para API + PostgreSQL (`render.yaml` con detección de SSL) y Netlify para frontend (`netlify.toml`).
- [x] Configurar workflow inicial de CI en GitHub Actions (`.github/workflows/ci.yml`) para validar `build` y `typecheck`.

## Semana 2 — Flujo principal de cuestionarios (`Hecho`)
- [x] Implementar creación de cuestionarios con preguntas, puntajes y opciones desde el panel de profesor.
- [x] Implementar listado y resolución de cuestionarios para estudiantes.
- [x] Ocultar `is_correct` al consultar un examen (`GET /api/quizzes/:id`).
- [x] Calcular calificaciones del lado del servidor dentro de transacciones SQL y guardar `attempts` y `answers`.
- [x] Mostrar historial de intentos y vista de resultado detallado por pregunta (`GET /api/results/:attemptId`).

## Semana 3 — Autenticación, grupos y temporizador (`Hecho`)
- [x] Implementar registro e inicio de sesión con contraseñas hasheadas (`bcryptjs`) y tokens JWT (`/api/auth/*`).
- [x] Agregar migración de grupos y autenticación (`02_groups_auth.sql` + `initDatabase()`).
- [x] Permitir a profesores crear/eliminar grupos con código único de 6 caracteres y vista dedicada por grupo.
- [x] Permitir a estudiantes unirse a grupos mediante código y filtrar sus exámenes por inscripción.
- [x] Agregar límite de tiempo por cuestionario (`time_limit_minutes`), temporizador regresivo en el frontend y envío automático al expirar (`time_expired`).
- [x] Restringir a un solo intento por estudiante por examen y bloquear edición/eliminación de intentos finalizados (`403`).
- [x] Agregar pruebas automatizadas de integración/aceptación para la API (`apps/api/tests/api.test.mjs`).

---

## Próximos pasos / Pendientes (`Backlog`)

### Seguridad y DevOps
- [ ] Configurar `JWT_SECRET` como variable de entorno obligatoria en Render (evitar depender del secreto por defecto de desarrollo).
- [ ] Restringir `CORS_ORIGIN` al dominio productivo de Netlify en lugar de permitir cualquier origen (`*`).
- [ ] Agregar ejecución de `npm --prefix apps/api test` en GitHub Actions levantando un servicio de PostgreSQL en el job de CI.
- [ ] Configurar ESLint en `apps/api` y `apps/web` para reemplazar los scripts placeholder actuales.

### Funcionalidades de producto
- [ ] Mostrar al profesor la lista de alumnos inscritos dentro de la vista detallada de cada grupo.
- [ ] Permitir editar el título, descripción o preguntas de un cuestionario que aún no tenga intentos registrados.
- [ ] Permitir exportar los resultados de un grupo o examen a CSV.
- [ ] Agregar opción por examen para configurar si el profesor permite múltiples intentos o aleatorizar el orden de preguntas.
