"use client";

import React, { useEffect, useState, useCallback, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, Search, Printer, LogOut } from "lucide-react";
import { MdiWindow } from "@/components/MdiWindow";
import { DesktopButton } from "@/components/DesktopButton";
import { useHotkeys } from "@/lib/useHotkeys";
import { exportToCsv, formatNumber, formatVND } from "@/lib/format";

interface InvItem {
  Sp_Ma: number;
  Sp_Msp: string;
  Sp_Ten: string;
  Sp_DonVi: string;
  GroupName: string;
  Sp_GiaNhap: number;
  Opening: number;
  PeriodIn: number;
  PeriodOut: number;
  Closing: number;
  StockValue: number;
}
interface Warehouse { K_Ma: number; K_Ten: string; }
interface Group { N_Ma: number; N_Ten: string; }

function InventoryContent() {
  const router = useRouter();
  const params = useSearchParams();
  const [from, setFrom] = useState("2026-01-01");
  const [to, setTo] = useState("2026-12-31");
  const [khoMa, setKhoMa] = useState("");
  const [groupId, setGroupId] = useState("");
  const [q, setQ] = useState("");
  const [lowStock, setLowStock] = useState(params.get("lowStock") === "1");
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<InvItem[]>([]);
  const [totals, setTotals] = useState({ opening: 0, periodIn: 0, periodOut: 0, closing: 0, stockValue: 0 });
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const groupRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    fetch("/api/lookups").then((r) => r.json()).then((d) => {
      setWarehouses(d.warehouses || []);
      setGroups(d.groups || []);
    });
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ from, to });
      if (khoMa) qs.set("khoMa", khoMa);
      if (groupId) qs.set("groupId", groupId);
      if (q) qs.set("q", q);
      if (lowStock) qs.set("lowStock", "1");
      const res = await fetch(`/api/inventory?${qs.toString()}`);
      if (res.ok) {
        const d = await res.json();
        setItems(d.items || []);
        setTotals(d.totals || totals);
      }
    } finally {
      setLoading(false);
    }
  }, [from, to, khoMa, groupId, q, lowStock]);

  useEffect(() => { load(); }, [load]);

  function handleExport() {
    exportToCsv(
      `nhap_xuat_ton_${from}_${to}.csv`,
      ["Mã SP", "Tên hàng", "ĐVT", "Nhóm", "Tồn đầu", "Nhập kỳ", "Xuất kỳ", "Tồn cuối", "Giá nhập", "Giá trị tồn"],
      items.map((r) => [r.Sp_Ma, r.Sp_Ten, r.Sp_DonVi, r.GroupName || "", r.Opening, r.PeriodIn, r.PeriodOut, r.Closing, r.Sp_GiaNhap, r.StockValue])
    );
  }

  useHotkeys({
    F3: () => groupRef.current?.focus(),
    F7: () => load(),
    F10: () => window.print(),
    F12: () => router.push("/"),
  });

  return (
    <MdiWindow
      title="Bảng kê Nhập - Xuất - Tồn kho"
      subtitle="pro_NhapXuatTon / pro_TonKho"
      hotkeyHint="F3: Nhóm SP · F7: Thực hiện · F10: In · F12: Thoát"
      footer={
        <>
          <div className="flex flex-wrap gap-1.5">
            <DesktopButton variant="primary" hotkey="F7" icon={<Search className="w-3.5 h-3.5" />} onClick={load}>Thực hiện</DesktopButton>
            <DesktopButton variant="success" hotkey="F10" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => window.print()}>In báo cáo</DesktopButton>
            <DesktopButton icon={<Download className="w-3.5 h-3.5" />} onClick={handleExport}>Kết xuất Excel/CSV</DesktopButton>
          </div>
          <DesktopButton hotkey="F12" icon={<LogOut className="w-3.5 h-3.5" />} onClick={() => router.push("/")}>Thoát</DesktopButton>
        </>
      }
    >
      <form onSubmit={(e) => { e.preventDefault(); load(); }} className="tabas-panel p-2.5 flex flex-wrap items-center gap-2 text-xs">
        <label className="tabas-label">Từ ngày:</label>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="tabas-input" />
        <label className="tabas-label">đến:</label>
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="tabas-input" />
        <select value={khoMa} onChange={(e) => setKhoMa(e.target.value)} className="tabas-input">
          <option value="">Tất cả kho</option>
          {warehouses.map((w) => <option key={w.K_Ma} value={w.K_Ma}>{w.K_Ten}</option>)}
        </select>
        <select ref={groupRef} value={groupId} onChange={(e) => setGroupId(e.target.value)} className="tabas-input">
          <option value="">Tất cả nhóm (F3)</option>
          {groups.map((g) => <option key={g.N_Ma} value={g.N_Ma}>{g.N_Ten}</option>)}
        </select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tên sản phẩm..." className="tabas-input flex-1 min-w-[140px]" />
        <label className="flex items-center gap-1 cursor-pointer">
          <input type="checkbox" checked={lowStock} onChange={(e) => setLowStock(e.target.checked)} />
          Dưới định mức
        </label>
      </form>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 text-xs">
        <div className="tabas-panel px-3 py-2 flex justify-between"><span>Tồn đầu:</span><strong className="tabular-nums">{formatNumber(totals.opening)}</strong></div>
        <div className="tabas-panel px-3 py-2 flex justify-between"><span>Nhập kỳ:</span><strong className="text-blue-700 tabular-nums">+{formatNumber(totals.periodIn)}</strong></div>
        <div className="tabas-panel px-3 py-2 flex justify-between"><span>Xuất kỳ:</span><strong className="text-amber-700 tabular-nums">-{formatNumber(totals.periodOut)}</strong></div>
        <div className="tabas-panel px-3 py-2 flex justify-between"><span>Tồn cuối:</span><strong className="text-emerald-700 tabular-nums">{formatNumber(totals.closing)}</strong></div>
        <div className="tabas-panel px-3 py-2 flex justify-between"><span>Giá trị tồn:</span><strong className="text-[#174a8c] tabular-nums">{formatVND(totals.stockValue)}</strong></div>
      </div>

      <div className="tabas-panel flex-1 overflow-auto">
        {loading && <div className="p-2 text-xs text-[#174a8c]">Đang tổng hợp dữ liệu...</div>}
        <table className="tabas-grid">
          <thead>
            <tr>
              <th className="w-16 text-left">Mã</th>
              <th className="text-left">Tên hàng hoá</th>
              <th className="w-28 text-left">Nhóm hàng</th>
              <th className="w-20 text-center">ĐVT</th>
              <th className="w-20 text-right">Tồn đầu</th>
              <th className="w-20 text-right">Nhập kỳ</th>
              <th className="w-20 text-right">Xuất kỳ</th>
              <th className="w-20 text-right">Tồn cuối</th>
              <th className="w-28 text-right">Giá trị tồn</th>
            </tr>
          </thead>
          <tbody>
            {items.map((r) => (
              <tr key={r.Sp_Ma}>
                <td className="font-mono text-[11px]">#{r.Sp_Ma}</td>
                <td className="font-semibold">{r.Sp_Ten}</td>
                <td>{r.GroupName}</td>
                <td className="text-center">{r.Sp_DonVi}</td>
                <td className="text-right tabular-nums">{formatNumber(r.Opening)}</td>
                <td className="text-right tabular-nums text-blue-700">{formatNumber(r.PeriodIn)}</td>
                <td className="text-right tabular-nums text-amber-700">{formatNumber(r.PeriodOut)}</td>
                <td className={`text-right tabular-nums font-bold ${r.Closing < 0 ? "text-rose-600" : "text-emerald-700"}`}>{formatNumber(r.Closing)}</td>
                <td className="text-right tabular-nums font-semibold">{formatVND(r.StockValue, "")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </MdiWindow>
  );
}

export default function InventoryPage() {
  return (
    <Suspense fallback={<div className="p-6 text-slate-700 font-semibold">Đang mở báo cáo tồn kho...</div>}>
      <InventoryContent />
    </Suspense>
  );
}
