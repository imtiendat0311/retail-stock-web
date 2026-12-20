"use client";

import React, { useEffect, useState, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  FilePlus2,
  Search,
  Save,
  Ban,
  Printer,
  LogOut,
  Barcode,
  Trash2,
  UserPlus,
  X,
  CheckCircle2,
} from "lucide-react";
import { MdiWindow } from "@/components/MdiWindow";
import { DesktopButton } from "@/components/DesktopButton";
import { useHotkeys } from "@/lib/useHotkeys";
import { VOUCHER_TYPES } from "@/lib/constants";
import { formatNumber, formatVND, toInputDate } from "@/lib/format";

interface Product {
  Sp_Ma: number;
  Sp_Msp: string;
  Sp_Ten: string;
  Sp_DonVi: string;
  Sp_GiaNhap: number;
  sp_GiaXuat: number;
  sp_GiaXuat1: number;
  sp_GiaXuat2: number;
  StockQty: number;
}
interface Partner {
  Kh_Ma: number;
  Kh_Ten: string;
  Kh_V_Ma: number;
  Kh_DiaChi: string;
  Kh_Tel: string;
  Kh_MaSoThue: string;
  DebtBalance: number;
}
interface Region { V_Ma: number; V_Ten: string; }
interface Warehouse { K_Ma: number; K_Ten: string; }
interface Staff { Kh_Ma: number; Kh_Ten: string; }

interface GridLine {
  spMa: number;
  spMsp: string;
  name: string;
  unit: string;
  khoMa: number;
  soLuong: number;
  gia: number;
  chietKhau: number;
  ghiChu: string;
}

type PriceTier = "wholesale" | "retail" | "tier2" | "import";

const SALE_MODES = [
  { code: 101, label: "Xuất hàng bán hàng ngày (XHN)" },
  { code: 4, label: "Xuất hàng bán buôn (XBA)" },
  { code: 99, label: "Xuất hàng bán lẻ (XBL)" },
  { code: 100, label: "Xuất hàng bán cho Siêu thị (XST)" },
  { code: 88, label: "Lập báo giá sản phẩm (BG)" },
];

