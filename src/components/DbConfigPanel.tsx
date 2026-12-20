"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Database, CheckCircle2, AlertCircle, RefreshCw, Save, RotateCcw, ArrowLeft } from "lucide-react";
import { DesktopButton } from "@/components/DesktopButton";

interface DbCfg {
  host: string;
  instance: string;
  port: number | null;
  database: string;
  user: string;
  hasPassword: boolean;
  encrypt: boolean;
  trustServerCertificate: boolean;
  source: "file" | "env";
}

export function DbConfigPanel({ standalone = false }: { standalone?: boolean }) {
  const router = useRouter();
  const [host, setHost] = useState("127.0.0.1");
  const [instance, setInstance] = useState("");
  const [port, setPort] = useState("1433");
  const [database, setDatabase] = useState("Tabas_2026");
  const [user, setUser] = useState("sa");
  const [password, setPassword] = useState("");
  const [hasPassword, setHasPassword] = useState(false);
  const [encrypt, setEncrypt] = useState(false);
  const [trustCert, setTrustCert] = useState(true);
  const [source, setSource] = useState<"file" | "env">("env");
  const [connected, setConnected] = useState<boolean | null>(null);
  const [serverLabel, setServerLabel] = useState("");

  const [databases, setDatabases] = useState<string[]>([]);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; msg: string; hint?: string } | null>(null);

  async function loadCurrent() {
    try {
      const res = await fetch("/api/db-config");
      const d = await res.json();
      if (d.config) {
        const c: DbCfg = d.config;
        setHost(c.host || "127.0.0.1");
        setInstance(c.instance || "");
        setPort(c.port ? String(c.port) : "");
        setDatabase(c.database || "");
        setUser(c.user || "sa");
        setHasPassword(Boolean(c.hasPassword));
        setEncrypt(Boolean(c.encrypt));
        setTrustCert(c.trustServerCertificate !== false);
        setSource(c.source || "env");
      }
      setConnected(Boolean(d.connected));
      setServerLabel(d.serverLabel || "");
      if (!d.connected && d.error) {
        setStatus({ ok: false, msg: `Hiện chưa kết nối được: ${d.error}` });
      }
    } catch {
      setConnected(false);
    }
  }

  useEffect(() => {
    loadCurrent();
  }, []);

  function applyPreset(preset: "docker" | "sqlexpress" | "lan") {
    setStatus(null);
    if (preset === "docker") {
      setHost("127.0.0.1");
      setInstance("");
      setPort("1433");
      setEncrypt(false);
      setTrustCert(true);
    } else if (preset === "sqlexpress") {
      setHost("127.0.0.1");
      setInstance("SQLEXPRESS");
      setPort("");
      setEncrypt(false);
      setTrustCert(true);
    } else {
      setHost("192.168.1.");
      setInstance("");
      setPort("1433");
      setEncrypt(false);
      setTrustCert(true);
    }
  }

  async function runAction(action: "test" | "save" | "reset") {
    setStatus(null);
    if (action === "test") setTesting(true);
    else setSaving(true);
    try {
      const res = await fetch("/api/db-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          host,
          instance,
          port: port.trim() === "" ? null : Number(port),
          database,
          user,
          password: password || undefined,
          encrypt,
          trustServerCertificate: trustCert,
        }),
      });
      const d = await res.json();
      if (action === "test") {
        if (res.ok && d.ok) {
          if (Array.isArray(d.databases) && d.databases.length) setDatabases(d.databases);
          setStatus({
            ok: true,
            msg: `Kết nối thành công tới "${d.currentDb}". ${d.serverVersion || ""}`,
          });
        } else {
          setStatus({
            ok: false,
            msg: d.error || "Kết nối thất bại",
            hint: d.hint,
          });
        }
      } else if (action === "save") {
        setPassword("");
        if (d.config) {
          setHasPassword(Boolean(d.config.hasPassword));
          setSource(d.config.source);
          setServerLabel(d.serverLabel || "");
        }
        setConnected(Boolean(d.connected));
        if (d.ok) {
          if (Array.isArray(d.databases) && d.databases.length) setDatabases(d.databases);
          setStatus({
            ok: true,
            msg: `Đã lưu & áp dụng ngay kết nối tới ${d.serverLabel} / ${d.config?.database} (lưu cục bộ trong data/db-config.json, không cần khởi động lại server).`,
          });
        } else {
          setStatus({
            ok: false,
            msg: `Đã lưu cấu hình nhưng chưa kết nối được: ${d.error || "Lỗi không xác định"}`,
            hint: d.hint,
          });
        }
      } else {
        setPassword("");
        await loadCurrent();
        setStatus({
          ok: Boolean(d.connected),
          msg: d.connected
            ? "Đã quay về cấu hình mặc định từ .env.local và kết nối thành công."
            : "Đã xoá cấu hình cục bộ (đang dùng lại .env.local, hiện chưa kết nối được).",
        });
      }
    } catch {
      setStatus({ ok: false, msg: "Lỗi gọi API /api/db-config" });
    } finally {
      setTesting(false);
      setSaving(false);
    }
  }

  return (
    <div className={standalone ? "w-full max-w-2xl mx-auto" : "w-full max-w-3xl"}>
      <div className="bg-[#f4f6f9] border-2 border-[#1f5ca8] rounded-md shadow-lg overflow-hidden">
        <div className="px-4 py-2 bg-gradient-to-r from-[#174a8c] to-[#2c72c4] text-white flex items-center justify-between text-xs font-bold">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4" />
            Cấu hình kết nối SQL Server (Hỗ trợ Docker / SQL Express / LAN)
          </div>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
              connected === true
                ? "bg-emerald-500 text-white"
                : connected === false
                ? "bg-rose-500 text-white"
                : "bg-amber-400 text-slate-900"
            }`}
          >
            {connected === true
              ? `Online · ${serverLabel}`
              : connected === false
              ? "Offline"
              : "Đang kiểm tra"}
          </span>
        </div>

        <div className="p-4 space-y-3 text-xs">
          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-[#cbd5e1]">
            <span className="tabas-label">Mẫu nhanh:</span>
            <DesktopButton onClick={() => applyPreset("docker")}>
              Docker / TCP (127.0.0.1:1433)
            </DesktopButton>
            <DesktopButton onClick={() => applyPreset("sqlexpress")}>
              Windows SQL Express (.\SQLEXPRESS)
            </DesktopButton>
            <DesktopButton onClick={() => applyPreset("lan")}>
              Máy chủ LAN (192.168.1.x)
            </DesktopButton>
            <span className="ml-auto text-[10px] text-slate-500 font-mono">
              Nguồn: {source === "file" ? "data/db-config.json" : ".env.local"}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-x-3 gap-y-2.5 items-center">
            <label className="sm:col-span-3 tabas-label">Máy chủ (Host / IP):</label>
            <input
              value={host}
              onChange={(e) => setHost(e.target.value)}
              placeholder="VD: 127.0.0.1, 192.168.1.10, hoặc localhost\SQLEXPRESS"
              className="sm:col-span-9 tabas-input font-mono"
            />

            <label className="sm:col-span-3 tabas-label">Instance (nếu có):</label>
            <input
              value={instance}
              onChange={(e) => setInstance(e.target.value)}
              placeholder="VD: SQLEXPRESS (để trống nếu dùng Docker/port cố định)"
              className="sm:col-span-5 tabas-input font-mono"
            />
            <label className="sm:col-span-2 tabas-label sm:text-right">Cổng (Port):</label>
            <input
              value={port}
              onChange={(e) => setPort(e.target.value)}
              placeholder="1433"
              className="sm:col-span-2 tabas-input font-mono"
            />

            <label className="sm:col-span-3 tabas-label">Tên Database:</label>
            <div className="sm:col-span-9 flex gap-2">
              <input
                value={database}
                onChange={(e) => setDatabase(e.target.value)}
                list="db-list"
                placeholder="VD: Tabas_2026"
                className="tabas-input flex-1 font-mono"
              />
              {databases.length > 0 && (
                <select
                  value={database}
                  onChange={(e) => setDatabase(e.target.value)}
                  className="tabas-input font-mono"
                >
                  {databases.map((db) => (
                    <option key={db} value={db}>{db}</option>
                  ))}
                </select>
              )}
            </div>

            <label className="sm:col-span-3 tabas-label">Tài khoản SQL:</label>
            <input
              value={user}
              onChange={(e) => setUser(e.target.value)}
              placeholder="sa"
              className="sm:col-span-4 tabas-input font-mono"
            />
            <label className="sm:col-span-2 tabas-label sm:text-right">Mật khẩu:</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={hasPassword ? "(giữ nguyên nếu để trống)" : "Nhập mật khẩu SQL..."}
              className="sm:col-span-3 tabas-input"
            />

            <div className="sm:col-span-3" />
            <div className="sm:col-span-9 flex flex-wrap gap-4">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={encrypt} onChange={(e) => setEncrypt(e.target.checked)} />
                Mã hoá TLS (Encrypt)
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={trustCert} onChange={(e) => setTrustCert(e.target.checked)} />
                Tin cậy chứng chỉ tự ký (TrustServerCertificate)
              </label>
            </div>
          </div>

          <div className="p-2.5 rounded bg-sky-50 border border-sky-200 text-[11px] text-sky-900 leading-relaxed">
            <strong>Lưu ý khi chạy trên máy khác dùng SQL Server Express (không Docker):</strong>
            <br />
            1. Mở <em>SQL Server Configuration Manager</em> → bật <strong>TCP/IP</strong> (IPAll → port 1433) hoặc chạy dịch vụ <strong>SQL Server Browser</strong> nếu để trống cổng.
            <br />
            2. Bật chế độ đăng nhập <strong>SQL Server and Windows Authentication (Mixed Mode)</strong> và mở cổng <strong>1433</strong> trên Firewall nếu truy cập qua mạng LAN.
            <br />
            3. Cấu hình được lưu cục bộ vào <code>data/db-config.json</code> (đã git-ignore, không bao giờ push mật khẩu lên Git).
          </div>

          {status && (
            <div
              className={`p-2.5 rounded border flex items-start gap-2 ${
                status.ok
                  ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                  : "bg-rose-50 border-rose-300 text-rose-900"
              }`}
            >
              {status.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              )}
              <div className="space-y-1">
                <div className="font-semibold break-all">{status.msg}</div>
                {status.hint && <div className="text-[11px] opacity-90">{status.hint}</div>}
              </div>
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 bg-[#e8edf5] border-t border-[#c4d0e0] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <DesktopButton
              onClick={() => runAction("test")}
              disabled={testing || saving}
              icon={<RefreshCw className={`w-3.5 h-3.5 ${testing ? "animate-spin" : ""}`} />}
            >
              Kiểm tra kết nối
            </DesktopButton>
            <DesktopButton
              variant="primary"
              onClick={() => runAction("save")}
              disabled={saving || testing}
              icon={<Save className="w-3.5 h-3.5" />}
            >
              Lưu &amp; Áp dụng ngay
            </DesktopButton>
            {source === "file" && (
              <DesktopButton
                onClick={() => runAction("reset")}
                disabled={saving || testing}
                icon={<RotateCcw className="w-3.5 h-3.5" />}
              >
                Về mặc định (.env.local)
              </DesktopButton>
            )}
          </div>

          <DesktopButton
            icon={<ArrowLeft className="w-3.5 h-3.5" />}
            onClick={() => router.push("/login")}
          >
            Quay lại Đăng nhập
          </DesktopButton>
        </div>
      </div>
    </div>
  );
}
