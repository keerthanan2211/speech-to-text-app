import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import authRoutes from './features/auth/auth.routes';
import transcriptsRoutes from './features/transcripts/transcripts.routes';
import transcribeRoutes from './features/transcribe/transcribe.routes';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(morgan(env.isProd ? 'combined' : 'dev'));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', whisperEnabled: env.enableWhisper });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/transcripts', transcriptsRoutes);
  app.use('/api/transcribe', transcribeRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