function DesktopSalesForm() {
  const router = useRouter();
  const params = useSearchParams();
  const initialType = Number(params.get("type") || 101);

  const [lnxMa, setLnxMa] = useState(VOUCHER_TYPES[initialType] ? initialType : 101);
  const [ngay, setNgay] = useState(toInputDate(new Date()));
  const [priceTier, setPriceTier] = useState<PriceTier>("wholesale");

  const [regions, setRegions] = useState<Region[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [customers, setCustomers] = useState<Partner[]>([]);

  const [regionFilter, setRegionFilter] = useState<string>("");
  const [khMa, setKhMa] = useState<number>(100);
  const [staffKhMa, setStaffKhMa] = useState<number>(4);
  const [khoMa, setKhoMa] = useState<number>(30);
  const [khLeTen, setKhLeTen] = useState("");
  const [ghiChu, setGhiChu] = useState("");

  const [lines, setLines] = useState<GridLine[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number>(-1);

  const [prodQuery, setProdQuery] = useState("");
  const [prodResults, setProdResults] = useState<Product[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const [thue, setThue] = useState(0);
  const [autoPayFull, setAutoPayFull] = useState(true);
  const [thanhToan, setThanhToan] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState(1);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [lastSaved, setLastSaved] = useState<{ code: string; total: number; cashCode: string | null } | null>(null);

  // Quick add customer dialog (matches CmdLuuKH in FrmXuatBan)
  const [addCustOpen, setAddCustOpen] = useState(false);
  const [newCust, setNewCust] = useState({ Kh_Ten: "", Kh_Tel: "", Kh_DiaChi: "", Kh_MaSoThue: "", Kh_V_Ma: 1 });

  // Focus refs for TABAS hotkeys
  const regionRef = useRef<HTMLSelectElement>(null);
  const customerRef = useRef<HTMLSelectElement>(null);
  const prodSearchRef = useRef<HTMLInputElement>(null);
  const qtyRefs = useRef<Record<number, HTMLInputElement | null>>({});

  // Sync mode when Menu C links navigate with ?type=
  useEffect(() => {
    const t = Number(params.get("type") || 0);
    if (t && VOUCHER_TYPES[t] && [4, 88, 99, 100, 101].includes(t)) {
      setLnxMa(t);
    }
  }, [params]);

  async function loadCustomers() {
    const res = await fetch("/api/partners?lkh=2");
    if (res.ok) {
      const d = await res.json();
      setCustomers(d.items || []);
      if (d.items?.length && !d.items.some((c: Partner) => c.Kh_Ma === khMa)) {
        setKhMa(d.items[0].Kh_Ma);
      }
    }
  }

  useEffect(() => {
    fetch("/api/lookups")
      .then((r) => r.json())
      .then((d) => {
        setRegions(d.regions || []);
        setWarehouses(d.warehouses || []);
        setStaffList(d.staff || []);
        if (d.warehouses?.length) {
          setKhoMa(d.warehouses.find((w: Warehouse) => w.K_Ma === 30)?.K_Ma || d.warehouses[0].K_Ma);
        }
        if (d.staff?.length) {
          setStaffKhMa(d.staff.find((s: Staff) => s.Kh_Ma === 4)?.Kh_Ma || d.staff[0].Kh_Ma);
        }
        if (d.regions?.length) {
          setNewCust((c) => ({ ...c, Kh_V_Ma: d.regions[0].V_Ma }));
        }
      });
    loadCustomers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(async () => {
      if (!prodQuery.trim() && !dropdownOpen) return;
      const res = await fetch(`/api/products?pageSize=15&q=${encodeURIComponent(prodQuery)}`);
      if (res.ok) {
        const d = await res.json();
        setProdResults(d.items || []);
      }
    }, 150);
    return () => clearTimeout(t);
  }, [prodQuery, dropdownOpen]);

  const filteredCustomers = customers.filter(
    (c) => !regionFilter || String(c.Kh_V_Ma) === regionFilter
  );
  const selectedCust = customers.find((c) => c.Kh_Ma === khMa);
  const oldDebt = Number(selectedCust?.DebtBalance || 0);

  function getPrice(p: Product, tier: PriceTier): number {
    if (tier === "import") return Number(p.Sp_GiaNhap || 0);
    if (tier === "retail") return Number(p.sp_GiaXuat1 || p.sp_GiaXuat || 0);
    if (tier === "tier2") return Number(p.sp_GiaXuat2 || p.sp_GiaXuat || 0);
    return Number(p.sp_GiaXuat || 0);
  }

  function addProduct(p: Product) {
    const price = getPrice(p, priceTier);
    let targetRow = -1;
    setLines((prev) => {
      const idx = prev.findIndex((x) => x.spMa === p.Sp_Ma && x.khoMa === khoMa);
      if (idx >= 0) {
        targetRow = idx;
        const next = [...prev];
        next[idx] = { ...next[idx], soLuong: next[idx].soLuong + 1 };
        return next;
      }
      targetRow = prev.length;
      return [
        ...prev,
        {
          spMa: p.Sp_Ma,
          spMsp: p.Sp_Msp,
          name: p.Sp_Ten,
          unit: p.Sp_DonVi,
          khoMa,
          soLuong: 1,
          gia: price,
          chietKhau: 0,
          ghiChu: "",
        },
      ];
    });
    setProdQuery("");
    setDropdownOpen(false);
    setTimeout(() => {
      if (targetRow >= 0) {
        setSelectedIdx(targetRow);
        qtyRefs.current[targetRow]?.focus();
        qtyRefs.current[targetRow]?.select();
      }
    }, 30);
  }

  function updateLine(idx: number, patch: Partial<GridLine>) {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  }

  function removeLine(idx: number) {
    setLines((prev) => prev.filter((_, i) => i !== idx));
    setSelectedIdx(-1);
  }

  const subtotal = lines.reduce((s, l) => s + l.soLuong * l.gia, 0);
  const discountTotal = lines.reduce((s, l) => s + (l.soLuong * l.gia * l.chietKhau) / 100, 0);
  const afterCK = subtotal - discountTotal;
  const vatTotal = (afterCK * thue) / 100;
  const grandTotal = afterCK + vatTotal;
  const effectivePaid = lnxMa === 88 ? 0 : autoPayFull ? grandTotal : thanhToan;
  const newDebt = oldDebt + grandTotal - effectivePaid;

  function resetForm() {
    setLines([]);
    setSelectedIdx(-1);
    setGhiChu("");
    setKhLeTen("");
    setThanhToan(0);
    setThue(0);
    setError("");
    setLastSaved(null);
    setTimeout(() => prodSearchRef.current?.focus(), 30);
  }

  async function saveInvoice() {
    setError("");
    if (lines.length === 0) {
      setError("Chưa có mặt hàng nào trong lưới grHangNhap!");
      prodSearchRef.current?.focus();
      return;
    }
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
          khLeTen,
          thue,
          thanhToan: effectivePaid,
          paymentMethod,
          noCu: oldDebt,
          ghiChu,
          lines: lines.map((l) => ({
            spMa: l.spMa,
            soLuong: l.soLuong,
            gia: l.gia,
            chietKhau: l.chietKhau,
            vat: thue,
            khoMa: l.khoMa,
            donVi: "0",
            ghiChu: l.ghiChu,
          })),
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Không thể lưu hoá đơn");
        return;
      }
      setLastSaved(d);
      setLines([]);
      setSelectedIdx(-1);
      setGhiChu("");
      setThanhToan(0);
    } catch {
      setError("Lỗi kết nối máy chủ SQL Server");
    } finally {
      setSaving(false);
    }
  }

  async function saveNewCustomer(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/partners", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...newCust, Kh_Lkh_Ma: 2 }),
    });
    const d = await res.json();
    if (!res.ok) return alert(d.error || "Lỗi thêm khách hàng");
    setAddCustOpen(false);
    setNewCust({ Kh_Ten: "", Kh_Tel: "", Kh_DiaChi: "", Kh_MaSoThue: "", Kh_V_Ma: regions[0]?.V_Ma || 1 });
    await loadCustomers();
    setKhMa(d.id);
  }

  function printCurrent() {
    if (lastSaved?.code) {
      window.open(`/vouchers/${encodeURIComponent(lastSaved.code)}/print`, "_blank");
    } else {
      alert("Hãy lưu hoá đơn (F8) trước khi in (F10).");
    }
  }

  // Exact TABAS Desktop Hotkeys
  useHotkeys({
    F3: () => {
      if (document.activeElement === customerRef.current) {
        prodSearchRef.current?.focus();
      } else {
        customerRef.current?.focus();
      }
    },
    F4: () => regionRef.current?.focus(),
    F5: () => resetForm(),
    F7: () => router.push("/vouchers"),
    F8: () => {
      if (!addCustOpen && !saving) saveInvoice();
    },
    F9: () => {
      if (selectedIdx >= 0 && selectedIdx < lines.length) {
        removeLine(selectedIdx);
      } else if (lines.length > 0 && confirm("Huỷ toàn bộ hoá đơn đang lập (F9)?")) {
        resetForm();
      }
    },
    F10: () => printCurrent(),
    F12: () => {
      if (addCustOpen) setAddCustOpen(false);
      else router.push("/");
    },
    Escape: () => {
      if (addCustOpen) setAddCustOpen(false);
      setDropdownOpen(false);
    },
  });

  const meta = VOUCHER_TYPES[lnxMa];

  return (
    <MdiWindow
      title={meta?.label || "Xuất hàng bán"}
      subtitle={`Phiếu ${meta?.prefix}_*`}
      hotkeyHint="F3: Khách hàng · F4: Vùng · F5: Tạo mới · F8: Lưu · F9: Huỷ/Xoá · F10: In · F12: Thoát"
      footer={
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <DesktopButton hotkey="F5" icon={<FilePlus2 className="w-3.5 h-3.5" />} onClick={resetForm}>
              Tạo hoá đơn
            </DesktopButton>
            <DesktopButton hotkey="F7" icon={<Search className="w-3.5 h-3.5" />} onClick={() => router.push("/vouchers")}>
              Tìm kiếm
            </DesktopButton>
            <DesktopButton
              variant="primary"
              hotkey="F8"
              icon={<Save className="w-3.5 h-3.5" />}
              disabled={saving}
              onClick={saveInvoice}
            >
              {saving ? "Đang lưu..." : "Lưu hoá đơn"}
            </DesktopButton>
            <DesktopButton
              variant="danger"
              hotkey="F9"
              icon={<Ban className="w-3.5 h-3.5" />}
              onClick={() => {
                if (selectedIdx >= 0) removeLine(selectedIdx);
                else if (lines.length && confirm("Huỷ hoá đơn đang lập?")) resetForm();
              }}
            >
              Huỷ / Xoá dòng
            </DesktopButton>
            <DesktopButton
              variant="success"
              hotkey="F10"
              icon={<Printer className="w-3.5 h-3.5" />}
              onClick={printCurrent}
            >
              In hoá đơn
            </DesktopButton>
            {lastSaved && (
              <Link
                href={`/labels?voucher=${encodeURIComponent(lastSaved.code)}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] bg-indigo-600 hover:bg-indigo-700 text-white text-[12px] font-semibold border border-indigo-800 shadow-sm"
              >
                <Barcode className="w-3.5 h-3.5" /> In 3 Tem
              </Link>
            )}
          </div>
          <DesktopButton hotkey="F12" icon={<LogOut className="w-3.5 h-3.5" />} onClick={() => router.push("/")}>
            Thoát
          </DesktopButton>
        </>
      }
    >
      {/* Status Banner */}
      {lastSaved && (
        <div className="px-3 py-2 rounded-[4px] bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Đã ghi sổ hoá đơn <strong className="font-mono">{lastSaved.code}</strong> ({formatVND(lastSaved.total)})
            {lastSaved.cashCode && <> · Phiếu thu: <strong className="font-mono">{lastSaved.cashCode}</strong></>}
          </span>
          <span className="text-[11px] text-emerald-700">Nhấn <strong>F10</strong> để in hoá đơn hoặc <strong>F5</strong> để lập phiếu mới.</span>
        </div>
      )}
      {error && (
        <div className="px-3 py-2 rounded-[4px] bg-rose-50 border border-rose-300 text-rose-800 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Top 2-Column Desktop Header Panel (Exact FrmXuatBan structure) */}
      <div className="tabas-panel p-3 grid grid-cols-1 lg:grid-cols-12 gap-x-5 gap-y-2">
        {/* Left: Customer Info */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 gap-x-2 gap-y-1.5 items-center">
          <label className="sm:col-span-3 tabas-label">Vùng (F4) :</label>
          <div className="sm:col-span-4">
            <select
              ref={regionRef}
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="tabas-input w-full"
            >
              <option value="">-- Tất cả vùng --</option>
              {regions.map((r) => (
                <option key={r.V_Ma} value={r.V_Ma}>{r.V_Ten}</option>
              ))}
            </select>
          </div>
          <label className="sm:col-span-2 tabas-label sm:text-right">Mã số thuế:</label>
          <input
            readOnly
            value={selectedCust?.Kh_MaSoThue || ""}
            className="sm:col-span-3 tabas-input bg-slate-50 font-mono"
          />

          <label className="sm:col-span-3 tabas-label">Tên khách hàng (F3) :</label>
          <div className="sm:col-span-9 flex gap-1.5">
            <select
              ref={customerRef}
              value={khMa}
              onChange={(e) => setKhMa(Number(e.target.value))}
              className="tabas-input flex-1 font-semibold"
            >
              {filteredCustomers.map((c) => (
                <option key={c.Kh_Ma} value={c.Kh_Ma}>
                  {c.Kh_Ten} {c.Kh_Tel ? `(${c.Kh_Tel})` : ""}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setAddCustOpen(true)}
              className="px-2 py-1 rounded-[3px] bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-800 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
              title="Thêm nhanh khách hàng mới"
            >
              <UserPlus className="w-3.5 h-3.5" /> Thêm KH
            </button>
          </div>

          <label className="sm:col-span-3 tabas-label">Địa chỉ :</label>
          <input
            readOnly
            value={selectedCust?.Kh_DiaChi || ""}
            className="sm:col-span-5 tabas-input bg-slate-50"
          />
          <label className="sm:col-span-1 tabas-label sm:text-right">ĐT:</label>
          <input
            readOnly
            value={selectedCust?.Kh_Tel || ""}
            className="sm:col-span-3 tabas-input bg-slate-50 font-mono"
          />

          <label className="sm:col-span-3 tabas-label">Nhân viên QL (F3) :</label>
          <select
            value={staffKhMa}
            onChange={(e) => setStaffKhMa(Number(e.target.value))}
            className="sm:col-span-4 tabas-input"
          >
            {staffList.map((s) => (
              <option key={s.Kh_Ma} value={s.Kh_Ma}>{s.Kh_Ten}</option>
            ))}
          </select>
          <input
            value={khLeTen}
            onChange={(e) => setKhLeTen(e.target.value)}
            placeholder="Tên khách lẻ (nếu có)..."
            className="sm:col-span-5 tabas-input"
          />
        </div>

        {/* Right: Invoice Metadata */}
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-12 gap-x-2 gap-y-1.5 items-center border-t lg:border-t-0 lg:border-l border-[#d5dfec] pt-2 lg:pt-0 lg:pl-4">
          <label className="sm:col-span-4 tabas-label">Loại hoá đơn:</label>
          <select
            value={lnxMa}
            onChange={(e) => setLnxMa(Number(e.target.value))}
            className="sm:col-span-8 tabas-input font-semibold text-[#174a8c]"
          >
            {SALE_MODES.map((m) => (
              <option key={m.code} value={m.code}>{m.label}</option>
            ))}
          </select>

          <label className="sm:col-span-4 tabas-label">Ngày lập:</label>
          <input
            type="date"
            value={ngay}
            onChange={(e) => setNgay(e.target.value)}
            className="sm:col-span-4 tabas-input"
          />
          <div className="sm:col-span-4 text-[11px] font-mono bg-amber-50 border border-amber-300 rounded-[3px] px-2 py-1 text-center text-amber-900 font-bold">
            Số HĐ: {meta?.prefix}_MỚI
          </div>

          <label className="sm:col-span-4 tabas-label">Xuất từ kho:</label>
          <select
            value={khoMa}
            onChange={(e) => setKhoMa(Number(e.target.value))}
            className="sm:col-span-3 tabas-input"
          >
            {warehouses.map((w) => (
              <option key={w.K_Ma} value={w.K_Ma}>{w.K_Ten}</option>
            ))}
          </select>
          <select
            value={priceTier}
            onChange={(e) => setPriceTier(e.target.value as PriceTier)}
            className="sm:col-span-5 tabas-input"
            title="Bảng giá mặc định khi thêm hàng"
          >
            <option value="wholesale">Giá xuất 1 (Buôn)</option>
            <option value="retail">Giá lẻ (sp_GiaXuat1)</option>
            <option value="tier2">Giá 2 (sp_GiaXuat2)</option>
            <option value="import">Giá nhập</option>
          </select>

          <label className="sm:col-span-4 tabas-label">Ghi chú :</label>
          <input
            value={ghiChu}
            onChange={(e) => setGhiChu(e.target.value)}
            placeholder="Ghi chú hoá đơn..."
            className="sm:col-span-8 tabas-input"
          />
        </div>
      </div>

      {/* Quick Product / Barcode Lookup Bar (Enter adds instantly like TrueOleDBGrid dropdown) */}
      <div className="tabas-panel p-2 relative z-20 flex flex-wrap items-center gap-2">
        <span className="tabas-label text-[#174a8c]">Chọn hàng hoá / Quét mã vạch:</span>
        <div className="relative flex-1 min-w-[260px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            ref={prodSearchRef}
            autoFocus
            value={prodQuery}
            onFocus={() => setDropdownOpen(true)}
            onChange={(e) => {
              setProdQuery(e.target.value);
              setDropdownOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && prodResults.length > 0) {
                e.preventDefault();
                addProduct(prodResults[0]);
              }
            }}
            placeholder="Gõ tên sản phẩm hoặc mã vạch rồi nhấn Enter để thêm vào bảng..."
            className="tabas-input w-full pl-8 font-medium"
          />

          {dropdownOpen && prodResults.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-[#5f85b4] rounded-[4px] shadow-xl max-h-64 overflow-y-auto z-50">
              <table className="tabas-grid">
                <thead>
                  <tr>
                    <th className="text-left w-20">Mã SP</th>
                    <th className="text-left">Tên hàng hoá</th>
                    <th className="text-left w-20">ĐVT</th>
                    <th className="text-right w-28">Đơn giá</th>
                    <th className="text-right w-20">Tồn</th>
                  </tr>
                </thead>
                <tbody>
                  {prodResults.map((p) => (
                    <tr
                      key={p.Sp_Ma}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        addProduct(p);
                      }}
                      className="cursor-pointer"
                    >
                      <td className="font-mono text-slate-500">#{p.Sp_Ma}</td>
                      <td className="font-semibold text-slate-900">{p.Sp_Ten}</td>
                      <td>{p.Sp_DonVi}</td>
                      <td className="text-right font-bold text-emerald-700 tabular-nums">
                        {formatVND(getPrice(p, priceTier), "")}
                      </td>
                      <td className="text-right tabular-nums">{formatNumber(p.StockQty)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <span className="text-[11px] text-slate-500">
          {lines.length} dòng hàng · Nhấn <kbd className="px-1 bg-slate-200 rounded font-mono">Enter</kbd> ở ô SL để quay lại tìm hàng
        </span>
      </div>

      {/* Main Desktop Spreadsheet Grid — EXACT grHangNhap Columns from FrmXuatBan */}
      <div className="tabas-panel flex-1 min-h-[260px] overflow-auto">
        <table className="tabas-grid">
          <thead>
            <tr>
              <th className="w-12 text-center">STT (A)</th>
              <th className="text-left min-w-[260px]">Tên hàng hoá, dịch vụ (B)</th>
              <th className="w-24 text-left">Kho</th>
              <th className="w-20 text-center">Đơn vị tính (C)</th>
              <th className="w-24 text-right">Số lượng (1)</th>
              <th className="w-28 text-right">Đơn giá (2)</th>
              <th className="w-32 text-right">Thành tiền (3 = 1x2)</th>
              <th className="w-16 text-right">%CK</th>
              <th className="w-24 text-right">Tiền CK</th>
              <th className="min-w-[140px] text-left">Ghi chú</th>
              <th className="w-10 text-center">Xoá</th>
            </tr>
          </thead>
          <tbody>
            {lines.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-12 text-center text-slate-400">
                  Bảng hàng hoá đang trống. Quét mã vạch hoặc gõ tên hàng ở thanh phía trên để thêm dòng.
                </td>
              </tr>
            ) : (
              lines.map((ln, idx) => {
                const raw = ln.soLuong * ln.gia;
                const ckAmt = (raw * ln.chietKhau) / 100;
                const lineTotal = raw - ckAmt;
                const isSel = idx === selectedIdx;
                return (
                  <tr
                    key={`${ln.spMa}-${idx}`}
                    onClick={() => setSelectedIdx(idx)}
                    className={isSel ? "bg-[#dbeafe]!" : ""}
                  >
                    <td className="text-center font-mono text-slate-500">{idx + 1}</td>
                    <td className="font-semibold text-slate-900">
                      {ln.name}
                      {ln.spMsp && <span className="ml-1.5 text-[10px] font-mono text-slate-400">[{ln.spMsp}]</span>}
                    </td>
                    <td>
                      <select
                        value={ln.khoMa}
                        onChange={(e) => updateLine(idx, { khoMa: Number(e.target.value) })}
                        className="w-full bg-transparent text-[12px] focus:outline-none"
                      >
                        {warehouses.map((w) => (
                          <option key={w.K_Ma} value={w.K_Ma}>{w.K_Ten}</option>
                        ))}
                      </select>
                    </td>
                    <td className="text-center">{ln.unit}</td>
                    <td className="p-0.5!">
                      <input
                        ref={(el) => { qtyRefs.current[idx] = el; }}
                        type="number"
                        step="any"
                        min={0.01}
                        value={ln.soLuong}
                        onChange={(e) => updateLine(idx, { soLuong: Math.max(0.01, Number(e.target.value) || 0) })}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            prodSearchRef.current?.focus();
                          }
                        }}
                        className="w-full px-1.5 py-1 text-right font-bold tabular-nums bg-amber-50/60 border border-transparent focus:border-[#1f5ca8] focus:bg-white rounded-[2px] focus:outline-none"
                      />
                    </td>
                    <td className="p-0.5!">
                      <input
                        type="number"
                        value={ln.gia}
                        onChange={(e) => updateLine(idx, { gia: Number(e.target.value) || 0 })}
                        className="w-full px-1.5 py-1 text-right tabular-nums bg-transparent border border-transparent focus:border-[#1f5ca8] focus:bg-white rounded-[2px] focus:outline-none"
                      />
                    </td>
                    <td className="text-right font-bold tabular-nums text-[#174a8c]">
                      {formatVND(lineTotal, "")}
                    </td>
                    <td className="p-0.5!">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={ln.chietKhau}
                        onChange={(e) => updateLine(idx, { chietKhau: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
                        className="w-full px-1.5 py-1 text-right tabular-nums bg-transparent border border-transparent focus:border-[#1f5ca8] focus:bg-white rounded-[2px] focus:outline-none"
                      />
                    </td>
                    <td className="text-right tabular-nums text-slate-600">
                      {formatVND(ckAmt, "")}
                    </td>
                    <td className="p-0.5!">
                      <input
                        value={ln.ghiChu}
                        onChange={(e) => updateLine(idx, { ghiChu: e.target.value })}
                        className="w-full px-1.5 py-1 bg-transparent border border-transparent focus:border-[#1f5ca8] focus:bg-white rounded-[2px] focus:outline-none"
                      />
                    </td>
                    <td className="text-center">
                      <button
                        type="button"
                        onClick={() => removeLine(idx)}
                        className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                        title="Xoá dòng (F9)"
                      >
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

      {/* Bottom Desktop Totals Summary Panel (Exact FrmXuatBan footer math) */}
      <div className="tabas-panel p-3 grid grid-cols-1 md:grid-cols-12 gap-4 items-center text-[12px]">
        <div className="md:col-span-6 space-y-1.5">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-1.5 font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={autoPayFull}
                onChange={(e) => setAutoPayFull(e.target.checked)}
              />
              Thanh toán đủ hoá đơn
            </label>
            <div className="flex items-center gap-1.5">
              <span className="tabas-label">Hình thức:</span>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(Number(e.target.value))}
                className="tabas-input"
              >
                <option value={1}>Tiền mặt</option>
                <option value={2}>Chuyển khoản</option>
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="tabas-label">Thuế VAT (%):</span>
              <input
                type="number"
                min={0}
                max={100}
                value={thue}
                onChange={(e) => setThue(Number(e.target.value) || 0)}
                className="tabas-input w-16 text-right tabular-nums"
              />
            </div>
          </div>

          <div className="text-[11px] text-slate-500">
            Công nợ cũ (Pro_CongNoHD):{" "}
            <strong className={oldDebt > 0 ? "text-rose-600" : "text-slate-800"}>{formatVND(oldDebt)}</strong>
            {" · "}
            Nợ mới sau hoá đơn:{" "}
            <strong className={newDebt > 0 ? "text-rose-600" : "text-emerald-700"}>{formatVND(newDebt)}</strong>
          </div>
        </div>

        <div className="md:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-2 text-right">
          <div className="bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5">
            <div className="text-[10px] text-slate-500 uppercase">Cộng tiền hàng</div>
            <div className="font-bold tabular-nums text-slate-800">{formatVND(subtotal, "")}</div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5">
            <div className="text-[10px] text-slate-500 uppercase">Chiết khấu / VAT</div>
            <div className="font-bold tabular-nums text-slate-700">
              -{formatVND(discountTotal, "")} / +{formatVND(vatTotal, "")}
            </div>
          </div>
          <div className="bg-[#eef6ff] border border-[#8ab3e0] rounded px-2.5 py-1.5">
            <div className="text-[10px] text-[#174a8c] font-bold uppercase">Tổng thanh toán</div>
            <div className="font-black text-[15px] tabular-nums text-[#174a8c]">
              {formatVND(grandTotal)}
            </div>
          </div>
          <div className="bg-emerald-50 border border-emerald-300 rounded px-2 py-1">
            <div className="text-[10px] text-emerald-800 font-bold uppercase">Khách trả</div>
            {autoPayFull ? (
              <div className="font-black text-[15px] tabular-nums text-emerald-700">
                {formatVND(effectivePaid)}
              </div>
            ) : (
              <input
                type="number"
                value={thanhToan}
                onChange={(e) => setThanhToan(Number(e.target.value) || 0)}
                className="w-full text-right font-black text-[14px] text-emerald-800 bg-white border border-emerald-400 rounded px-1 tabular-nums"
              />
            )}
          </div>
        </div>
      </div>

      {/* Inline Add Customer Modal (CmdLuuKH) */}
      {addCustOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={saveNewCustomer} className="bg-white border-2 border-[#1f5ca8] rounded-md shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-4 py-2 bg-[#1f5ca8] text-white flex items-center justify-between font-bold text-sm">
              <span>Thêm nhanh khách hàng</span>
              <button type="button" onClick={() => setAddCustOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 space-y-2.5 text-xs">
              <div>
                <label className="tabas-label block mb-1">Tên khách hàng *</label>
                <input required autoFocus value={newCust.Kh_Ten} onChange={(e) => setNewCust({ ...newCust, Kh_Ten: e.target.value })} className="tabas-input w-full" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="tabas-label block mb-1">Vùng quản lý</label>
                  <select value={newCust.Kh_V_Ma} onChange={(e) => setNewCust({ ...newCust, Kh_V_Ma: Number(e.target.value) })} className="tabas-input w-full">
                    {regions.map((r) => <option key={r.V_Ma} value={r.V_Ma}>{r.V_Ten}</option>)}
                  </select>
                </div>
                <div>
                  <label className="tabas-label block mb-1">Điện thoại</label>
                  <input value={newCust.Kh_Tel} onChange={(e) => setNewCust({ ...newCust, Kh_Tel: e.target.value })} className="tabas-input w-full" />
                </div>
              </div>
              <div>
                <label className="tabas-label block mb-1">Địa chỉ</label>
                <input value={newCust.Kh_DiaChi} onChange={(e) => setNewCust({ ...newCust, Kh_DiaChi: e.target.value })} className="tabas-input w-full" />
              </div>
              <div>
                <label className="tabas-label block mb-1">Mã số thuế</label>
                <input value={newCust.Kh_MaSoThue} onChange={(e) => setNewCust({ ...newCust, Kh_MaSoThue: e.target.value })} className="tabas-input w-full" />
              </div>
            </div>
            <div className="px-4 py-2 bg-[#e8edf5] border-t flex justify-end gap-2">
              <DesktopButton onClick={() => setAddCustOpen(false)}>Thoát</DesktopButton>
              <DesktopButton type="submit" variant="primary">Lưu KH</DesktopButton>
            </div>
          </form>
        </div>
      )}
    </MdiWindow>
  );
}

export default function PosPage() {
  return (
    <Suspense fallback={<div className="p-6 text-slate-700 font-semibold">Đang mở form bán hàng...</div>}>
      <DesktopSalesForm />
    </Suspense>
  );
}
