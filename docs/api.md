# Documentación de la API — QuizCloud

API REST construida con Express 5 y TypeScript (`apps/api`). En desarrollo corre en `http://localhost:4000` y todas las rutas parten de `/api`.

## Autenticación y formato general

- **Formato:** todas las peticiones y respuestas usan `Content-Type: application/json`.
- **Autorización:** salvo `/api/health`, `/api/auth/register` y `/api/auth/login`, todas las rutas esperan un JWT en el header:
  ```http
  Authorization: Bearer <token>
  ```
- **Vigencia del token:** 7 días (`expiresIn: '7d'`).
- **Errores comunes:** siempre regresan `{ "error": "mensaje descriptivo" }`:
  - `400` — Datos faltantes, inválidos o JSON mal formado.
  - `401` — Falta el token, expiró o no es válido.
  - `403` — El rol del usuario o la propiedad del recurso no permite la acción.
  - `404` — Recurso o ruta inexistente.
  - `409` — Conflicto (correo ya registrado, alumno ya inscrito en el grupo o examen ya contestado).
  - `500` — Error interno del servidor o de conexión con PostgreSQL.

---

## Salud del servicio

### `GET /api/health`
Verifica que el servidor esté arriba y responda una consulta rápida (`SELECT 1`) en PostgreSQL. No requiere token.

**Respuesta `200`:**
```json
{
  "status": "ok",
  "message": "API y PostgreSQL conectados"
}
```

---

## Cuentas (`/api/auth`)

### `POST /api/auth/register`
Crea una cuenta de profesor o estudiante y devuelve el token listo para usar. Si el correo existía de versiones anteriores sin contraseña (`password_hash` nulo), la activa guardando los datos nuevos.

**Body:**
```json
{
  "name": "Ana López",
  "email": "ana@ugto.mx",
  "password": "mi_password",
  "role": "student"
}
```
- `name`: entre 2 y 100 caracteres.
- `email`: correo válido de hasta 150 caracteres (se normaliza a minúsculas).
- `password`: mínimo 4 caracteres.
- `role`: `"teacher"` o `"student"`.

