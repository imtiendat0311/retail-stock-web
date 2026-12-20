import { NextRequest, NextResponse } from "next/server";
import { getPool, sql } from "@/lib/db";
import { decodeRows } from "@/lib/tcvn3";

export async function GET(req: NextRequest) {
  try {
    const sp = new URL(req.url).searchParams;
    const type = Number(sp.get("type") || 2); // 2=Customer (AR), 1=Supplier (AP)
    const from = sp.get("from") || "2026-01-01";
    const to = sp.get("to") || "2026-12-31";
    const toEx = new Date(to + "T00:00:00");
    toEx.setDate(toEx.getDate() + 1);

    const pool = await getPool();
    const rq = pool
      .request()
      .input("lkh", sql.Int, type)
      .input("from", sql.DateTime, new Date(from + "T00:00:00"))
      .input("toEx", sql.DateTime, toEx);

    const sqlQuery =
      type === 2
        ? `
      WITH Calc AS (
        SELECT
          k.Kh_Ma, k.Kh_Ten, k.Kh_Tel, k.Kh_DiaChi, v.V_Ten AS RegionName,
          ISNULL(cn.OpeningCN,0)
            + ISNULL(b.MuaB,0) - ISNULL(b.TraB,0) - ISNULL(b.TT_MuaB,0) + ISNULL(b.TT_TraB,0)
            - ISNULL(tcB.ThuB,0) + ISNULL(tcB.ChiB,0) AS OpeningDebt,
          ISNULL(p.MuaP,0) - ISNULL(p.TraP,0) AS PeriodIncrease,
          ISNULL(p.TT_MuaP,0) - ISNULL(p.TT_TraP,0) + ISNULL(tcP.ThuP,0) - ISNULL(tcP.ChiP,0) AS PeriodPaid
        FROM tbKH k
        LEFT JOIN tbVung v ON v.V_Ma = k.Kh_V_Ma
        LEFT JOIN (SELECT Cn_Kh_Ma, SUM(ISNULL(Cn_SoTien,0)) AS OpeningCN FROM tbCN GROUP BY Cn_Kh_Ma) cn ON cn.Cn_Kh_Ma = k.Kh_Ma
        LEFT JOIN (
          SELECT Nx_Kh_Ma,
            SUM(CASE WHEN Nx_Lnx_Ma IN (4,100,101) THEN ISNULL(Nx_TongSauThue,0) ELSE 0 END) AS MuaB,
            SUM(CASE WHEN Nx_Lnx_Ma = 2 THEN ISNULL(Nx_TongSauThue,0) ELSE 0 END) AS TraB,
            SUM(CASE WHEN Nx_Lnx_Ma IN (4,100,101) THEN ISNULL(Nx_ThanhToan,0) ELSE 0 END) AS TT_MuaB,
            SUM(CASE WHEN Nx_Lnx_Ma = 2 THEN ISNULL(Nx_ThanhToan,0) ELSE 0 END) AS TT_TraB
          FROM tbNhapXuat WHERE Nx_Ngay < @from GROUP BY Nx_Kh_Ma
        ) b ON b.Nx_Kh_Ma = k.Kh_Ma
        LEFT JOIN (
          SELECT Tc_kh_Ma,
            SUM(CASE WHEN Tc_Ndtc_Ma = 1 THEN ISNULL(Tc_SoTien,0) ELSE 0 END) AS ThuB,
            SUM(CASE WHEN Tc_Ndtc_Ma = 5 THEN ISNULL(Tc_SoTien,0) ELSE 0 END) AS ChiB
          FROM tbTC WHERE Tc_Ngay < @from GROUP BY Tc_kh_Ma
        ) tcB ON tcB.Tc_kh_Ma = k.Kh_Ma
        LEFT JOIN (
          SELECT Nx_Kh_Ma,
            SUM(CASE WHEN Nx_Lnx_Ma IN (4,100,101) THEN ISNULL(Nx_TongSauThue,0) ELSE 0 END) AS MuaP,
            SUM(CASE WHEN Nx_Lnx_Ma = 2 THEN ISNULL(Nx_TongSauThue,0) ELSE 0 END) AS TraP,
            SUM(CASE WHEN Nx_Lnx_Ma IN (4,100,101) THEN ISNULL(Nx_ThanhToan,0) ELSE 0 END) AS TT_MuaP,
            SUM(CASE WHEN Nx_Lnx_Ma = 2 THEN ISNULL(Nx_ThanhToan,0) ELSE 0 END) AS TT_TraP
          FROM tbNhapXuat WHERE Nx_Ngay >= @from AND Nx_Ngay < @toEx GROUP BY Nx_Kh_Ma
        ) p ON p.Nx_Kh_Ma = k.Kh_Ma
        LEFT JOIN (
          SELECT Tc_kh_Ma,
            SUM(CASE WHEN Tc_Ndtc_Ma = 1 THEN ISNULL(Tc_SoTien,0) ELSE 0 END) AS ThuP,
            SUM(CASE WHEN Tc_Ndtc_Ma = 5 THEN ISNULL(Tc_SoTien,0) ELSE 0 END) AS ChiP
          FROM tbTC WHERE Tc_Ngay >= @from AND Tc_Ngay < @toEx GROUP BY Tc_kh_Ma
        ) tcP ON tcP.Tc_kh_Ma = k.Kh_Ma
        WHERE k.Kh_Lkh_Ma = @lkh
      )
      SELECT *, (OpeningDebt + PeriodIncrease - PeriodPaid) AS ClosingDebt
      FROM Calc
      WHERE ABS(OpeningDebt) > 0.5 OR ABS(PeriodIncrease) > 0.5 OR ABS(PeriodPaid) > 0.5
      ORDER BY ClosingDebt DESC
    `
        : `
      WITH Calc AS (
        SELECT
          k.Kh_Ma, k.Kh_Ten, k.Kh_Tel, k.Kh_DiaChi, v.V_Ten AS RegionName,
          ISNULL(cn.OpeningCN,0)
            + ISNULL(b.NhapB,0) - ISNULL(b.XuatTraB,0) - ISNULL(b.TT_NhapB,0) + ISNULL(b.TT_XuatTraB,0)
            - ISNULL(tcB.ChiB,0) + ISNULL(tcB.ThuB,0) AS OpeningDebt,
          ISNULL(p.NhapP,0) - ISNULL(p.XuatTraP,0) AS PeriodIncrease,
          ISNULL(p.TT_NhapP,0) - ISNULL(p.TT_XuatTraP,0) + ISNULL(tcP.ChiP,0) - ISNULL(tcP.ThuP,0) AS PeriodPaid
        FROM tbKH k
        LEFT JOIN tbVung v ON v.V_Ma = k.Kh_V_Ma
        LEFT JOIN (SELECT Cn_Kh_Ma, SUM(ISNULL(Cn_SoTien,0)) AS OpeningCN FROM tbCN GROUP BY Cn_Kh_Ma) cn ON cn.Cn_Kh_Ma = k.Kh_Ma
        LEFT JOIN (
          SELECT Nx_Kh_Ma,
            SUM(CASE WHEN Nx_Lnx_Ma IN (1,11) THEN ISNULL(Nx_TongSauThue,0) ELSE 0 END) AS NhapB,
            SUM(CASE WHEN Nx_Lnx_Ma = 6 THEN ISNULL(Nx_TongSauThue,0) ELSE 0 END) AS XuatTraB,
            SUM(CASE WHEN Nx_Lnx_Ma IN (1,11) THEN ISNULL(Nx_ThanhToan,0) ELSE 0 END) AS TT_NhapB,
            SUM(CASE WHEN Nx_Lnx_Ma = 6 THEN ISNULL(Nx_ThanhToan,0) ELSE 0 END) AS TT_XuatTraB
          FROM tbNhapXuat WHERE Nx_Ngay < @from GROUP BY Nx_Kh_Ma
        ) b ON b.Nx_Kh_Ma = k.Kh_Ma
        LEFT JOIN (
          SELECT Tc_kh_Ma,
            SUM(CASE WHEN Tc_Ndtc_Ma = 3 THEN ISNULL(Tc_SoTien,0) ELSE 0 END) AS ChiB,
            SUM(CASE WHEN Tc_Ndtc_Ma = 2 THEN ISNULL(Tc_SoTien,0) ELSE 0 END) AS ThuB
          FROM tbTC WHERE Tc_Ngay < @from GROUP BY Tc_kh_Ma
        ) tcB ON tcB.Tc_kh_Ma = k.Kh_Ma
        LEFT JOIN (
          SELECT Nx_Kh_Ma,
            SUM(CASE WHEN Nx_Lnx_Ma IN (1,11) THEN ISNULL(Nx_TongSauThue,0) ELSE 0 END) AS NhapP,
            SUM(CASE WHEN Nx_Lnx_Ma = 6 THEN ISNULL(Nx_TongSauThue,0) ELSE 0 END) AS XuatTraP,
            SUM(CASE WHEN Nx_Lnx_Ma IN (1,11) THEN ISNULL(Nx_ThanhToan,0) ELSE 0 END) AS TT_NhapP,
            SUM(CASE WHEN Nx_Lnx_Ma = 6 THEN ISNULL(Nx_ThanhToan,0) ELSE 0 END) AS TT_XuatTraP
          FROM tbNhapXuat WHERE Nx_Ngay >= @from AND Nx_Ngay < @toEx GROUP BY Nx_Kh_Ma
        ) p ON p.Nx_Kh_Ma = k.Kh_Ma
        LEFT JOIN (
          SELECT Tc_kh_Ma,
            SUM(CASE WHEN Tc_Ndtc_Ma = 3 THEN ISNULL(Tc_SoTien,0) ELSE 0 END) AS ChiP,
            SUM(CASE WHEN Tc_Ndtc_Ma = 2 THEN ISNULL(Tc_SoTien,0) ELSE 0 END) AS ThuP
          FROM tbTC WHERE Tc_Ngay >= @from AND Tc_Ngay < @toEx GROUP BY Tc_kh_Ma
        ) tcP ON tcP.Tc_kh_Ma = k.Kh_Ma
        WHERE k.Kh_Lkh_Ma = @lkh
      )
      SELECT *, (OpeningDebt + PeriodIncrease - PeriodPaid) AS ClosingDebt
      FROM Calc
      WHERE ABS(OpeningDebt) > 0.5 OR ABS(PeriodIncrease) > 0.5 OR ABS(PeriodPaid) > 0.5
      ORDER BY ClosingDebt DESC
    `;

    const res = await rq.query(sqlQuery);
    const items = decodeRows(res.recordset);
    const totals = items.reduce(
      (acc, r) => ({
        openingDebt: acc.openingDebt + Number(r.OpeningDebt || 0),
        periodIncrease: acc.periodIncrease + Number(r.PeriodIncrease || 0),
        periodPaid: acc.periodPaid + Number(r.PeriodPaid || 0),
        closingDebt: acc.closingDebt + Number(r.ClosingDebt || 0),
      }),
      { openingDebt: 0, periodIncrease: 0, periodPaid: 0, closingDebt: 0 }
    );

    return NextResponse.json({ range: { from, to }, type, totals, items });
  } catch (err) {
    console.error("GET /api/reports/debts error:", err);
    return NextResponse.json({ error: "Lỗi tổng hợp công nợ" }, { status: 500 });
  }
}
