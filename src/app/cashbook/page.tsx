"use client";

import React, { useEffect, useState, useCallback, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, Plus, Trash2, LogOut, X } from "lucide-react";
import { MdiWindow } from "@/components/MdiWindow";
import { DesktopButton } from "@/components/DesktopButton";
import { useHotkeys } from "@/lib/useHotkeys";
import { formatDate, formatDateTime, formatVND, toInputDate } from "@/lib/format";

interface CashRow {
  Tc_Ma: number;
  Tc_Ngay: string;
  Tc_SoTien: number;
  Tc_SoPhieu: string;
  Tc_HT_ma: number;
  Tc_NoiDung: string;
  Tc_Ltc_Ma: number;
  Tc_nx_Ma: string;
  Kh_Ten: string;
  Ndtc_Ten: string;
  httc_Ten: string;
}
interface OpeningDebtRow {
  Cn_Ma: number;
  Cn_SoTien: number;
  Cn_Ngay: string;
  Kh_Ten: string;
  Kh_Lkh_Ma: number;
  RegionName: string;
}
interface Partner { Kh_Ma: number; Kh_Ten: string; }
interface CashCat { Ndtc_Ma: number; Ndtc_Loai: number; Ndtc_Ten: string; }

function CashbookContent() {
  const router = useRouter();
  const params = useSearchParams();
  const [tab, setTab] = useState<"cash" | "opening">(params.get("tab") === "opening" ? "opening" : "cash");
  const [ltc, setLtc] = useState("");
  const [ht, setHt] = useState("");
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<CashRow[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState({ totalIn: 0, totalOut: 0, net: 0, netCash: 0, netBank: 0 });

  const [openingItems, setOpeningItems] = useState<OpeningDebtRow[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [cats, setCats] = useState<CashCat[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ ltcMa: 1, ngay: toInputDate(new Date()), soTien: 0, htMa: 1, khMa: 0, ndtcMa: 1, noiDung: "" });
  const [cnModalOpen, setCnModalOpen] = useState(false);
  const [cnForm, setCnForm] = useState({ Cn_Kh_Ma: 0, Cn_SoTien: 0, Cn_Ngay: "2026-01-01", Cn_Loai: 1 });
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/partners?withDebt=0").then((r) => r.json()).then((d) => {
      setPartners(d.items || []);
      if (d.items?.length) {
        setForm((f) => ({ ...f, khMa: d.items[0].Kh_Ma }));
        setCnForm((f) => ({ ...f, Cn_Kh_Ma: d.items[0].Kh_Ma }));
      }
    });
    fetch("/api/cash-categories").then((r) => r.json()).then((d) => {
      setCats(d.items || []);
      const newParam = Number(params.get("new") || 0);
      if (newParam === 1 || newParam === 2) {
        const firstCat = (d.items || []).find((c: CashCat) => c.Ndtc_Loai === newParam)?.Ndtc_Ma || 1;
        setForm((f) => ({ ...f, ltcMa: newParam, ndtcMa: firstCat }));
        setModalOpen(true);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadCash = useCallback(async () => {
    const qs = new URLSearchParams({ page: String(page), pageSize: "40" });
    if (ltc) qs.set("ltc", ltc);
    if (ht) qs.set("ht", ht);
    if (q) qs.set("q", q);
    if (from) qs.set("from", from);
    if (to) qs.set("to", to);
    const res = await fetch(`/api/cashbook?${qs.toString()}`);
    if (res.ok) {
      const d = await res.json();
      const list: CashRow[] = d.items || [];
      setItems(list);
      setSummary(d.summary || summary);
      setTotalPages(d.totalPages || 1);
      if (list.length > 0) setSelectedId(list[0].Tc_Ma);
    }
  }, [ltc, ht, q, from, to, page]);

  const loadOpening = useCallback(async () => {
    const res = await fetch("/api/opening-debts");
    if (res.ok) { const d = await res.json(); setOpeningItems(d.items || []); }
  }, []);

  useEffect(() => {
    if (tab === "cash") loadCash();
    else loadOpening();
  }, [tab, loadCash, loadOpening]);

  async function saveCash(e?: React.FormEvent) {
    e?.preventDefault();
    const res = await fetch("/api/cashbook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, ngay: `${form.ngay}T${new Date().toTimeString().slice(0, 8)}` }),
    });
    if (!res.ok) { const d = await res.json(); return alert(d.error || "Không thể lưu phiếu"); }
    setModalOpen(false);
    setForm((f) => ({ ...f, soTien: 0, noiDung: "" }));
    loadCash();
  }

  async function deleteCash(id?: number) {
    const target = id || selectedId;
    if (!target || !confirm("Huỷ / xoá phiếu thu chi này?")) return;
    const res = await fetch(`/api/cashbook/${target}`, { method: "DELETE" });
    if (res.ok) loadCash();
  }

  async function saveOpening(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/opening-debts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cnForm) });
    if (!res.ok) { const d = await res.json(); return alert(d.error || "Lỗi thêm nợ đầu kỳ"); }
    setCnModalOpen(false);
    loadOpening();
  }

  async function deleteOpening(id: number) {
    if (!confirm("Xoá bản ghi nợ đầu kỳ?")) return;
    const res = await fetch(`/api/opening-debts?id=${id}`, { method: "DELETE" });
    if (res.ok) loadOpening();
  }

  function openNewCash(type: 1 | 2) {
    const first = cats.find((c) => c.Ndtc_Loai === type)?.Ndtc_Ma || (type === 1 ? 1 : 3);
    setForm((f) => ({ ...f, ltcMa: type, ndtcMa: first }));
    setModalOpen(true);
  }

  // Exact FrmThuchi hotkeys!
  useHotkeys({
    F3: () => searchRef.current?.focus(),
    F5: () => { if (tab === "cash") openNewCash(1); else setCnModalOpen(true); },
    F7: () => { if (tab === "cash") loadCash(); else loadOpening(); },
    F8: () => { if (modalOpen) saveCash(); },
    F9: () => { if (tab === "cash") deleteCash(); },
    F12: () => { if (modalOpen) setModalOpen(false); else if (cnModalOpen) setCnModalOpen(false); else router.push("/"); },
    Escape: () => { setModalOpen(false); setCnModalOpen(false); },
  });

  return (
    <MdiWindow
      title="Quản lý thu chi - Sử dụng phím F3 để tìm kiếm nhanh các thông tin"
      subtitle="FrmThuchi / FrmNoDauKy"
      hotkeyHint="F5: Viết phiếu mới · F7: Tìm kiếm · F8: Lưu phiếu · F9: Huỷ phiếu · F12: Thoát"
      footer={
        <>
          <div className="flex flex-wrap gap-1.5">
            {tab === "cash" ? (
              <>
                <DesktopButton variant="success" hotkey="F5" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => openNewCash(1)}>Viết phiếu thu</DesktopButton>
                <DesktopButton variant="danger" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => openNewCash(2)}>Viết phiếu chi</DesktopButton>
                <DesktopButton hotkey="F7" icon={<Search className="w-3.5 h-3.5" />} onClick={loadCash}>Tìm kiếm</DesktopButton>
                <DesktopButton variant="danger" hotkey="F9" icon={<Trash2 className="w-3.5 h-3.5" />} disabled={!selectedId} onClick={() => deleteCash()}>Huỷ phiếu</DesktopButton>
              </>
            ) : (
              <DesktopButton variant="primary" hotkey="F5" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setCnModalOpen(true)}>Thêm nợ đầu kỳ</DesktopButton>
            )}
          </div>
          <DesktopButton hotkey="F12" icon={<LogOut className="w-3.5 h-3.5" />} onClick={() => router.push("/")}>Thoát</DesktopButton>
        </>
      }
    >
      <div className="flex items-center justify-between border-b border-[#b9c8dc] pb-1">
        <div className="flex gap-1">
          <button onClick={() => setTab("cash")} className={`px-3 py-1 rounded-t-[4px] text-xs font-semibold border border-b-0 ${tab === "cash" ? "bg-white border-[#8ba3c2] text-[#174a8c]" : "bg-[#e2eaf5] text-slate-600"}`}>
            Sổ quỹ Thu - Chi (tbTC)
          </button>
          <button onClick={() => setTab("opening")} className={`px-3 py-1 rounded-t-[4px] text-xs font-semibold border border-b-0 ${tab === "opening" ? "bg-white border-[#8ba3c2] text-[#174a8c]" : "bg-[#e2eaf5] text-slate-600"}`}>
            Nhập số nợ ban đầu (tbCN)
          </button>
        </div>
        {tab === "cash" && (
          <div className="hidden md:flex items-center gap-4 text-xs bg-white border border-[#bac9dc] rounded px-3 py-1">
            <span>Thu: <strong className="text-emerald-700 tabular-nums">{formatVND(summary.totalIn)}</strong></span>
            <span>Chi: <strong className="text-rose-700 tabular-nums">{formatVND(summary.totalOut)}</strong></span>
            <span>TM: <strong className="tabular-nums">{formatVND(summary.netCash)}</strong></span>
            <span>CK: <strong className="tabular-nums">{formatVND(summary.netBank)}</strong></span>
          </div>
        )}
      </div>

      {tab === "cash" ? (
        <>
          <form onSubmit={(e) => { e.preventDefault(); setPage(1); loadCash(); }} className="tabas-panel p-2.5 flex flex-wrap items-center gap-2 text-xs">
            <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Số phiếu, đối tác, nội dung (F3)..." className="tabas-input flex-1 min-w-[180px]" />
            <select value={ltc} onChange={(e) => { setLtc(e.target.value); setPage(1); }} className="tabas-input">
              <option value="">Thu &amp; Chi</option>
              <option value="1">Phiếu Thu</option>
              <option value="2">Phiếu Chi</option>
            </select>
            <select value={ht} onChange={(e) => { setHt(e.target.value); setPage(1); }} className="tabas-input">
              <option value="">Mọi quỹ</option>
              <option value="1">Tiền mặt</option>
              <option value="2">Chuyển khoản</option>
            </select>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="tabas-input" />
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="tabas-input" />
            <DesktopButton type="submit" variant="primary" hotkey="F7" icon={<Search className="w-3.5 h-3.5" />}>Tìm</DesktopButton>
          </form>

          <div className="tabas-panel flex-1 overflow-auto">
            <table className="tabas-grid">
              <thead>
                <tr className="tabas-split-banner">
                  <th colSpan={8}>Danh sách phiếu thu chi đã lập</th>
                </tr>
                <tr className="tabas-split-sub">
                  <th colSpan={5}>Thông tin phiếu thu</th>
                  <th colSpan={3} className="tabas-split-divider">Thông tin người nhận (nộp)</th>
                </tr>
                <tr>
                  <th className="text-left w-28">Số phiếu</th>
                  <th className="text-center w-28">Ngày viết</th>
                  <th className="text-right w-28">Tổng tiền</th>
                  <th className="text-right w-20">Chiết khấu</th>
                  <th className="text-left">Nội dung</th>
                  <th className="tabas-split-divider text-left min-w-[160px]">Tên</th>
                  <th className="text-left w-28">Hình thức</th>
                  <th className="text-left w-24">Hoá đơn LK</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr
                    key={r.Tc_Ma}
                    onClick={() => setSelectedId(r.Tc_Ma)}
                    className={`cursor-pointer ${selectedId === r.Tc_Ma ? "selected-row" : ""}`}
                  >
                    <td className="font-mono">{r.Tc_SoPhieu}</td>
                    <td className="font-mono text-center">{formatDate(r.Tc_Ngay)}</td>
                    <td className={`text-right tabular-nums font-semibold ${selectedId === r.Tc_Ma ? "text-white" : r.Tc_Ltc_Ma === 1 ? "text-emerald-700" : "text-rose-700"}`}>
                      {Math.round(r.Tc_SoTien)}
                    </td>
                    <td className="text-right tabular-nums">0</td>
                    <td className="max-w-[260px] truncate">{r.Ndtc_Ten}{r.Tc_NoiDung ? ` — ${r.Tc_NoiDung}` : ""}</td>
                    <td className="tabas-split-divider">{r.Kh_Ten}</td>
                    <td>{r.httc_Ten}</td>
                    <td className="font-mono">{r.Tc_nx_Ma}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-700 px-1">
            <span>Trang {page} / {totalPages}</span>
            <div className="flex gap-1.5">
              <DesktopButton disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="py-1 px-2.5 text-[11px]">Trước</DesktopButton>
              <DesktopButton disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="py-1 px-2.5 text-[11px]">Sau</DesktopButton>
            </div>
          </div>
        </>
      ) : (
        <div className="tabas-panel flex-1 overflow-auto">
          <table className="tabas-grid">
            <thead>
              <tr><th className="text-left">Đối tác</th><th className="text-left w-32">Loại</th><th className="text-left w-36">Vùng</th><th className="text-left w-28">Ngày chốt</th><th className="text-right w-36">Số tiền nợ đầu</th><th className="w-16 text-center">Xoá</th></tr>
            </thead>
            <tbody>
              {openingItems.map((c) => (
                <tr key={c.Cn_Ma}>
                  <td className="font-semibold">{c.Kh_Ten}</td>
                  <td>{c.Kh_Lkh_Ma === 1 ? "Nhà cung cấp" : "Khách hàng"}</td>
                  <td>{c.RegionName}</td>
                  <td>{formatDate(c.Cn_Ngay)}</td>
                  <td className="text-right font-bold tabular-nums">{formatVND(c.Cn_SoTien)}</td>
                  <td className="text-center"><button onClick={() => deleteOpening(c.Cn_Ma)} className="text-rose-600"><Trash2 className="w-3.5 h-3.5 inline" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={saveCash} className="bg-white border-2 border-[#1f5ca8] rounded-md shadow-2xl w-full max-w-md overflow-hidden">
            <div className={`px-4 py-2 text-white flex items-center justify-between font-bold text-sm ${form.ltcMa === 1 ? "bg-emerald-700" : "bg-rose-700"}`}>
              <span>{form.ltcMa === 1 ? "Viết Phiếu Thu" : "Viết Phiếu Chi"}</span>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="tabas-label block mb-1">Ngày nhập</label>
                  <input type="date" value={form.ngay} onChange={(e) => setForm({ ...form, ngay: e.target.value })} className="tabas-input w-full" />
                </div>
                <div>
                  <label className="tabas-label block mb-1">Hình thức</label>
                  <select value={form.htMa} onChange={(e) => setForm({ ...form, htMa: Number(e.target.value) })} className="tabas-input w-full">
                    <option value={1}>Tiền mặt</option>
                    <option value={2}>Chuyển khoản</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="tabas-label block mb-1">Đối tác</label>
                <select value={form.khMa} onChange={(e) => setForm({ ...form, khMa: Number(e.target.value) })} className="tabas-input w-full">
                  {partners.map((p) => <option key={p.Kh_Ma} value={p.Kh_Ma}>{p.Kh_Ten}</option>)}
                </select>
              </div>
              <div>
                <label className="tabas-label block mb-1">Nội dung phiếu</label>
                <select value={form.ndtcMa} onChange={(e) => setForm({ ...form, ndtcMa: Number(e.target.value) })} className="tabas-input w-full">
                  {cats.filter((c) => c.Ndtc_Loai === form.ltcMa).map((c) => <option key={c.Ndtc_Ma} value={c.Ndtc_Ma}>{c.Ndtc_Ten}</option>)}
                </select>
              </div>
              <div>
                <label className="tabas-label block mb-1">Số tiền *</label>
                <input autoFocus type="number" required min={1} value={form.soTien || ""} onChange={(e) => setForm({ ...form, soTien: Number(e.target.value) || 0 })} className="tabas-input w-full text-base font-bold tabular-nums" />
              </div>
              <div>
                <label className="tabas-label block mb-1">Diễn giải</label>
                <input value={form.noiDung} onChange={(e) => setForm({ ...form, noiDung: e.target.value })} className="tabas-input w-full" />
              </div>
            </div>
            <div className="px-4 py-2 bg-[#e8edf5] border-t flex justify-end gap-2">
              <DesktopButton hotkey="F12" onClick={() => setModalOpen(false)}>Bỏ qua</DesktopButton>
              <DesktopButton type="submit" variant={form.ltcMa === 1 ? "success" : "danger"} hotkey="F8">Lưu phiếu</DesktopButton>
            </div>
          </form>
        </div>
      )}

      {cnModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={saveOpening} className="bg-white border-2 border-[#1f5ca8] rounded-md shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-4 py-2 bg-[#1f5ca8] text-white flex items-center justify-between font-bold text-sm">
              <span>Nhập số nợ ban đầu (tbCN)</span>
              <button type="button" onClick={() => setCnModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 space-y-2.5 text-xs">
              <div>
                <label className="tabas-label block mb-1">Đối tác</label>
                <select value={cnForm.Cn_Kh_Ma} onChange={(e) => setCnForm({ ...cnForm, Cn_Kh_Ma: Number(e.target.value) })} className="tabas-input w-full">
                  {partners.map((p) => <option key={p.Kh_Ma} value={p.Kh_Ma}>{p.Kh_Ten}</option>)}
                </select>
              </div>
              <div>
                <label className="tabas-label block mb-1">Ngày chốt</label>
                <input type="date" value={cnForm.Cn_Ngay} onChange={(e) => setCnForm({ ...cnForm, Cn_Ngay: e.target.value })} className="tabas-input w-full" />
              </div>
              <div>
                <label className="tabas-label block mb-1">Số tiền nợ đầu</label>
                <input type="number" required value={cnForm.Cn_SoTien} onChange={(e) => setCnForm({ ...cnForm, Cn_SoTien: Number(e.target.value) || 0 })} className="tabas-input w-full font-bold tabular-nums" />
              </div>
            </div>
            <div className="px-4 py-2 bg-[#e8edf5] border-t flex justify-end gap-2">
              <DesktopButton hotkey="F12" onClick={() => setCnModalOpen(false)}>Bỏ qua</DesktopButton>
              <DesktopButton type="submit" variant="primary" hotkey="F8">Lưu</DesktopButton>
            </div>
          </form>
        </div>
      )}
    </MdiWindow>
  );
}

export default function CashbookPage() {
  return (
    <Suspense fallback={<div className="p-6 text-slate-700 font-semibold">Đang mở sổ quỹ thu chi...</div>}>
      <CashbookContent />
    </Suspense>
  );
}
