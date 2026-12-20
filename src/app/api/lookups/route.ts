import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { decodeRows } from "@/lib/tcvn3";
import { COMPANY_INFO } from "@/lib/constants";

export async function GET() {
  try {
    const pool = await getPool();
    const [loaiNX, loaiKH, kho, nhomSP, vung, ndtc, httc, staff] = await Promise.all([
      pool.request().query(`SELECT Lnx_Id, Lnx_Ma, Lnx_Ten FROM tbLoaiNX ORDER BY Lnx_Ma`),
      pool.request().query(`SELECT Lkh_Ma, Lkh_Ten FROM tbLoaiKH ORDER BY Lkh_Ma`),
      pool.request().query(`SELECT K_Ma, K_Ten, K_GhiChu FROM tbKho ORDER BY K_Ma`),
      pool.request().query(`SELECT N_Ma, N_Ten, N_GhiChu, N_Cock FROM tbNhomSP ORDER BY N_Ten`),
      pool.request().query(`SELECT V_Ma, V_Ten, V_GhiChu FROM tbVung ORDER BY V_Ten`),
      pool.request().query(`SELECT Ndtc_Ma, Ndtc_Loai, Ndtc_Ten FROM tbNDTC ORDER BY Ndtc_Ma`),
      pool.request().query(`SELECT httc_ma, httc_Ten FROM tbhttc ORDER BY httc_ma`),
      pool.request().query(`SELECT Kh_Ma, Kh_Ten FROM tbKH WHERE Kh_Lkh_Ma = 3 ORDER BY Kh_Ten`),
    ]);

    return NextResponse.json({
      company: COMPANY_INFO,
      voucherTypes: decodeRows(loaiNX.recordset),
      partnerTypes: decodeRows(loaiKH.recordset),
      warehouses: decodeRows(kho.recordset),
      groups: decodeRows(nhomSP.recordset),
      regions: decodeRows(vung.recordset),
      cashCategories: decodeRows(ndtc.recordset),
      paymentMethods: decodeRows(httc.recordset),
      staff: decodeRows(staff.recordset),
    });
  } catch (err) {
    console.error("GET /api/lookups error:", err);
    return NextResponse.json({ error: "Lỗi tải danh mục" }, { status: 500 });
  }
}
