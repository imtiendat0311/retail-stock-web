import { NextRequest, NextResponse } from "next/server";
import { getPool, sql } from "@/lib/db";
import { decodeRows, unicodeToTcvn3 } from "@/lib/tcvn3";
import { z } from "zod";

const partnerSchema = z.object({
  Kh_Ten: z.string().min(1, "Nhập tên đối tác").max(255),
  Kh_V_Ma: z.number().int().positive("Chọn khu vực"),
  Kh_DiaChi: z.string().max(255).optional().default(""),
  Kh_Tel: z.string().max(255).optional().default(""),
  Kh_Fax: z.string().max(255).optional().default(""),
  Kh_Email: z.string().max(100).optional().default(""),
  Kh_TaiKhoan: z.string().max(50).optional().default(""),
  Kh_MaSoThue: z.string().max(50).optional().default(""),
  Kh_Lkh_Ma: z.number().int().min(1).max(3),
  Ncc_Kh: z.boolean().optional().default(false),
});

export async function GET(req: NextRequest) {
  try {
    const sp = new URL(req.url).searchParams;
    const lkh = sp.get("lkh") ? Number(sp.get("lkh")) : null;
    const regionId = sp.get("regionId") ? Number(sp.get("regionId")) : null;
    const q = (sp.get("q") || "").trim();
    const withDebt = sp.get("withDebt") !== "0";

    const pool = await getPool();
    const rq = pool.request();
    const where: string[] = [];

    if (lkh && Number.isFinite(lkh)) {
      rq.input("lkh", sql.Int, lkh);
      where.push("k.Kh_Lkh_Ma = @lkh");
    }
    if (regionId && Number.isFinite(regionId)) {
      rq.input("regionId", sql.Int, regionId);
      where.push("k.Kh_V_Ma = @regionId");
    }
    if (q) {
      rq.input("qUni", sql.NVarChar(255), `%${q}%`);
      rq.input("qTcvn", sql.NVarChar(255), `%${unicodeToTcvn3(q)}%`);
      where.push(
        "(k.Kh_Ten LIKE @qTcvn OR k.Kh_Ten LIKE @qUni OR k.Kh_Tel LIKE @qUni OR k.Kh_DiaChi LIKE @qTcvn OR k.Kh_MaSoThue LIKE @qUni)"
      );
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const query = withDebt
      ? `
      WITH PartnerDebt AS (
        SELECT
          k.Kh_Ma,
          ISNULL(cn.OpeningDebt, 0) AS OpeningDebt,
          CASE WHEN k.Kh_Lkh_Ma = 2 THEN
            ISNULL(cn.OpeningDebt,0)
            + ISNULL(nx.MuaKH,0) - ISNULL(nx.TraLaiKH,0)
            - ISNULL(nx.TT_MuaKH,0) + ISNULL(nx.TT_TraLaiKH,0)
            - ISNULL(tc.ThuKH,0) + ISNULL(tc.ChiTraLaiKH,0)
          WHEN k.Kh_Lkh_Ma = 1 THEN
            ISNULL(cn.OpeningDebt,0)
            + ISNULL(nx.NhapNCC,0) - ISNULL(nx.XuatTraNCC,0)
            - ISNULL(nx.TT_NhapNCC,0) + ISNULL(nx.TT_XuatTraNCC,0)
            - ISNULL(tc.ChiNCC,0) + ISNULL(tc.ThuTraLaiNCC,0)
          ELSE 0 END AS DebtBalance
        FROM tbKH k
        LEFT JOIN (
          SELECT Cn_Kh_Ma, SUM(ISNULL(Cn_SoTien,0)) AS OpeningDebt FROM tbCN GROUP BY Cn_Kh_Ma
        ) cn ON cn.Cn_Kh_Ma = k.Kh_Ma
        LEFT JOIN (
          SELECT
            Nx_Kh_Ma,
            SUM(CASE WHEN Nx_Lnx_Ma IN (4,100,101) THEN ISNULL(Nx_TongSauThue,0) ELSE 0 END) AS MuaKH,
            SUM(CASE WHEN Nx_Lnx_Ma = 2 THEN ISNULL(Nx_TongSauThue,0) ELSE 0 END) AS TraLaiKH,
            SUM(CASE WHEN Nx_Lnx_Ma IN (4,100,101) THEN ISNULL(Nx_ThanhToan,0) ELSE 0 END) AS TT_MuaKH,
            SUM(CASE WHEN Nx_Lnx_Ma = 2 THEN ISNULL(Nx_ThanhToan,0) ELSE 0 END) AS TT_TraLaiKH,
            SUM(CASE WHEN Nx_Lnx_Ma IN (1,11) THEN ISNULL(Nx_TongSauThue,0) ELSE 0 END) AS NhapNCC,
            SUM(CASE WHEN Nx_Lnx_Ma = 6 THEN ISNULL(Nx_TongSauThue,0) ELSE 0 END) AS XuatTraNCC,
            SUM(CASE WHEN Nx_Lnx_Ma IN (1,11) THEN ISNULL(Nx_ThanhToan,0) ELSE 0 END) AS TT_NhapNCC,
            SUM(CASE WHEN Nx_Lnx_Ma = 6 THEN ISNULL(Nx_ThanhToan,0) ELSE 0 END) AS TT_XuatTraNCC
          FROM tbNhapXuat
          GROUP BY Nx_Kh_Ma
        ) nx ON nx.Nx_Kh_Ma = k.Kh_Ma
        LEFT JOIN (
          SELECT
            Tc_kh_Ma,
            SUM(CASE WHEN Tc_Ndtc_Ma = 1 THEN ISNULL(Tc_SoTien,0) ELSE 0 END) AS ThuKH,
            SUM(CASE WHEN Tc_Ndtc_Ma = 5 THEN ISNULL(Tc_SoTien,0) ELSE 0 END) AS ChiTraLaiKH,
            SUM(CASE WHEN Tc_Ndtc_Ma = 3 THEN ISNULL(Tc_SoTien,0) ELSE 0 END) AS ChiNCC,
            SUM(CASE WHEN Tc_Ndtc_Ma = 2 THEN ISNULL(Tc_SoTien,0) ELSE 0 END) AS ThuTraLaiNCC
          FROM tbTC
          GROUP BY Tc_kh_Ma
        ) tc ON tc.Tc_kh_Ma = k.Kh_Ma
      )
      SELECT k.*, v.V_Ten AS RegionName, ISNULL(pd.OpeningDebt,0) AS OpeningDebt, ISNULL(pd.DebtBalance,0) AS DebtBalance
      FROM tbKH k
      LEFT JOIN tbVung v ON v.V_Ma = k.Kh_V_Ma
      LEFT JOIN PartnerDebt pd ON pd.Kh_Ma = k.Kh_Ma
      ${whereSql}
      ORDER BY k.Kh_Ten
    `
      : `
      SELECT k.*, v.V_Ten AS RegionName, 0 AS OpeningDebt, 0 AS DebtBalance
      FROM tbKH k
      LEFT JOIN tbVung v ON v.V_Ma = k.Kh_V_Ma
      ${whereSql}
      ORDER BY k.Kh_Ten
    `;

    const res = await rq.query(query);
    return NextResponse.json({ items: decodeRows(res.recordset) });
  } catch (err) {
    console.error("GET /api/partners error:", err);
    return NextResponse.json({ error: "Lỗi tải danh sách đối tác" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = partnerSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const pool = await getPool();
    const res = await pool
      .request()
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
        INSERT INTO tbKH (
          Kh_Ten, Kh_V_Ma, Kh_DiaChi, Kh_Tel, Kh_Fax, Kh_Email,
          Kh_TaiKhoan, Kh_MaSoThue, Kh_Lkh_Ma, Ncc_Kh
        )
        VALUES (
          @Kh_Ten, @Kh_V_Ma, @Kh_DiaChi, @Kh_Tel, @Kh_Fax, @Kh_Email,
          @Kh_TaiKhoan, @Kh_MaSoThue, @Kh_Lkh_Ma, @Ncc_Kh
        );
        SELECT CAST(SCOPE_IDENTITY() AS int) AS NewId;
      `);
    return NextResponse.json({ id: res.recordset[0].NewId }, { status: 201 });
  } catch (err) {
    console.error("POST /api/partners error:", err);
    return NextResponse.json({ error: "Lỗi thêm đối tác" }, { status: 500 });
  }
}
