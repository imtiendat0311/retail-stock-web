import { NextRequest, NextResponse } from "next/server";
import { getPool, sql } from "@/lib/db";
import { decodeRow, unicodeToTcvn3 } from "@/lib/tcvn3";
import { z } from "zod";

const updateSchema = z.object({
  ngay: z.string().optional(),
  soTien: z.number().positive(),
  htMa: z.number().int().min(1).max(2),
  noiDung: z.string().max(1000).optional().default(""),
  khMa: z.number().int().positive(),
  ndtcMa: z.number().int().positive(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const id = Number((await context.params).id);
    if (!Number.isFinite(id)) return NextResponse.json({ error: "Mã không hợp lệ" }, { status: 400 });
    const pool = await getPool();
    const res = await pool.request().input("id", sql.Int, id).query(`
      SELECT t.*, k.Kh_Ten, k.Kh_DiaChi, n.Ndtc_Ten, h.httc_Ten
      FROM tbTC t
      LEFT JOIN tbKH k ON k.Kh_Ma = t.Tc_kh_Ma
      LEFT JOIN tbNDTC n ON n.Ndtc_Ma = t.Tc_Ndtc_Ma
      LEFT JOIN tbhttc h ON h.httc_ma = t.Tc_HT_ma
      WHERE t.Tc_Ma = @id
    `);
    if (res.recordset.length === 0) return NextResponse.json({ error: "Không tìm thấy phiếu" }, { status: 404 });
    return NextResponse.json({ item: decodeRow(res.recordset[0]) });
  } catch (err) {
    console.error("GET /api/cashbook/[id] error:", err);
    return NextResponse.json({ error: "Lỗi tải phiếu thu chi" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const id = Number((await context.params).id);
    const parsed = updateSchema.safeParse(await req.json());
    if (!Number.isFinite(id) || !parsed.success) {
      return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
    }
    const d = parsed.data;
    const pool = await getPool();
    const rq = pool
      .request()
      .input("id", sql.Int, id)
      .input("soTien", sql.Float, d.soTien)
      .input("htMa", sql.Int, d.htMa)
      .input("noiDung", sql.NVarChar(1000), unicodeToTcvn3(d.noiDung))
      .input("khMa", sql.Int, d.khMa)
      .input("ndtcMa", sql.Int, d.ndtcMa);

    let ngaySet = "";
    if (d.ngay) {
      rq.input("ngay", sql.DateTime, new Date(d.ngay));
      ngaySet = "Tc_Ngay = @ngay,";
    }
    await rq.query(`
      UPDATE tbTC SET
        ${ngaySet}
        Tc_SoTien = @soTien, Tc_HT_ma = @htMa, Tc_NoiDung = @noiDung,
        Tc_kh_Ma = @khMa, Tc_Ndtc_Ma = @ndtcMa
      WHERE Tc_Ma = @id
    `);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PUT /api/cashbook/[id] error:", err);
    return NextResponse.json({ error: "Lỗi cập nhật phiếu" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const id = Number((await context.params).id);
    if (!Number.isFinite(id)) return NextResponse.json({ error: "Mã không hợp lệ" }, { status: 400 });
    const pool = await getPool();
    await pool.request().input("id", sql.Int, id).query(`DELETE FROM tbTC WHERE Tc_Ma = @id`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/cashbook/[id] error:", err);
    return NextResponse.json({ error: "Lỗi xóa phiếu thu chi" }, { status: 500 });
  }
}
