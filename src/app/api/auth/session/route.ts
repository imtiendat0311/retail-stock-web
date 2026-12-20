import { NextRequest, NextResponse } from "next/server";
import {
  clearSessionCookie,
  getSessionUser,
  setSessionCookie,
  verifyLogin,
} from "@/lib/auth";
import { z } from "zod";

const loginSchema = z.object({
  uid: z.string().min(1, "Vui lòng nhập tên đăng nhập"),
  pid: z.string().min(1, "Vui lòng nhập mật khẩu"),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({ user });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ" },
        { status: 400 }
      );
    }

    const user = await verifyLogin(parsed.data.uid, parsed.data.pid);
    if (!user) {
      return NextResponse.json(
        { error: "Sai tên đăng nhập hoặc mật khẩu" },
        { status: 401 }
      );
    }

    await setSessionCookie(user);
    return NextResponse.json({ user });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Lỗi kết nối máy chủ cơ sở dữ liệu" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
