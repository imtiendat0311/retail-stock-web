import { NextRequest, NextResponse } from "next/server";
import { getPool, sql, withTransaction } from "@/lib/db";
import { decodeRows, tcvn3ToUnicode, unicodeToTcvn3 } from "@/lib/tcvn3";
import { VOUCHER_TYPES } from "@/lib/constants";
import { getSessionUser } from "@/lib/auth";
import { z } from "zod";

const lineSchema = z.object({
  spMa: z.number().int().positive(),
  soLuong: z.number().positive(),
  gia: z.number().nonnegative(),
  chietKhau: z.number().min(0).max(100).optional().default(0),
  vat: z.number().min(0).max(100).optional().default(0),
  khoMa: z.number().int().positive(),
  donVi: z.string().max(50).optional().default("0"),
  ghiChu: z.string().max(500).optional().default(""),
});

const createVoucherSchema = z.object({
  lnxMa: z.number().int(),
  ngay: z.string().optional(),
  khMa: z.number().int().positive(),
  staffKhMa: z.number().int().positive().optional().default(4),
  khLeTen: z.string().max(255).optional().default(""),
  thue: z.number().min(0).max(100).optional().default(0),
  thanhToan: z.number().nonnegative().optional().default(0),
  paymentMethod: z.number().int().min(1).max(2).optional().default(1),
  noCu: z.number().optional().default(0),
  ghiChu: z.string().max(500).optional().default(""),
  bcVat: z.boolean().optional().default(false),
  destKhoMa: z.number().int().positive().optional(), // Used when lnxMa = 5 (internal transfer)
  lines: z.array(lineSchema).min(1, "Cần ít nhất 1 dòng hàng hóa"),
});

