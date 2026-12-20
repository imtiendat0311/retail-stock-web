import { NextRequest, NextResponse } from "next/server";
import { getPool, sql } from "@/lib/db";
import { decodeRows, unicodeToTcvn3 } from "@/lib/tcvn3";

export async function GET(req: NextRequest) {
  try {
    const sp = new URL(req.url).searchParams;
    const from = sp.get("from") || "2026-01-01";
    const to = sp.get("to") || "2026-12-31";
    const khoMa = sp.get("khoMa") ? Number(sp.get("khoMa")) : null;
    const groupId = sp.get("groupId") ? Number(sp.get("groupId")) : null;
    const q = (sp.get("q") || "").trim();
    const lowStockOnly = sp.get("lowStock") === "1";

    const toExDate = new Date(to + "T00:00:00");
    toExDate.setDate(toExDate.getDate() + 1);

    const pool = await getPool();
    const rq = pool
      .request()
      .input("from", sql.DateTime, new Date(from + "T00:00:00"))
      .input("toEx", sql.DateTime, toExDate);

    const khoFilter = khoMa && Number.isFinite(khoMa) ? "AND ct.Nxct_Kho_Ma = @khoMa" : "";
    if (khoMa && Number.isFinite(khoMa)) rq.input("khoMa", sql.Int, khoMa);

    const where: string[] = [];
    if (groupId && Number.isFinite(groupId)) {
      rq.input("groupId", sql.Int, groupId);
      where.push("p.Sp_N_Ma = @groupId");
    }
    if (q) {
      rq.input("qUni", sql.NVarChar(255), `%${q}%`);
      rq.input("qTcvn", sql.NVarChar(255), `%${unicodeToTcvn3(q)}%`);
      where.push("(p.Sp_Ten LIKE @qTcvn OR p.Sp_Ten LIKE @qUni OR p.Sp_Msp LIKE @qUni)");
    }
    if (lowStockOnly) {
      where.push("(ISNULL(m.Opening,0) + ISNULL(m.PeriodIn,0) - ISNULL(m.PeriodOut,0)) <= ISNULL(p.Sp_TonDinhMuc,0) AND ISNULL(p.Sp_TonDinhMuc,0) > 0");
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const res = await rq.query(`
      WITH Mov AS (
        SELECT
          ct.Nxct_Sp_Ma AS Sp_Ma,
          SUM(CASE WHEN h.Nx_Ngay < @from THEN
            CASE WHEN h.Nx_Lnx_Ma IN (1,2,3,7) THEN ISNULL(ct.Nxct_SoLuong,0)
                 WHEN h.Nx_Lnx_Ma IN (4,5,6,99,100,101) THEN -ISNULL(ct.Nxct_SoLuong,0) ELSE 0 END
            ELSE 0 END) AS Opening,
          SUM(CASE WHEN h.Nx_Ngay >= @from AND h.Nx_Ngay < @toEx AND h.Nx_Lnx_Ma IN (1,2,3,7) THEN ISNULL(ct.Nxct_SoLuong,0) ELSE 0 END) AS PeriodIn,
          SUM(CASE WHEN h.Nx_Ngay >= @from AND h.Nx_Ngay < @toEx AND h.Nx_Lnx_Ma IN (1,2,3,7) THEN ISNULL(ct.Nxct_TienSauVat,0) ELSE 0 END) AS ValueIn,
          SUM(CASE WHEN h.Nx_Ngay >= @from AND h.Nx_Ngay < @toEx AND h.Nx_Lnx_Ma IN (4,5,6,99,100,101) THEN ISNULL(ct.Nxct_SoLuong,0) ELSE 0 END) AS PeriodOut,
          SUM(CASE WHEN h.Nx_Ngay >= @from AND h.Nx_Ngay < @toEx AND h.Nx_Lnx_Ma IN (4,5,6,99,100,101) THEN ISNULL(ct.Nxct_TienSauVat,0) ELSE 0 END) AS ValueOut
        FROM tbNxCT ct
        INNER JOIN tbNhapXuat h ON h.Nx_SoPhieu = ct.Nxct_Nx_Sophieu
        WHERE h.Nx_Ngay < @toEx AND h.Nx_Lnx_Ma <> 88 ${khoFilter}
        GROUP BY ct.Nxct_Sp_Ma
      )
      SELECT
        p.Sp_Ma, p.Sp_Msp, p.Sp_Ten, p.Sp_DonVi, g.N_Ten AS GroupName,
        ISNULL(p.Sp_GiaNhap,0) AS Sp_GiaNhap,
        ISNULL(p.sp_GiaXuat,0) AS sp_GiaXuat,
        ISNULL(p.Sp_TonDinhMuc,0) AS Sp_TonDinhMuc,
        ISNULL(m.Opening,0) AS Opening,
        ISNULL(m.PeriodIn,0) AS PeriodIn,
        ISNULL(m.ValueIn,0) AS ValueIn,
        ISNULL(m.PeriodOut,0) AS PeriodOut,
        ISNULL(m.ValueOut,0) AS ValueOut,
        ISNULL(m.Opening,0) + ISNULL(m.PeriodIn,0) - ISNULL(m.PeriodOut,0) AS Closing,
        (ISNULL(m.Opening,0) + ISNULL(m.PeriodIn,0) - ISNULL(m.PeriodOut,0)) * ISNULL(p.Sp_GiaNhap,0) AS StockValue
      FROM tbSP p
      LEFT JOIN tbNhomSP g ON g.N_Ma = p.Sp_N_Ma
      LEFT JOIN Mov m ON m.Sp_Ma = p.Sp_Ma
      ${whereSql}
      ORDER BY StockValue DESC, p.Sp_Ten
    `);

    const items = decodeRows(res.recordset);
    const totals = items.reduce(
      (acc, r) => ({
        opening: acc.opening + Number(r.Opening || 0),
        periodIn: acc.periodIn + Number(r.PeriodIn || 0),
        periodOut: acc.periodOut + Number(r.PeriodOut || 0),
        closing: acc.closing + Number(r.Closing || 0),
        valueIn: acc.valueIn + Number(r.ValueIn || 0),
        valueOut: acc.valueOut + Number(r.ValueOut || 0),
        stockValue: acc.stockValue + (Number(r.Closing || 0) > 0 ? Number(r.StockValue || 0) : 0),
      }),
      { opening: 0, periodIn: 0, periodOut: 0, closing: 0, valueIn: 0, valueOut: 0, stockValue: 0 }
    );

    return NextResponse.json({
      range: { from, to },
      totals,
      items: items.slice(0, 1000),
      totalCount: items.length,
    });
  } catch (err) {
    console.error("GET /api/inventory error:", err);
    return NextResponse.json({ error: "Lỗi tính báo cáo nhập xuất tồn" }, { status: 500 });
  }
}
