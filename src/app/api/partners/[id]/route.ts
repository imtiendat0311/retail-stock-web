import { NextRequest, NextResponse } from "next/server";
import { getPool, sql } from "@/lib/db";
import { decodeRow, unicodeToTcvn3 } from "@/lib/tcvn3";
import { z } from "zod";

const updateSchema = z.object({
  Kh_Ten: z.string().min(1).max(255),
  Kh_V_Ma: z.number().int().positive(),
  Kh_DiaChi: z.string().max(255).optional().default(""),
  Kh_Tel: z.string().max(255).optional().default(""),
  Kh_Fax: z.string().max(255).optional().default(""),
  Kh_Email: z.string().max(100).optional().default(""),
  Kh_TaiKhoan: z.string().max(50).optional().default(""),
  Kh_MaSoThue: z.string().max(50).optional().default(""),
  Kh_Lkh_Ma: z.number().int().min(1).max(3),
  Ncc_Kh: z.boolean().optional().default(false),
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
      SELECT k.*, v.V_Ten AS RegionName FROM tbKH k LEFT JOIN tbVung v ON v.V_Ma = k.Kh_V_Ma WHERE k.Kh_Ma = @id
    `);
    if (res.recordset.length === 0) return NextResponse.json({ error: "Không tìm thấy đối tác" }, { status: 404 });
    return NextResponse.json({ item: decodeRow(res.recordset[0]) });
  } catch (err) {
    console.error("GET /api/partners/[id] error:", err);
    return NextResponse.json({ error: "Lỗi tải đối tác" }, { status: 500 });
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
    await pool
      .request()
      .input("id", sql.Int, id)
      .input("Kh_Ten", sql.NVarChar(255), unicodeToTcvn3(d.Kh_Ten))
      .input("Kh_V_Ma", sql.Int, d.Kh_V_Ma)
      .input("Kh_DiaChi", sql.NVarChar(255), unicodeToTcvn3(d.Kh_DiaChi))
      .input("Kh_Tel", sql.NVarChar(255), d.Kh_Tel)
      .input("Kh_Fax", sql.NVarChar(255), d.Kh_Fax)
      .input("Kh_Email", sql.NVarChar(100), d.Kh_Email)
      .input("Kh_TaiKhoan", sql.NVarChar(50), d.Kh_TaiKhoan)
      .input("Kh_MaSoThue", sql.NVarChar(50), d.Kh_MaSoThue)
      .input("Kh_Lkh_Ma", sql.Int, d.Kh_Lkh_Ma)
      .input("Ncc_Kh", sql.Bit, d.Ncc_Kh ? 1 : 0)
      .query(`
        UPDATE tbKH SET
          Kh_Ten = @Kh_Ten, Kh_V_Ma = @Kh_V_Ma, Kh_DiaChi = @Kh_DiaChi,
          Kh_Tel = @Kh_Tel, Kh_Fax = @Kh_Fax, Kh_Email = @Kh_Email,
          Kh_TaiKhoan = @Kh_TaiKhoan, Kh_MaSoThue = @Kh_MaSoThue,
          Kh_Lkh_Ma = @Kh_Lkh_Ma, Ncc_Kh = @Ncc_Kh
        WHERE Kh_Ma = @id
      `);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PUT /api/partners/[id] error:", err);
    return NextResponse.json({ error: "Lỗi cập nhật đối tác" }, { status: 500 });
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
    const used = await pool
      .request()
      .input("id", sql.Int, id)
      .query(`
        SELECT TOP 1 1 AS Used FROM tbNhapXuat WHERE Nx_Kh_Ma = @id
        UNION ALL
        SELECT TOP 1 1 AS Used FROM tbTC WHERE Tc_kh_Ma = @id
      `);
    if (used.recordset.length > 0) {
      return NextResponse.json({ error: "Không thể xóa đối tác đã có giao dịch" }, { status: 409 });
    }
    await pool.request().input("id", sql.Int, id).query(`DELETE FROM tbCN WHERE Cn_Kh_Ma = @id; DELETE FROM tbKH WHERE Kh_Ma = @id;`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/partners/[id] error:", err);
    return NextResponse.json({ error: "Lỗi xóa đối tác" }, { status: 500 });
  }
}
