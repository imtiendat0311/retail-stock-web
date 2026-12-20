import { NextRequest, NextResponse } from "next/server";
import { getPool, sql } from "@/lib/db";
import { decodeRows, unicodeToTcvn3 } from "@/lib/tcvn3";
import { z } from "zod";

const schema = z.object({
  Ndtc_Loai: z.number().int().min(1).max(2),
  Ndtc_Ten: z.string().min(1).max(500),
});

export async function GET() {
  try {
    const pool = await getPool();
    const res = await pool.request().query(`SELECT Ndtc_Ma, Ndtc_Loai, Ndtc_Ten FROM tbNDTC ORDER BY Ndtc_Loai, Ndtc_Ma`);
    return NextResponse.json({ items: decodeRows(res.recordset) });
  } catch (err) {
    console.error("GET /api/cash-categories error:", err);
    return NextResponse.json({ error: "Lỗi tải nội dung thu chi" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
    const pool = await getPool();
    const res = await pool
      .request()
      .input("loai", sql.Int, parsed.data.Ndtc_Loai)
      .input("ten", sql.NVarChar(500), unicodeToTcvn3(parsed.data.Ndtc_Ten))
      .query(`INSERT INTO tbNDTC (Ndtc_Loai, Ndtc_Ten) VALUES (@loai, @ten); SELECT CAST(SCOPE_IDENTITY() AS int) AS NewId;`);
    return NextResponse.json({ id: res.recordset[0].NewId }, { status: 201 });
  } catch (err) {
    console.error("POST /api/cash-categories error:", err);
    return NextResponse.json({ error: "Lỗi thêm nội dung thu chi" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id = Number(body.Ndtc_Ma);
    const parsed = schema.safeParse(body);
    if (!id || !parsed.success) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
    const pool = await getPool();
    await pool
      .request()
      .input("id", sql.Int, id)
      .input("loai", sql.Int, parsed.data.Ndtc_Loai)
      .input("ten", sql.NVarChar(500), unicodeToTcvn3(parsed.data.Ndtc_Ten))
      .query(`UPDATE tbNDTC SET Ndtc_Loai = @loai, Ndtc_Ten = @ten WHERE Ndtc_Ma = @id`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PUT /api/cash-categories error:", err);
    return NextResponse.json({ error: "Lỗi cập nhật nội dung" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = Number(new URL(req.url).searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "Thiếu mã nội dung" }, { status: 400 });
    const pool = await getPool();
    const used = await pool.request().input("id", sql.Int, id).query(`SELECT TOP 1 Tc_Ma FROM tbTC WHERE Tc_Ndtc_Ma = @id`);
    if (used.recordset.length > 0) return NextResponse.json({ error: "Nội dung đã phát sinh phiếu thu chi" }, { status: 409 });
    await pool.request().input("id", sql.Int, id).query(`DELETE FROM tbNDTC WHERE Ndtc_Ma = @id`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/cash-categories error:", err);
    return NextResponse.json({ error: "Lỗi xóa nội dung" }, { status: 500 });
  }
}
