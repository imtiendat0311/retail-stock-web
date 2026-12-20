import crypto from "crypto";
import { cookies } from "next/headers";
import { getPool, sql } from "./db";
import { tcvn3ToUnicode } from "./tcvn3";

export const SESSION_COOKIE_NAME = "ht_session";
const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export interface SessionUser {
  id: number;
  uid: string;
  name: string;
  staffKhMa: number | null;
  canEdit: boolean;
  deniedMenus: string[];
}

function getSecret(): string {
  return process.env.AUTH_SECRET || "ht-dev-local-secret-change-in-production";
}

function sign(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createSessionToken(user: SessionUser): string {
  const exp = Date.now() + SESSION_MAX_AGE * 1000;
  const payload = Buffer.from(JSON.stringify({ user, exp }), "utf8").toString(
    "base64url"
  );
  const sig = sign(payload);
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = sign(payload);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed || typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
      return null;
    }
    return parsed.user as SessionUser;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const store = await cookies();
  const token = createSessionToken(user);
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export async function verifyLogin(
  uid: string,
  pid: string
): Promise<SessionUser | null> {
  const pool = await getPool();
  const res = await pool
    .request()
    .input("uid", sql.NVarChar(100), uid.trim())
    .input("pid", sql.NVarChar(100), pid)
    .query(`
      SELECT TOP 1 Nd_ID, Nd_UID, Nd_PID, Nd_Name, Nd_kh_ma, NC_Edit, CAST(Nd_Menus AS nvarchar(max)) AS Nd_Menus
      FROM tbNguoiDung
      WHERE Nd_UID = @uid AND Nd_PID = @pid
    `);

  if (res.recordset.length === 0) return null;
  const row = res.recordset[0];
  const rawMenus = typeof row.Nd_Menus === "string" ? row.Nd_Menus : "";
  const deniedMenus = rawMenus
    .split("/")
    .map((m: string) => m.trim())
    .filter(Boolean);

  return {
    id: Number(row.Nd_ID),
    uid: String(row.Nd_UID ?? ""),
    name: tcvn3ToUnicode(row.Nd_Name) || String(row.Nd_UID ?? ""),
    staffKhMa: row.Nd_kh_ma != null ? Number(row.Nd_kh_ma) : null,
    canEdit: Boolean(row.NC_Edit ?? true),
    deniedMenus,
  };
}