**Respuesta `201`:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": 3,
    "name": "Ana López",
    "email": "ana@ugto.mx",
    "role": "student"
  }
}
```

### `POST /api/auth/login`
Valida correo y contraseña contra el hash almacenado con `bcryptjs`.

**Body:**
```json
{
  "email": "ana@ugto.mx",
  "password": "mi_password"
}
```

**Respuesta `200`:** misma estructura `{ "token", "user" }` que en el registro.

### `GET /api/auth/me` *(Requiere token)*
Devuelve el payload del usuario autenticado (`{ "user": { id, name, email, role } }`).

---

## Grupos (`/api/groups`)

Todos los endpoints de grupos requieren token.

### `GET /api/groups`
- **Si es profesor:** lista los grupos que creó, incluyendo `student_count` y `quiz_count`.
- **Si es estudiante:** lista los grupos donde está inscrito, con `teacher_name`, `joined_at` y `quiz_count`.

### `POST /api/groups` *(Solo profesor)*
Crea un grupo y le genera automáticamente un código de invitación único de 6 caracteres (por ejemplo `A7K9P2`).

**Body:**
```json
{
  "name": "Cómputo en la Nube 7A",
  "description": "Grupo de prácticas y exámenes parciales"
}
```
- `name`: entre 2 y 120 caracteres (`description` es opcional).

**Respuesta `201`:**
```json
{
  "message": "Grupo creado",
  "group": {
    "id": 1,
    "name": "Cómputo en la Nube 7A",
    "description": "Grupo de prácticas y exámenes parciales",
    "code": "A7K9P2",
    "teacher_id": 1,
    "created_at": "2026-11-23T18:00:00.000Z"
  }
}
```

### `POST /api/groups/join` *(Solo estudiante)*
Inscribe al alumno autenticado usando el código compartido por el profesor.

**Body:**
```json
{
  "code": "A7K9P2"
}
```

**Respuesta `201`:**
```json
{
  "message": "Te uniste al grupo \"Cómputo en la Nube 7A\"",
  "group": {
    "id": 1,
    "name": "Cómputo en la Nube 7A",
    "code": "A7K9P2",
    "teacher_name": "Prof. Juan Pablo"
  }
}
```

### `DELETE /api/groups/:id` *(Solo profesor dueño)*
Elimina el grupo (y en cascada sus inscripciones y exámenes asociados). Devuelve `200` con `{ "message": "Grupo eliminado", "group": { id, name } }`.

---

## Cuestionarios (`/api/quizzes`)

Todos los endpoints requieren token.

### `GET /api/quizzes`
Acepta el filtro opcional `?group_id=<id>`.
- **Profesor:** devuelve sus cuestionarios con `question_count`, `attempt_count` y `time_limit_minutes`.
- **Estudiante:** devuelve los cuestionarios de los grupos en los que está inscrito, agregando `my_attempt_id` y `my_score` (en `null` si aún no lo contesta).

### `GET /api/quizzes/:id`
Devuelve el detalle del cuestionario con sus preguntas y opciones **sin incluir `is_correct`**, para evitar que el cliente vea las respuestas antes de enviar el intento.

Validaciones de acceso:
- Si es profesor, debe ser el creador del cuestionario (`403` si es de otro).
- Si es estudiante, debe pertenecer al grupo del examen (`403` si no está inscrito) y no haberlo contestado antes (`409` si ya existe un intento).

**Respuesta `200`:**
```json
{
  "id": 4,
  "title": "Parcial 1: Contenedores",
  "description": "Conceptos básicos de Docker",
  "teacher_id": 1,
  "group_id": 1,
  "time_limit_minutes": 15,
  "group_name": "Cómputo en la Nube 7A",
  "teacher_name": "Prof. Juan Pablo",
  "questions": [
    {
      "id": 10,
      "question_text": "¿Qué archivo define los servicios en Docker Compose?",
      "points": 20,
      "options": [
        { "id": 31, "option_text": "compose.yaml" },
        { "id": 32, "option_text": "netlify.toml" }
      ]
    }
  ]
}
```

### `POST /api/quizzes` *(Solo profesor)*
Crea un cuestionario completo con sus preguntas y opciones dentro de una transacción SQL (`BEGIN` / `COMMIT`).

**Reglas de validación:**
- `group_id`: debe pertenecer al profesor que hace la petición.
- `title`: 3 a 200 caracteres.
- `time_limit_minutes`: entero entre 1 y 180 (por defecto `10`).
- `questions`: al menos 1 pregunta; cada pregunta tiene `points` entre 1 y 100 (por defecto `10`), mínimo 2 opciones y **exactamente una** opción con `is_correct: true`.

**Body:**
```json
{
  "group_id": 1,
  "title": "Parcial 1: Contenedores",
  "description": "Conceptos básicos de Docker",
  "time_limit_minutes": 15,
  "questions": [
    {
      "question_text": "¿Qué archivo define los servicios en Docker Compose?",
      "points": 20,
      "options": [
        { "option_text": "compose.yaml", "is_correct": true },
        { "option_text": "netlify.toml", "is_correct": false }
      ]
    }
  ]
}
```

**Respuesta `201`:** devuelve `{ "message": "Cuestionario creado", "quiz": { ... } }`.

### `DELETE /api/quizzes/:id` *(Solo profesor dueño)*
Elimina el cuestionario y sus registros dependientes. Devuelve `200` con `{ "message": "Cuestionario eliminado", "quiz": { id, title } }`.

---

## Intentos y Resultados (`/api/attempts`, `/api/results`)

### `POST /api/attempts` (alias: `POST /api/quizzes/:id/attempts`)
Recibe las respuestas del estudiante, verifica que pertenezca al grupo y que no tenga un intento previo, califica directamente en PostgreSQL y guarda el intento como `completed`.

**Body:**
```json
{
  "quiz_id": 4,
  "time_expired": false,
  "answers": [
    { "question_id": 10, "selected_option_id": 31 }
  ]
}
```
- Si `time_expired` es `false` (envío manual), todas las preguntas del examen deben venir respondidas.
- Si `time_expired` es `true` (se terminó el temporizador en el navegador), se califican las respuestas alcanzadas y las preguntas sin responder suman `0` puntos.
- La calificación (`score`) se calcula en escala de `0` a `100` con dos decimales: `(earned_points / total_points) * 100`.

**Respuesta `201`:**
```json
{
  "message": "Intento guardado y calificado correctamente.",
  "attempt": {
    "id": 12,
    "quiz_id": 4,
    "student_id": 3,
    "student_name": "Ana López",
    "score": 100,
    "status": "completed",
    "quiz_title": "Parcial 1: Contenedores"
  },
  "summary": {
    "earned_points": 20,
    "total_points": 20,
    "correct_count": 1,
    "total_questions": 1,
    "score": 100
  },
  "details": [
    {
      "question_id": 10,
      "question_text": "¿Qué archivo define los servicios en Docker Compose?",
      "selected_option_id": 31,
      "selected_option_text": "compose.yaml",
      "correct_option_text": "compose.yaml",
      "is_correct": true,
      "points_earned": 20,
      "points_possible": 20
    }
  ]
}
```

### `PUT / PATCH / DELETE /api/attempts/:attemptId`
Bloqueados intencionalmente con `403` (`"Un intento finalizado no puede alterarse ni eliminarse sin registro."`) para mantener la integridad de las calificaciones. Cualquier otro método responde `405`.

### `GET /api/attempts`
Lista hasta los últimos 100 intentos ordenados del más reciente al más antiguo:
- **Profesor:** ve los intentos de sus cuestionarios (admite `?group_id=<id>`).
- **Estudiante:** ve únicamente sus propios intentos.

### `GET /api/results/:attemptId`
Devuelve el desglose completo de un intento (`attempt`, `summary` y `details` pregunta por pregunta). Solo pueden consultarlo el estudiante que realizó el intento o el profesor dueño del cuestionario (`403` para cualquier otro usuario).
