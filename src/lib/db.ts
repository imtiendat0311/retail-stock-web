import sql from "mssql";
import {
  buildMssqlConfig,
  loadDbConfig,
  type DbConnectionConfig,
} from "./db-config";

declare global {
  // eslint-disable-next-line no-var
  var __retailSqlPool: Promise<sql.ConnectionPool> | undefined;
}

export function getPool(): Promise<sql.ConnectionPool> {
  if (!globalThis.__retailSqlPool) {
    const cfg = buildMssqlConfig(loadDbConfig());
    const pool = new sql.ConnectionPool(cfg);
    globalThis.__retailSqlPool = pool.connect().catch((err) => {
      globalThis.__retailSqlPool = undefined;
      throw err;
    });
  }
  return globalThis.__retailSqlPool;
}

export async function resetPool(): Promise<void> {
  const existing = globalThis.__retailSqlPool;
  globalThis.__retailSqlPool = undefined;
  if (existing) {
    try {
      const pool = await existing;
      await pool.close();
    } catch {
      // ignore close errors on stale/failed pools
    }
  }
}

export async function testDbConnection(cfg: DbConnectionConfig): Promise<{
  ok: boolean;
  currentDb?: string;
  serverVersion?: string;
  databases?: string[];
  error?: string;
  hint?: string;
}> {
  let tempPool: sql.ConnectionPool | null = null;
  try {
    const mssqlCfg = buildMssqlConfig({ ...cfg });
    mssqlCfg.connectionTimeout = 8000;
    mssqlCfg.requestTimeout = 8000;
    mssqlCfg.pool = { max: 2, min: 0, idleTimeoutMillis: 2000 };

    tempPool = new sql.ConnectionPool(mssqlCfg);
    await tempPool.connect();

    const infoRes = await tempPool.request().query(`
      SELECT DB_NAME() AS currentDb, @@VERSION AS serverVersion
    `);
    let databases: string[] = [];
    try {
      const dbsRes = await tempPool.request().query(`
        SELECT name FROM sys.databases WHERE state_desc = 'ONLINE' AND database_id > 4 ORDER BY name
      `);
      databases = dbsRes.recordset.map((r) => String(r.name));
    } catch {
      // non-admin SQL logins may not list all databases
    }

    return {
      ok: true,
      currentDb: String(infoRes.recordset[0]?.currentDb || cfg.database),
      serverVersion: String(infoRes.recordset[0]?.serverVersion || "").split("\n")[0],
      databases,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Không thể kết nối SQL Server";
    let hint = "";
    if (cfg.instance && !cfg.port) {
      hint =
        "Với SQL Server Express trên Windows (named instance), hãy chắc chắn đã bật TCP/IP trong SQL Server Configuration Manager và dịch vụ SQL Server Browser đang chạy (UDP 1434), hoặc điền cổng cố định (thường là 1433).";
    } else if (/ECONNREFUSED|ESOCKET|ETIMEDOUT|Failed to connect/i.test(message)) {
      hint =
        "Kiểm tra lại địa chỉ IP/Host, cổng (1433), Windows Firewall và dịch vụ SQL Server đã bật TCP/IP chưa.";
    } else if (/Login failed/i.test(message)) {
      hint = "Sai tài khoản SQL / mật khẩu, hoặc SQL Server chưa bật chế độ SQL Server and Windows Authentication (Mixed Mode).";
    }
    return { ok: false, error: message, hint: hint || undefined };
  } finally {
    if (tempPool) {
      try {
        await tempPool.close();
      } catch {
        // ignore close errors
      }
    }
  }
}

export { sql };

export async function withTransaction<T>(
  fn: (tx: sql.Transaction) => Promise<T>
): Promise<T> {
  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const result = await fn(tx);
    await tx.commit();
    return result;
  } catch (err) {
    try {
      await tx.rollback();
    } catch {
      // ignore rollback errors after connection drop
    }
    throw err;
  }
}
