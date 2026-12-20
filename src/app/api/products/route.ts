import { NextRequest, NextResponse } from "next/server";
import { getPool, sql } from "@/lib/db";
import { decodeRows, unicodeToTcvn3, tcvn3ToUnicode } from "@/lib/tcvn3";
import { z } from "zod";

const productSchema = z.object({
  Sp_Ten: z.string().min(1, "Vui lòng nhập tên sản phẩm").max(255),
  Sp_DonVi: z.string().min(1, "Vui lòng nhập đơn vị tính").max(50),
  Sp_N_Ma: z.number().int().positive("Chọn nhóm sản phẩm"),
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

export async function GET(req: NextRequest) {
  try {
    const sp = new URL(req.url).searchParams;
    const q = (sp.get("q") || "").trim();
    const groupId = sp.get("groupId") ? Number(sp.get("groupId")) : null;
    const page = Math.max(1, Number(sp.get("page") || 1));
    const pageSize = Math.min(200, Math.max(1, Number(sp.get("pageSize") || 40)));
    const offset = (page - 1) * pageSize;

    const pool = await getPool();
    const rq = pool.request();
    const where: string[] = [];

    if (groupId && Number.isFinite(groupId)) {
      rq.input("groupId", sql.Int, groupId);
      where.push("p.Sp_N_Ma = @groupId");
    }

    if (q) {
      const qTcvn = unicodeToTcvn3(q);
      rq.input("qUni", sql.NVarChar(255), `%${q}%`);
      rq.input("qTcvn", sql.NVarChar(255), `%${qTcvn}%`);
      rq.input("qExact", sql.NVarChar(100), q);
      if (/^\d+$/.test(q)) {
        rq.input("qId", sql.Int, Number(q));
        where.push(
          "(p.Sp_Ma = @qId OR p.Sp_Msp LIKE @qUni OR p.Sp_Ten LIKE @qTcvn OR p.Sp_Ten LIKE @qUni)"
        );
      } else {
        where.push(
          "(p.Sp_Msp LIKE @qUni OR p.Sp_Ten LIKE @qTcvn OR p.Sp_Ten LIKE @qUni OR p.Sp_NCC LIKE @qTcvn)"
        );
      }
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const countRes = await rq.query(`SELECT COUNT(*) AS Total FROM tbSP p ${whereSql}`);
    const total = Number(countRes.recordset[0].Total);

    const dataReq = pool.request();
    if (groupId && Number.isFinite(groupId)) dataReq.input("groupId", sql.Int, groupId);
    if (q) {
      dataReq.input("qUni", sql.NVarChar(255), `%${q}%`);
      dataReq.input("qTcvn", sql.NVarChar(255), `%${unicodeToTcvn3(q)}%`);
      if (/^\d+$/.test(q)) dataReq.input("qId", sql.Int, Number(q));
    }
    dataReq.input("offset", sql.Int, offset);
    dataReq.input("pageSize", sql.Int, pageSize);

    const rowsRes = await dataReq.query(`
      WITH PageRows AS (
        SELECT
          p.Sp_Ma, p.Sp_Msp, p.Sp_Ten, p.Sp_DonVi, p.Sp_N_Ma,
          ISNULL(p.Sp_GiaNhap, 0) AS Sp_GiaNhap,
          ISNULL(p.sp_GiaXuat, 0) AS sp_GiaXuat,
          ISNULL(p.sp_GiaXuat1, 0) AS sp_GiaXuat1,
          ISNULL(p.sp_GiaXuat2, 0) AS sp_GiaXuat2,
          ISNULL(p.Sp_TonDinhMuc, 0) AS Sp_TonDinhMuc,
          p.Sp_XuatXu, p.Sp_CongDung, p.Sp_ThanhPhan, p.Sp_NCC, p.Sp_DC,
          g.N_Ten AS GroupName,
          ROW_NUMBER() OVER (ORDER BY p.Sp_Ma DESC) AS rn
        FROM tbSP p
        LEFT JOIN tbNhomSP g ON g.N_Ma = p.Sp_N_Ma
        ${whereSql}
      )
      SELECT
        pr.*,
        ISNULL(stk.QtyIn, 0) - ISNULL(stk.QtyOut, 0) AS StockQty
      FROM PageRows pr
      OUTER APPLY (
        SELECT
          SUM(CASE WHEN h.Nx_Lnx_Ma IN (1,2,3,7) THEN ISNULL(ct.Nxct_SoLuong, 0) ELSE 0 END) AS QtyIn,
          SUM(CASE WHEN h.Nx_Lnx_Ma IN (4,5,6,99,100,101) THEN ISNULL(ct.Nxct_SoLuong, 0) ELSE 0 END) AS QtyOut
        FROM tbNxCT ct
        INNER JOIN tbNhapXuat h ON h.Nx_SoPhieu = ct.Nxct_Nx_Sophieu
        WHERE ct.Nxct_Sp_Ma = pr.Sp_Ma
      ) stk
      WHERE pr.rn > @offset AND pr.rn <= (@offset + @pageSize)
      ORDER BY pr.rn
    `);

    const items = decodeRows(rowsRes.recordset).map((r) => ({
      ...r,
      GroupName: (r.GroupName as string) || "",
    }));

    return NextResponse.json({
      items,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    });
  } catch (err) {
    console.error("GET /api/products error:", err);
    return NextResponse.json({ error: "Lỗi tải danh sách sản phẩm" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = productSchema.safeParse(await req.json());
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
        INSERT INTO tbSP (
          Sp_Ten, Sp_DonVi, Sp_N_Ma, Sp_GiaNhap, sp_GiaXuat, sp_GiaXuat1, sp_GiaXuat2,
          Sp_TonDinhMuc, Sp_Msp, Sp_XuatXu, Sp_CongDung, Sp_ThanhPhan, Sp_NCC, Sp_DC
        )
        VALUES (
          @Sp_Ten, @Sp_DonVi, @Sp_N_Ma, @Sp_GiaNhap, @sp_GiaXuat, @sp_GiaXuat1, @sp_GiaXuat2,
          @Sp_TonDinhMuc, @Sp_Msp, @Sp_XuatXu, @Sp_CongDung, @Sp_ThanhPhan, @Sp_NCC, @Sp_DC
        );
        SELECT CAST(SCOPE_IDENTITY() AS int) AS NewId;
      `);

    return NextResponse.json({ id: res.recordset[0].NewId }, { status: 201 });
  } catch (err) {
    console.error("POST /api/products error:", err);
    return NextResponse.json({ error: "Lỗi thêm sản phẩm" }, { status: 500 });
  }
}
