import { NextRequest, NextResponse } from "next/server";
import { getPool, sql } from "@/lib/db";
import { tcvn3ToUnicode, unicodeToTcvn3 } from "@/lib/tcvn3";
import { z } from "zod";

const createSchema = z.object({
  uid: z.string().min(1).max(100),
  pid: z.string().min(1).max(100),
  name: z.string().max(100).optional().default(""),
  staffKhMa: z.number().int().nullable().optional(),
  canEdit: z.boolean().optional().default(true),
  deniedMenus: z.array(z.string()).optional().default([]),
});

const updateSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().max(100).optional(),
  pid: z.string().min(1).max(100).optional(),
  staffKhMa: z.number().int().nullable().optional(),
  canEdit: z.boolean().optional(),
  deniedMenus: z.array(z.string()).optional(),
});

export async function GET() {
  try {
    const pool = await getPool();
    const res = await pool.request().query(`
      SELECT u.Nd_ID, u.Nd_UID, u.Nd_Name, u.Nd_kh_ma, u.NC_Edit,
             CAST(u.Nd_Menus AS nvarchar(max)) AS Nd_Menus,
             k.Kh_Ten AS StaffName
      FROM tbNguoiDung u
      LEFT JOIN tbKH k ON k.Kh_Ma = u.Nd_kh_ma
      ORDER BY u.Nd_ID
    `);
    const users = res.recordset.map((r) => ({
      id: Number(r.Nd_ID),
      uid: String(r.Nd_UID ?? ""),
      name: tcvn3ToUnicode(r.Nd_Name),
      staffKhMa: r.Nd_kh_ma != null ? Number(r.Nd_kh_ma) : null,
      staffName: tcvn3ToUnicode(r.StaffName),
      canEdit: Boolean(r.NC_Edit ?? true),
      deniedMenus: String(r.Nd_Menus ?? "")
        .split("/")
        .map((m) => m.trim())
        .filter(Boolean),
    }));
    return NextResponse.json({ users });
  } catch (err) {
    console.error("GET /api/users error:", err);
    return NextResponse.json({ error: "Lỗi tải người dùng" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = createSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
    }
    const { uid, pid, name, staffKhMa, canEdit, deniedMenus } = parsed.data;
    const pool = await getPool();
    const dup = await pool
      .request()
      .input("uid", sql.NVarChar(100), uid.trim())
      .query(`SELECT Nd_ID FROM tbNguoiDung WHERE Nd_UID = @uid`);
    if (dup.recordset.length > 0) {
      return NextResponse.json({ error: "Tên đăng nhập đã tồn tại" }, { status: 409 });
    }
    const menuStr = deniedMenus.join("/");
    const ins = await pool
      .request()
      .input("uid", sql.NVarChar(100), uid.trim())
      .input("pid", sql.NVarChar(100), pid)
      .input("name", sql.NVarChar(100), unicodeToTcvn3(name))
      .input("staffKhMa", sql.Int, staffKhMa ?? null)
      .input("canEdit", sql.Bit, canEdit ? 1 : 0)
      .input("menus", sql.NVarChar(sql.MAX), menuStr)
      .query(`
        INSERT INTO tbNguoiDung (Nd_UID, Nd_PID, Nd_Name, Nd_kh_ma, NC_Edit, Nd_Menus)
        VALUES (@uid, @pid, @name, @staffKhMa, @canEdit, @menus);
        SELECT CAST(SCOPE_IDENTITY() AS int) AS NewId;
      `);
    return NextResponse.json({ id: ins.recordset[0].NewId }, { status: 201 });
  } catch (err) {
    console.error("POST /api/users error:", err);
    return NextResponse.json({ error: "Lỗi tạo người dùng" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const parsed = updateSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
    }
    const { id, name, pid, staffKhMa, canEdit, deniedMenus } = parsed.data;
    const pool = await getPool();
    const rq = pool.request().input("id", sql.Int, id);
    const sets: string[] = [];
    if (name !== undefined) {
      rq.input("name", sql.NVarChar(100), unicodeToTcvn3(name));
      sets.push("Nd_Name = @name");
    }
    if (pid !== undefined) {
      rq.input("pid", sql.NVarChar(100), pid);
      sets.push("Nd_PID = @pid");
    }
    if (staffKhMa !== undefined) {
      rq.input("staffKhMa", sql.Int, staffKhMa);
      sets.push("Nd_kh_ma = @staffKhMa");
    }
    if (canEdit !== undefined) {
      rq.input("canEdit", sql.Bit, canEdit ? 1 : 0);
      sets.push("NC_Edit = @canEdit");
    }
    if (deniedMenus !== undefined) {
      rq.input("menus", sql.NVarChar(sql.MAX), deniedMenus.join("/"));
      sets.push("Nd_Menus = @menus");
    }
    if (sets.length === 0) {
      return NextResponse.json({ ok: true });
    }
    await rq.query(`UPDATE tbNguoiDung SET ${sets.join(", ")} WHERE Nd_ID = @id`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PUT /api/users error:", err);
    return NextResponse.json({ error: "Lỗi cập nhật người dùng" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = Number(new URL(req.url).searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "Thiếu ID người dùng" }, { status: 400 });
    }
    const pool = await getPool();
    await pool.request().input("id", sql.Int, id).query(`DELETE FROM tbNguoiDung WHERE Nd_ID = @id`);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/users error:", err);
    return NextResponse.json({ error: "Lỗi xóa người dùng" }, { status: 500 });
  }
}
