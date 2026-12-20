import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";

export async function GET() {
  try {
    const pool = await getPool();
    const res = await pool.request().query(`
      SELECT
        DB_NAME() AS dbName,
        (SELECT COUNT(*) FROM tbSP) AS products,
        (SELECT COUNT(*) FROM tbKH) AS partners,
        (SELECT COUNT(*) FROM tbNhapXuat) AS vouchers,
        (SELECT COUNT(*) FROM tbTC) AS cashVouchers,
        (SELECT COUNT(*) FROM tbNhomSP) AS productGroups,
        (SELECT COUNT(*) FROM tbKho) AS warehouses,
        (SELECT MAX(Nx_Ngay) FROM tbNhapXuat) AS latestVoucherDate
    `);
    return NextResponse.json({
      ok: true,
      server: process.env.MSSQL_HOST || "127.0.0.1",
      stats: res.recordset[0],
    });
  } catch (err) {
    console.error("GET /api/health error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "DB connection failed" },
      { status: 500 }
    );
  }
}
