import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { pool } from '../db';
import { requireAdmin, requireAuth } from '../auth';
import { logger } from '../logger';

export const usersRouter = Router();
usersRouter.use(requireAuth);

const COLS = 'id, name, email, role, created_at';

const createSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(['admin', 'user']).default('user'),
});
const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  email: z.string().email().optional(),
  password: z.string().min(6).optional(),
  role: z.enum(['admin', 'user']).optional(),
});

const isDup = (e: any) => e?.code === '23505';

usersRouter.get('/', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT ${COLS} FROM users ORDER BY id`);
    res.json(rows);
  } catch (e) { next(e); }
});

usersRouter.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT ${COLS} FROM users WHERE id = $1`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json(rows[0]);
  } catch (e) { next(e); }
});

usersRouter.post('/', requireAdmin, async (req, res, next) => {
  try {
    const p = createSchema.safeParse(req.body);
    if (!p.success) return res.status(400).json({ error: 'Datos inválidos', detalles: p.error.flatten() });
    const hash = await bcrypt.hash(p.data.password, 10);
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING ${COLS}`,
      [p.data.name, p.data.email, hash, p.data.role]
    );
    logger.info({ userId: rows[0].id }, 'Usuario creado');
    res.status(201).json(rows[0]);
  } catch (e) {
    if (isDup(e)) return res.status(409).json({ error: 'El correo ya existe' });
    next(e);
  }
});

usersRouter.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const p = updateSchema.safeParse(req.body);
    if (!p.success) return res.status(400).json({ error: 'Datos inválidos', detalles: p.error.flatten() });
    const d = p.data;
    const hash = d.password ? await bcrypt.hash(d.password, 10) : null;
    const { rows } = await pool.query(
      `UPDATE users SET
         name = COALESCE($1, name),
         email = COALESCE($2, email),
         role = COALESCE($3, role),
         password_hash = COALESCE($4, password_hash)
       WHERE id = $5 RETURNING ${COLS}`,
      [d.name ?? null, d.email ?? null, d.role ?? null, hash, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado' });
    logger.info({ userId: rows[0].id }, 'Usuario actualizado');
    res.json(rows[0]);
  } catch (e) {
    if (isDup(e)) return res.status(409).json({ error: 'El correo ya existe' });
    next(e);
  }
});

usersRouter.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    if (Number(req.params.id) === req.user!.id) {
      return res.status(400).json({ error: 'No puedes eliminar tu propio usuario' });
    }
    const { rowCount } = await pool.query('DELETE FROM users WHERE id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Usuario no encontrado' });
    logger.info({ userId: Number(req.params.id) }, 'Usuario eliminado');
    res.status(204).send();
  } catch (e) { next(e); }
});
