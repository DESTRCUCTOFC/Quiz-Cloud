import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from './db.js';

export const app = express();
const JWT_SECRET = process.env.JWT_SECRET || 'quizcloud_secreto_dev';

app.use(cors());
app.use(express.json());

// tipos basicos para typescript
interface UserPayload {
    id: number;
    name: string;
    email: string;
    role: 'teacher' | 'student';
}

interface AuthRequest extends Request {
    user?: UserPayload;
}

interface OptionInput {
    option_text?: string;
    is_correct?: boolean;
}

interface QuestionInput {
    question_text?: string;
    points?: number;
    options?: OptionInput[];
}

interface AnswerInput {
    question_id?: number;
    selected_option_id?: number;
}

// checa que un id sea entero positivo
function parsePositiveId(value: unknown): number | null {
    const num = Number(value);
    if (!Number.isInteger(num) || num <= 0) return null;
    return num;
}

// genera un codigo corto para compartir el grupo (ej. A7K9P2)
function generarCodigoGrupo(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
}

// revisa que la peticion traiga un token valido
function verificarToken(req: AuthRequest, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Necesitas iniciar sesión primero.' });
        return;
    }

    const token = authHeader.slice(7);
    try {
        const decoded = jwt.verify(token, JWT_SECRET) as UserPayload;
        req.user = decoded;
        next();
    } catch {
        res.status(401).json({ error: 'Tu sesión expiró o el token no es válido.' });
    }
}

// checa si el servidor y la bd estan vivos
app.get('/api/health', async (_req: Request, res: Response) => {
    try {
        await pool.query('SELECT 1');
        res.json({ status: 'ok', message: 'API y PostgreSQL conectados' });
    } catch (error) {
        console.error('Error en healthcheck:', error);
        res.status(500).json({ error: 'No se pudo conectar a PostgreSQL' });
    }
});

// ==================== CUENTAS (AUTH) ====================

// crear cuenta nueva de profesor o alumno
app.post('/api/auth/register', async (req: Request, res: Response) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = req.body?.role;

    if (name.length < 2 || name.length > 100) {
        res.status(400).json({ error: 'El nombre debe tener entre 2 y 100 caracteres.' });
        return;
    }
    if (!email || !email.includes('@') || email.length > 150) {
        res.status(400).json({ error: 'Escribe un correo válido.' });
        return;
    }
    if (password.length < 4) {
        res.status(400).json({ error: 'La contraseña debe tener al menos 4 caracteres.' });
        return;
    }
    if (role !== 'teacher' && role !== 'student') {
        res.status(400).json({ error: 'El rol debe ser teacher o student.' });
        return;
    }

    try {
        const passwordHash = await bcrypt.hash(password, 10);
        const existing = await pool.query(
            'SELECT id, name, email, role, password_hash FROM users WHERE email = $1',
            [email]
        );

        let user: UserPayload;

        if ((existing.rowCount ?? 0) > 0) {
            const found = existing.rows[0];
            // si la cuenta venia de semana 2 sin contraseña, aqui se la guardamos
            if (!found.password_hash) {
                const updated = await pool.query(
                    'UPDATE users SET name = $1, role = $2, password_hash = $3 WHERE id = $4 RETURNING id, name, email, role',
                    [name, role, passwordHash, found.id]
                );
                user = updated.rows[0];
            } else {
                res.status(409).json({ error: 'Ese correo ya está registrado. Mejor inicia sesión.' });
                return;
            }
        } else {
            const created = await pool.query(
                'INSERT INTO users (name, email, role, password_hash) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role',
                [name, email, role, passwordHash]
            );
            user = created.rows[0];
        }

        const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
        res.status(201).json({ token, user });
    } catch (error) {
        console.error('Error al registrar usuario:', error);
        res.status(500).json({ error: 'Error al crear la cuenta.' });
    }
});

// iniciar sesion con correo y contraseña
app.post('/api/auth/login', async (req: Request, res: Response) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
        res.status(400).json({ error: 'Ingresa tu correo y contraseña.' });
        return;
    }

    try {
        const result = await pool.query(
            'SELECT id, name, email, role, password_hash FROM users WHERE email = $1',
            [email]
        );

        if (result.rowCount === 0) {
            res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
            return;
        }

        const row = result.rows[0];
        if (!row.password_hash) {
            res.status(400).json({
                error: 'Cuenta sin contraseña. Ve a "Crear cuenta" con ese correo para activarla.',
            });
            return;
        }

        const coincide = await bcrypt.compare(password, row.password_hash);
        if (!coincide) {
            res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
            return;
        }

        const user: UserPayload = {
            id: row.id,
            name: row.name,
            email: row.email,
            role: row.role,
        };

        const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
        res.json({ token, user });
    } catch (error) {
        console.error('Error en login:', error);
        res.status(500).json({ error: 'Error al iniciar sesión.' });
    }
});

