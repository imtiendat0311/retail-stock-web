import { NextRequest, NextResponse } from "next/server";
import { getPool, sql } from "@/lib/db";
import { decodeRows } from "@/lib/tcvn3";
import { z } from "zod";

const schema = z.object({
  Cn_Kh_Ma: z.number().int().positive(),
  Cn_SoTien: z.number(),
  Cn_Ngay: z.string(),
  Cn_Loai: z.number().int().min(1).max(2).optional().default(1),
});

export async function GET() {
  try {
    const pool = await getPool();
    const res = await pool.request().query(`
      SELECT c.Cn_Ma, c.Cn_Kh_Ma, c.Cn_SoTien, c.Cn_Ngay, c.Cn_Loai,
             k.Kh_Ten, k.Kh_Lkh_Ma, v.V_Ten AS RegionName
      FROM tbCN c
      LEFT JOIN tbKH k ON k.Kh_Ma = c.Cn_Kh_Ma
      LEFT JOIN tbVung v ON v.V_Ma = k.Kh_V_Ma
      ORDER BY k.Kh_Lkh_Ma, k.Kh_Ten
    `);
    return NextResponse.json({ items: decodeRows(res.recordset) });
  } catch (err) {
    console.error("GET /api/opening-debts error:", err);
    return NextResponse.json({ error: "Lỗi tải nợ đầu kỳ" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
    const d = parsed.data;
    const pool = await getPool();
    const res = await pool
      .request()
      .input("khMa", sql.Int, d.Cn_Kh_Ma)
      .input("soTien", sql.Float, d.Cn_SoTien)
      .input("ngay", sql.DateTime, new Date(d.Cn_Ngay))
      .input("loai", sql.Int, d.Cn_Loai)
      .query(`
        INSERT INTO tbCN (Cn_Kh_Ma, Cn_SoTien, Cn_Ngay, Cn_Loai)
        VALUES (@khMa, @soTien, @ngay, @loai);
        SELECT CAST(SCOPE_IDENTITY() AS int) AS NewId;
      `);
    return NextResponse.json({ id: res.recordset[0].NewId }, { status: 201 });
  } catch (err) {
    console.error("POST /api/opening-debts error:", err);
    return NextResponse.json({ error: "Lỗi thêm nợ đầu kỳ" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const id = Number(body.Cn_Ma);
    const parsed = schema.safeParse(body);
    if (!id || !parsed.success) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
    const d = parsed.data;
    const pool = await getPool();
    await pool
      .request()
      .input("id", sql.Int, id)
      .input("khMa", sql.Int, d.Cn_Kh_Ma)
      .input("soTien", sql.Float, d.Cn_SoTien)
      .input("ngay", sql.DateTime, new Date(d.Cn_Ngay))
      .input("loai", sql.Int, d.Cn_Loai)
      .query(`UPDATE tbCN SET Cn_Kh_Ma = @khMa, Cn_SoTien = @soTien, Cn_Ngay = @ngay, Cn_Loai = @loai WHERE Cn_Ma = @id`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PUT /api/opening-debts error:", err);
    return NextResponse.json({ error: "Lỗi cập nhật nợ đầu kỳ" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = Number(new URL(req.url).searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "Thiếu mã bản ghi" }, { status: 400 });
    const pool = await getPool();
    await pool.request().input("id", sql.Int, id).query(`DELETE FROM tbCN WHERE Cn_Ma = @id`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/opening-debts error:", err);
    return NextResponse.json({ error: "Lỗi xóa nợ đầu kỳ" }, { status: 500 });
  }
}
