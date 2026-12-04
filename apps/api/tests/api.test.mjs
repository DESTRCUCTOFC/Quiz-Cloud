import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../dist/app.js';
import { initDatabase, pool } from '../dist/db.js';

let server;
let baseUrl = '';

const stamp = Date.now();
const teacherEmail = `profe.test.${stamp}@quizcloud.dev`;
const studentEmail = `alumno.test.${stamp}@quizcloud.dev`;

let teacherToken = '';
let studentToken = '';
let groupId = 0;
let groupCode = '';
let quizId = 0;
let attemptId = 0;

// levanta el servidor en un puerto libre antes de correr las pruebas
test.before(async () => {
    await initDatabase();
    await new Promise((resolve) => {
        server = app.listen(0, () => {
            const addr = server.address();
            baseUrl = `http://127.0.0.1:${addr.port}`;
            resolve();
        });
    });
});

// limpia los registros de prueba y cierra conexiones al final
test.after(async () => {
    try {
        if (groupId) {
            await pool.query('DELETE FROM groups WHERE id = $1', [groupId]);
        }
        await pool.query('DELETE FROM users WHERE email IN ($1, $2)', [
            teacherEmail,
            studentEmail,
        ]);
    } finally {
        if (server) {
            await new Promise((resolve) => server.close(resolve));
        }
        await pool.end();
    }
});

test('1. Healthcheck responde ok y conecta con PostgreSQL', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    const data = await res.json();

    assert.equal(res.status, 200);
    assert.equal(data.status, 'ok');
});

test('2. Rutas protegidas rechazan peticiones sin token (401)', async () => {
    const res = await fetch(`${baseUrl}/api/groups`);
    assert.equal(res.status, 401);
});

test('3. Registro de profesor y alumno, crear grupo y unirse por codigo', async () => {
    // registrar profesor
    const regTeacher = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            name: 'Profe Prueba',
            email: teacherEmail,
            password: 'secret123',
            role: 'teacher',
        }),
    });
    const teacherData = await regTeacher.json();
    assert.equal(regTeacher.status, 201);
    assert.ok(teacherData.token);
    teacherToken = teacherData.token;

    // registrar estudiante
    const regStudent = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            name: 'Alumno Prueba',
            email: studentEmail,
            password: 'secret123',
            role: 'student',
        }),
    });
    const studentData = await regStudent.json();
    assert.equal(regStudent.status, 201);
    assert.ok(studentData.token);
    studentToken = studentData.token;

    // profe crea grupo
    const createGroup = await fetch(`${baseUrl}/api/groups`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${teacherToken}`,
        },
        body: JSON.stringify({
            name: 'Grupo Test Semana 3',
            description: 'Grupo temporal para pruebas automatizadas',
        }),
    });
    const groupData = await createGroup.json();
    assert.equal(createGroup.status, 201);
    assert.ok(groupData.group.code);
    groupId = groupData.group.id;
    groupCode = groupData.group.code;

    // alumno se une con el codigo
    const joinGroup = await fetch(`${baseUrl}/api/groups/join`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({ code: groupCode }),
    });
    assert.equal(joinGroup.status, 201);
});

test('4. Crear examen de 5 preguntas y ocultar is_correct al alumno', async () => {
    const questions = [1, 2, 3, 4, 5].map((num) => ({
        question_text: `Pregunta de prueba ${num}`,
        points: 20,
        options: [
            { option_text: `Correcta ${num}`, is_correct: true },
            { option_text: `Incorrecta ${num}`, is_correct: false },
        ],
    }));

    const createQuiz = await fetch(`${baseUrl}/api/quizzes`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${teacherToken}`,
        },
        body: JSON.stringify({
            group_id: groupId,
            title: 'Examen Aceptacion 5 Preguntas',
            description: 'Prueba automatizada Semana 3',
            questions,
        }),
    });
    const quizData = await createQuiz.json();
    assert.equal(createQuiz.status, 201);
    quizId = quizData.quiz.id;

    // alumno consulta el examen: NO debe traer is_correct
    const getQuiz = await fetch(`${baseUrl}/api/quizzes/${quizId}`, {
        headers: { Authorization: `Bearer ${studentToken}` },
    });
    const detail = await getQuiz.json();
    assert.equal(getQuiz.status, 200);
    assert.equal(detail.questions.length, 5);

    for (const q of detail.questions) {
        for (const opt of q.options) {
            assert.equal(opt.is_correct, undefined);
        }
    }
});

test('5. Resolver examen, guardar en PostgreSQL y validar calificacion en backend (80/100)', async () => {
    const getQuiz = await fetch(`${baseUrl}/api/quizzes/${quizId}`, {
        headers: { Authorization: `Bearer ${studentToken}` },
    });
    const quiz = await getQuiz.json();

    // contestamos 4 bien (primera opcion) y 1 mal (segunda opcion) -> debe dar 80
    const answers = quiz.questions.map((q, index) => ({
        question_id: q.id,
        selected_option_id: index < 4 ? q.options[0].id : q.options[1].id,
    }));

    const submit = await fetch(`${baseUrl}/api/attempts`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({
            quiz_id: quizId,
            answers,
        }),
    });
    const result = await submit.json();

    assert.equal(submit.status, 201);
    assert.equal(result.summary.correct_count, 4);
    assert.equal(result.summary.total_questions, 5);
    assert.equal(result.summary.score, 80);
    attemptId = result.attempt.id;

    // checar que se pueda consultar el resultado guardado
    const saved = await fetch(`${baseUrl}/api/results/${attemptId}`, {
        headers: { Authorization: `Bearer ${studentToken}` },
    });
    const savedData = await saved.json();
    assert.equal(saved.status, 200);
    assert.equal(savedData.attempt.score, 80);
    assert.equal(savedData.details.length, 5);
});

test('6. Un intento finalizado no puede modificarse ni eliminarse (403)', async () => {
    const putRes = await fetch(`${baseUrl}/api/attempts/${attemptId}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${studentToken}`,
        },
        body: JSON.stringify({ score: 100 }),
    });
    assert.equal(putRes.status, 403);

    const delRes = await fetch(`${baseUrl}/api/attempts/${attemptId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${teacherToken}` },
    });
    assert.equal(delRes.status, 403);
});
