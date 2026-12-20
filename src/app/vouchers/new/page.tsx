"use client";

import React, { useEffect, useState, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FilePlus2, Search, Save, Ban, Printer, LogOut, Trash2, CheckCircle2 } from "lucide-react";
import { MdiWindow } from "@/components/MdiWindow";
import { DesktopButton } from "@/components/DesktopButton";
import { useHotkeys } from "@/lib/useHotkeys";
import { VOUCHER_TYPES } from "@/lib/constants";
import { formatVND, toInputDate } from "@/lib/format";

interface Product {
  Sp_Ma: number;
  Sp_Msp: string;
  Sp_Ten: string;
  Sp_DonVi: string;
  Sp_GiaNhap: number;
  sp_GiaXuat: number;
}
interface Partner { Kh_Ma: number; Kh_Ten: string; Kh_V_Ma: number; Kh_Lkh_Ma: number; }
interface Region { V_Ma: number; V_Ten: string; }
interface Warehouse { K_Ma: number; K_Ten: string; }
interface Line {
  spMa: number;
  name: string;
  unit: string;
  soLuong: number;
  gia: number;
  chietKhau: number;
  ghiChu: string;
}

function DesktopNewVoucherForm() {
  const router = useRouter();
  const params = useSearchParams();
  const initialType = Number(params.get("type") || 1);

  const [lnxMa, setLnxMa] = useState(VOUCHER_TYPES[initialType] ? initialType : 1);
  const [ngay, setNgay] = useState(toInputDate(new Date()));
  const [regions, setRegions] = useState<Region[]>([]);
  const [regionFilter, setRegionFilter] = useState("");
  const [partners, setPartners] = useState<Partner[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [staff, setStaff] = useState<Partner[]>([]);
  const [khMa, setKhMa] = useState(0);
  const [staffKhMa, setStaffKhMa] = useState(4);
  const [khoMa, setKhoMa] = useState(30);
  const [destKhoMa, setDestKhoMa] = useState(29);
  const [thue, setThue] = useState(0);
  const [thanhToan, setThanhToan] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState(1);
  const [ghiChu, setGhiChu] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(-1);

  const [prodQ, setProdQ] = useState("");
  const [prodResults, setProdResults] = useState<Product[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedCode, setSavedCode] = useState("");

  const regionRef = useRef<HTMLSelectElement>(null);
  const partnerRef = useRef<HTMLSelectElement>(null);
  const prodSearchRef = useRef<HTMLInputElement>(null);
  const qtyRefs = useRef<Record<number, HTMLInputElement | null>>({});

  const meta = VOUCHER_TYPES[lnxMa];

  useEffect(() => {
    const t = Number(params.get("type") || 0);
    if (t && VOUCHER_TYPES[t]) setLnxMa(t);
  }, [params]);

  useEffect(() => {
    fetch("/api/lookups")
      .then((r) => r.json())
      .then((d) => {
        setRegions(d.regions || []);
        setWarehouses(d.warehouses || []);
        setStaff(d.staff || []);
        if (d.warehouses?.length) {
          setKhoMa(d.warehouses.find((w: Warehouse) => w.K_Ma === 30)?.K_Ma || d.warehouses[0].K_Ma);
          setDestKhoMa(d.warehouses[0].K_Ma);
        }
        if (d.staff?.length) setStaffKhMa(d.staff[0].Kh_Ma);
      });
  }, []);

  useEffect(() => {
    const lkhParam = meta?.partnerType ? `?lkh=${meta.partnerType}&withDebt=0` : "?withDebt=0";
    fetch(`/api/partners${lkhParam}`)
      .then((r) => r.json())
      .then((d) => {
        const list = d.items || [];
        setPartners(list);
        if (list.length) setKhMa(list[0].Kh_Ma);
      });
  }, [lnxMa, meta?.partnerType]);

  useEffect(() => {
    const t = setTimeout(async () => {
      if (!prodQ.trim() && !dropdownOpen) return;
      const res = await fetch(`/api/products?pageSize=12&q=${encodeURIComponent(prodQ)}`);
      if (res.ok) {
        const d = await res.json();
        setProdResults(d.items || []);
      }
    }, 150);
    return () => clearTimeout(t);
  }, [prodQ, dropdownOpen]);

  const filteredPartners = partners.filter(
    (p) => !regionFilter || String(p.Kh_V_Ma) === regionFilter
  );

  function addLine(p: Product) {
    const price = meta?.defaultPriceTier === "import" ? Number(p.Sp_GiaNhap || 0) : Number(p.sp_GiaXuat || 0);
    let targetRow = -1;
    setLines((prev) => {
      const idx = prev.findIndex((i) => i.spMa === p.Sp_Ma);
      if (idx >= 0) {
        targetRow = idx;
        const next = [...prev];
        next[idx] = { ...next[idx], soLuong: next[idx].soLuong + 1 };
        return next;
      }
      targetRow = prev.length;
      return [...prev, { spMa: p.Sp_Ma, name: p.Sp_Ten, unit: p.Sp_DonVi, soLuong: 1, gia: price, chietKhau: 0, ghiChu: "" }];
    });
    setProdQ("");
    setDropdownOpen(false);
    setTimeout(() => {
      if (targetRow >= 0) {
        setSelectedIdx(targetRow);
        qtyRefs.current[targetRow]?.focus();
        qtyRefs.current[targetRow]?.select();
      }
    }, 30);
  }

  const subtotal = lines.reduce((s, l) => s + l.soLuong * l.gia, 0);
  const discountTotal = lines.reduce((s, l) => s + (l.soLuong * l.gia * l.chietKhau) / 100, 0);
  const afterCK = subtotal - discountTotal;
  const vatTotal = (afterCK * thue) / 100;
  const total = afterCK + vatTotal;

  function resetForm() {
    setLines([]);
    setSelectedIdx(-1);
    setGhiChu("");
    setThanhToan(0);
    setError("");
    setSavedCode("");
    setTimeout(() => prodSearchRef.current?.focus(), 30);
  }

  async function handleSave() {
    setError("");
    if (!khMa) return setError("Vui lòng chọn đối tác (F3)");
    if (lines.length === 0) return setError("Vui lòng thêm ít nhất 1 sản phẩm");
    if (lnxMa === 5 && khoMa === destKhoMa) return setError("Kho xuất và kho nhập phải khác nhau");

    setSaving(true);
    try {
      const res = await fetch("/api/vouchers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lnxMa,
          ngay: `${ngay}T${new Date().toTimeString().slice(0, 8)}`,
          khMa,
          staffKhMa,
          thue,
          thanhToan: lnxMa === 5 || lnxMa === 3 || lnxMa === 88 ? 0 : thanhToan,
          paymentMethod,
          ghiChu,
          destKhoMa: lnxMa === 5 ? destKhoMa : undefined,
          lines: lines.map((l) => ({
            spMa: l.spMa,
            soLuong: l.soLuong,
            gia: l.gia,
            chietKhau: l.chietKhau,
            vat: thue,
            khoMa,
            donVi: "0",
            ghiChu: l.ghiChu,
          })),
        }),
      });
      const d = await res.json();
      if (!res.ok) return setError(d.error || "Lỗi lưu chứng từ");
      setSavedCode(d.code);
      setLines([]);
    } catch {
      setError("Lỗi kết nối máy chủ");
    } finally {
      setSaving(false);
    }
  }

  useHotkeys({
    F3: () => partnerRef.current?.focus(),
    F4: () => regionRef.current?.focus(),
    F5: () => resetForm(),
    F7: () => router.push("/vouchers"),
    F8: () => { if (!saving) handleSave(); },
    F9: () => {
      if (selectedIdx >= 0) setLines((p) => p.filter((_, i) => i !== selectedIdx));
      else if (lines.length && confirm("Huỷ phiếu đang lập?")) resetForm();
    },
    F10: () => {
      if (savedCode) window.open(`/vouchers/${encodeURIComponent(savedCode)}/print`, "_blank");
      else alert("Hãy lưu phiếu (F8) trước khi in (F10).");
    },
    F12: () => router.push("/"),
    Escape: () => setDropdownOpen(false),
  });

  return (
    <MdiWindow
      title={meta?.label || "Lập chứng từ kho"}
      subtitle={`Phiếu ${meta?.prefix}_*`}
      hotkeyHint="F3: Đối tác · F4: Vùng · F5: Tạo mới · F8: Lưu · F9: Huỷ/Xoá · F10: In · F12: Thoát"
      footer={
        <>
          <div className="flex flex-wrap gap-1.5">
            <DesktopButton hotkey="F5" icon={<FilePlus2 className="w-3.5 h-3.5" />} onClick={resetForm}>Viết phiếu mới</DesktopButton>
            <DesktopButton hotkey="F7" icon={<Search className="w-3.5 h-3.5" />} onClick={() => router.push("/vouchers")}>Tìm phiếu</DesktopButton>
            <DesktopButton variant="primary" hotkey="F8" icon={<Save className="w-3.5 h-3.5" />} disabled={saving} onClick={handleSave}>
              {saving ? "Đang lưu..." : "Lưu phiếu"}
            </DesktopButton>
            <DesktopButton variant="danger" hotkey="F9" icon={<Ban className="w-3.5 h-3.5" />} onClick={() => {
              if (selectedIdx >= 0) setLines((p) => p.filter((_, i) => i !== selectedIdx));
              else resetForm();
            }}>Huỷ / Xoá</DesktopButton>
            <DesktopButton variant="success" hotkey="F10" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => {
              if (savedCode) window.open(`/vouchers/${encodeURIComponent(savedCode)}/print`, "_blank");
            }}>In phiếu</DesktopButton>
          </div>
          <DesktopButton hotkey="F12" icon={<LogOut className="w-3.5 h-3.5" />} onClick={() => router.push("/")}>Thoát</DesktopButton>
        </>
      }
    >
      {savedCode && (
        <div className="px-3 py-2 rounded-[4px] bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          Đã lưu chứng từ <strong className="font-mono">{savedCode}</strong> thành công! Nhấn <strong>F10</strong> để in.
        </div>
      )}
      {error && (
        <div className="px-3 py-2 rounded-[4px] bg-rose-50 border border-rose-300 text-rose-800 text-xs">{error}</div>
      )}

      <div className="tabas-panel p-3 grid grid-cols-1 md:grid-cols-12 gap-x-4 gap-y-2 items-center">
        <label className="md:col-span-2 tabas-label">Loại chứng từ:</label>
        <select value={lnxMa} onChange={(e) => setLnxMa(Number(e.target.value))} className="md:col-span-4 tabas-input font-semibold text-[#174a8c]">
          {[1, 2, 3, 4, 5, 6, 88, 99, 100, 101].map((c) => (
            <option key={c} value={c}>{VOUCHER_TYPES[c].prefix} — {VOUCHER_TYPES[c].label}</option>
          ))}
        </select>

        <label className="md:col-span-2 tabas-label md:text-right">Ngày lập:</label>
        <input type="date" value={ngay} onChange={(e) => setNgay(e.target.value)} className="md:col-span-2 tabas-input" />
        <div className="md:col-span-2 text-center font-mono text-[11px] bg-amber-50 border border-amber-300 rounded px-2 py-1 font-bold text-amber-900">
          {meta?.prefix}_MỚI
        </div>

        <label className="md:col-span-2 tabas-label">Vùng (F4) :</label>
        <select ref={regionRef} value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)} className="md:col-span-2 tabas-input">
          <option value="">-- Tất cả --</option>
          {regions.map((r) => <option key={r.V_Ma} value={r.V_Ma}>{r.V_Ten}</option>)}
        </select>

        <label className="md:col-span-2 tabas-label md:text-right">
          {meta?.partnerType === 1 ? "Nhà cung cấp (F3):" : "Đối tác (F3):"}
        </label>
        <select ref={partnerRef} value={khMa} onChange={(e) => setKhMa(Number(e.target.value))} className="md:col-span-6 tabas-input font-semibold">
          {filteredPartners.map((p) => <option key={p.Kh_Ma} value={p.Kh_Ma}>{p.Kh_Ten}</option>)}
        </select>

        <label className="md:col-span-2 tabas-label">{lnxMa === 5 ? "Kho xuất đi:" : "Kho hàng:"}</label>
        <select value={khoMa} onChange={(e) => setKhoMa(Number(e.target.value))} className="md:col-span-2 tabas-input">
          {warehouses.map((w) => <option key={w.K_Ma} value={w.K_Ma}>{w.K_Ten}</option>)}
        </select>

        {lnxMa === 5 ? (
          <>
            <label className="md:col-span-2 tabas-label md:text-right text-amber-800">Kho nhập đích:</label>
            <select value={destKhoMa} onChange={(e) => setDestKhoMa(Number(e.target.value))} className="md:col-span-2 tabas-input border-amber-400 bg-amber-50">
              {warehouses.map((w) => <option key={w.K_Ma} value={w.K_Ma}>{w.K_Ten}</option>)}
            </select>
          </>
        ) : (
          <>
            <label className="md:col-span-2 tabas-label md:text-right">Nhân viên QL:</label>
            <select value={staffKhMa} onChange={(e) => setStaffKhMa(Number(e.target.value))} className="md:col-span-2 tabas-input">
              {staff.map((s) => <option key={s.Kh_Ma} value={s.Kh_Ma}>{s.Kh_Ten}</option>)}
            </select>
          </>
        )}

        <label className="md:col-span-1 tabas-label md:text-right">Ghi chú:</label>
        <input value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} className="md:col-span-3 tabas-input" />
      </div>

      {/* Product Search Bar */}
      <div className="tabas-panel p-2 relative z-20 flex items-center gap-2">
        <span className="tabas-label text-[#174a8c]">Thêm hàng hoá:</span>
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            ref={prodSearchRef}
            autoFocus
            value={prodQ}
            onFocus={() => setDropdownOpen(true)}
            onChange={(e) => { setProdQ(e.target.value); setDropdownOpen(true); }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && prodResults.length > 0) {
                e.preventDefault();
                addLine(prodResults[0]);
              }
            }}
            placeholder="Gõ tên hàng / mã vạch rồi nhấn Enter..."
            className="tabas-input w-full pl-8"
          />
          {dropdownOpen && prodResults.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-[#5f85b4] rounded shadow-xl max-h-60 overflow-y-auto z-50">
              <table className="tabas-grid">
                <tbody>
                  {prodResults.map((p) => (
                    <tr key={p.Sp_Ma} onMouseDown={(e) => { e.preventDefault(); addLine(p); }} className="cursor-pointer">
                      <td className="w-16 font-mono text-slate-500">#{p.Sp_Ma}</td>
                      <td className="font-semibold">{p.Sp_Ten}</td>
                      <td className="w-20">{p.Sp_DonVi}</td>
                      <td className="w-28 text-right font-bold tabular-nums">
                        {formatVND(meta?.defaultPriceTier === "import" ? p.Sp_GiaNhap : p.sp_GiaXuat, "")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* grHangNhap Grid */}
      <div className="tabas-panel flex-1 min-h-[260px] overflow-auto">
        <table className="tabas-grid">
          <thead>
            <tr>
              <th className="w-12 text-center">STT (A)</th>
              <th className="text-left">Tên hàng hoá, dịch vụ (B)</th>
              <th className="w-20 text-center">ĐVT (C)</th>
              <th className="w-24 text-right">Số lượng (1)</th>
              <th className="w-28 text-right">Đơn giá (2)</th>
              <th className="w-16 text-right">CK (%)</th>
              <th className="w-24 text-right">Tiền CK</th>
              <th className="w-32 text-right">Thành tiền (3 = 1x2)</th>
              <th className="w-40 text-left">Ghi chú</th>
              <th className="w-10 text-center">Xoá</th>
            </tr>
          </thead>
          <tbody>
            {lines.length === 0 ? (
              <tr><td colSpan={10} className="py-12 text-center text-slate-400">Chưa có dòng hàng hoá nào.</td></tr>
            ) : (
              lines.map((l, idx) => {
                const raw = l.soLuong * l.gia;
                const ckAmt = (raw * l.chietKhau) / 100;
                return (
                  <tr key={l.spMa} onClick={() => setSelectedIdx(idx)} className={selectedIdx === idx ? "bg-[#dbeafe]!" : ""}>
                    <td className="text-center font-mono text-slate-500">{idx + 1}</td>
                    <td className="font-semibold">{l.name}</td>
                    <td className="text-center">{l.unit}</td>
                    <td className="p-0.5!">
                      <input
                        ref={(el) => { qtyRefs.current[idx] = el; }}
                        type="number"
                        step="any"
                        min={0.01}
                        value={l.soLuong}
                        onChange={(e) => setLines((p) => p.map((x, i) => i === idx ? { ...x, soLuong: Number(e.target.value) || 0 } : x))}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); prodSearchRef.current?.focus(); } }}
                        className="w-full px-1.5 py-1 text-right font-bold bg-amber-50/60 tabular-nums"
                      />
                    </td>
                    <td className="p-0.5!">
                      <input
                        type="number"
                        value={l.gia}
                        onChange={(e) => setLines((p) => p.map((x, i) => i === idx ? { ...x, gia: Number(e.target.value) || 0 } : x))}
                        className="w-full px-1.5 py-1 text-right tabular-nums"
                      />
                    </td>
                    <td className="p-0.5!">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={l.chietKhau}
                        onChange={(e) => setLines((p) => p.map((x, i) => i === idx ? { ...x, chietKhau: Number(e.target.value) || 0 } : x))}
                        className="w-full px-1.5 py-1 text-right tabular-nums"
                      />
                    </td>
                    <td className="text-right tabular-nums text-slate-600">{formatVND(ckAmt, "")}</td>
                    <td className="text-right font-bold tabular-nums text-[#174a8c]">{formatVND(raw - ckAmt, "")}</td>
                    <td className="p-0.5!">
                      <input
                        value={l.ghiChu}
                        onChange={(e) => setLines((p) => p.map((x, i) => i === idx ? { ...x, ghiChu: e.target.value } : x))}
                        className="w-full px-1.5 py-1"
                      />
                    </td>
                    <td className="text-center">
                      <button onClick={() => setLines(lines.filter((_, i) => i !== idx))} className="text-rose-600 hover:bg-rose-50 p-1 rounded">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Totals */}
      <div className="tabas-panel p-3 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="tabas-label">Thuế VAT (%):</span>
            <input type="number" value={thue} onChange={(e) => setThue(Number(e.target.value) || 0)} className="tabas-input w-16 text-right tabular-nums" />
          </div>
          {lnxMa !== 5 && lnxMa !== 3 && lnxMa !== 88 && (
            <>
              <div className="flex items-center gap-1.5">
                <span className="tabas-label">Thanh toán ngay:</span>
                <input type="number" value={thanhToan} onChange={(e) => setThanhToan(Number(e.target.value) || 0)} className="tabas-input w-32 text-right font-bold tabular-nums" />
              </div>
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(Number(e.target.value))} className="tabas-input">
                <option value={1}>Tiền mặt</option>
                <option value={2}>Chuyển khoản</option>
              </select>
            </>
          )}
        </div>
        <div className="flex items-center gap-4 text-right">
          <div>
            <span className="text-slate-500">Tiền hàng:</span>{" "}
            <strong className="tabular-nums">{formatVND(subtotal, "")}</strong>
          </div>
          <div>
            <span className="text-slate-500">Tổng cộng:</span>{" "}
            <strong className="text-base text-[#174a8c] tabular-nums">{formatVND(total)}</strong>
          </div>
        </div>
      </div>
    </MdiWindow>
  );
}

export default function NewVoucherPage() {
  return (
    <Suspense fallback={<div className="p-6 text-slate-700 font-semibold">Đang mở form chứng từ...</div>}>
      <DesktopNewVoucherForm />
    </Suspense>
  );
}
