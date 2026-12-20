import { NextRequest, NextResponse } from "next/server";
import { getPool, sql } from "@/lib/db";
import { decodeRow, unicodeToTcvn3 } from "@/lib/tcvn3";
import { z } from "zod";

const updateSchema = z.object({
  Sp_Ten: z.string().min(1).max(255),
  Sp_DonVi: z.string().min(1).max(50),
  Sp_N_Ma: z.number().int().positive(),
  Sp_GiaNhap: z.number().nonnegative().optional().default(0),
  sp_GiaXuat: z.number().nonnegative().optional().default(0),
  sp_GiaXuat1: z.number().nonnegative().optional().default(0),
  sp_GiaXuat2: z.number().nonnegative().optional().default(0),
  Sp_TonDinhMuc: z.number().nonnegative().optional().default(0),
  Sp_Msp: z.string().max(100).optional().default(""),
  Sp_XuatXu: z.string().max(225).optional().default(""),
  Sp_CongDung: z.string().max(225).optional().default(""),
  Sp_ThanhPhan: z.string().max(225).optional().default(""),
  Sp_NCC: z.string().max(225).optional().default(""),
  Sp_DC: z.string().max(225).optional().default(""),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const id = Number((await context.params).id);
    if (!Number.isFinite(id)) {
      return NextResponse.json({ error: "Mã sản phẩm không hợp lệ" }, { status: 400 });
    }
    const pool = await getPool();
    const res = await pool.request().input("id", sql.Int, id).query(`
      SELECT p.*, g.N_Ten AS GroupName,
        ISNULL((SELECT SUM(CASE WHEN h.Nx_Lnx_Ma IN (1,2,3,7) THEN ISNULL(ct.Nxct_SoLuong,0) ELSE -ISNULL(ct.Nxct_SoLuong,0) END)
                FROM tbNxCT ct INNER JOIN tbNhapXuat h ON h.Nx_SoPhieu = ct.Nxct_Nx_Sophieu
                WHERE ct.Nxct_Sp_Ma = p.Sp_Ma AND h.Nx_Lnx_Ma <> 88), 0) AS StockQty
      FROM tbSP p
      LEFT JOIN tbNhomSP g ON g.N_Ma = p.Sp_N_Ma
      WHERE p.Sp_Ma = @id
    `);
    if (res.recordset.length === 0) {
      return NextResponse.json({ error: "Không tìm thấy sản phẩm" }, { status: 404 });
    }
    return NextResponse.json({ item: decodeRow(res.recordset[0]) });
  } catch (err) {
    console.error("GET /api/products/[id] error:", err);
    return NextResponse.json({ error: "Lỗi tải sản phẩm" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const id = Number((await context.params).id);
    if (!Number.isFinite(id)) {
      return NextResponse.json({ error: "Mã sản phẩm không hợp lệ" }, { status: 400 });
    }
    const parsed = updateSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const pool = await getPool();
    await pool
      .request()
      .input("id", sql.Int, id)
      .input("Sp_Ten", sql.NVarChar(255), unicodeToTcvn3(d.Sp_Ten))
      .input("Sp_DonVi", sql.NVarChar(50), unicodeToTcvn3(d.Sp_DonVi))
      .input("Sp_N_Ma", sql.Int, d.Sp_N_Ma)
      .input("Sp_GiaNhap", sql.Float, d.Sp_GiaNhap)
      .input("sp_GiaXuat", sql.Float, d.sp_GiaXuat)
      .input("sp_GiaXuat1", sql.Float, d.sp_GiaXuat1)
      .input("sp_GiaXuat2", sql.Float, d.sp_GiaXuat2)
      .input("Sp_TonDinhMuc", sql.Float, d.Sp_TonDinhMuc)
      .input("Sp_Msp", sql.NVarChar(100), d.Sp_Msp)
      .input("Sp_XuatXu", sql.NVarChar(225), unicodeToTcvn3(d.Sp_XuatXu))
      .input("Sp_CongDung", sql.NVarChar(225), unicodeToTcvn3(d.Sp_CongDung))
      .input("Sp_ThanhPhan", sql.NVarChar(225), unicodeToTcvn3(d.Sp_ThanhPhan))
      .input("Sp_NCC", sql.NVarChar(225), unicodeToTcvn3(d.Sp_NCC))
      .input("Sp_DC", sql.NVarChar(225), unicodeToTcvn3(d.Sp_DC))
      .query(`
        UPDATE tbSP SET
          Sp_Ten = @Sp_Ten, Sp_DonVi = @Sp_DonVi, Sp_N_Ma = @Sp_N_Ma,
          Sp_GiaNhap = @Sp_GiaNhap, sp_GiaXuat = @sp_GiaXuat, sp_GiaXuat1 = @sp_GiaXuat1,
          sp_GiaXuat2 = @sp_GiaXuat2, Sp_TonDinhMuc = @Sp_TonDinhMuc, Sp_Msp = @Sp_Msp,
          Sp_XuatXu = @Sp_XuatXu, Sp_CongDung = @Sp_CongDung, Sp_ThanhPhan = @Sp_ThanhPhan,
          Sp_NCC = @Sp_NCC, Sp_DC = @Sp_DC
        WHERE Sp_Ma = @id
      `);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PUT /api/products/[id] error:", err);
    return NextResponse.json({ error: "Lỗi cập nhật sản phẩm" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const id = Number((await context.params).id);
    if (!Number.isFinite(id)) {
      return NextResponse.json({ error: "Mã sản phẩm không hợp lệ" }, { status: 400 });
    }
    const pool = await getPool();
    const used = await pool
      .request()
      .input("id", sql.Int, id)
      .query(`SELECT TOP 1 Nxct_Ma FROM tbNxCT WHERE Nxct_Sp_Ma = @id`);
    if (used.recordset.length > 0) {
      return NextResponse.json(
        { error: "Không thể xóa sản phẩm đã phát sinh trong hóa đơn" },
        { status: 409 }
      );
    }
    await pool.request().input("id", sql.Int, id).query(`DELETE FROM tbSP WHERE Sp_Ma = @id`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/products/[id] error:", err);
    return NextResponse.json({ error: "Lỗi xóa sản phẩm" }, { status: 500 });
  }
}
