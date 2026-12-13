import express from 'express';
import { loadServerConfig, type ServerConfig } from './config.ts';
import { createRateLimiter } from './middleware/rateLimit.ts';
import { createAnalyzeRouter } from './routes/analyze.ts';
import { createReportsRouter } from './routes/reports.ts';
import { createResourcesRouter } from './routes/resources.ts';
import { OpenRouterAIService, type EmergencyAIService } from './services/aiService.ts';
import { ReportService } from './services/reportService.ts';
import { ResourceDiscoveryService } from './services/resourceService.ts';

export interface AppDependencies {
  config?: ServerConfig;
  aiService?: EmergencyAIService;
  resourceService?: ResourceDiscoveryService;
  reportService?: ReportService;
  rateLimitMaxAnalyze?: number;
}

export function createApp(deps: AppDependencies = {}) {
  const config = deps.config ?? loadServerConfig();
  const aiService = deps.aiService ?? new OpenRouterAIService(config);
  const resourceService = deps.resourceService ?? new ResourceDiscoveryService();
  const reportService = deps.reportService ?? new ReportService(config.reportsFilePath);

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers (never use X-Frame-Options in embedded preview environments)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "frame-ancestors 'none'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: https:",
        "media-src 'self' data: blob:",
        "connect-src 'self' ws: wss:",
      ].join('; '),
    );
    next();
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  app.use(express.json({ limit: '2mb' }));

  const analyzeLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: deps.rateLimitMaxAnalyze ?? 20,
    keyPrefix: 'analyze',
  });

  const standardLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 90,
    keyPrefix: 'api',
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'LIFEBRIDGE AI',
      aiGateway: 'openrouter',
      model: config.openRouterModel,
      aiConfigured: Boolean(config.openRouterApiKey),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/analyze', analyzeLimiter, createAnalyzeRouter({ config, aiService, resourceService }));
  app.use('/api/resources', standardLimiter, createResourcesRouter(resourceService));
  app.use('/api/reports', standardLimiter, createReportsRouter(reportService));

  app.use('/api/*', (_req, res) => {
    res.status(404).json({
      error: {
        code: 'ENDPOINT_NOT_FOUND',
        message: 'Requested API endpoint does not exist.',
      },
    });
  });

  // Safe error handler that never exposes stack traces or sensitive values
  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      if (
        err instanceof SyntaxError &&
        'type' in err &&
        err.type === 'entity.parse.failed'
      ) {
        res.status(400).json({
          error: {
            code: 'INVALID_JSON',
            message: 'Malformed JSON request payload.',
          },
        });
        return;
      }

      const errorStatus =
        typeof err === 'object' && err !== null && 'status' in err
          ? err.status
          : undefined;
      const status =
        typeof errorStatus === 'number' &&
        Number.isInteger(errorStatus) &&
        errorStatus >= 400 &&
        errorStatus <= 599
          ? errorStatus
          : 500;
      res.status(status).json({
        error: {
          code: status >= 500 ? 'INTERNAL_SERVER_ERROR' : 'REQUEST_FAILED',
          message:
            status >= 500
              ? 'An unexpected server error occurred.'
              : 'The request could not be processed.',
        },
      });
    },
  );

  return app;
}
