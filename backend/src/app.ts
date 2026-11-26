import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import { metrics } from '@opentelemetry/api';
import { authRouter } from './routes/auth';
import { usersRouter } from './routes/users';
import { logger } from './logger';

const meter = metrics.getMeter('users-api');
const requestCounter = meter.createCounter('app.http.requests', {
  description: 'Peticiones HTTP por endpoint y código de estado',
});
const durationHist = meter.createHistogram('app.http.duration', {
  description: 'Latencia por endpoint', unit: 'ms',
});

export const app = express();
app.use(cors());
app.use(express.json());

// Métricas + log estructurado por petición (endpoint, statusCode, latencia)
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    const route = req.route ? `${req.baseUrl}${req.route.path}` : req.path;
    const attrs = { route, method: req.method, status_code: res.statusCode };
    requestCounter.add(1, attrs);
    durationHist.record(ms, attrs);
    logger.info({ ...attrs, duration_ms: Math.round(ms) }, 'http_request');
  });
  next();
});

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);

app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

// Excepciones: se registran con stack en los logs
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  logger.error({ err }, 'Excepción no controlada');
  res.status(500).json({ error: 'Error interno del servidor' });
});
