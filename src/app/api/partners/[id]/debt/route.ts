import { NextRequest, NextResponse } from "next/server";
import { getPool, sql } from "@/lib/db";
import { decodeRow, decodeRows } from "@/lib/tcvn3";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const id = Number((await context.params).id);
    if (!Number.isFinite(id)) return NextResponse.json({ error: "Mã không hợp lệ" }, { status: 400 });
    const sp = new URL(req.url).searchParams;
    const asOf = sp.get("asOf") ? new Date(sp.get("asOf") + "T23:59:59") : new Date("2099-12-31T23:59:59");

    const pool = await getPool();
    const partnerRes = await pool
      .request()
      .input("id", sql.Int, id)
      .query(`SELECT Kh_Ma, Kh_Ten, Kh_Lkh_Ma, Kh_DiaChi, Kh_Tel FROM tbKH WHERE Kh_Ma = @id`);
    if (partnerRes.recordset.length === 0) {
      return NextResponse.json({ error: "Không tìm thấy đối tác" }, { status: 404 });
    }
    const partner = decodeRow(partnerRes.recordset[0]);

    // Call legacy stored procedure Pro_CongNoHD directly for exact compatibility
    const spRes = await pool
      .request()
      .input("iLoai", sql.Int, Number(partner.Kh_Lkh_Ma))
      .input("dNgay", sql.DateTime, asOf)
      .input("iMaKh", sql.Int, id)
      .output("nSoTien", sql.Float, 0)
      .execute("Pro_CongNoHD");

    const debt = Number(spRes.output.nSoTien ?? 0);

    const [openingRes, vouchersRes, cashRes] = await Promise.all([
      pool.request().input("id", sql.Int, id).query(`SELECT Cn_Ma, Cn_Ngay, Cn_SoTien, Cn_Loai FROM tbCN WHERE Cn_Kh_Ma = @id ORDER BY Cn_Ngay`),
      pool.request().input("id", sql.Int, id).query(`
        SELECT TOP 200 Nx_Ma, Nx_SoPhieu, Nx_Ngay, Nx_Lnx_Ma, Nx_TongSauThue, Nx_ThanhToan, Nx_GhiChu
        FROM tbNhapXuat WHERE Nx_Kh_Ma = @id ORDER BY Nx_Ngay DESC, Nx_Ma DESC
      `),
      pool.request().input("id", sql.Int, id).query(`
        SELECT TOP 200 t.Tc_Ma, t.Tc_SoPhieu, t.Tc_Ngay, t.Tc_Ltc_Ma, t.Tc_Ndtc_Ma, t.Tc_SoTien, t.Tc_NoiDung, t.Tc_nx_Ma, n.Ndtc_Ten
        FROM tbTC t LEFT JOIN tbNDTC n ON n.Ndtc_Ma = t.Tc_Ndtc_Ma
        WHERE t.Tc_kh_Ma = @id ORDER BY t.Tc_Ngay DESC, t.Tc_Ma DESC
      `),
    ]);

    return NextResponse.json({
      partner,
      debt,
      openingDebts: openingRes.recordset,
      vouchers: decodeRows(vouchersRes.recordset),
      cashVouchers: decodeRows(cashRes.recordset),
    });
  } catch (err) {
    console.error("GET /api/partners/[id]/debt error:", err);
    return NextResponse.json({ error: "Lỗi tính công nợ đối tác" }, { status: 500 });
  }
}
