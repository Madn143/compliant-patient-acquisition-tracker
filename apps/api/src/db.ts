import sql from 'mssql';
import dotenv from 'dotenv';

dotenv.config({ path: process.env.ENV_FILE ?? '../../.env' });

const config: sql.config = {
  server: process.env.DB_SERVER ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 1433),
  user: process.env.DB_USER ?? 'sa',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME ?? 'PatientAcquisition',
  options: { encrypt: process.env.DB_ENCRYPT === 'true', trustServerCertificate: true },
  pool: { min: 0, max: 10, idleTimeoutMillis: 30000 },
};

export const pool = new sql.ConnectionPool(config);
export const connect = () => pool.connect();

export type ProcedureName =
  | 'dbo.sp_ListContent'
  | 'dbo.sp_CreateContent'
  | 'dbo.sp_UpdateContent'
  | 'dbo.sp_PublishContent'
  | 'dbo.sp_GetContentCompliance'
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