// devuelve quien esta logueado segun su token
app.get('/api/auth/me', verificarToken, (req: AuthRequest, res: Response) => {
    res.json({ user: req.user });
});

// ==================== GRUPOS ====================

// trae los grupos (profe ve los suyos, alumno ve en los que esta inscrito)
app.get('/api/groups', verificarToken, async (req: AuthRequest, res: Response) => {
    const user = req.user!;

    try {
        if (user.role === 'teacher') {
            const result = await pool.query(
                `SELECT g.id, g.name, g.description, g.code, g.created_at,
                        COUNT(DISTINCT gm.student_id)::int AS student_count,
                        COUNT(DISTINCT q.id)::int AS quiz_count
                 FROM groups g
                 LEFT JOIN group_members gm ON gm.group_id = g.id
                 LEFT JOIN quizzes q ON q.group_id = g.id
                 WHERE g.teacher_id = $1
                 GROUP BY g.id
                 ORDER BY g.created_at DESC`,
                [user.id]
            );
            res.json(result.rows);
            return;
        }

        const result = await pool.query(
            `SELECT g.id, g.name, g.description, g.code, u.name AS teacher_name, gm.joined_at,
                    COUNT(DISTINCT q.id)::int AS quiz_count
             FROM group_members gm
             INNER JOIN groups g ON g.id = gm.group_id
             INNER JOIN users u ON u.id = g.teacher_id
             LEFT JOIN quizzes q ON q.group_id = g.id
             WHERE gm.student_id = $1
             GROUP BY g.id, u.name, gm.joined_at
             ORDER BY gm.joined_at DESC`,
            [user.id]
        );
        res.json(result.rows);
    } catch (error) {
        console.error('Error al cargar grupos:', error);
        res.status(500).json({ error: 'Error al consultar los grupos.' });
    }
});

