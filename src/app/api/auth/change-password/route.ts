import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getPool, sql } from "@/lib/db";
import { z } from "zod";

const schema = z.object({
  oldPassword: z.string().min(1, "Nhập mật khẩu cũ"),
  newPassword: z.string().min(1, "Nhập mật khẩu mới").max(100),
});

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const pool = await getPool();
    const check = await pool
      .request()
      .input("id", sql.Int, user.id)
      .input("oldPid", sql.NVarChar(100), parsed.data.oldPassword)
      .query(`SELECT Nd_ID FROM tbNguoiDung WHERE Nd_ID = @id AND Nd_PID = @oldPid`);

    if (check.recordset.length === 0) {
      return NextResponse.json(
        { error: "Mật khẩu cũ không đúng" },
        { status: 400 }
      );
    }

    await pool
      .request()
      .input("id", sql.Int, user.id)
      .input("newPid", sql.NVarChar(100), parsed.data.newPassword)
      .query(`UPDATE tbNguoiDung SET Nd_PID = @newPid WHERE Nd_ID = @id`);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Change password error:", err);
    return NextResponse.json({ error: "Lỗi đổi mật khẩu" }, { status: 500 });
  }
}
