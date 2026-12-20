import { NextRequest, NextResponse } from "next/server";
import { getPool, sql, withTransaction } from "@/lib/db";
import { decodeRows, unicodeToTcvn3 } from "@/lib/tcvn3";
import { z } from "zod";

const createSchema = z.object({
  ltcMa: z.number().int().min(1).max(2),
  ngay: z.string().optional(),
  soTien: z.number().positive("Số tiền phải lớn hơn 0"),
  htMa: z.number().int().min(1).max(2).optional().default(1),
  noiDung: z.string().max(1000).optional().default(""),
  khMa: z.number().int().positive("Chọn đối tác"),
  staffKhMa: z.number().int().positive().optional().default(4),
  ndtcMa: z.number().int().positive("Chọn nội dung thu chi"),
  nxMa: z.string().max(100).optional().default(""),
});

export async function GET(req: NextRequest) {
  try {
    const sp = new URL(req.url).searchParams;
    const ltc = sp.get("ltc") ? Number(sp.get("ltc")) : null;
    const ht = sp.get("ht") ? Number(sp.get("ht")) : null;
    const from = sp.get("from");
    const to = sp.get("to");
    const q = (sp.get("q") || "").trim();
    const page = Math.max(1, Number(sp.get("page") || 1));
    const pageSize = Math.min(200, Math.max(1, Number(sp.get("pageSize") || 40)));
    const offset = (page - 1) * pageSize;

    const pool = await getPool();
    const bind = (rq: sql.Request, where: string[]) => {
      if (ltc && Number.isFinite(ltc)) {
        rq.input("ltc", sql.Int, ltc);
        where.push("t.Tc_Ltc_Ma = @ltc");
      }
      if (ht && Number.isFinite(ht)) {
        rq.input("ht", sql.Int, ht);
        where.push("t.Tc_HT_ma = @ht");
      }
      if (from) {
        rq.input("from", sql.DateTime, new Date(from + "T00:00:00"));
        where.push("t.Tc_Ngay >= @from");
      }
      if (to) {
        const toEx = new Date(to + "T00:00:00");
        toEx.setDate(toEx.getDate() + 1);
        rq.input("toEx", sql.DateTime, toEx);
        where.push("t.Tc_Ngay < @toEx");
      }
      if (q) {
        rq.input("qUni", sql.NVarChar(255), `%${q}%`);
        rq.input("qTcvn", sql.NVarChar(255), `%${unicodeToTcvn3(q)}%`);
        where.push(
          "(t.Tc_SoPhieu LIKE @qUni OR t.Tc_nx_Ma LIKE @qUni OR k.Kh_Ten LIKE @qTcvn OR t.Tc_NoiDung LIKE @qTcvn)"
        );
      }
    };

    const w1: string[] = [];
    const r1 = pool.request();
    bind(r1, w1);
    const whereSql1 = w1.length ? `WHERE ${w1.join(" AND ")}` : "";
    const sumRes = await r1.query(`
      SELECT
        COUNT(*) AS Total,
        ISNULL(SUM(CASE WHEN t.Tc_Ltc_Ma = 1 THEN ISNULL(t.Tc_SoTien,0) ELSE 0 END), 0) AS TotalIn,
        ISNULL(SUM(CASE WHEN t.Tc_Ltc_Ma = 2 THEN ISNULL(t.Tc_SoTien,0) ELSE 0 END), 0) AS TotalOut,
        ISNULL(SUM(CASE WHEN t.Tc_HT_ma = 1 AND t.Tc_Ltc_Ma = 1 THEN ISNULL(t.Tc_SoTien,0)
                        WHEN t.Tc_HT_ma = 1 AND t.Tc_Ltc_Ma = 2 THEN -ISNULL(t.Tc_SoTien,0) ELSE 0 END), 0) AS NetCash,
        ISNULL(SUM(CASE WHEN t.Tc_HT_ma = 2 AND t.Tc_Ltc_Ma = 1 THEN ISNULL(t.Tc_SoTien,0)
                        WHEN t.Tc_HT_ma = 2 AND t.Tc_Ltc_Ma = 2 THEN -ISNULL(t.Tc_SoTien,0) ELSE 0 END), 0) AS NetBank
      FROM tbTC t
      LEFT JOIN tbKH k ON k.Kh_Ma = t.Tc_kh_Ma
      ${whereSql1}
    `);

    const w2: string[] = [];
    const r2 = pool.request();
    bind(r2, w2);
    const whereSql2 = w2.length ? `WHERE ${w2.join(" AND ")}` : "";
    r2.input("offset", sql.Int, offset);
    r2.input("pageSize", sql.Int, pageSize);

    const rowsRes = await r2.query(`
      WITH Paged AS (
        SELECT
          t.Tc_Ma, t.Tc_Ngay, ISNULL(t.Tc_SoTien,0) AS Tc_SoTien, t.Tc_SoPhieu,
          t.Tc_HT_ma, t.Tc_NoiDung, t.Tc_kh_Ma, t.Tc_kh_MaNguoiQL,
          t.Tc_Ndtc_Ma, t.Tc_Ltc_Ma, t.Tc_nx_Ma,
          k.Kh_Ten, n.Ndtc_Ten, h.httc_Ten, nv.Kh_Ten AS StaffName,
          ROW_NUMBER() OVER (ORDER BY t.Tc_Ngay DESC, t.Tc_Ma DESC) AS rn
        FROM tbTC t
        LEFT JOIN tbKH k ON k.Kh_Ma = t.Tc_kh_Ma
        LEFT JOIN tbNDTC n ON n.Ndtc_Ma = t.Tc_Ndtc_Ma
        LEFT JOIN tbhttc h ON h.httc_ma = t.Tc_HT_ma
        LEFT JOIN tbKH nv ON nv.Kh_Ma = t.Tc_kh_MaNguoiQL
        ${whereSql2}
      )
      SELECT * FROM Paged
      WHERE rn > @offset AND rn <= (@offset + @pageSize)
      ORDER BY rn
    `);

    const s = sumRes.recordset[0];
    return NextResponse.json({
      items: decodeRows(rowsRes.recordset),
      total: Number(s.Total),
      summary: {
        totalIn: Number(s.TotalIn),
        totalOut: Number(s.TotalOut),
        net: Number(s.TotalIn) - Number(s.TotalOut),
        netCash: Number(s.NetCash),
        netBank: Number(s.NetBank),
      },
      page,
      pageSize,
      totalPages: Math.ceil(Number(s.Total) / pageSize),
    });
  } catch (err) {
    console.error("GET /api/cashbook error:", err);
    return NextResponse.json({ error: "Lỗi tải sổ quỹ thu chi" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = createSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const prefix = d.ltcMa === 1 ? "Thu" : "Chi";
    const dt = d.ngay ? new Date(d.ngay) : new Date();

    const result = await withTransaction(async (tx) => {
      const sttRes = await new sql.Request(tx)
        .input("ltc", sql.Int, d.ltcMa)
        .query(`SELECT ISNULL(MAX(Stt), 0) + 1 AS NextStt FROM tbTC WITH (UPDLOCK, HOLDLOCK) WHERE Tc_Ltc_Ma = @ltc`);
      const nextStt = Number(sttRes.recordset[0].NextStt);
      const code = `${prefix}_${nextStt}`;

      const ins = await new sql.Request(tx)
        .input("ngay", sql.DateTime, dt)
        .input("soTien", sql.Float, d.soTien)
        .input("soPhieu", sql.NVarChar(100), code)
        .input("htMa", sql.Int, d.htMa)
        .input("noiDung", sql.NVarChar(1000), unicodeToTcvn3(d.noiDung))
        .input("khMa", sql.Int, d.khMa)
        .input("staffKhMa", sql.Int, d.staffKhMa)
        .input("ndtcMa", sql.Int, d.ndtcMa)
        .input("ltcMa", sql.Int, d.ltcMa)
        .input("nxMa", sql.NVarChar(100), d.nxMa || null)
        .query(`
          INSERT INTO tbTC (
            Tc_Ngay, Tc_SoTien, Tc_SoPhieu, Tc_HT_ma, Tc_NoiDung,
            Tc_kh_Ma, Tc_kh_MaNguoiQL, Tc_Ndtc_Ma, Tc_Ltc_Ma, Tc_nx_Ma
          )
          VALUES (
            @ngay, @soTien, @soPhieu, @htMa, @noiDung,
            @khMa, @staffKhMa, @ndtcMa, @ltcMa, @nxMa
          );
          SELECT CAST(SCOPE_IDENTITY() AS int) AS NewId;
        `);
      const newId = Number(ins.recordset[0].NewId);
      await new sql.Request(tx)
        .input("id", sql.Int, newId)
        .input("stt", sql.Int, nextStt)
        .query(`UPDATE tbTC SET Stt = @stt WHERE Tc_Ma = @id`);
      return { id: newId, code };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("POST /api/cashbook error:", err);
    return NextResponse.json({ error: "Lỗi tạo phiếu thu chi" }, { status: 500 });
  }
}
