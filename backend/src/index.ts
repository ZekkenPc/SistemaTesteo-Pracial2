import { app } from './app';
import { config } from './config';
import { initDb } from './db';
import { logger } from './logger';

initDb()
  .then(() => app.listen(config.port, () => logger.info(`API escuchando en puerto ${config.port}`)))
  .catch((err) => {
    logger.error({ err }, 'Fallo al iniciar');
    process.exit(1);
  });
