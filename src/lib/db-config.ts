import fs from "fs";
import path from "path";
import type sql from "mssql";

export interface DbConnectionConfig {
  host: string;
  instance: string;
  port: number | null;
  database: string;
  user: string;
  password: string;
  encrypt: boolean;
  trustServerCertificate: boolean;
}

export interface SanitizedDbConfig {
  host: string;
  instance: string;
  port: number | null;
  database: string;
  user: string;
  hasPassword: boolean;
  encrypt: boolean;
  trustServerCertificate: boolean;
  source: "file" | "env";
}

const CONFIG_DIR = path.join(process.cwd(), "data");
const CONFIG_FILE = path.join(CONFIG_DIR, "db-config.json");

/**
 * Normalizes common SQL Server address formats used on Windows & Docker:
 * - "127.0.0.1" (port 1433)
 * - "localhost\\SQLEXPRESS" or ".\\SQLEXPRESS" or "(local)\\SQLEXPRESS"
 * - "tcp:192.168.1.10,1433" or "192.168.1.10:1433"
 */
export function parseServerField(
  rawHost: string,
  rawInstance?: string | null,
  rawPort?: number | string | null
): { host: string; instance: string; port: number | null } {
  let host = (rawHost || "").trim();
  let instance = (rawInstance || "").trim();
  let port: number | null = null;

  if (rawPort !== undefined && rawPort !== null && String(rawPort).trim() !== "") {
    const p = Number(rawPort);
    if (Number.isInteger(p) && p > 0 && p <= 65535) port = p;
  }

  // Strip optional "tcp:" prefix
  if (/^tcp:/i.test(host)) {
    host = host.slice(4).trim();
  }

  // Handle "host,port" syntax
  if (host.includes(",") && !host.includes("\\")) {
    const [h, pStr] = host.split(",", 2);
    host = h.trim();
    const p = Number((pStr || "").trim());
    if (!port && Number.isInteger(p) && p > 0 && p <= 65535) port = p;
  }

  // Handle "host:port" syntax
  if (host.includes(":") && !host.includes("\\")) {
    const [h, pStr] = host.split(":", 2);
    host = h.trim();
    const p = Number((pStr || "").trim());
    if (!port && Number.isInteger(p) && p > 0 && p <= 65535) port = p;
  }

  // Handle "host\INSTANCE" syntax (e.g., .\SQLEXPRESS, (local)\SQLEXPRESS)
  if (host.includes("\\")) {
    const [h, inst] = host.split("\\", 2);
    host = h.trim();
    if (!instance && inst?.trim()) instance = inst.trim();
  }

  // Map Windows local aliases to 127.0.0.1 for cross-platform tedious connectivity
  if (host === "." || host.toLowerCase() === "(local)") {
    host = "127.0.0.1";
  }

  return { host: host || "127.0.0.1", instance, port };
}

function loadEnvDefaults(): DbConnectionConfig {
  const parsed = parseServerField(
    process.env.MSSQL_HOST || "127.0.0.1",
    process.env.MSSQL_INSTANCE || "",
    process.env.MSSQL_PORT || (process.env.MSSQL_INSTANCE ? "" : "1433")
  );
  return {
    host: parsed.host,
    instance: parsed.instance,
    port: parsed.instance ? parsed.port : parsed.port ?? 1433,
    database: (process.env.MSSQL_DB || "Tabas_2026").trim(),
    user: (process.env.MSSQL_USER || "sa").trim(),
    password: process.env.MSSQL_PASSWORD || "",
    encrypt: process.env.MSSQL_ENCRYPT === "true",
    trustServerCertificate: process.env.MSSQL_TRUST_CERT !== "false",
  };
}

export function hasSavedConfigFile(): boolean {
  try {
    return fs.existsSync(CONFIG_FILE);
  } catch {
    return false;
  }
}

export function loadDbConfig(): DbConnectionConfig {
  const envDefaults = loadEnvDefaults();
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const raw = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
      const parsed = parseServerField(raw.host ?? envDefaults.host, raw.instance, raw.port);
      return {
        host: parsed.host,
        instance: parsed.instance,
        port: parsed.instance ? parsed.port : parsed.port ?? 1433,
        database: String(raw.database || envDefaults.database).trim(),
        user: String(raw.user || envDefaults.user).trim(),
        password: typeof raw.password === "string" ? raw.password : envDefaults.password,
        encrypt: Boolean(raw.encrypt),
        trustServerCertificate: raw.trustServerCertificate !== false,
      };
    }
  } catch (err) {
    console.error("Failed reading data/db-config.json, falling back to env:", err);
  }
  return envDefaults;
}

export function getSanitizedDbConfig(): SanitizedDbConfig {
  const cfg = loadDbConfig();
  return {
    host: cfg.host,
    instance: cfg.instance,
    port: cfg.port,
    database: cfg.database,
    user: cfg.user,
    hasPassword: Boolean(cfg.password),
    encrypt: cfg.encrypt,
    trustServerCertificate: cfg.trustServerCertificate,
    source: hasSavedConfigFile() ? "file" : "env",
  };
}

export function saveDbConfig(
  input: Partial<DbConnectionConfig> & { keepExistingPassword?: boolean }
): DbConnectionConfig {
  const current = loadDbConfig();
  const parsed = parseServerField(
    input.host ?? current.host,
    input.instance !== undefined ? input.instance : current.instance,
    input.port !== undefined ? input.port : current.port
  );

  const shouldKeepPw =
    input.keepExistingPassword !== false &&
    (input.password === undefined || input.password === "");

  const next: DbConnectionConfig = {
    host: parsed.host,
    instance: parsed.instance,
    port: parsed.instance ? parsed.port : parsed.port ?? 1433,
    database: String(input.database ?? current.database).trim(),
    user: String(input.user ?? current.user).trim(),
    password: shouldKeepPw ? current.password : String(input.password ?? ""),
    encrypt: input.encrypt ?? current.encrypt,
    trustServerCertificate: input.trustServerCertificate ?? current.trustServerCertificate,
  };

  fs.mkdirSync(CONFIG_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(next, null, 2), "utf8");
  return next;
}

export function clearSavedDbConfig(): void {
  if (fs.existsSync(CONFIG_FILE)) {
    fs.unlinkSync(CONFIG_FILE);
  }
}

export function buildMssqlConfig(cfg: DbConnectionConfig): sql.config {
  const mssqlCfg: sql.config = {
    user: cfg.user,
    password: cfg.password,
    server: cfg.host,
    database: cfg.database,
    options: {
      encrypt: cfg.encrypt,
      trustServerCertificate: cfg.trustServerCertificate,
      enableArithAbort: true,
    },
    pool: {
      max: 15,
      min: 1,
      idleTimeoutMillis: 30000,
    },
    requestTimeout: 30000,
    connectionTimeout: 10000,
  };

  // For Windows named instances (e.g. SQLEXPRESS) without a static port,
  // tedious resolves the dynamic port via SQL Server Browser (UDP 1434) using instanceName.
  if (cfg.instance && !cfg.port) {
    mssqlCfg.options!.instanceName = cfg.instance;
  } else {
    mssqlCfg.port = cfg.port || 1433;
  }

  return mssqlCfg;
}

export function formatServerLabel(cfg: Pick<DbConnectionConfig, "host" | "instance" | "port">): string {
  if (cfg.instance && !cfg.port) return `${cfg.host}\\${cfg.instance}`;
  if (cfg.instance && cfg.port) return `${cfg.host}\\${cfg.instance}:${cfg.port}`;
  return `${cfg.host}:${cfg.port || 1433}`;
}
