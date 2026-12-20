import { NextRequest, NextResponse } from "next/server";
import { getPool, sql } from "@/lib/db";
import { decodeRows, unicodeToTcvn3, tcvn3ToUnicode } from "@/lib/tcvn3";

export async function GET(req: NextRequest) {
  try {
    const sp = new URL(req.url).searchParams;
    const all = sp.get("all") === "1";
    const lnx = sp.get("lnx") || "";
    const from = sp.get("from") || "";
    const to = sp.get("to") || "";
    const code = (sp.get("code") || "").trim();
    const customer = (sp.get("customer") || "").trim();
    const productName = (sp.get("productName") || "").trim();
    const productCode = (sp.get("productCode") || "").trim();
    const page = Math.max(1, Number(sp.get("page") || 1));
    const pageSize = Math.min(200, Math.max(1, Number(sp.get("pageSize") || 100)));
    const offset = (page - 1) * pageSize;

    const pool = await getPool();
    const buildWhere = (rq: sql.Request) => {
      const where: string[] = [];
      if (!all) {
        if (lnx) {
          const codes = lnx.split(",").map((c) => Number(c.trim())).filter((n) => Number.isFinite(n));
          if (codes.length > 0) where.push(`h.Nx_Lnx_Ma IN (${codes.join(",")})`);
        }
        if (from) {
          rq.input("from", sql.DateTime, new Date(from + "T00:00:00"));
          where.push("h.Nx_Ngay >= @from");
        }
        if (to) {
          const toEx = new Date(to + "T00:00:00");
          toEx.setDate(toEx.getDate() + 1);
          rq.input("toEx", sql.DateTime, toEx);
          where.push("h.Nx_Ngay < @toEx");
        }
        if (code) {
          rq.input("code", sql.VarChar(100), `%${code}%`);
          where.push("h.Nx_SoPhieu LIKE @code");
        }
        if (customer) {
          rq.input("custUni", sql.NVarChar(255), `%${customer}%`);
          rq.input("custTcvn", sql.NVarChar(255), `%${unicodeToTcvn3(customer)}%`);
          where.push("(k.Kh_Ten LIKE @custTcvn OR k.Kh_Ten LIKE @custUni OR h.Nx_KhLe_Ten LIKE @custTcvn)");
        }
        if (productName) {
          rq.input("pNameUni", sql.NVarChar(255), `%${productName}%`);
          rq.input("pNameTcvn", sql.NVarChar(255), `%${unicodeToTcvn3(productName)}%`);
          where.push("(p.Sp_Ten LIKE @pNameTcvn OR p.Sp_Ten LIKE @pNameUni)");
        }
        if (productCode) {
          rq.input("pCode", sql.NVarChar(100), `%${productCode}%`);
          if (/^\d+$/.test(productCode)) {
            rq.input("pId", sql.Int, Number(productCode));
            where.push("(p.Sp_Msp LIKE @pCode OR p.Sp_Ma = @pId)");
          } else {
            where.push("p.Sp_Msp LIKE @pCode");
          }
        }
      }
      return where.length ? `WHERE ${where.join(" AND ")}` : "";
    };

    const countReq = pool.request();
    const whereSql1 = buildWhere(countReq);
    const countRes = await countReq.query(`
      SELECT COUNT(*) AS Total
      FROM tbNhapXuat h
      INNER JOIN tbNxCT ct ON ct.Nxct_Nx_Sophieu = h.Nx_SoPhieu
      LEFT JOIN tbSP p ON p.Sp_Ma = ct.Nxct_Sp_Ma
      LEFT JOIN tbKH k ON k.Kh_Ma = h.Nx_Kh_Ma
      ${whereSql1}
    `);
    const total = Number(countRes.recordset[0].Total);

    const dataReq = pool.request();
    const whereSql2 = buildWhere(dataReq);
    dataReq.input("offset", sql.Int, offset);
    dataReq.input("pageSize", sql.Int, pageSize);

    const rowsRes = await dataReq.query(`
      WITH Paged AS (
        SELECT
          ct.Nxct_Ma,
          h.Nx_SoPhieu,
          h.Nx_Ngay,
          h.Nx_Lnx_Ma,
          ISNULL(p.Sp_Msp, '') AS Sp_Msp,
          p.Sp_Ten,
          ISNULL(ct.Nxct_SoLuong, 0) AS Nxct_SoLuong,
          ISNULL(ct.Nxct_Gia, 0) AS Nxct_Gia,
          ISNULL(ct.Nxct_ThanhTien, 0) AS Nxct_ThanhTien,
          ISNULL(h.Nx_ThanhToan, 0) AS Nx_ThanhToan,
          k.Kh_Ten,
          h.Nx_KhLe_Ten,
          k.Kh_DiaChi,
          k.Kh_Tel,
          k.Kh_Fax,
          ROW_NUMBER() OVER (ORDER BY h.Nx_Ngay DESC, h.Nx_Ma DESC, ct.Nxct_Stt ASC, ct.Nxct_Ma ASC) AS rn
        FROM tbNhapXuat h
        INNER JOIN tbNxCT ct ON ct.Nxct_Nx_Sophieu = h.Nx_SoPhieu
        LEFT JOIN tbSP p ON p.Sp_Ma = ct.Nxct_Sp_Ma
        LEFT JOIN tbKH k ON k.Kh_Ma = h.Nx_Kh_Ma
        ${whereSql2}
      )
      SELECT * FROM Paged
      WHERE rn > @offset AND rn <= (@offset + @pageSize)
      ORDER BY rn
    `);

    const items = decodeRows(rowsRes.recordset).map((r) => ({
      ...r,
      Kh_Ten: (r.Kh_Ten as string) || (r.Nx_KhLe_Ten as string) || "",
    }));

    return NextResponse.json({
      items,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    });
  } catch (err) {
    console.error("GET /api/vouchers/lines error:", err);
    return NextResponse.json({ error: "Lỗi tìm kiếm dòng hoá đơn" }, { status: 500 });
  }
}
