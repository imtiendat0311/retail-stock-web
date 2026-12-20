import { NextRequest, NextResponse } from "next/server";
import { getPool, sql } from "@/lib/db";
import { decodeRows, unicodeToTcvn3 } from "@/lib/tcvn3";
import { z } from "zod";

const schema = z.object({
  V_Ten: z.string().min(1).max(255),
  V_GhiChu: z.string().max(255).optional().default(""),
});

export async function GET() {
  try {
    const pool = await getPool();
    const res = await pool.request().query(`SELECT V_Ma, V_Ten, V_GhiChu FROM tbVung ORDER BY V_Ten`);
    return NextResponse.json({ items: decodeRows(res.recordset) });
  } catch (err) {
    console.error("GET /api/regions error:", err);
    return NextResponse.json({ error: "Lỗi tải khu vực" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
    const pool = await getPool();
    const res = await pool
      .request()
      .input("name", sql.NVarChar(255), unicodeToTcvn3(parsed.data.V_Ten))
      .input("note", sql.NVarChar(255), unicodeToTcvn3(parsed.data.V_GhiChu))
      .query(`INSERT INTO tbVung (V_Ten, V_GhiChu) VALUES (@name, @note); SELECT CAST(SCOPE_IDENTITY() AS int) AS NewId;`);
    return NextResponse.json({ id: res.recordset[0].NewId }, { status: 201 });
  } catch (err) {
    console.error("POST /api/regions error:", err);
    return NextResponse.json({ error: "Lỗi thêm khu vực" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id = Number(body.V_Ma);
    const parsed = schema.safeParse(body);
    if (!id || !parsed.success) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
    const pool = await getPool();
    await pool
      .request()
      .input("id", sql.Int, id)
      .input("name", sql.NVarChar(255), unicodeToTcvn3(parsed.data.V_Ten))
      .input("note", sql.NVarChar(255), unicodeToTcvn3(parsed.data.V_GhiChu))
      .query(`UPDATE tbVung SET V_Ten = @name, V_GhiChu = @note WHERE V_Ma = @id`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PUT /api/regions error:", err);
    return NextResponse.json({ error: "Lỗi cập nhật khu vực" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = Number(new URL(req.url).searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "Thiếu mã khu vực" }, { status: 400 });
    const pool = await getPool();
    const used = await pool.request().input("id", sql.Int, id).query(`SELECT TOP 1 Kh_Ma FROM tbKH WHERE Kh_V_Ma = @id`);
    if (used.recordset.length > 0) return NextResponse.json({ error: "Khu vực đang có khách hàng" }, { status: 409 });
    await pool.request().input("id", sql.Int, id).query(`DELETE FROM tbVung WHERE V_Ma = @id`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/regions error:", err);
    return NextResponse.json({ error: "Lỗi xóa khu vực" }, { status: 500 });
  }
}
