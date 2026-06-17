import { createLogger, format, transports } from 'winston';
import path from 'path';
import { config } from './env';

const { combine, timestamp, printf, colorize, errors, json } = format;

const devFormat = printf(({ level, message, timestamp: ts, stack, ...meta }) => {
  const metaStr = Object.keys(meta).length ? `\n${JSON.stringify(meta, null, 2)}` : '';
  return `${String(ts)} [${level}]: ${stack ?? String(message)}${metaStr}`;
});

const logger = createLogger({
  level: config.server.isDev ? 'debug' : 'info',
  format: combine(
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    errors({ stack: true }),
  ),
  transports: [
    // Console — pretty in dev, JSON in prod
    new transports.Console({
      format: config.server.isDev
        ? combine(colorize({ all: true }), devFormat)
        : combine(json()),
    }),

    // Error log file
    new transports.File({
      filename: path.join('logs', 'error.log'),
      level: 'error',
      format: combine(json()),
    }),

    // Combined log file
    new transports.File({
      filename: path.join('logs', 'combined.log'),
      format: combine(json()),
    }),
  ],
  exceptionHandlers: [
    new transports.File({ filename: path.join('logs', 'exceptions.log') }),
  ],
  rejectionHandlers: [
    new transports.File({ filename: path.join('logs', 'rejections.log') }),
  ],
});

export default logger;