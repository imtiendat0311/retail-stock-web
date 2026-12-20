import { NextRequest, NextResponse } from "next/server";
import { getPool, sql } from "@/lib/db";
import { decodeRows, unicodeToTcvn3 } from "@/lib/tcvn3";
import { z } from "zod";

const schema = z.object({
  K_Ten: z.string().min(1).max(50),
  K_GhiChu: z.string().max(100).optional().default(""),
});

export async function GET() {
  try {
    const pool = await getPool();
    const res = await pool.request().query(`SELECT K_Ma, K_Ten, K_GhiChu FROM tbKho ORDER BY K_Ma`);
    return NextResponse.json({ items: decodeRows(res.recordset) });
  } catch (err) {
    console.error("GET /api/warehouses error:", err);
    return NextResponse.json({ error: "Lỗi tải kho hàng" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
    const pool = await getPool();
    const res = await pool
      .request()
      .input("name", sql.NVarChar(50), unicodeToTcvn3(parsed.data.K_Ten))
      .input("note", sql.NVarChar(100), unicodeToTcvn3(parsed.data.K_GhiChu))
      .query(`INSERT INTO tbKho (K_Ten, K_GhiChu) VALUES (@name, @note); SELECT CAST(SCOPE_IDENTITY() AS int) AS NewId;`);
    return NextResponse.json({ id: res.recordset[0].NewId }, { status: 201 });
  } catch (err) {
    console.error("POST /api/warehouses error:", err);
    return NextResponse.json({ error: "Lỗi thêm kho" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id = Number(body.K_Ma);
    const parsed = schema.safeParse(body);
    if (!id || !parsed.success) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
    const pool = await getPool();
    await pool
      .request()
      .input("id", sql.Int, id)
      .input("name", sql.NVarChar(50), unicodeToTcvn3(parsed.data.K_Ten))
      .input("note", sql.NVarChar(100), unicodeToTcvn3(parsed.data.K_GhiChu))
      .query(`UPDATE tbKho SET K_Ten = @name, K_GhiChu = @note WHERE K_Ma = @id`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PUT /api/warehouses error:", err);
    return NextResponse.json({ error: "Lỗi cập nhật kho" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = Number(new URL(req.url).searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "Thiếu mã kho" }, { status: 400 });
    const pool = await getPool();
    const used = await pool.request().input("id", sql.Int, id).query(`SELECT TOP 1 Nxct_Ma FROM tbNxCT WHERE Nxct_Kho_Ma = @id`);
    if (used.recordset.length > 0) return NextResponse.json({ error: "Kho đã phát sinh chứng từ" }, { status: 409 });
    await pool.request().input("id", sql.Int, id).query(`DELETE FROM tbKho WHERE K_Ma = @id`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/warehouses error:", err);
    return NextResponse.json({ error: "Lỗi xóa kho" }, { status: 500 });
  }
}
