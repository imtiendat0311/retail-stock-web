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

    const [byCategoryRes, byMethodRes] = await Promise.all([
      makeReq().query(`
        SELECT
          t.Tc_Ltc_Ma,
          ISNULL(n.Ndtc_Ten, N'Khác') AS CategoryName,
          COUNT(*) AS VoucherCount,
          SUM(ISNULL(t.Tc_SoTien,0)) AS TotalAmount
        FROM tbTC t
        LEFT JOIN tbNDTC n ON n.Ndtc_Ma = t.Tc_Ndtc_Ma
        WHERE t.Tc_Ngay >= @from AND t.Tc_Ngay < @toEx
        GROUP BY t.Tc_Ltc_Ma, n.Ndtc_Ten
        ORDER BY t.Tc_Ltc_Ma, TotalAmount DESC
      `),
      makeReq().query(`
        SELECT
          t.Tc_HT_ma,
          ISNULL(h.httc_Ten, N'Khác') AS MethodName,
          SUM(CASE WHEN t.Tc_Ltc_Ma = 1 THEN ISNULL(t.Tc_SoTien,0) ELSE 0 END) AS TotalIn,
          SUM(CASE WHEN t.Tc_Ltc_Ma = 2 THEN ISNULL(t.Tc_SoTien,0) ELSE 0 END) AS TotalOut
        FROM tbTC t
        LEFT JOIN tbhttc h ON h.httc_ma = t.Tc_HT_ma
        WHERE t.Tc_Ngay >= @from AND t.Tc_Ngay < @toEx
        GROUP BY t.Tc_HT_ma, h.httc_Ten
        ORDER BY t.Tc_HT_ma
      `),
    ]);

    return NextResponse.json({
      range: { from, to },
      byCategory: decodeRows(byCategoryRes.recordset),
      byMethod: decodeRows(byMethodRes.recordset),
    });
  } catch (err) {
    console.error("GET /api/reports/cashflow error:", err);
    return NextResponse.json({ error: "Lỗi tổng hợp thu chi" }, { status: 500 });
  }
}