// crear grupo nuevo (solo profesor)
app.post('/api/groups', verificarToken, async (req: AuthRequest, res: Response) => {
    const user = req.user!;
    if (user.role !== 'teacher') {
        res.status(403).json({ error: 'Solo los profesores pueden crear grupos.' });
        return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';

    if (name.length < 2 || name.length > 120) {
        res.status(400).json({ error: 'El nombre del grupo debe tener entre 2 y 120 caracteres.' });
        return;
    }

    try {
        // genera un codigo que no exista todavia
        let code = generarCodigoGrupo();
        for (let i = 0; i < 5; i++) {
            const check = await pool.query('SELECT id FROM groups WHERE code = $1', [code]);
            if (check.rowCount === 0) break;
            code = generarCodigoGrupo();
        }

        const created = await pool.query(
            `INSERT INTO groups (name, description, code, teacher_id)
             VALUES ($1, $2, $3, $4)
             RETURNING id, name, description, code, teacher_id, created_at`,
            [name, description, code, user.id]
        );

        res.status(201).json({ message: 'Grupo creado', group: created.rows[0] });
    } catch (error) {
        console.error('Error al crear grupo:', error);
        res.status(500).json({ error: 'Error al crear el grupo.' });
    }
});

// unirse a un grupo con codigo (solo estudiante)
app.post('/api/groups/join', verificarToken, async (req: AuthRequest, res: Response) => {
    const user = req.user!;
    if (user.role !== 'student') {
        res.status(403).json({ error: 'Solo los estudiantes pueden unirse a grupos.' });
        return;
    }

    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    if (code.length < 4) {
        res.status(400).json({ error: 'Escribe un código de grupo válido.' });
        return;
    }

    try {
        const groupRes = await pool.query(
            `SELECT g.id, g.name, g.code, u.name AS teacher_name
             FROM groups g
             INNER JOIN users u ON u.id = g.teacher_id
             WHERE g.code = $1`,
            [code]
        );

        if (groupRes.rowCount === 0) {
            res.status(404).json({ error: 'No existe ningún grupo con ese código.' });
            return;
        }

        const group = groupRes.rows[0];
        const alreadyIn = await pool.query(
            'SELECT id FROM group_members WHERE group_id = $1 AND student_id = $2',
            [group.id, user.id]
        );

        if ((alreadyIn.rowCount ?? 0) > 0) {
            res.status(409).json({ error: 'Ya estás inscrito en este grupo.' });
            return;
        }

        await pool.query(
            'INSERT INTO group_members (group_id, student_id) VALUES ($1, $2)',
            [group.id, user.id]
        );

        res.status(201).json({ message: `Te uniste al grupo "${group.name}"`, group });
    } catch (error) {
        console.error('Error al unirse al grupo:', error);
        res.status(500).json({ error: 'Error al unirte al grupo.' });
    }
});

// borrar grupo (solo el profe dueño)
app.delete('/api/groups/:id', verificarToken, async (req: AuthRequest, res: Response) => {
    const user = req.user!;
    if (user.role !== 'teacher') {
        res.status(403).json({ error: 'Solo los profesores pueden eliminar grupos.' });
        return;
    }

    const groupId = parsePositiveId(req.params.id);
    if (!groupId) {
        res.status(400).json({ error: 'ID de grupo inválido.' });
        return;
    }

    try {
        const deleted = await pool.query(
            'DELETE FROM groups WHERE id = $1 AND teacher_id = $2 RETURNING id, name',
            [groupId, user.id]
        );

        if (deleted.rowCount === 0) {
            res.status(404).json({ error: 'Grupo no encontrado o no te pertenece.' });
            return;
        }

        res.json({ message: 'Grupo eliminado', group: deleted.rows[0] });
    } catch (error) {
        console.error('Error al eliminar grupo:', error);
        res.status(500).json({ error: 'Error al eliminar el grupo.' });
    }
});

// ==================== CUESTIONARIOS ====================

// listar examenes segun el rol (opcional ?group_id=X)
app.get('/api/quizzes', verificarToken, async (req: AuthRequest, res: Response) => {
    const user = req.user!;
    const groupIdParam = req.query.group_id;
    let filterGroupId: number | null = null;

    if (groupIdParam !== undefined && groupIdParam !== '') {
        filterGroupId = parsePositiveId(String(groupIdParam));
        if (!filterGroupId) {
            res.status(400).json({ error: 'El group_id debe ser un entero positivo.' });
            return;
        }
    }

    try {
        if (user.role === 'teacher') {
            const params: Array<number> = [user.id];
            let whereExtra = '';
            if (filterGroupId) {
                params.push(filterGroupId);
                whereExtra = ' AND q.group_id = $2';
            }

            const result = await pool.query(
                `SELECT q.id, q.title, q.description, q.group_id, q.time_limit_minutes,
                        g.name AS group_name, q.created_at,
                        COUNT(DISTINCT qu.id)::int AS question_count,
                        COUNT(DISTINCT a.id)::int AS attempt_count
                 FROM quizzes q
                 LEFT JOIN groups g ON g.id = q.group_id
                 LEFT JOIN questions qu ON qu.quiz_id = q.id
                 LEFT JOIN attempts a ON a.quiz_id = q.id
                 WHERE q.teacher_id = $1${whereExtra}
                 GROUP BY q.id, g.name
                 ORDER BY q.created_at DESC`,
                params
            );
            res.json(
                result.rows.map((row) => ({
                    ...row,
                    time_limit_minutes: Number(row.time_limit_minutes || 10),
                }))
            );
            return;
        }

        // el alumno ve examenes de sus grupos y si ya realizo cada uno
        const params: Array<number> = [user.id];
        let whereExtra = '';
        if (filterGroupId) {
            params.push(filterGroupId);
            whereExtra = ' AND q.group_id = $2';
        }

        const result = await pool.query(
            `SELECT q.id, q.title, q.description, q.group_id, q.time_limit_minutes,
                    g.name AS group_name, u.name AS teacher_name, q.created_at,
                    COUNT(DISTINCT qu.id)::int AS question_count,
                    MAX(a.id)::int AS my_attempt_id,
                    MAX(a.score) AS my_score
             FROM quizzes q
             INNER JOIN groups g ON g.id = q.group_id
             INNER JOIN group_members gm ON gm.group_id = g.id
             INNER JOIN users u ON u.id = g.teacher_id
             LEFT JOIN questions qu ON qu.quiz_id = q.id
             LEFT JOIN attempts a ON a.quiz_id = q.id AND a.student_id = $1
             WHERE gm.student_id = $1${whereExtra}
             GROUP BY q.id, g.name, u.name
             ORDER BY q.created_at DESC`,
            params
        );
        res.json(
            result.rows.map((row) => ({
                ...row,
                time_limit_minutes: Number(row.time_limit_minutes || 10),
                my_attempt_id: row.my_attempt_id ? Number(row.my_attempt_id) : null,
                my_score: row.my_score !== null ? Number(row.my_score) : null,
            }))
        );
    } catch (error) {
        console.error('Error al cargar cuestionarios:', error);
        res.status(500).json({ error: 'Error al consultar cuestionarios.' });
    }
});

// traer un cuestionario para contestar (sin is_correct para evitar trampa)
app.get('/api/quizzes/:id', verificarToken, async (req: AuthRequest, res: Response) => {
    const user = req.user!;
    const quizId = parsePositiveId(req.params.id);
    if (!quizId) {
        res.status(400).json({ error: 'El ID del cuestionario debe ser un entero positivo.' });
        return;
    }

    try {
        const quizRes = await pool.query(
            `SELECT q.id, q.title, q.description, q.teacher_id, q.group_id, q.time_limit_minutes,
                    g.name AS group_name, u.name AS teacher_name, q.created_at
             FROM quizzes q
             LEFT JOIN groups g ON g.id = q.group_id
             LEFT JOIN users u ON u.id = q.teacher_id
             WHERE q.id = $1`,
            [quizId]
        );

        if (quizRes.rowCount === 0) {
            res.status(404).json({ error: 'Cuestionario no encontrado.' });
            return;
        }

        const quiz = quizRes.rows[0];

        // checar permiso segun rol
        if (user.role === 'teacher' && quiz.teacher_id !== user.id) {
            res.status(403).json({ error: 'Este cuestionario pertenece a otro profesor.' });
            return;
        }
        if (user.role === 'student') {
            if (quiz.group_id) {
                const member = await pool.query(
                    'SELECT id FROM group_members WHERE group_id = $1 AND student_id = $2',
                    [quiz.group_id, user.id]
                );
                if (member.rowCount === 0) {
                    res.status(403).json({ error: 'No perteneces al grupo de este cuestionario.' });
                    return;
                }
            }

            // un alumno solo puede realizar cada examen una vez
            const existingAttempt = await pool.query(
                'SELECT id FROM attempts WHERE quiz_id = $1 AND student_id = $2 LIMIT 1',
                [quizId, user.id]
            );
            if ((existingAttempt.rowCount ?? 0) > 0) {
                res.status(409).json({
                    error: 'Ya realizaste este examen. Solo se permite un intento.',
                });
                return;
            }
        }

        const questionsRes = await pool.query(
            'SELECT id, question_text, points FROM questions WHERE quiz_id = $1 ORDER BY id ASC',
            [quizId]
        );

        // aqui NO mandamos is_correct
        const optionsRes = await pool.query(
            `SELECT o.id, o.question_id, o.option_text
             FROM options o
             INNER JOIN questions qu ON qu.id = o.question_id
             WHERE qu.quiz_id = $1
             ORDER BY o.id ASC`,
            [quizId]
        );

        const optionsByQuestion = new Map<number, Array<{ id: number; option_text: string }>>();
        for (const opt of optionsRes.rows) {
            const list = optionsByQuestion.get(opt.question_id) || [];
            list.push({ id: opt.id, option_text: opt.option_text });
            optionsByQuestion.set(opt.question_id, list);
        }

        res.json({
            ...quiz,
            time_limit_minutes: Number(quiz.time_limit_minutes || 10),
            questions: questionsRes.rows.map((q) => ({
                ...q,
                options: optionsByQuestion.get(q.id) || [],
            })),
        });
    } catch (error) {
        console.error('Error al cargar detalle del cuestionario:', error);
        res.status(500).json({ error: 'Error al cargar el cuestionario.' });
    }
});

// crear cuestionario dentro de un grupo (solo profesor)
app.post('/api/quizzes', verificarToken, async (req: AuthRequest, res: Response) => {
    const user = req.user!;
    if (user.role !== 'teacher') {
        res.status(403).json({ error: 'Solo los profesores pueden crear cuestionarios.' });
        return;
    }

    const groupId = parsePositiveId(req.body?.group_id);
    const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const rawDescription =
        typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const rawQuestions = req.body?.questions;
    const timeLimit =
        req.body?.time_limit_minutes === undefined ? 10 : Number(req.body.time_limit_minutes);

    if (!groupId) {
        res.status(400).json({ error: 'Selecciona el grupo al que pertenece este cuestionario.' });
        return;
    }
    if (rawTitle.length < 3 || rawTitle.length > 200) {
        res.status(400).json({ error: 'El título debe tener entre 3 y 200 caracteres.' });
        return;
    }
    if (!Number.isInteger(timeLimit) || timeLimit < 1 || timeLimit > 180) {
        res.status(400).json({ error: 'El tiempo límite debe ser entre 1 y 180 minutos.' });
        return;
    }
    if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
        res.status(400).json({ error: 'Debes agregar al menos una pregunta.' });
        return;
    }

    // validar preguntas y opciones antes de guardar
    const normalizedQuestions: Array<{
        question_text: string;
        points: number;
        options: Array<{ option_text: string; is_correct: boolean }>;
    }> = [];

    for (let i = 0; i < rawQuestions.length; i++) {
        const q = rawQuestions[i] as QuestionInput;
        const questionText =
            typeof q?.question_text === 'string' ? q.question_text.trim() : '';

        if (!questionText) {
            res.status(400).json({ error: `La pregunta ${i + 1} no puede estar vacía.` });
            return;
        }

        const points = q?.points === undefined ? 10 : Number(q.points);
        if (!Number.isInteger(points) || points <= 0 || points > 100) {
            res.status(400).json({
                error: `Los puntos de la pregunta ${i + 1} deben ser un entero entre 1 y 100.`,
            });
            return;
        }

        if (!Array.isArray(q?.options) || q.options.length < 2) {
            res.status(400).json({
                error: `La pregunta ${i + 1} debe tener al menos 2 opciones.`,
            });
            return;
        }

        const normalizedOptions: Array<{ option_text: string; is_correct: boolean }> = [];
        for (let j = 0; j < q.options.length; j++) {
            const opt = q.options[j] as OptionInput;
            const optionText =
                typeof opt?.option_text === 'string' ? opt.option_text.trim() : '';

            if (!optionText) {
                res.status(400).json({
                    error: `La opción ${j + 1} de la pregunta ${i + 1} no puede estar vacía.`,
                });
                return;
            }

            normalizedOptions.push({
                option_text: optionText,
                is_correct: Boolean(opt?.is_correct),
            });
        }

        const correctCount = normalizedOptions.filter((opt) => opt.is_correct).length;
        if (correctCount !== 1) {
            res.status(400).json({
                error: `La pregunta ${i + 1} debe tener exactamente una opción correcta.`,
            });
            return;
        }

        normalizedQuestions.push({
            question_text: questionText,
            points,
            options: normalizedOptions,
        });
    }

    const client = await pool.connect();
    try {
        // checar que el grupo si sea de este profe
        const groupCheck = await client.query(
            'SELECT id FROM groups WHERE id = $1 AND teacher_id = $2',
            [groupId, user.id]
        );
        if (groupCheck.rowCount === 0) {
            res.status(403).json({ error: 'El grupo seleccionado no existe o no te pertenece.' });
            return;
        }

        // transaccion: se guarda todo completo o no se guarda nada
        await client.query('BEGIN');

        const quizRes = await client.query(
            `INSERT INTO quizzes (title, description, teacher_id, group_id, time_limit_minutes)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id, title, description, group_id, time_limit_minutes, created_at`,
            [rawTitle, rawDescription, user.id, groupId, timeLimit]
        );
        const quizId = quizRes.rows[0].id;

        for (const q of normalizedQuestions) {
            const questionRes = await client.query(
                'INSERT INTO questions (quiz_id, question_text, points) VALUES ($1, $2, $3) RETURNING id',
                [quizId, q.question_text, q.points]
            );
            const questionId = questionRes.rows[0].id;

            for (const opt of q.options) {
                await client.query(
                    'INSERT INTO options (question_id, option_text, is_correct) VALUES ($1, $2, $3)',
                    [questionId, opt.option_text, opt.is_correct]
                );
            }
        }

        await client.query('COMMIT');
        res.status(201).json({ message: 'Cuestionario creado', quiz: quizRes.rows[0] });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error al guardar el cuestionario:', error);
        res.status(500).json({ error: 'Error interno al guardar el cuestionario.' });
    } finally {
        client.release();
    }
});