export async function GET(req: NextRequest) {
  try {
    const sp = new URL(req.url).searchParams;
    const lnx = sp.get("lnx") || "";
    const from = sp.get("from");
    const to = sp.get("to");
    const khMa = sp.get("khMa") ? Number(sp.get("khMa")) : null;
    const q = (sp.get("q") || "").trim();
    const page = Math.max(1, Number(sp.get("page") || 1));
    const pageSize = Math.min(200, Math.max(1, Number(sp.get("pageSize") || 40)));
    const offset = (page - 1) * pageSize;

    const pool = await getPool();
    const where: string[] = [];
    const bindParams = (rq: sql.Request) => {
      if (lnx) {
        const codes = lnx
          .split(",")
          .map((c) => Number(c.trim()))
          .filter((n) => Number.isFinite(n));
        if (codes.length > 0) {
          where.push(`h.Nx_Lnx_Ma IN (${codes.join(",")})`);
        }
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
      if (khMa && Number.isFinite(khMa)) {
        rq.input("khMa", sql.Int, khMa);
        where.push("h.Nx_Kh_Ma = @khMa");
      }
      if (q) {
        rq.input("qUni", sql.NVarChar(255), `%${q}%`);
        rq.input("qTcvn", sql.NVarChar(255), `%${unicodeToTcvn3(q)}%`);
        where.push(
          "(h.Nx_SoPhieu LIKE @qUni OR k.Kh_Ten LIKE @qTcvn OR k.Kh_Ten LIKE @qUni OR h.Nx_KhLe_Ten LIKE @qTcvn)"
        );
      }
    };

    const countReq = pool.request();
    bindParams(countReq);
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const countRes = await countReq.query(`
      SELECT COUNT(*) AS Total, ISNULL(SUM(ISNULL(h.Nx_TongSauThue,0)),0) AS TotalAmount,
             ISNULL(SUM(ISNULL(h.Nx_ThanhToan,0)),0) AS TotalPaid
      FROM tbNhapXuat h
      LEFT JOIN tbKH k ON k.Kh_Ma = h.Nx_Kh_Ma
      ${whereSql}
    `);

    const dataReq = pool.request();
    where.length = 0;
    bindParams(dataReq);
    dataReq.input("offset", sql.Int, offset);
    dataReq.input("pageSize", sql.Int, pageSize);

    const rowsRes = await dataReq.query(`
      WITH Paged AS (
        SELECT
          h.Nx_Ma, h.Nx_SoPhieu, h.Nx_Ngay, h.Nx_Kh_Ma, h.Nx_Kh_Ma_NguoiQL,
          ISNULL(h.Nx_TongTien,0) AS Nx_TongTien,
          ISNULL(h.Nx_TongChietKhau,0) AS Nx_TongChietKhau,
          ISNULL(h.Nx_TongSauCK,0) AS Nx_TongSauCK,
          ISNULL(h.Nx_Thue,0) AS Nx_Thue,
          ISNULL(h.Nx_TienThue,0) AS Nx_TienThue,
          ISNULL(h.Nx_TongSauThue,0) AS Nx_TongSauThue,
          ISNULL(h.Nx_ThanhToan,0) AS Nx_ThanhToan,
          ISNULL(h.Nx_NoCu,0) AS Nx_NoCu,
          ISNULL(h.Nx_NoMoi,0) AS Nx_NoMoi,
          h.Nx_Lnx_Ma, h.Nx_GhiChu, h.Nx_KhLe_Ten, h.nx_bcvat,
          k.Kh_Ten,
          nv.Kh_Ten AS StaffName,
          ROW_NUMBER() OVER (ORDER BY h.Nx_Ngay DESC, h.Nx_Ma DESC) AS rn
        FROM tbNhapXuat h
        LEFT JOIN tbKH k ON k.Kh_Ma = h.Nx_Kh_Ma
        LEFT JOIN tbKH nv ON nv.Kh_Ma = h.Nx_Kh_Ma_NguoiQL
        ${whereSql}
      )
      SELECT p.*,
        (SELECT COUNT(*) FROM tbNxCT ct WHERE ct.Nxct_Nx_Sophieu = p.Nx_SoPhieu) AS LineCount
      FROM Paged p
      WHERE p.rn > @offset AND p.rn <= (@offset + @pageSize)
      ORDER BY p.rn
    `);

    const total = Number(countRes.recordset[0].Total);
    const items = decodeRows(rowsRes.recordset).map((r) => ({
      ...r,
      Kh_Ten: (r.Kh_Ten as string) || (r.Nx_KhLe_Ten as string) || "",
      StaffName: (r.StaffName as string) || "",
    }));

    return NextResponse.json({
      items,
      total,
      totalAmount: Number(countRes.recordset[0].TotalAmount),
      totalPaid: Number(countRes.recordset[0].TotalPaid),
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    });
  } catch (err) {
    console.error("GET /api/vouchers error:", err);
    return NextResponse.json({ error: "Lỗi tải danh sách hóa đơn" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = createVoucherSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu hóa đơn không hợp lệ" },
        { status: 400 }
      );
    }
    const d = parsed.data;
    const meta = VOUCHER_TYPES[d.lnxMa];
    if (!meta) {
      return NextResponse.json({ error: "Loại chứng từ không hợp lệ" }, { status: 400 });
    }
    if (d.lnxMa === 5 && !d.destKhoMa) {
      return NextResponse.json({ error: "Vui lòng chọn kho nhập đích cho phiếu chuyển kho" }, { status: 400 });
    }

    const user = await getSessionUser();
    const voucherDate = d.ngay ? new Date(d.ngay) : new Date();
    if (Number.isNaN(voucherDate.getTime())) {
      return NextResponse.json({ error: "Ngày chứng từ không hợp lệ" }, { status: 400 });
    }

    // Compute line totals cleanly
    let sumThanhTien = 0;
    let sumTienCK = 0;
    let sumTienSauCK = 0;
    let sumTienVat = 0;
    let sumTienSauVat = 0;

    const computedLines = d.lines.map((ln, idx) => {
      const thanhTien = ln.soLuong * ln.gia;
      const tienCK = (thanhTien * ln.chietKhau) / 100;
      const tienSauCK = thanhTien - tienCK;
      const effectiveVat = ln.vat || d.thue || 0;
      const tienVat = (tienSauCK * effectiveVat) / 100;
      const tienSauVat = tienSauCK + tienVat;
      sumThanhTien += thanhTien;
      sumTienCK += tienCK;
      sumTienSauCK += tienSauCK;
      sumTienVat += tienVat;
      sumTienSauVat += tienSauVat;
      return {
        ...ln,
        vat: effectiveVat,
        thanhTien,
        tienCK,
        tienSauCK,
        tienVat,
        tienSauVat,
        stt: idx + 1,
      };
    });

    const noMoi = d.noCu + sumTienSauVat - d.thanhToan;

    const result = await withTransaction(async (tx) => {
      // Determine next Stt for this voucher type
      const sttRes = await new sql.Request(tx)
        .input("lnx", sql.Int, d.lnxMa)
        .query(`SELECT ISNULL(MAX(Stt), 0) + 1 AS NextStt FROM tbNhapXuat WITH (UPDLOCK, HOLDLOCK) WHERE Nx_Lnx_Ma = @lnx`);
      const nextStt = Number(sttRes.recordset[0].NextStt);
      const code = `${meta.prefix}_${nextStt}`;

      // Insert header (do not use OUTPUT without INTO because Tg_NextStt trigger is enabled)
      const hdrRes = await new sql.Request(tx)
        .input("Nx_SoPhieu", sql.VarChar(100), code)
        .input("Nx_Ngay", sql.DateTime, voucherDate)
        .input("Nx_Kh_Ma", sql.Int, d.khMa)
        .input("Nx_Kh_Ma_NguoiQL", sql.Int, d.staffKhMa)
        .input("Nx_TongTien", sql.Float, sumThanhTien)
        .input("Nx_TongChietKhau", sql.Float, sumTienCK)
        .input("Nx_TongSauCK", sql.Float, sumTienSauCK)
        .input("Nx_Thue", sql.Float, d.thue)
        .input("Nx_TienThue", sql.Float, sumTienVat)
        .input("Nx_TongSauThue", sql.Float, sumTienSauVat)
        .input("Nx_ThanhToan", sql.Float, d.thanhToan)
        .input("Nx_NoCu", sql.Float, d.noCu)
        .input("Nx_NoMoi", sql.Float, noMoi)
        .input("Nx_Lnx_Ma", sql.Int, d.lnxMa)
        .input("Nx_GhiChu", sql.NVarChar(500), unicodeToTcvn3(d.ghiChu))
        .input("nx_bcvat", sql.Bit, d.bcVat ? 1 : 0)
        .input("nx_xnk", sql.Bit, 0)
        .input("Nx_KhLe_Ten", sql.NVarChar(255), unicodeToTcvn3(d.khLeTen))
        .query(`
          INSERT INTO tbNhapXuat (
            Nx_SoPhieu, Nx_Ngay, Nx_Kh_Ma, Nx_Kh_Ma_NguoiQL,
            Nx_TongTien, Nx_TongChietKhau, Nx_TongSauCK, Nx_Thue, Nx_TienThue,
            Nx_TongSauThue, Nx_ThanhToan, Nx_NoCu, Nx_NoMoi, Nx_Lnx_Ma,
            Nx_GhiChu, nx_bcvat, nx_xnk, Nx_KhLe_Ten
          )
          VALUES (
            @Nx_SoPhieu, @Nx_Ngay, @Nx_Kh_Ma, @Nx_Kh_Ma_NguoiQL,
            @Nx_TongTien, @Nx_TongChietKhau, @Nx_TongSauCK, @Nx_Thue, @Nx_TienThue,
            @Nx_TongSauThue, @Nx_ThanhToan, @Nx_NoCu, @Nx_NoMoi, @Nx_Lnx_Ma,
            @Nx_GhiChu, @nx_bcvat, @nx_xnk, @Nx_KhLe_Ten
          );
          SELECT CAST(SCOPE_IDENTITY() AS int) AS NewId;
        `);

      // Sync trigger-assigned Stt with code suffix cleanly
      await new sql.Request(tx)
        .input("id", sql.Int, hdrRes.recordset[0].NewId)
        .input("stt", sql.Int, nextStt)
        .query(`UPDATE tbNhapXuat SET Stt = @stt WHERE Nx_Ma = @id`);

      for (const ln of computedLines) {
        await new sql.Request(tx)
          .input("soPhieu", sql.VarChar(100), code)
          .input("spMa", sql.Int, ln.spMa)
          .input("soLuong", sql.Float, ln.soLuong)
          .input("gia", sql.Float, ln.gia)
          .input("thanhTien", sql.Float, ln.thanhTien)
          .input("ck", sql.Float, ln.chietKhau)
          .input("tienCK", sql.Float, ln.tienCK)
          .input("tienSauCK", sql.Float, ln.tienSauCK)
          .input("vat", sql.Float, ln.vat)
          .input("tienVat", sql.Float, ln.tienVat)
          .input("tienSauVat", sql.Float, ln.tienSauVat)
          .input("khoMa", sql.Int, ln.khoMa)
          .input("donVi", sql.NVarChar(50), ln.donVi || "0")
          .input("ghiChu", sql.NVarChar(500), unicodeToTcvn3(ln.ghiChu))
          .input("stt", sql.Int, ln.stt)
          .query(`
            INSERT INTO tbNxCT (
              Nxct_Nx_Sophieu, Nxct_Sp_Ma, Nxct_SoLuong, Nxct_Gia, Nxct_ThanhTien,
              Nxct_ChietKhau, Nxct_TienChietKhau, Nxct_TienSauCK,
              Nxct_Vat, Nxct_TienVat, Nxct_TienSauVat,
              Nxct_Kho_Ma, Nxct_DonVi, Nxct_GhiChu, Nxct_Stt
            )
            VALUES (
              @soPhieu, @spMa, @soLuong, @gia, @thanhTien,
              @ck, @tienCK, @tienSauCK,
              @vat, @tienVat, @tienSauVat,
              @khoMa, @donVi, @ghiChu, @stt
            )
          `);
      }

      // Paired internal transfer IN (XNBO_) when lnxMa = 5 (NBO_)
      let pairedCode: string | null = null;
      if (d.lnxMa === 5 && d.destKhoMa) {
        const pairSttRes = await new sql.Request(tx)
          .query(`SELECT ISNULL(MAX(Stt), 0) + 1 AS NextStt FROM tbNhapXuat WITH (UPDLOCK, HOLDLOCK) WHERE Nx_Lnx_Ma = 7`);
        const pairStt = Number(pairSttRes.recordset[0].NextStt);
        pairedCode = `XNBO_${pairStt}`;

        const pairHdr = await new sql.Request(tx)
          .input("Nx_SoPhieu", sql.VarChar(100), pairedCode)
          .input("Nx_Ngay", sql.DateTime, voucherDate)
          .input("Nx_Kh_Ma", sql.Int, d.khMa)
          .input("Nx_Kh_Ma_NguoiQL", sql.Int, d.staffKhMa)
          .input("Nx_TongTien", sql.Float, sumThanhTien)
          .input("Nx_TongChietKhau", sql.Float, sumTienCK)
          .input("Nx_TongSauCK", sql.Float, sumTienSauCK)
          .input("Nx_Thue", sql.Float, d.thue)
          .input("Nx_TienThue", sql.Float, sumTienVat)
          .input("Nx_TongSauThue", sql.Float, sumTienSauVat)
          .input("Nx_GhiChu", sql.NVarChar(500), unicodeToTcvn3(`Đối ứng từ ${code} ${d.ghiChu}`.trim()))
          .query(`
            INSERT INTO tbNhapXuat (
              Nx_SoPhieu, Nx_Ngay, Nx_Kh_Ma, Nx_Kh_Ma_NguoiQL,
              Nx_TongTien, Nx_TongChietKhau, Nx_TongSauCK, Nx_Thue, Nx_TienThue,
              Nx_TongSauThue, Nx_ThanhToan, Nx_NoCu, Nx_NoMoi, Nx_Lnx_Ma,
              Nx_GhiChu, nx_bcvat, nx_xnk
            )
            VALUES (
              @Nx_SoPhieu, @Nx_Ngay, @Nx_Kh_Ma, @Nx_Kh_Ma_NguoiQL,
              @Nx_TongTien, @Nx_TongChietKhau, @Nx_TongSauCK, @Nx_Thue, @Nx_TienThue,
              @Nx_TongSauThue, 0, 0, 0, 7,
              @Nx_GhiChu, 0, 0
            );
            SELECT CAST(SCOPE_IDENTITY() AS int) AS NewId;
          `);
        await new sql.Request(tx)
          .input("id", sql.Int, pairHdr.recordset[0].NewId)
          .input("stt", sql.Int, pairStt)
          .query(`UPDATE tbNhapXuat SET Stt = @stt WHERE Nx_Ma = @id`);

        for (const ln of computedLines) {
          await new sql.Request(tx)
            .input("soPhieu", sql.VarChar(100), pairedCode)
            .input("spMa", sql.Int, ln.spMa)
            .input("soLuong", sql.Float, ln.soLuong)
            .input("gia", sql.Float, ln.gia)
            .input("thanhTien", sql.Float, ln.thanhTien)
            .input("ck", sql.Float, ln.chietKhau)
            .input("tienCK", sql.Float, ln.tienCK)
            .input("tienSauCK", sql.Float, ln.tienSauCK)
            .input("vat", sql.Float, ln.vat)
            .input("tienVat", sql.Float, ln.tienVat)
            .input("tienSauVat", sql.Float, ln.tienSauVat)
            .input("khoMa", sql.Int, d.destKhoMa)
            .input("donVi", sql.NVarChar(50), ln.donVi || "0")
            .input("ghiChu", sql.NVarChar(500), unicodeToTcvn3(ln.ghiChu))
            .input("stt", sql.Int, ln.stt)
            .query(`
              INSERT INTO tbNxCT (
                Nxct_Nx_Sophieu, Nxct_Sp_Ma, Nxct_SoLuong, Nxct_Gia, Nxct_ThanhTien,
                Nxct_ChietKhau, Nxct_TienChietKhau, Nxct_TienSauCK,
                Nxct_Vat, Nxct_TienVat, Nxct_TienSauVat,
                Nxct_Kho_Ma, Nxct_DonVi, Nxct_GhiChu, Nxct_Stt
              )
              VALUES (
                @soPhieu, @spMa, @soLuong, @gia, @thanhTien,
                @ck, @tienCK, @tienSauCK,
                @vat, @tienVat, @tienSauVat,
                @khoMa, @donVi, @ghiChu, @stt
              )
            `);
        }
      }

      // Linked cash voucher (tbTC) when immediate payment > 0
      let cashCode: string | null = null;
      if (d.thanhToan > 0 && meta.defaultNdtc) {
        const ltcMa = meta.direction === "in" && d.lnxMa !== 2 ? 2 : d.lnxMa === 2 ? 2 : d.lnxMa === 6 ? 1 : 1;
        const prefix = ltcMa === 1 ? "Thu" : "Chi";
        const tcSttRes = await new sql.Request(tx)
          .input("ltc", sql.Int, ltcMa)
          .query(`SELECT ISNULL(MAX(Stt), 0) + 1 AS NextStt FROM tbTC WITH (UPDLOCK, HOLDLOCK) WHERE Tc_Ltc_Ma = @ltc`);
        const tcStt = Number(tcSttRes.recordset[0].NextStt);
        cashCode = `${prefix}_${tcStt}`;

        const tcIns = await new sql.Request(tx)
          .input("ngay", sql.DateTime, voucherDate)
          .input("soTien", sql.Float, d.thanhToan)
          .input("soPhieu", sql.NVarChar(100), cashCode)
          .input("htMa", sql.Int, d.paymentMethod)
          .input("noiDung", sql.NVarChar(1000), unicodeToTcvn3(`Thanh toán hóa đơn ${code}`))
          .input("khMa", sql.Int, d.khMa)
          .input("staffKhMa", sql.Int, d.staffKhMa)
          .input("ndtcMa", sql.Int, meta.defaultNdtc)
          .input("ltcMa", sql.Int, ltcMa)
          .input("nxMa", sql.NVarChar(100), code)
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
        await new sql.Request(tx)
          .input("id", sql.Int, tcIns.recordset[0].NewId)
          .input("stt", sql.Int, tcStt)
          .query(`UPDATE tbTC SET Stt = @stt WHERE Tc_Ma = @id`);
      }

      // Audit log (Frm_Log)
      await new sql.Request(tx)
        .input("nameLog", sql.NVarChar(50), "WEB_CREATE")
        .input("pointLog", sql.DateTime, new Date())
        .input("nameIdLog", sql.Int, user?.staffKhMa ?? d.staffKhMa)
        .input("nameSp", sql.NVarChar(50), code.slice(0, 50))
        .input("nameIdSua", sql.Int, 0)
        .query(`
          INSERT INTO Frm_Log (Name_Log, Point_Log, Name_ID_Log, Name_SP, Name_ID_sua)
          VALUES (@nameLog, @pointLog, @nameIdLog, @nameSp, @nameIdSua)
        `);

      return { code, pairedCode, cashCode, total: sumTienSauVat };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("POST /api/vouchers error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Lỗi tạo hóa đơn" },
      { status: 500 }
    );
  }
}
