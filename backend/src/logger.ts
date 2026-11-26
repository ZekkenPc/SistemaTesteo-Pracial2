import pino from 'pino';

// pino es auto-instrumentado: cada log se envía también a OpenObserve vía OTLP
export const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
