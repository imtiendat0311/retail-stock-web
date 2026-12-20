import { NextRequest, NextResponse } from "next/server";
import { getPool, sql } from "@/lib/db";
import { decodeRows, unicodeToTcvn3 } from "@/lib/tcvn3";
import { z } from "zod";

const createSchema = z.object({
  N_Ten: z.string().min(1).max(100),
  N_GhiChu: z.string().max(255).optional().default(""),
  N_Cock: z.boolean().optional().default(false),
});

export async function GET() {
  try {
    const pool = await getPool();
    const res = await pool.request().query(`
      SELECT g.N_Ma, g.N_Ten, g.N_GhiChu, g.N_Cock,
             (SELECT COUNT(*) FROM tbSP p WHERE p.Sp_N_Ma = g.N_Ma) AS ProductCount
      FROM tbNhomSP g
      ORDER BY g.N_Ten
    `);
    return NextResponse.json({ items: decodeRows(res.recordset) });
  } catch (err) {
    console.error("GET /api/groups error:", err);
    return NextResponse.json({ error: "Lỗi tải nhóm hàng" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = createSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
    const pool = await getPool();
    const res = await pool
      .request()
      .input("name", sql.NVarChar(100), unicodeToTcvn3(parsed.data.N_Ten))
      .input("note", sql.NVarChar(255), unicodeToTcvn3(parsed.data.N_GhiChu))
      .input("cock", sql.Bit, parsed.data.N_Cock ? 1 : 0)
      .query(`
        INSERT INTO tbNhomSP (N_Ten, N_GhiChu, N_Cock) VALUES (@name, @note, @cock);
        SELECT CAST(SCOPE_IDENTITY() AS int) AS NewId;
      `);
    return NextResponse.json({ id: res.recordset[0].NewId }, { status: 201 });
  } catch (err) {
    console.error("POST /api/groups error:", err);
    return NextResponse.json({ error: "Lỗi thêm nhóm hàng" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id = Number(body.N_Ma);
    const parsed = createSchema.safeParse(body);
    if (!id || !parsed.success) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
    const pool = await getPool();
    await pool
      .request()
      .input("id", sql.Int, id)
      .input("name", sql.NVarChar(100), unicodeToTcvn3(parsed.data.N_Ten))
      .input("note", sql.NVarChar(255), unicodeToTcvn3(parsed.data.N_GhiChu))
      .input("cock", sql.Bit, parsed.data.N_Cock ? 1 : 0)
      .query(`UPDATE tbNhomSP SET N_Ten = @name, N_GhiChu = @note, N_Cock = @cock WHERE N_Ma = @id`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PUT /api/groups error:", err);
    return NextResponse.json({ error: "Lỗi cập nhật nhóm hàng" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = Number(new URL(req.url).searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "Thiếu mã nhóm" }, { status: 400 });
    const pool = await getPool();
    const used = await pool.request().input("id", sql.Int, id).query(`SELECT TOP 1 Sp_Ma FROM tbSP WHERE Sp_N_Ma = @id`);
    if (used.recordset.length > 0) {
      return NextResponse.json({ error: "Nhóm hàng đang có sản phẩm" }, { status: 409 });
    }
    await pool.request().input("id", sql.Int, id).query(`DELETE FROM tbNhomSP WHERE N_Ma = @id`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/groups error:", err);
    return NextResponse.json({ error: "Lỗi xóa nhóm hàng" }, { status: 500 });
  }
}
