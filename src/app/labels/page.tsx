"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, Plus, Trash2, Printer, FileText, LogOut } from "lucide-react";
import { MdiWindow } from "@/components/MdiWindow";
import { DesktopButton } from "@/components/DesktopButton";
import { useHotkeys } from "@/lib/useHotkeys";
import { BarcodeSvg } from "@/components/BarcodeSvg";
import { resolveBarcodeValue } from "@/lib/barcode";
import { formatVND } from "@/lib/format";

interface LabelProduct {
  Sp_Ma: number;
  Sp_Msp: string;
  Sp_Ten: string;
  Sp_DonVi: string;
  sp_GiaXuat: number;
  sp_GiaXuat1: number;
  Sp_XuatXu: string;
  Sp_ThanhPhan: string;
  Sp_CongDung: string;
  Sp_NCC: string;
  Sp_DC: string;
  copies: number;
}
type Preset = "3tem-35x22" | "3tem-50x30" | "a4-3col";

function LabelsContent() {
  const router = useRouter();
  const params = useSearchParams();
  const [searchQ, setSearchQ] = useState("");
  const [results, setResults] = useState<Omit<LabelProduct, "copies">[]>([]);
  const [voucherCode, setVoucherCode] = useState(params.get("voucher") || "");
  const [queue, setQueue] = useState<LabelProduct[]>([]);
  const [preset, setPreset] = useState<Preset>("3tem-35x22");
  const [showPrice, setShowPrice] = useState(true);
  const [showSubLabel, setShowSubLabel] = useState(true);
  const [showBarcode, setShowBarcode] = useState(true);
  const [priceField, setPriceField] = useState<"sp_GiaXuat" | "sp_GiaXuat1">("sp_GiaXuat");

  useEffect(() => {
    const spId = params.get("sp");
    const vCode = params.get("voucher");
    if (spId) {
      fetch(`/api/products/${spId}`).then((r) => r.json()).then((d) => { if (d.item) addToQueue(d.item, 3); });
    }
    if (vCode) loadFromVoucher(vCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(async () => {
      const res = await fetch(`/api/products?pageSize=12&q=${encodeURIComponent(searchQ)}`);
      if (res.ok) { const d = await res.json(); setResults(d.items || []); }
    }, 200);
    return () => clearTimeout(t);
  }, [searchQ]);

  function addToQueue(p: Omit<LabelProduct, "copies">, defaultCopies = 3) {
    setQueue((prev) => {
      const idx = prev.findIndex((x) => x.Sp_Ma === p.Sp_Ma);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], copies: next[idx].copies + defaultCopies };
        return next;
      }
      return [...prev, { ...p, copies: defaultCopies }];
    });
  }

  async function loadFromVoucher(code: string) {
    if (!code.trim()) return;
    const res = await fetch(`/api/vouchers/${encodeURIComponent(code.trim())}`);
    if (!res.ok) return alert(`Không tìm thấy hoá đơn ${code}`);
    const d = await res.json();
    setQueue((d.lines || []).map((ln: Record<string, unknown>) => ({
      Sp_Ma: Number(ln.Nxct_Sp_Ma), Sp_Msp: String(ln.Sp_Msp || ""), Sp_Ten: String(ln.Sp_Ten || ""),
      Sp_DonVi: String(ln.Sp_DonVi || ""), sp_GiaXuat: Number(ln.sp_GiaXuat || ln.Nxct_Gia || 0),
      sp_GiaXuat1: Number(ln.sp_GiaXuat1 || ln.sp_GiaXuat || 0), Sp_XuatXu: String(ln.Sp_XuatXu || ""),
      Sp_ThanhPhan: String(ln.Sp_ThanhPhan || ""), Sp_CongDung: String(ln.Sp_CongDung || ""),
      Sp_NCC: String(ln.Sp_NCC || ""), Sp_DC: String(ln.Sp_DC || ""),
      copies: Math.max(1, Math.min(99, Math.round(Number(ln.Nxct_SoLuong || 3)))),
    })));
  }

  const expandedLabels = queue.flatMap((item) => Array.from({ length: Math.max(1, item.copies) }, () => item));

  useHotkeys({
    F10: () => { if (expandedLabels.length > 0) window.print(); },
    F12: () => router.push("/"),
  });

  const labelBoxClass =
    preset === "3tem-35x22"
      ? "w-[35mm] min-h-[22mm] p-[1.5mm] text-[6.5px]"
      : preset === "3tem-50x30"
      ? "w-[50mm] min-h-[30mm] p-[2mm] text-[7.5px]"
      : "p-3 text-[10px] min-h-[34mm]";

  return (
    <MdiWindow
      title="In 3 Tem Mã Vạch & Tem Phụ (Hải Trang)"
      subtitle="In tem mã vạch & tem phụ sản phẩm"
      hotkeyHint="F10: In tem · F12: Thoát"
      footer={
        <>
          <div className="flex items-center gap-2">
            <DesktopButton variant="indigo" hotkey="F10" icon={<Printer className="w-3.5 h-3.5" />} disabled={expandedLabels.length === 0} onClick={() => window.print()}>
              In {expandedLabels.length} tem
            </DesktopButton>
            {queue.length > 0 && <DesktopButton variant="danger" onClick={() => setQueue([])}>Xoá danh sách</DesktopButton>}
          </div>
          <DesktopButton hotkey="F12" icon={<LogOut className="w-3.5 h-3.5" />} onClick={() => router.push("/")}>Thoát</DesktopButton>
        </>
      }
    >
      <div className="no-print grid grid-cols-1 xl:grid-cols-12 gap-2.5">
        <div className="xl:col-span-6 tabas-panel p-3 space-y-2">
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <FileText className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input value={voucherCode} onChange={(e) => setVoucherCode(e.target.value)} placeholder="Nạp từ số phiếu (NCC_1257, XHN_3116)..." className="tabas-input w-full pl-8 font-mono" />
            </div>
            <DesktopButton variant="primary" onClick={() => loadFromVoucher(voucherCode)}>Nạp HĐ</DesktopButton>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input value={searchQ} onChange={(e) => setSearchQ(e.target.value)} placeholder="Tìm sản phẩm để thêm tem..." className="tabas-input w-full pl-8" />
          </div>
          <div className="max-h-48 overflow-auto border border-[#c8d5e5] rounded">
            <table className="tabas-grid">
              <tbody>
                {results.map((p) => (
                  <tr key={p.Sp_Ma}>
                    <td className="w-14 font-mono text-slate-500">#{p.Sp_Ma}</td>
                    <td className="font-semibold">{p.Sp_Ten}</td>
                    <td className="w-24 text-right tabular-nums">{formatVND(p.sp_GiaXuat, "")}</td>
                    <td className="w-20 text-center">
                      <button onClick={() => addToQueue(p, 3)} className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-300 text-indigo-800 text-[11px] font-bold inline-flex items-center gap-0.5">
                        <Plus className="w-3 h-3" /> 3 tem
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-6 tabas-panel p-3 space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs pb-2 border-b">
            <select value={preset} onChange={(e) => setPreset(e.target.value as Preset)} className="tabas-input font-semibold">
              <option value="3tem-35x22">Cuộn 3 tem (35×22mm)</option>
              <option value="3tem-50x30">Cuộn 3 tem (50×30mm)</option>
              <option value="a4-3col">Giấy A4 (3 cột)</option>
            </select>
            <select value={priceField} onChange={(e) => setPriceField(e.target.value as "sp_GiaXuat" | "sp_GiaXuat1")} className="tabas-input">
              <option value="sp_GiaXuat">Giá bán chính</option>
              <option value="sp_GiaXuat1">Giá lẻ (sp_GiaXuat1)</option>
            </select>
            <label className="flex items-center gap-1"><input type="checkbox" checked={showBarcode} onChange={(e) => setShowBarcode(e.target.checked)} /> Mã vạch</label>
            <label className="flex items-center gap-1"><input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} /> Giá</label>
            <label className="flex items-center gap-1"><input type="checkbox" checked={showSubLabel} onChange={(e) => setShowSubLabel(e.target.checked)} /> Tem phụ</label>
          </div>
          <div className="max-h-48 overflow-auto">
            <table className="tabas-grid">
              <thead><tr><th className="text-left">Sản phẩm</th><th className="w-20 text-center">SL tem</th><th className="w-12 text-center">Xoá</th></tr></thead>
              <tbody>
                {queue.length === 0 ? (
                  <tr><td colSpan={3} className="py-6 text-center text-slate-400">Chưa có sản phẩm trong hàng đợi in.</td></tr>
                ) : queue.map((item) => (
                  <tr key={item.Sp_Ma}>
                    <td className="font-semibold">{item.Sp_Ten}</td>
                    <td className="p-0.5!">
                      <input type="number" min={1} max={200} value={item.copies} onChange={(e) => setQueue((q) => q.map((x) => x.Sp_Ma === item.Sp_Ma ? { ...x, copies: Math.max(1, Number(e.target.value) || 1) } : x))} className="w-full px-1 py-0.5 text-center font-bold tabular-nums" />
                    </td>
                    <td className="text-center"><button onClick={() => setQueue((q) => q.filter((x) => x.Sp_Ma !== item.Sp_Ma))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5 inline" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {expandedLabels.length > 0 && (
        <div className="tabas-panel p-4 print:border-0 print:p-0 print:shadow-none">
          <div className="no-print text-xs font-bold text-[#174a8c] mb-3">Xem trước bản in (3 tem / hàng — tổng {expandedLabels.length} tem):</div>
          <div className="grid grid-cols-3 gap-2 print:gap-[1.5mm] justify-items-center">
            {expandedLabels.map((item, idx) => {
              const code = resolveBarcodeValue(item.Sp_Msp, item.Sp_Ma);
              const price = Number(item[priceField] || item.sp_GiaXuat || 0);
              return (
                <div key={`${item.Sp_Ma}-${idx}`} className={`border border-dashed border-slate-400 bg-white text-black flex flex-col justify-between overflow-hidden break-inside-avoid ${labelBoxClass}`}>
                  <div className="font-bold leading-tight text-center line-clamp-2">{item.Sp_Ten}</div>
                  {showSubLabel && (item.Sp_XuatXu || item.Sp_ThanhPhan || item.Sp_CongDung || item.Sp_NCC) && (
                    <div className="leading-tight space-y-0.5 text-[0.85em]">
                      {item.Sp_XuatXu && <div className="truncate">{item.Sp_XuatXu}</div>}
                      {item.Sp_ThanhPhan && <div className="truncate">{item.Sp_ThanhPhan}</div>}
                      {item.Sp_CongDung && <div className="truncate">{item.Sp_CongDung}</div>}
                      {item.Sp_NCC && <div className="truncate font-medium">{item.Sp_NCC}</div>}
                    </div>
                  )}
                  {showBarcode && (
                    <div className="flex justify-center my-0.5">
                      <BarcodeSvg value={code} height={preset === "3tem-35x22" ? 26 : 36} width={preset === "3tem-35x22" ? 1.1 : 1.4} showText={true} />
                    </div>
                  )}
                  {showPrice && <div className="text-center font-black leading-none text-[1.15em] tabular-nums">{formatVND(price)}</div>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </MdiWindow>
  );
}

export default function LabelsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-slate-700 font-semibold">Đang mở trình in 3 tem...</div>}>
      <LabelsContent />
    </Suspense>
  );
}
