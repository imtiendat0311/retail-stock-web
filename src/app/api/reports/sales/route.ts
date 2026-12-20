import { NextRequest, NextResponse } from "next/server";
import { getPool, sql } from "@/lib/db";
import { decodeRows } from "@/lib/tcvn3";

export async function GET(req: NextRequest) {
  try {
    const sp = new URL(req.url).searchParams;
    const from = sp.get("from") || "2026-01-01";
    const to = sp.get("to") || "2026-12-31";
    const toEx = new Date(to + "T00:00:00");
    toEx.setDate(toEx.getDate() + 1);

    const pool = await getPool();
    const makeReq = () =>
      pool
        .request()
        .input("from", sql.DateTime, new Date(from + "T00:00:00"))
        .input("toEx", sql.DateTime, toEx);

    const [byGroupRes, byTypeRes, byCustomerRes, registerRes] = await Promise.all([
      makeReq().query(`
        SELECT
          ISNULL(g.N_Ten, N'Khác') AS GroupName,
          SUM(ISNULL(ct.Nxct_SoLuong,0)) AS Qty,
          SUM(ISNULL(ct.Nxct_TienSauVat,0)) AS Revenue,
          SUM(ISNULL(ct.Nxct_SoLuong,0) * ISNULL(p.Sp_GiaNhap,0)) AS EstCost,
          SUM(ISNULL(ct.Nxct_TienSauVat,0) - ISNULL(ct.Nxct_SoLuong,0) * ISNULL(p.Sp_GiaNhap,0)) AS EstProfit
        FROM tbNhapXuat h
        INNER JOIN tbNxCT ct ON ct.Nxct_Nx_Sophieu = h.Nx_SoPhieu
        INNER JOIN tbSP p ON p.Sp_Ma = ct.Nxct_Sp_Ma
        LEFT JOIN tbNhomSP g ON g.N_Ma = p.Sp_N_Ma
        WHERE h.Nx_Ngay >= @from AND h.Nx_Ngay < @toEx AND h.Nx_Lnx_Ma IN (4,99,100,101)
        GROUP BY g.N_Ten
        ORDER BY Revenue DESC
      `),
      makeReq().query(`
        SELECT
          h.Nx_Lnx_Ma,
          COUNT(*) AS VoucherCount,
          SUM(ISNULL(h.Nx_TongSauCK,0)) AS Subtotal,
          SUM(ISNULL(h.Nx_TienThue,0)) AS VatAmount,
          SUM(ISNULL(h.Nx_TongSauThue,0)) AS Total,
          SUM(ISNULL(h.Nx_ThanhToan,0)) AS Paid
        FROM tbNhapXuat h
        WHERE h.Nx_Ngay >= @from AND h.Nx_Ngay < @toEx
        GROUP BY h.Nx_Lnx_Ma
        ORDER BY h.Nx_Lnx_Ma
      `),
      makeReq().query(`
        SELECT TOP 50
          k.Kh_Ma, k.Kh_Ten, v.V_Ten AS RegionName,
          COUNT(*) AS InvoiceCount,
          SUM(ISNULL(h.Nx_TongSauThue,0)) AS Revenue,
          SUM(ISNULL(h.Nx_ThanhToan,0)) AS Paid
        FROM tbNhapXuat h
        INNER JOIN tbKH k ON k.Kh_Ma = h.Nx_Kh_Ma
        LEFT JOIN tbVung v ON v.V_Ma = k.Kh_V_Ma
        WHERE h.Nx_Ngay >= @from AND h.Nx_Ngay < @toEx AND h.Nx_Lnx_Ma IN (4,99,100,101)
        GROUP BY k.Kh_Ma, k.Kh_Ten, v.V_Ten
        ORDER BY Revenue DESC
      `),
      makeReq().query(`
        SELECT TOP 300
          h.Nx_SoPhieu, h.Nx_Ngay, h.Nx_Lnx_Ma, k.Kh_Ten, k.Kh_MaSoThue,
          ISNULL(h.Nx_TongSauCK,0) AS Subtotal,
          ISNULL(h.Nx_Thue,0) AS TaxRate,
          ISNULL(h.Nx_TienThue,0) AS VatAmount,
          ISNULL(h.Nx_TongSauThue,0) AS Total,
          h.nx_bcvat
        FROM tbNhapXuat h
        LEFT JOIN tbKH k ON k.Kh_Ma = h.Nx_Kh_Ma
        WHERE h.Nx_Ngay >= @from AND h.Nx_Ngay < @toEx AND h.Nx_Lnx_Ma IN (1,4,99,100,101)
        ORDER BY h.Nx_Ngay DESC, h.Nx_Ma DESC
      `),
    ]);

    return NextResponse.json({
      range: { from, to },
      byGroup: decodeRows(byGroupRes.recordset),
      byType: byTypeRes.recordset,
      byCustomer: decodeRows(byCustomerRes.recordset),
      register: decodeRows(registerRes.recordset),
    });
  } catch (err) {
    console.error("GET /api/reports/sales error:", err);
    return NextResponse.json({ error: "Lỗi tổng hợp báo cáo bán hàng" }, { status: 500 });
  }
}
