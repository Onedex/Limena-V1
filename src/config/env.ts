export type AppEnvironment = 'development' | 'staging' | 'production';

export interface ServerEnvironmentConfig {
  appEnv: AppEnvironment;
  isProduction: boolean;
  isStaging: boolean;
  isDevelopment: boolean;
  port: number;
  appUrl: string;
  primaryAdminEmail: string;
  enableDetailedLogs: boolean;
}

export function resolveAppEnvironment(
  rawAppEnv?: string,
  rawNodeEnv?: string,
): AppEnvironment {
  const candidate = (rawAppEnv || rawNodeEnv || 'development')
    .trim()
    .toLowerCase();
  if (candidate === 'production' || candidate === 'prod') return 'production';
  if (candidate === 'staging' || candidate === 'stage') return 'staging';
  return 'development';
}

export function getServerConfig(
  env: Record<string, string | undefined> = process.env,
): ServerEnvironmentConfig {
  const appEnv = resolveAppEnvironment(env['APP_ENV'], env['NODE_ENV']);
  const port = Number(env['PORT']) || 3000;
  return {
    appEnv,
    isProduction: appEnv === 'production',
    isStaging: appEnv === 'staging',
    isDevelopment: appEnv === 'development',
    port,
    appUrl: env['APP_URL']?.trim() || `http://localhost:${port}`,
    primaryAdminEmail: (
      env['ADMIN_EMAIL']?.trim() || 'yudhajakharia@gmail.com'
    ).toLowerCase(),
    enableDetailedLogs: appEnv !== 'production',
  };
}
