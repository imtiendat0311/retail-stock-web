import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getPool, resetPool, testDbConnection } from "@/lib/db";
import {
  clearSavedDbConfig,
  formatServerLabel,
  getSanitizedDbConfig,
  loadDbConfig,
  parseServerField,
  saveDbConfig,
} from "@/lib/db-config";

const configSchema = z.object({
  action: z.enum(["test", "save", "reset"]),
  host: z.string().max(255).optional(),
  instance: z.string().max(100).optional(),
  port: z.union([z.number(), z.string(), z.null()]).optional(),
  database: z.string().max(128).optional(),
  user: z.string().max(128).optional(),
  password: z.string().max(255).optional(),
  encrypt: z.boolean().optional(),
  trustServerCertificate: z.boolean().optional(),
});

function isLocalhostRequest(req: NextRequest): boolean {
  const host = (req.headers.get("host") || "").split(":")[0].toLowerCase();
  const fwd = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") {
    return !fwd || fwd === "127.0.0.1" || fwd === "::1" || fwd === "::ffff:127.0.0.1";
  }
  return false;
}

async function isCurrentDbReachable(): Promise<boolean> {
  try {
    const pool = await getPool();
    await pool.request().query("SELECT 1 AS ok");
    return true;
  } catch {
    return false;
  }
}

export async function GET() {
  const config = getSanitizedDbConfig();
  const serverLabel = formatServerLabel(config);
  try {
    const pool = await getPool();
    await pool.request().query("SELECT 1 AS ok");
    return NextResponse.json({
      config,
      serverLabel,
      connected: true,
    });
  } catch (err) {
    return NextResponse.json({
      config,
      serverLabel,
      connected: false,
      error: err instanceof Error ? err.message : "Không thể kết nối CSDL",
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    const allowSetup = Boolean(user) || isLocalhostRequest(req) || !(await isCurrentDbReachable());
    if (!allowSetup) {
      return NextResponse.json(
        { error: "Cần đăng nhập hoặc thao tác từ localhost để đổi cấu hình CSDL" },
        { status: 401 }
      );
    }

    const parsed = configSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu cấu hình không hợp lệ" }, { status: 400 });
    }
    const d = parsed.data;

    if (d.action === "reset") {
      clearSavedDbConfig();
      await resetPool();
      const next = getSanitizedDbConfig();
      const connected = await isCurrentDbReachable();
      return NextResponse.json({
        ok: true,
        config: next,
        serverLabel: formatServerLabel(next),
        connected,
      });
    }

    const current = loadDbConfig();
    const addr = parseServerField(
      d.host ?? current.host,
      d.instance !== undefined ? d.instance : current.instance,
      d.port !== undefined ? d.port : current.port
    );

    const candidate = {
      host: addr.host,
      instance: addr.instance,
      port: addr.instance ? addr.port : addr.port ?? 1433,
      database: (d.database ?? current.database).trim(),
      user: (d.user ?? current.user).trim(),
      password: d.password && d.password.length > 0 ? d.password : current.password,
      encrypt: d.encrypt ?? current.encrypt,
      trustServerCertificate: d.trustServerCertificate ?? current.trustServerCertificate,
    };

    if (d.action === "test") {
      const testRes = await testDbConnection(candidate);
      return NextResponse.json(testRes, { status: testRes.ok ? 200 : 400 });
    }

    // action === "save"
    saveDbConfig({
      host: candidate.host,
      instance: candidate.instance,
      port: candidate.port,
      database: candidate.database,
      user: candidate.user,
      password: d.password,
      keepExistingPassword: true,
      encrypt: candidate.encrypt,
      trustServerCertificate: candidate.trustServerCertificate,
    });
    await resetPool();

    const check = await testDbConnection(loadDbConfig());
    const next = getSanitizedDbConfig();
    return NextResponse.json({
      ok: check.ok,
      config: next,
      serverLabel: formatServerLabel(next),
      connected: check.ok,
      databases: check.databases,
      error: check.error,
      hint: check.hint,
    });
  } catch (err) {
    console.error("POST /api/db-config error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi xử lý cấu hình CSDL" },
      { status: 500 }
    );
  }
}
