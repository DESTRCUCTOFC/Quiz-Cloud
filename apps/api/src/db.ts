import 'dotenv/config';
import { Pool } from 'pg';

// conexion a postgres (sirve en docker local y en render)
const dbUrl = process.env.DATABASE_URL || '';
const usarSSL =
    process.env.RENDER === 'true' ||
    dbUrl.includes('render.com') ||
    dbUrl.includes('sslmode=require');

export const pool = new Pool(
    dbUrl
        ? {
              connectionString: dbUrl,
              ssl: usarSSL ? { rejectUnauthorized: false } : false,
          }
        : {
              host: process.env.DB_HOST || 'localhost',
              port: Number(process.env.DB_PORT || 5432),
              user: process.env.DB_USER || 'quizuser',
              password: process.env.DB_PASSWORD || 'quizpass',
              database: process.env.DB_NAME || 'quizcloud',
          }
);

// crea las tablas y columnas de semana 3 si todavia no existen
export async function initDatabase() {
    await pool.query(`
        ALTER TABLE users
        ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);
    `);

    await pool.query(`
        CREATE TABLE IF NOT EXISTS groups (
            id SERIAL PRIMARY KEY,
            name VARCHAR(120) NOT NULL,
            description TEXT DEFAULT '',
            code VARCHAR(12) UNIQUE NOT NULL,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    `);

    await pool.query(`
        CREATE TABLE IF NOT EXISTS group_members (
            id SERIAL PRIMARY KEY,
            group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
            student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE (group_id, student_id)
        );
    `);

    await pool.query(`
        ALTER TABLE quizzes
        ADD COLUMN IF NOT EXISTS group_id INTEGER REFERENCES groups(id) ON DELETE CASCADE;
    `);

    await pool.query(`
        ALTER TABLE quizzes
        ADD COLUMN IF NOT EXISTS time_limit_minutes INTEGER DEFAULT 10;
    `);

    await pool.query(`
        ALTER TABLE attempts
        ADD COLUMN IF NOT EXISTS student_id INTEGER REFERENCES users(id) ON DELETE SET NULL;
    `);
}