// eliminar cuestionario (solo el profe dueño)
app.delete('/api/quizzes/:id', verificarToken, async (req: AuthRequest, res: Response) => {
    const user = req.user!;
    if (user.role !== 'teacher') {
        res.status(403).json({ error: 'Solo los profesores pueden eliminar cuestionarios.' });
        return;
    }

    const quizId = parsePositiveId(req.params.id);
    if (!quizId) {
        res.status(400).json({ error: 'ID de cuestionario inválido.' });
        return;
    }

    try {
        const deleted = await pool.query(
            'DELETE FROM quizzes WHERE id = $1 AND teacher_id = $2 RETURNING id, title',
            [quizId, user.id]
        );

        if (deleted.rowCount === 0) {
            res.status(404).json({ error: 'Cuestionario no encontrado o no te pertenece.' });
            return;
        }

        res.json({ message: 'Cuestionario eliminado', quiz: deleted.rows[0] });
    } catch (error) {
        console.error('Error al eliminar cuestionario:', error);
        res.status(500).json({ error: 'Error al eliminar el cuestionario.' });
    }
});

// ==================== INTENTOS Y CALIFICACION ====================

// calificar el examen en el backend y guardar el intento
const handleCreateAttempt = async (req: AuthRequest, res: Response) => {
    const user = req.user!;
    const quizId = parsePositiveId(req.params.id ?? req.body?.quiz_id);
    if (!quizId) {
        res.status(400).json({ error: 'El ID del cuestionario debe ser un entero positivo.' });
        return;
    }

    const timeExpired = Boolean(req.body?.time_expired);
    const rawAnswers = Array.isArray(req.body?.answers) ? req.body.answers : [];

    // si se envio normal, debe traer respuestas; si se acabo el tiempo, se califica lo que alcanzo
    if (!timeExpired && rawAnswers.length === 0) {
        res.status(400).json({ error: 'Debes enviar al menos una respuesta.' });
        return;
    }

    const submittedMap = new Map<number, number>();
    for (const item of rawAnswers as AnswerInput[]) {
        const questionId = parsePositiveId(item?.question_id);
        const optionId = parsePositiveId(item?.selected_option_id);

        if (questionId && optionId) {
            submittedMap.set(questionId, optionId);
        } else if (!timeExpired) {
            res.status(400).json({ error: 'Formato inválido en las respuestas enviadas.' });
            return;
        }
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const quizRes = await client.query(
            'SELECT id, title, group_id FROM quizzes WHERE id = $1',
            [quizId]
        );
        if (quizRes.rowCount === 0) {
            await client.query('ROLLBACK');
            res.status(404).json({ error: 'Cuestionario no encontrado.' });
            return;
        }

        const quiz = quizRes.rows[0];

        // revisar que el alumno pertenezca al grupo del examen
        if (user.role === 'student' && quiz.group_id) {
            const member = await client.query(
                'SELECT id FROM group_members WHERE group_id = $1 AND student_id = $2',
                [quiz.group_id, user.id]
            );
            if (member.rowCount === 0) {
                await client.query('ROLLBACK');
                res.status(403).json({ error: 'No perteneces al grupo de este examen.' });
                return;
            }
        }

        // impedir que el mismo usuario conteste el examen mas de una vez
        const alreadyAttempted = await client.query(
            'SELECT id FROM attempts WHERE quiz_id = $1 AND student_id = $2 LIMIT 1',
            [quizId, user.id]
        );
        if ((alreadyAttempted.rowCount ?? 0) > 0) {
            await client.query('ROLLBACK');
            res.status(409).json({
                error: 'Ya realizaste este examen. Solo se permite un intento.',
            });
            return;
        }

        const questionsRes = await client.query(
            'SELECT id, question_text, points FROM questions WHERE quiz_id = $1 ORDER BY id ASC',
            [quizId]
        );

        if (questionsRes.rowCount === 0) {
            await client.query('ROLLBACK');
            res.status(400).json({ error: 'Este cuestionario no tiene preguntas.' });
            return;
        }

        // aqui si consultamos is_correct porque estamos del lado del servidor
        const optionsRes = await client.query(
            `SELECT o.id, o.question_id, o.option_text, o.is_correct
             FROM options o
             INNER JOIN questions qu ON qu.id = o.question_id
             WHERE qu.quiz_id = $1`,
            [quizId]
        );

        const optionsByQuestion = new Map<
            number,
            Array<{ id: number; option_text: string; is_correct: boolean }>
        >();

        for (const opt of optionsRes.rows) {
            const list = optionsByQuestion.get(opt.question_id) || [];
            list.push({
                id: opt.id,
                option_text: opt.option_text,
                is_correct: Boolean(opt.is_correct),
            });
            optionsByQuestion.set(opt.question_id, list);
        }

        let totalPoints = 0;
        let earnedPoints = 0;
        let correctCount = 0;

        const details: Array<{
            question_id: number;
            question_text: string;
            selected_option_id: number | null;
            selected_option_text: string;
            correct_option_text: string;
            is_correct: boolean;
            points_earned: number;
            points_possible: number;
        }> = [];

        for (const q of questionsRes.rows) {
            const qOptions = optionsByQuestion.get(q.id) || [];
            const correctOption = qOptions.find((opt) => opt.is_correct);
            const pointsPossible = Number(q.points);
            const selectedOptionId = submittedMap.get(q.id);

            if (!selectedOptionId) {
                if (!timeExpired) {
                    await client.query('ROLLBACK');
                    res.status(400).json({
                        error: 'Debes responder todas las preguntas antes de enviar.',
                    });
                    return;
                }

                // si se acabo el tiempo, la pregunta sin contestar vale 0 puntos
                totalPoints += pointsPossible;
                details.push({
                    question_id: q.id,
                    question_text: q.question_text,
                    selected_option_id: null,
                    selected_option_text: 'Sin responder',
                    correct_option_text: correctOption?.option_text || '',
                    is_correct: false,
                    points_earned: 0,
                    points_possible: pointsPossible,
                });
                continue;
            }

            const chosenOption = qOptions.find((opt) => opt.id === selectedOptionId);
            if (!chosenOption) {
                await client.query('ROLLBACK');
                res.status(400).json({
                    error: `Opción inválida en la pregunta "${q.question_text}".`,
                });
                return;
            }

            const isCorrect = chosenOption.is_correct;
            const pointsEarned = isCorrect ? pointsPossible : 0;

            totalPoints += pointsPossible;
            earnedPoints += pointsEarned;
            if (isCorrect) correctCount += 1;

            details.push({
                question_id: q.id,
                question_text: q.question_text,
                selected_option_id: chosenOption.id,
                selected_option_text: chosenOption.option_text,
                correct_option_text: correctOption?.option_text || '',
                is_correct: isCorrect,
                points_earned: pointsEarned,
                points_possible: pointsPossible,
            });
        }

        const score =
            totalPoints > 0 ? Number(((earnedPoints / totalPoints) * 100).toFixed(2)) : 0;

        const attemptRes = await client.query(
            `INSERT INTO attempts (quiz_id, student_id, student_name, score, status)
             VALUES ($1, $2, $3, $4, 'completed')
             RETURNING id, quiz_id, student_id, student_name, score, status, completed_at`,
            [quizId, user.id, user.name, score]
        );
        const attempt = attemptRes.rows[0];

        for (const item of details) {
            if (item.selected_option_id !== null) {
                await client.query(
                    'INSERT INTO answers (attempt_id, question_id, selected_option_id) VALUES ($1, $2, $3)',
                    [attempt.id, item.question_id, item.selected_option_id]
                );
            }
        }

        await client.query('COMMIT');

        res.status(201).json({
            message: 'Intento guardado y calificado correctamente.',
            attempt: {
                ...attempt,
                score: Number(attempt.score),
                quiz_title: quiz.title,
            },
            summary: {
                earned_points: earnedPoints,
                total_points: totalPoints,
                correct_count: correctCount,
                total_questions: questionsRes.rows.length,
                score,
            },
            details,
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error al registrar intento:', error);
        res.status(500).json({ error: 'Error interno al guardar el intento.' });
    } finally {
        client.release();
    }
};

app.post('/api/attempts', verificarToken, handleCreateAttempt);
app.post('/api/quizzes/:id/attempts', verificarToken, handleCreateAttempt);

// regla del proyecto: un intento finalizado no se puede modificar ni borrar
app.all('/api/attempts/:attemptId', verificarToken, (req: AuthRequest, res: Response) => {
    if (req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE') {
        res.status(403).json({
            error: 'Un intento finalizado no puede alterarse ni eliminarse sin registro.',
        });
        return;
    }
    res.status(405).json({ error: 'Método no permitido.' });
});

// historial de intentos (profe ve los de sus examenes, alumno solo los suyos)
app.get('/api/attempts', verificarToken, async (req: AuthRequest, res: Response) => {
    const user = req.user!;
    const groupIdQuery = req.query.group_id;
    let filterGroupId: number | null = null;

    if (groupIdQuery !== undefined && groupIdQuery !== '') {
        filterGroupId = parsePositiveId(String(groupIdQuery));
        if (!filterGroupId) {
            res.status(400).json({ error: 'El parámetro group_id debe ser un entero positivo.' });
            return;
        }
    }

    try {
        if (user.role === 'teacher') {
            const params: Array<number> = [user.id];
            let whereExtra = '';
            if (filterGroupId) {
                params.push(filterGroupId);
                whereExtra = ' AND q.group_id = $2';
            }

            const result = await pool.query(
                `SELECT a.id, a.quiz_id, a.student_id, q.title AS quiz_title,
                        g.name AS group_name, a.student_name, a.score, a.status, a.completed_at
                 FROM attempts a
                 INNER JOIN quizzes q ON q.id = a.quiz_id
                 LEFT JOIN groups g ON g.id = q.group_id
                 WHERE q.teacher_id = $1${whereExtra}
                 ORDER BY a.completed_at DESC
                 LIMIT 100`,
                params
            );

            res.json(result.rows.map((row) => ({ ...row, score: Number(row.score) })));
            return;
        }

        const result = await pool.query(
            `SELECT a.id, a.quiz_id, a.student_id, q.title AS quiz_title,
                    g.name AS group_name, u.name AS teacher_name,
                    a.student_name, a.score, a.status, a.completed_at
             FROM attempts a
             INNER JOIN quizzes q ON q.id = a.quiz_id
             LEFT JOIN groups g ON g.id = q.group_id
             LEFT JOIN users u ON u.id = q.teacher_id
             WHERE a.student_id = $1
             ORDER BY a.completed_at DESC
             LIMIT 100`,
            [user.id]
        );

        res.json(result.rows.map((row) => ({ ...row, score: Number(row.score) })));
    } catch (error) {
        console.error('Error al obtener intentos:', error);
        res.status(500).json({ error: 'Error al consultar el historial de intentos.' });
    }
});

// detalle completo de un resultado individual
app.get('/api/results/:attemptId', verificarToken, async (req: AuthRequest, res: Response) => {
    const user = req.user!;
    const attemptId = parsePositiveId(req.params.attemptId);
    if (!attemptId) {
        res.status(400).json({ error: 'El ID del intento debe ser un entero positivo.' });
        return;
    }

    try {
        const attemptRes = await pool.query(
            `SELECT a.id, a.quiz_id, a.student_id, a.student_name, a.score, a.status, a.completed_at,
                    q.title AS quiz_title, q.teacher_id, g.name AS group_name
             FROM attempts a
             INNER JOIN quizzes q ON q.id = a.quiz_id
             LEFT JOIN groups g ON g.id = q.group_id
             WHERE a.id = $1`,
            [attemptId]
        );

        if (attemptRes.rowCount === 0) {
            res.status(404).json({ error: 'Resultado no encontrado.' });
            return;
        }

        const attempt = attemptRes.rows[0];

        // solo lo puede ver el alumno dueño o el profe del examen
        if (user.role === 'student' && attempt.student_id !== user.id) {
            res.status(403).json({ error: 'No tienes permiso para ver este resultado.' });
            return;
        }
        if (user.role === 'teacher' && attempt.teacher_id !== user.id) {
            res.status(403).json({ error: 'Este resultado pertenece a otro profesor.' });
            return;
        }

        const detailsRes = await pool.query(
            `SELECT qu.id AS question_id,
                    qu.question_text,
                    qu.points AS points_possible,
                    ans.selected_option_id,
                    sel.option_text AS selected_option_text,
                    sel.is_correct,
                    corr.option_text AS correct_option_text
             FROM questions qu
             LEFT JOIN answers ans ON ans.question_id = qu.id AND ans.attempt_id = $1
             LEFT JOIN options sel ON sel.id = ans.selected_option_id
             LEFT JOIN options corr ON corr.question_id = qu.id AND corr.is_correct = TRUE
             WHERE qu.quiz_id = $2
             ORDER BY qu.id ASC`,
            [attemptId, attempt.quiz_id]
        );

        let earnedPoints = 0;
        let totalPoints = 0;
        let correctCount = 0;

        const details = detailsRes.rows.map((row) => {
            const pointsPossible = Number(row.points_possible);
            const isCorrect = Boolean(row.is_correct);
            const pointsEarned = isCorrect ? pointsPossible : 0;

            totalPoints += pointsPossible;
            earnedPoints += pointsEarned;
            if (isCorrect) correctCount += 1;

            return {
                question_id: row.question_id,
                question_text: row.question_text,
                selected_option_id: row.selected_option_id || null,
                selected_option_text: row.selected_option_text || 'Sin responder',
                correct_option_text: row.correct_option_text || '',
                is_correct: isCorrect,
                points_earned: pointsEarned,
                points_possible: pointsPossible,
            };
        });

        res.json({
            attempt: {
                ...attempt,
                score: Number(attempt.score),
            },
            summary: {
                earned_points: earnedPoints,
                total_points: totalPoints,
                correct_count: correctCount,
                total_questions: details.length,
                score: Number(attempt.score),
            },
            details,
        });
    } catch (error) {
        console.error('Error al cargar resultado individual:', error);
        res.status(500).json({ error: 'Error al consultar el resultado.' });
    }
});

// ruta no encontrada
app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Ruta no encontrada en el API.' });
});

// manejo general de errores (ej. json mal formado)
app.use((err: Error, _req: Request, res: Response, next: NextFunction) => {
    void next;
    if (err instanceof SyntaxError && 'body' in err) {
        res.status(400).json({ error: 'El JSON enviado tiene un error de formato.' });
        return;
    }
    console.error('Error no controlado:', err);
    res.status(500).json({ error: 'Error interno del servidor.' });
});
