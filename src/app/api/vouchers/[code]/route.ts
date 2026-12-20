import { NextRequest, NextResponse } from "next/server";
import { getPool, sql, withTransaction } from "@/lib/db";
import { decodeRow, decodeRows, tcvn3ToUnicode } from "@/lib/tcvn3";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const code = decodeURIComponent((await context.params).code);
    const pool = await getPool();
    const hdrRes = await pool
      .request()
      .input("code", sql.VarChar(100), code)
      .query(`
        SELECT h.*, k.Kh_Ten, k.Kh_DiaChi, k.Kh_Tel, k.Kh_MaSoThue,
               nv.Kh_Ten AS StaffName
        FROM tbNhapXuat h
        LEFT JOIN tbKH k ON k.Kh_Ma = h.Nx_Kh_Ma
        LEFT JOIN tbKH nv ON nv.Kh_Ma = h.Nx_Kh_Ma_NguoiQL
        WHERE h.Nx_SoPhieu = @code
      `);

    if (hdrRes.recordset.length === 0) {
      return NextResponse.json({ error: "Không tìm thấy hóa đơn" }, { status: 404 });
    }

    const linesRes = await pool
      .request()
      .input("code", sql.VarChar(100), code)
      .query(`
        SELECT ct.*, p.Sp_Ten, p.Sp_DonVi, p.Sp_Msp,
               p.Sp_XuatXu, p.Sp_ThanhPhan, p.Sp_CongDung, p.Sp_NCC, p.Sp_DC,
               p.sp_GiaXuat, p.sp_GiaXuat1, p.Sp_GiaNhap,
               w.K_Ten AS WarehouseName
        FROM tbNxCT ct
        LEFT JOIN tbSP p ON p.Sp_Ma = ct.Nxct_Sp_Ma
        LEFT JOIN tbKho w ON w.K_Ma = ct.Nxct_Kho_Ma
        WHERE ct.Nxct_Nx_Sophieu = @code
        ORDER BY ct.Nxct_Stt, ct.Nxct_Ma
      `);

    const cashRes = await pool
      .request()
      .input("code", sql.NVarChar(100), code)
      .query(`
        SELECT t.*, n.Ndtc_Ten
        FROM tbTC t
        LEFT JOIN tbNDTC n ON n.Ndtc_Ma = t.Tc_Ndtc_Ma
        WHERE t.Tc_nx_Ma = @code
      `);

    const header = decodeRow(hdrRes.recordset[0]);
    header.Kh_Ten = (header.Kh_Ten as string) || (header.Nx_KhLe_Ten as string) || "";
    header.StaffName = (header.StaffName as string) || "";

    return NextResponse.json({
      header,
      lines: decodeRows(linesRes.recordset),
      cashVouchers: decodeRows(cashRes.recordset),
    });
  } catch (err) {
    console.error("GET /api/vouchers/[code] error:", err);
    return NextResponse.json({ error: "Lỗi tải chi tiết hóa đơn" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const code = decodeURIComponent((await context.params).code);
    await withTransaction(async (tx) => {
      await new sql.Request(tx)
        .input("code", sql.VarChar(100), code)
        .query(`
          DELETE FROM tbTC WHERE Tc_nx_Ma = @code;
          DELETE FROM tbNxCT WHERE Nxct_Nx_Sophieu = @code;
          DELETE FROM tbNhapXuat WHERE Nx_SoPhieu = @code;
        `);
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/vouchers/[code] error:", err);
    return NextResponse.json({ error: "Lỗi xóa hóa đơn" }, { status: 500 });
  }
}
