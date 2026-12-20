"use client";

import React, { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, User, LogIn, RotateCcw, Database } from "lucide-react";
import { DesktopButton } from "@/components/DesktopButton";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const nextPath = params.get("next") || "/";
  const safeNext = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/";

  const [uid, setUid] = useState("");
  const [pid, setPid] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dbStatus, setDbStatus] = useState<{ label: string; connected: boolean } | null>(null);

  useEffect(() => {
    fetch("/api/db-config")
      .then((r) => r.json())
      .then((d) =>
        setDbStatus({
          label: `${d.serverLabel || "?"} / ${d.config?.database || "?"}`,
          connected: Boolean(d.connected),
        })
      )
      .catch(() => setDbStatus({ label: "Chưa kết nối", connected: false }));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uid, pid }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Đăng nhập thất bại");
        return;
      }
      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Không thể kết nối máy chủ cơ sở dữ liệu");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{
        background: "linear-gradient(180deg, #dff4fc 0%, #9bdbf2 55%, #49bbe5 100%)",
      }}
    >
      <div className="w-full max-w-md bg-[#f4f6f9] border-2 border-[#1f5ca8] rounded-md shadow-[0_14px_38px_rgba(12,45,86,0.3)] overflow-hidden">
        <div className="h-9 px-3 bg-gradient-to-r from-[#174a8c] to-[#2c72c4] text-white flex items-center gap-2 font-bold text-sm">
          <span className="w-4 h-4 rounded-[3px] bg-white/20 border border-white/40 flex items-center justify-center text-[9px] font-black">
            HT
          </span>
          Đăng nhập hệ thống — Cửa hàng Hải Trang
        </div>

        <div className="bg-white border-b border-[#d0dceb] px-5 py-4 text-center">
          <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
            Phần mềm quản lý bán hàng
          </div>
          <div className="text-xl font-black text-[#18186c] uppercase mt-0.5">
            Cửa hàng Hải Trang
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            31 Nguyễn Thiệp - Đồng Xuân - Hoàn Kiếm - Hà Nội
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3 text-xs">
          {error && (
            <div className="p-2 rounded bg-rose-50 border border-rose-300 text-rose-800 font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 tabas-label">Tên đăng nhập:</label>
            <div className="col-span-8 relative">
              <User className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                autoFocus
                value={uid}
                onChange={(e) => setUid(e.target.value)}
                className="tabas-input w-full pl-7 font-semibold"
              />
            </div>
          </div>

          <div className="grid grid-cols-12 items-center gap-2">
            <label className="col-span-4 tabas-label">Mật khẩu:</label>
            <div className="col-span-8 relative">
              <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={pid}
                onChange={(e) => setPid(e.target.value)}
                className="tabas-input w-full pl-7"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#c7d5e6] flex flex-wrap items-center justify-between gap-2">
            <Link
              href="/db-config"
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#174a8c] hover:underline"
              title="Đổi máy chủ SQL Server (Docker / SQL Express / LAN)"
            >
              <Database className="w-3.5 h-3.5" />
              Cấu hình CSDL
              {dbStatus && (
                <span
                  className={`w-2 h-2 rounded-full ${dbStatus.connected ? "bg-emerald-500" : "bg-rose-500"}`}
                  title={dbStatus.label}
                />
              )}
            </Link>
            <div className="flex gap-2">
              <DesktopButton
                type="button"
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={() => {
                  setUid("");
                  setPid("");
                  setError("");
                }}
              >
                Làm mới
              </DesktopButton>
              <DesktopButton
                type="submit"
                variant="primary"
                disabled={loading}
                icon={<LogIn className="w-3.5 h-3.5" />}
              >
                {loading ? "Đang kiểm tra..." : "Đăng nhập (Enter)"}
              </DesktopButton>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[#9bdbf2] text-sm font-semibold text-[#174a8c]">Đang mở đăng nhập...</div>}>
      <LoginForm />
    </Suspense>
  );
}
