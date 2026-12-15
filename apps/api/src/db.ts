import sql from 'mssql';
import dotenv from 'dotenv';

dotenv.config({ path: process.env.ENV_FILE ?? '../../.env' });

const connectionTimeout = Number(process.env.DB_CONNECTION_TIMEOUT_MS ?? 15000);
if (!Number.isSafeInteger(connectionTimeout) || connectionTimeout < 1) {
  throw new Error('DB_CONNECTION_TIMEOUT_MS must be a positive integer.');
}

const retryBudgetMs = Number(process.env.DB_RETRY_BUDGET_MS ?? 75000);
if (!Number.isSafeInteger(retryBudgetMs) || retryBudgetMs < 0) {
  throw new Error('DB_RETRY_BUDGET_MS must be a non-negative integer.');
}

const config: sql.config = {
  server: process.env.DB_SERVER ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 1433),
  user: process.env.DB_USER ?? 'sa',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME ?? 'PatientAcquisition',
  connectionTimeout,
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_ENCRYPT !== 'true',
  },
  pool: { min: 0, max: 10, idleTimeoutMillis: 30000 },
};

export const pool = new sql.ConnectionPool(config);

export const isTransientConnectError = (error: unknown): boolean => {
  if (typeof error !== 'object' || error === null) return false;
  const candidate = error as {
    number?: unknown;
    code?: unknown;
    name?: unknown;
    isTransient?: unknown;
    message?: unknown;
    originalError?: {
      number?: unknown;
      code?: unknown;
      isTransient?: unknown;
      message?: unknown;
      info?: { number?: unknown };
    };
  };
  const numbers = [candidate.number, candidate.originalError?.number, candidate.originalError?.info?.number];
  if (numbers.some((number) => Number(number) === 18456)) return false;
  if (numbers.some((number) => [40613, 40197, 40501, 49918, 49919, 49920].includes(Number(number)))) {
    return true;
  }
  const message = [candidate.message, candidate.originalError?.message]
    .filter((value): value is string => typeof value === 'string')
    .join(' ');
  if (/not currently available/i.test(message)) return true;
  if (
    candidate.name === 'ConnectionError' &&
    (candidate.isTransient === true || candidate.originalError?.isTransient === true)
  ) return true;
  return candidate.name === 'ConnectionError' &&
    (candidate.code === 'ETIMEOUT' || candidate.originalError?.code === 'ETIMEOUT');
};

const inFlightConnects = new WeakMap<object, Promise<sql.ConnectionPool>>();
const retryDelaysMs = [2000, 4000, 8000];

const retryLogFields = (error: unknown) => {
  const value = typeof error === 'object' && error !== null ? error as Record<string, unknown> : {};
  const original = typeof value.originalError === 'object' && value.originalError !== null
    ? value.originalError as Record<string, unknown>
    : {};
  const message = typeof value.message === 'string' ? value.message : String(error);
  return {
    errorName: typeof value.name === 'string' ? value.name : 'Error',
    code: typeof value.code === 'string' ? value.code : (typeof original.code === 'string' ? original.code : null),
    sqlNumber: [value.number, original.number, (original.info as { number?: unknown } | undefined)?.number]
      .find((number) => typeof number === 'number') ?? null,
    message: message.slice(0, 200),
  };
};

export async function connectWithRetry(
  connectionPool: Pick<sql.ConnectionPool, 'connect'>,
): Promise<sql.ConnectionPool> {
  const key = connectionPool as object;
  const existing = inFlightConnects.get(key);
  if (existing) return existing;

  const connecting = (async () => {
    const startedAt = Date.now();
    let attempt = 0;
    const tryConnect = async (): Promise<sql.ConnectionPool> => {
      attempt += 1;
      try {
        return await connectionPool.connect();
      } catch (error) {
        if (!isTransientConnectError(error)) throw error;
        const elapsed = Date.now() - startedAt;
        const delayMs = retryDelaysMs[Math.min(attempt - 1, retryDelaysMs.length - 1)] ?? 8000;
        if (elapsed + delayMs > retryBudgetMs) throw error;
        const fields = retryLogFields(error);
        console.warn('Retrying SQL connection', { attempt, delayMs, ...fields });
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        return tryConnect();
      }
    };
    return tryConnect();
  })();
  inFlightConnects.set(key, connecting);
  try {
    return await connecting;
  } finally {
    inFlightConnects.delete(key);
  }
}

export const connect = () => connectWithRetry(pool);

export type ProcedureName =
  | 'dbo.sp_ListContent'
  | 'dbo.sp_CreateContent'
  | 'dbo.sp_UpdateContent'
  | 'dbo.sp_PublishContent'
  | 'dbo.sp_GetContentCompliance'
  | 'dbo.sp_CheckPublishReadiness'
  | 'dbo.sp_GetContentBySlug'
  | 'dbo.sp_ListPublishedSlugs'
  | 'dbo.sp_SaveComplianceCheck'
  | 'dbo.sp_LogVisit'
  | 'dbo.sp_CaptureLead'
  | 'dbo.sp_ListLeads'
  | 'dbo.sp_RecordBooking'
  | 'dbo.sp_ListBookings'
  | 'dbo.sp_GetContentFunnel'
  | 'dbo.sp_GetAuditLog'
  | 'dbo.sp_GetDashboardKpis'
  | 'dbo.sp_GetTimeSeries'
  | 'dbo.sp_GetChannelPerformance'
  | 'dbo.sp_GetContentScorecard'
  | 'dbo.sp_GetRuleMatrix'
  | 'dbo.sp_GetAuditSummary';

export const executeProcedure = async <T = Record<string, unknown>>(
  procedureName: ProcedureName,
  bind?: (request: sql.Request) => void,
): Promise<sql.IProcedureResult<T>> => {
  const connection = await connect();
  const request = connection.request();
  bind?.(request);
  return request.execute<T>(procedureName);
};

export { sql };
