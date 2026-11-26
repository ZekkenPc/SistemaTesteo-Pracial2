import { Pool } from 'pg';
import bcrypt from 'bcryptjs';
import { config } from './config';
import { logger } from './logger';

export const pool = new Pool({ connectionString: config.databaseUrl });

export async function initDb(retries = 15): Promise<void> {
  for (let i = 1; i <= retries; i++) {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          name VARCHAR(100) NOT NULL,
          email VARCHAR(150) UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          role VARCHAR(10) NOT NULL DEFAULT 'user',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )`);
      const { rows } = await pool.query('SELECT id FROM users WHERE email = $1', [config.adminEmail]);
      if (rows.length === 0) {
        const hash = await bcrypt.hash(config.adminPassword, 10);
        await pool.query(
          'INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,$4)',
          ['Administrador', config.adminEmail, hash, 'admin']
        );
        logger.info({ email: config.adminEmail }, 'Usuario administrador creado');
      }
      logger.info('Base de datos lista');
      return;
    } catch (err) {
      logger.warn({ err, intento: i }, 'Esperando a la base de datos');
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error('No fue posible conectar con la base de datos');
}
