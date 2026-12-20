import { NextRequest, NextResponse } from "next/server";
import { getPool, sql } from "@/lib/db";
import { decodeRows, tcvn3ToUnicode } from "@/lib/tcvn3";

export async function GET(req: NextRequest) {
  try {
    const sp = new URL(req.url).searchParams;
    const pool = await getPool();

    // Anchor default range to latest voucher date in DB so historical backups show rich live KPIs
    const latestRes = await pool
      .request()
      .query(`SELECT ISNULL(MAX(Nx_Ngay), GETDATE()) AS LatestDate FROM tbNhapXuat`);
    const latestDate = new Date(latestRes.recordset[0].LatestDate);
    const defaultTo = latestDate.toISOString().slice(0, 10);
    const defaultFromDate = new Date(latestDate);
    defaultFromDate.setDate(defaultFromDate.getDate() - 29);
    const defaultFrom = defaultFromDate.toISOString().slice(0, 10);

    const from = sp.get("from") || defaultFrom;
    const to = sp.get("to") || defaultTo;
    const toExclusive = new Date(to + "T00:00:00");
    toExclusive.setDate(toExclusive.getDate() + 1);
    const toExStr = toExclusive.toISOString().slice(0, 10);

    const makeReq = () =>
      pool
        .request()
        .input("from", sql.DateTime, new Date(from + "T00:00:00"))
        .input("toEx", sql.DateTime, new Date(toExStr + "T00:00:00"));

    const [kpiRes, cashRes, trendRes, topProductsRes, recentVouchersRes, countsRes] =
      await Promise.all([
        makeReq().query(`
          SELECT
            ISNULL(SUM(CASE WHEN Nx_Lnx_Ma IN (4,99,100,101) THEN ISNULL(Nx_TongSauThue,0) ELSE 0 END), 0) AS salesRevenue,
            ISNULL(SUM(CASE WHEN Nx_Lnx_Ma IN (4,99,100,101) THEN 1 ELSE 0 END), 0) AS salesCount,
            ISNULL(SUM(CASE WHEN Nx_Lnx_Ma = 1 THEN ISNULL(Nx_TongSauThue,0) ELSE 0 END), 0) AS purchaseSpend,
            ISNULL(SUM(CASE WHEN Nx_Lnx_Ma = 1 THEN 1 ELSE 0 END), 0) AS purchaseCount,
            ISNULL(SUM(CASE WHEN Nx_Lnx_Ma = 2 THEN ISNULL(Nx_TongSauThue,0) ELSE 0 END), 0) AS customerReturns
          FROM tbNhapXuat
          WHERE Nx_Ngay >= @from AND Nx_Ngay < @toEx
        `),
        makeReq().query(`
          SELECT
            ISNULL(SUM(CASE WHEN Tc_Ltc_Ma = 1 THEN ISNULL(Tc_SoTien,0) ELSE 0 END), 0) AS cashIn,
            ISNULL(SUM(CASE WHEN Tc_Ltc_Ma = 2 THEN ISNULL(Tc_SoTien,0) ELSE 0 END), 0) AS cashOut,
            ISNULL(SUM(CASE WHEN Tc_Ltc_Ma = 1 THEN 1 ELSE 0 END), 0) AS cashInCount,
            ISNULL(SUM(CASE WHEN Tc_Ltc_Ma = 2 THEN 1 ELSE 0 END), 0) AS cashOutCount
          FROM tbTC
          WHERE Tc_Ngay >= @from AND Tc_Ngay < @toEx
        `),
        makeReq().query(`
          SELECT
            CONVERT(varchar(10), Nx_Ngay, 23) AS day,
            ISNULL(SUM(CASE WHEN Nx_Lnx_Ma IN (4,99,100,101) THEN ISNULL(Nx_TongSauThue,0) ELSE 0 END), 0) AS sales,
            ISNULL(SUM(CASE WHEN Nx_Lnx_Ma = 1 THEN ISNULL(Nx_TongSauThue,0) ELSE 0 END), 0) AS purchases,
            COUNT(CASE WHEN Nx_Lnx_Ma IN (4,99,100,101) THEN 1 END) AS orders
          FROM tbNhapXuat
          WHERE Nx_Ngay >= @from AND Nx_Ngay < @toEx
          GROUP BY CONVERT(varchar(10), Nx_Ngay, 23)
          ORDER BY day ASC
        `),
        makeReq().query(`
          SELECT TOP 8
            p.Sp_Ma,
            p.Sp_Msp,
            p.Sp_Ten,
            p.Sp_DonVi,
            SUM(ISNULL(ct.Nxct_SoLuong, 0)) AS qty,
            SUM(ISNULL(ct.Nxct_TienSauVat, 0)) AS revenue
          FROM tbNhapXuat h
          INNER JOIN tbNxCT ct ON ct.Nxct_Nx_Sophieu = h.Nx_SoPhieu
          INNER JOIN tbSP p ON p.Sp_Ma = ct.Nxct_Sp_Ma
          WHERE h.Nx_Ngay >= @from AND h.Nx_Ngay < @toEx
            AND h.Nx_Lnx_Ma IN (4,99,100,101)
          GROUP BY p.Sp_Ma, p.Sp_Msp, p.Sp_Ten, p.Sp_DonVi
          ORDER BY revenue DESC
        `),
        pool.request().query(`
          SELECT TOP 10
            h.Nx_Ma, h.Nx_SoPhieu, h.Nx_Ngay, h.Nx_Lnx_Ma,
            h.Nx_TongSauThue, h.Nx_ThanhToan, h.Nx_Kh_Ma,
            k.Kh_Ten, h.Nx_KhLe_Ten
          FROM tbNhapXuat h
          LEFT JOIN tbKH k ON k.Kh_Ma = h.Nx_Kh_Ma
          ORDER BY h.Nx_Ngay DESC, h.Nx_Ma DESC
        `),
        pool.request().query(`
          SELECT
            (SELECT COUNT(*) FROM tbSP) AS totalProducts,
            (SELECT COUNT(*) FROM tbKH WHERE Kh_Lkh_Ma = 2) AS totalCustomers,
            (SELECT COUNT(*) FROM tbKH WHERE Kh_Lkh_Ma = 1) AS totalSuppliers,
            (SELECT COUNT(*) FROM tbNhapXuat) AS totalVouchers
        `),
      ]);

    return NextResponse.json({
      range: { from, to },
      kpis: {
        ...kpiRes.recordset[0],
        ...cashRes.recordset[0],
        ...countsRes.recordset[0],
      },
      trend: trendRes.recordset,
      topProducts: decodeRows(topProductsRes.recordset),
      recentVouchers: recentVouchersRes.recordset.map((v) => ({
        ...v,
        Kh_Ten: tcvn3ToUnicode(v.Kh_Ten || v.Nx_KhLe_Ten),
      })),
    });
  } catch (err) {
    console.error("GET /api/dashboard error:", err);
    return NextResponse.json({ error: "Lỗi tải tổng quan" }, { status: 500 });
  }
}
