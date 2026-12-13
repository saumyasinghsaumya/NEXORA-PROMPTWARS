export interface ServerConfig {
  port: number;
  appUrl: string;
  openRouterApiKey: string;
  openRouterBaseUrl: string;
  openRouterModel: string;
  aiTimeoutMs: number;
  maxFilesPerRequest: number;
  maxImageDocBytes: number;
  maxAudioBytes: number;
  maxTextLength: number;
  reportsFilePath: string;
}

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const port = Number(env.PORT || 3000);
  const openRouterBaseUrl = (env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, '');
  const openRouterModel = env.OPENROUTER_MODEL || 'google/gemini-3.8-flash';

  return {
    port: Number.isFinite(port) && port > 0 ? port : 3000,
    appUrl: env.APP_URL || 'http://localhost:3000',
    openRouterApiKey: (env.OPENROUTER_API_KEY || '').trim(),
    openRouterBaseUrl,
    openRouterModel,
    aiTimeoutMs: Number(env.AI_TIMEOUT_MS || 45000),
    maxFilesPerRequest: 5,
    maxImageDocBytes: 10 * 1024 * 1024, // 10 MB
    maxAudioBytes: 15 * 1024 * 1024, // 15 MB
    maxTextLength: 8000,
    reportsFilePath: env.REPORTS_FILE_PATH || 'server/data/reports.json',
  };
}
