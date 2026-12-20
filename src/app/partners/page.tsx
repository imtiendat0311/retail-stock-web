"use client";

import React, { useEffect, useState, useCallback, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, Plus, Edit3, Trash2, BookOpen, Printer, LogOut, X } from "lucide-react";
import { MdiWindow } from "@/components/MdiWindow";
import { DesktopButton } from "@/components/DesktopButton";
import { useHotkeys } from "@/lib/useHotkeys";
import { formatDate, formatVND } from "@/lib/format";
import { VOUCHER_TYPES } from "@/lib/constants";

interface Partner {
  Kh_Ma: number;
  Kh_Ten: string;
  Kh_V_Ma: number;
  RegionName: string;
  Kh_DiaChi: string;
  Kh_Tel: string;
  Kh_Fax: string;
  Kh_Email: string;
  Kh_TaiKhoan: string;
  Kh_MaSoThue: string;
  Kh_Lkh_Ma: number;
  Ncc_Kh: boolean;
  DebtBalance: number;
}
interface Region { V_Ma: number; V_Ten: string; }
interface LedgerData {
  partner: Partner;
  debt: number;
  vouchers: { Nx_Ma: number; Nx_SoPhieu: string; Nx_Ngay: string; Nx_Lnx_Ma: number; Nx_TongSauThue: number; Nx_ThanhToan: number }[];
  cashVouchers: { Tc_Ma: number; Tc_SoPhieu: string; Tc_Ngay: string; Tc_SoTien: number; Ndtc_Ten: string }[];
}

