import { createApp } from './app.js';
import { config } from './infrastructure/config/index.js';
import { logger } from './infrastructure/logger/index.js';
import { initDatabase, closeDatabase } from './infrastructure/database/index.js';

function main() {
  try {
    // Initialize database
    initDatabase();
    logger.info('Database initialized');

    // Create application
    const app = createApp();

    // Start server
    const server = app.listen(config.port, () => {
      logger.info({ port: config.port, env: config.env }, 'Server started');
    });

    // Graceful shutdown
    const shutdown = (signal: string) => {
      logger.info({ signal }, 'Shutdown signal received');

      server.close(() => {
        logger.info('HTTP server closed');
        closeDatabase();
        process.exit(0);
      });

      // Force exit after 10 seconds
      setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => { shutdown('SIGTERM'); });
    process.on('SIGINT', () => { shutdown('SIGINT'); });
  } catch (error) {
    logger.fatal(error, 'Failed to start server');
    process.exit(1);
  }
}

main();