function PartnersContent() {
  const router = useRouter();
  const params = useSearchParams();
  const [lkh, setLkh] = useState(Number(params.get("tab") || 2));
  const [regionId, setRegionId] = useState("");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Partner[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [regions, setRegions] = useState<Region[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    Kh_Ten: "", Kh_V_Ma: 1, Kh_DiaChi: "", Kh_Tel: "", Kh_Fax: "",
    Kh_Email: "", Kh_TaiKhoan: "", Kh_MaSoThue: "", Kh_Lkh_Ma: 2, Ncc_Kh: false,
  });
  const [ledger, setLedger] = useState<LedgerData | null>(null);

  const regionRef = useRef<HTMLSelectElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = Number(params.get("tab") || 0);
    if ([1, 2, 3].includes(t)) setLkh(t);
  }, [params]);

  useEffect(() => {
    fetch("/api/regions").then((r) => r.json()).then((d) => setRegions(d.items || []));
  }, []);

  const load = useCallback(async () => {
    const qs = new URLSearchParams({ lkh: String(lkh) });
    if (regionId) qs.set("regionId", regionId);
    if (q) qs.set("q", q);
    const res = await fetch(`/api/partners?${qs.toString()}`);
    if (res.ok) {
      const d = await res.json();
      const list: Partner[] = d.items || [];
      setItems(list);
      if (list.length > 0) setSelectedId(list[0].Kh_Ma);
    }
  }, [lkh, regionId, q]);

  useEffect(() => { load(); }, [load]);

  function openNew() {
    setEditingId(null);
    setForm({
      Kh_Ten: "", Kh_V_Ma: regions[0]?.V_Ma || 1, Kh_DiaChi: "", Kh_Tel: "",
      Kh_Fax: "", Kh_Email: "", Kh_TaiKhoan: "", Kh_MaSoThue: "", Kh_Lkh_Ma: lkh, Ncc_Kh: false,
    });
    setModalOpen(true);
  }

  function openEdit(p?: Partner) {
    const target = p || items.find((x) => x.Kh_Ma === selectedId);
    if (!target) return;
    setEditingId(target.Kh_Ma);
    setForm({
      Kh_Ten: target.Kh_Ten || "", Kh_V_Ma: target.Kh_V_Ma || regions[0]?.V_Ma || 1,
      Kh_DiaChi: target.Kh_DiaChi || "", Kh_Tel: target.Kh_Tel || "",
      Kh_Fax: target.Kh_Fax || "", Kh_Email: target.Kh_Email || "",
      Kh_TaiKhoan: target.Kh_TaiKhoan || "", Kh_MaSoThue: target.Kh_MaSoThue || "",
      Kh_Lkh_Ma: target.Kh_Lkh_Ma, Ncc_Kh: Boolean(target.Ncc_Kh),
    });
    setModalOpen(true);
  }

  async function save(e?: React.FormEvent) {
    e?.preventDefault();
    const res = await fetch(editingId ? `/api/partners/${editingId}` : "/api/partners", {
      method: editingId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (!res.ok) {
      const d = await res.json();
      return alert(d.error || "Không thể lưu đối tác");
    }
    setModalOpen(false);
    load();
  }

  async function remove() {
    const target = items.find((x) => x.Kh_Ma === selectedId);
    if (!target || !confirm(`Xoá "${target.Kh_Ten}"?`)) return;
    const res = await fetch(`/api/partners/${target.Kh_Ma}`, { method: "DELETE" });
    if (!res.ok) { const d = await res.json(); return alert(d.error || "Không thể xoá"); }
    load();
  }

  async function openLedger(id?: number) {
    const targetId = id || selectedId;
    if (!targetId || lkh === 3) return;
    const res = await fetch(`/api/partners/${targetId}/debt`);
    if (res.ok) setLedger(await res.json());
  }

  useHotkeys({
    F3: () => searchRef.current?.focus(),
    F4: () => regionRef.current?.focus(),
    F5: () => openNew(),
    F6: () => openEdit(),
    F7: () => load(),
    F8: () => { if (modalOpen) save(); else openLedger(); },
    F9: () => remove(),
    F10: () => window.print(),
    F12: () => { if (modalOpen) setModalOpen(false); else if (ledger) setLedger(null); else router.push("/"); },
    Escape: () => { setModalOpen(false); setLedger(null); },
  });

  const totalDebt = items.reduce((s, x) => s + Number(x.DebtBalance || 0), 0);

  return (
    <MdiWindow
      title="Danh mục Khách hàng / Nhà cung cấp / Nhân viên quản lý"
      subtitle="FrmKhNccNvql"
      hotkeyHint="F3: Tìm tên · F4: Vùng · F5: Thêm · F6: Sửa · F8: Sổ nợ · F9: Xoá · F12: Thoát"
      footer={
        <>
          <div className="flex flex-wrap gap-1.5">
            <DesktopButton variant="primary" hotkey="F5" icon={<Plus className="w-3.5 h-3.5" />} onClick={openNew}>Thêm</DesktopButton>
            <DesktopButton hotkey="F6" icon={<Edit3 className="w-3.5 h-3.5" />} disabled={!selectedId} onClick={() => openEdit()}>Sửa</DesktopButton>
            <DesktopButton variant="danger" hotkey="F9" icon={<Trash2 className="w-3.5 h-3.5" />} disabled={!selectedId} onClick={remove}>Xoá</DesktopButton>
            {lkh !== 3 && (
              <DesktopButton variant="indigo" hotkey="F8" icon={<BookOpen className="w-3.5 h-3.5" />} disabled={!selectedId} onClick={() => openLedger()}>Sổ công nợ</DesktopButton>
            )}
            <DesktopButton variant="success" hotkey="F10" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => window.print()}>In</DesktopButton>
          </div>
          <DesktopButton hotkey="F12" icon={<LogOut className="w-3.5 h-3.5" />} onClick={() => router.push("/")}>Thoát</DesktopButton>
        </>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#b9c8dc] pb-1">
        <div className="flex gap-1">
          {[
            { code: 2, label: "Khách hàng" },
            { code: 1, label: "Nhà cung cấp" },
            { code: 3, label: "Nhân viên quản lý" },
          ].map((t) => (
            <button
              key={t.code}
              onClick={() => setLkh(t.code)}
              className={`px-3 py-1 rounded-t-[4px] text-xs font-semibold border border-b-0 ${
                lkh === t.code ? "bg-white border-[#8ba3c2] text-[#174a8c]" : "bg-[#e2eaf5] border-[#bccbdc] text-slate-600"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {lkh !== 3 && (
          <div className="text-xs px-3 py-1 bg-white border border-[#bac9dc] rounded">
            Tổng công nợ: <strong className={totalDebt > 0 ? "text-rose-600" : "text-emerald-700"}>{formatVND(totalDebt)}</strong>
          </div>
        )}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); load(); }} className="tabas-panel p-2.5 flex flex-wrap items-center gap-2 text-xs">
        <label className="tabas-label">Vùng (F4):</label>
        <select ref={regionRef} value={regionId} onChange={(e) => setRegionId(e.target.value)} className="tabas-input">
          <option value="">-- Tất cả vùng --</option>
          {regions.map((r) => <option key={r.V_Ma} value={r.V_Ma}>{r.V_Ten}</option>)}
        </select>
        <label className="tabas-label">Tên / ĐT (F3):</label>
        <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên, điện thoại, địa chỉ..." className="tabas-input flex-1 min-w-[200px]" />
        <DesktopButton type="submit" variant="primary" hotkey="F7" icon={<Search className="w-3.5 h-3.5" />}>Tìm</DesktopButton>
      </form>

      <div className="tabas-panel flex-1 overflow-auto">
        <table className="tabas-grid">
          <thead>
            <tr>
              <th className="text-left min-w-[180px]">Họ tên</th>
              <th className="text-left w-36">Khu vực</th>
              <th className="text-left min-w-[200px]">Địa chỉ</th>
              <th className="text-left w-28">Điện thoại</th>
              <th className="text-left w-24">Fax</th>
              <th className="text-left w-32">Tài khoản</th>
              <th className="text-left w-28">Mã số thuế</th>
              {lkh !== 3 && <th className="text-right w-32">Công nợ</th>}
            </tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <tr
                key={p.Kh_Ma}
                onClick={() => setSelectedId(p.Kh_Ma)}
                onDoubleClick={() => openEdit(p)}
                className={`cursor-pointer ${selectedId === p.Kh_Ma ? "selected-row" : ""}`}
              >
                <td className="font-medium">{p.Kh_Ten}</td>
                <td>{p.RegionName}</td>
                <td className="truncate max-w-xs">{p.Kh_DiaChi}</td>
                <td className="font-mono text-[11px]">{p.Kh_Tel}</td>
                <td className="font-mono text-[11px]">{p.Kh_Fax}</td>
                <td className="font-mono text-[11px]">{p.Kh_TaiKhoan}</td>
                <td className="font-mono text-[11px]">{p.Kh_MaSoThue}</td>
                {lkh !== 3 && (
                  <td className="text-right font-bold tabular-nums">{formatVND(p.DebtBalance, "")}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={save} className="bg-white border-2 border-[#1f5ca8] rounded-md shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-4 py-2 bg-[#1f5ca8] text-white flex items-center justify-between font-bold text-sm">
              <span>{editingId ? "Sửa thông tin đối tác" : "Thêm đối tác mới"}</span>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 grid grid-cols-2 gap-2.5 text-xs">
              <div className="col-span-2">
                <label className="tabas-label block mb-1">Họ tên *</label>
                <input required autoFocus value={form.Kh_Ten} onChange={(e) => setForm({ ...form, Kh_Ten: e.target.value })} className="tabas-input w-full" />
              </div>
              <div>
                <label className="tabas-label block mb-1">Loại</label>
                <select value={form.Kh_Lkh_Ma} onChange={(e) => setForm({ ...form, Kh_Lkh_Ma: Number(e.target.value) })} className="tabas-input w-full">
                  <option value={2}>Khách hàng</option>
                  <option value={1}>Nhà cung cấp</option>
                  <option value={3}>Nhân viên QL</option>
                </select>
              </div>
              <div>
                <label className="tabas-label block mb-1">Vùng quản lý</label>
                <select value={form.Kh_V_Ma} onChange={(e) => setForm({ ...form, Kh_V_Ma: Number(e.target.value) })} className="tabas-input w-full">
                  {regions.map((r) => <option key={r.V_Ma} value={r.V_Ma}>{r.V_Ten}</option>)}
                </select>
              </div>
              <div>
                <label className="tabas-label block mb-1">Điện thoại</label>
                <input value={form.Kh_Tel} onChange={(e) => setForm({ ...form, Kh_Tel: e.target.value })} className="tabas-input w-full" />
              </div>
              <div>
                <label className="tabas-label block mb-1">Mã số thuế</label>
                <input value={form.Kh_MaSoThue} onChange={(e) => setForm({ ...form, Kh_MaSoThue: e.target.value })} className="tabas-input w-full" />
              </div>
              <div className="col-span-2">
                <label className="tabas-label block mb-1">Địa chỉ</label>
                <input value={form.Kh_DiaChi} onChange={(e) => setForm({ ...form, Kh_DiaChi: e.target.value })} className="tabas-input w-full" />
              </div>
              <div>
                <label className="tabas-label block mb-1">Số tài khoản</label>
                <input value={form.Kh_TaiKhoan} onChange={(e) => setForm({ ...form, Kh_TaiKhoan: e.target.value })} className="tabas-input w-full" />
              </div>
              <div>
                <label className="tabas-label block mb-1">Email</label>
                <input value={form.Kh_Email} onChange={(e) => setForm({ ...form, Kh_Email: e.target.value })} className="tabas-input w-full" />
              </div>
            </div>
            <div className="px-4 py-2 bg-[#e8edf5] border-t flex justify-end gap-2">
              <DesktopButton hotkey="F12" onClick={() => setModalOpen(false)}>Bỏ qua</DesktopButton>
              <DesktopButton type="submit" variant="primary" hotkey="F8">Ghi lại</DesktopButton>
            </div>
          </form>
        </div>
      )}

      {/* Debt Ledger Modal */}
      {ledger && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-[#1f5ca8] rounded-md shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-4 py-2 bg-[#1f5ca8] text-white flex items-center justify-between font-bold text-sm">
              <span>Sổ chi tiết công nợ — {ledger.partner.Kh_Ten} (Dư nợ Pro_CongNoHD: {formatVND(ledger.debt)})</span>
              <button onClick={() => setLedger(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 overflow-y-auto space-y-4 text-xs">
              <div>
                <h3 className="font-bold text-[#174a8c] mb-1.5">Hoá đơn phát sinh ({ledger.vouchers.length})</h3>
                <table className="tabas-grid">
                  <thead>
                    <tr><th className="text-left">Số phiếu</th><th className="text-left">Loại</th><th className="text-left">Ngày</th><th className="text-right">Tổng tiền</th><th className="text-right">Đã trả HĐ</th></tr>
                  </thead>
                  <tbody>
                    {ledger.vouchers.map((v) => (
                      <tr key={v.Nx_Ma}>
                        <td className="font-mono font-semibold">{v.Nx_SoPhieu}</td>
                        <td>{VOUCHER_TYPES[v.Nx_Lnx_Ma]?.shortLabel || v.Nx_Lnx_Ma}</td>
                        <td>{formatDate(v.Nx_Ngay)}</td>
                        <td className="text-right tabular-nums">{formatVND(v.Nx_TongSauThue)}</td>
                        <td className="text-right tabular-nums text-emerald-700">{formatVND(v.Nx_ThanhToan)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <h3 className="font-bold text-[#174a8c] mb-1.5">Phiếu Thu / Chi ({ledger.cashVouchers.length})</h3>
                <table className="tabas-grid">
                  <thead>
                    <tr><th className="text-left">Số phiếu</th><th className="text-left">Ngày</th><th className="text-left">Nội dung</th><th className="text-right">Số tiền</th></tr>
                  </thead>
                  <tbody>
                    {ledger.cashVouchers.map((c) => (
                      <tr key={c.Tc_Ma}>
                        <td className="font-mono font-semibold">{c.Tc_SoPhieu}</td>
                        <td>{formatDate(c.Tc_Ngay)}</td>
                        <td>{c.Ndtc_Ten}</td>
                        <td className="text-right tabular-nums font-bold">{formatVND(c.Tc_SoTien)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="px-4 py-2 bg-[#e8edf5] border-t flex justify-end">
              <DesktopButton hotkey="F12" onClick={() => setLedger(null)}>Thoát</DesktopButton>
            </div>
          </div>
        </div>
      )}
    </MdiWindow>
  );
}

export default function PartnersPage() {
  return (
    <Suspense fallback={<div className="p-6 text-slate-700 font-semibold">Đang mở danh mục đối tác...</div>}>
      <PartnersContent />
    </Suspense>
  );
}
