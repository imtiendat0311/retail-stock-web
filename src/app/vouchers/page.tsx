"use client";

import React, { useEffect, useState, useCallback, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { MdiWindow } from "@/components/MdiWindow";
import { useHotkeys } from "@/lib/useHotkeys";
import { VOUCHER_TYPES } from "@/lib/constants";
import { formatDate, formatDateTime, formatNumber, formatVND } from "@/lib/format";

interface LineRow {
  Nxct_Ma: number;
  Nx_SoPhieu: string;
  Nx_Ngay: string;
  Nx_Lnx_Ma: number;
  Sp_Msp: string;
  Sp_Ten: string;
  Nxct_SoLuong: number;
  Nxct_Gia: number;
  Nxct_ThanhTien: number;
  Nx_ThanhToan: number;
  Kh_Ten: string;
  Kh_DiaChi: string;
  Kh_Tel: string;
  Kh_Fax: string;
}

interface VoucherDetail {
  header: {
    Nx_SoPhieu: string;
    Nx_Ngay: string;
    Nx_Lnx_Ma: number;
    Kh_Ten: string;
    Kh_DiaChi?: string;
    StaffName?: string;
    Nx_TongSauThue: number;
    Nx_ThanhToan: number;
  };
  lines: {
    Nxct_Ma: number;
    Sp_Ten: string;
    Sp_DonVi: string;
    WarehouseName: string;
    Nxct_SoLuong: number;
    Nxct_Gia: number;
    Nxct_ChietKhau: number;
    Nxct_TienSauVat: number;
  }[];
}

function FrmTimKiemNhapXuatContent() {
  const router = useRouter();
  const params = useSearchParams();
  const initLnx = params.get("lnx") || "";

  // Exact checkbox-controlled filters from FrmTimKiemNhapXuat (Screenshot 3)
  const [chkAll, setChkAll] = useState(!initLnx);
  const [chkType, setChkType] = useState(Boolean(initLnx));
  const [lnx, setLnx] = useState(initLnx || "4");
  const [chkDate, setChkDate] = useState(false);
  const [from, setFrom] = useState("2026-12-01");
  const [to, setTo] = useState("2026-12-20");
  const [chkCode, setChkCode] = useState(false);
  const [code, setCode] = useState("");
  const [chkCustomer, setChkCustomer] = useState(false);
  const [customer, setCustomer] = useState("");
  const [chkProduct, setChkProduct] = useState(false);
  const [productName, setProductName] = useState("");
  const [productCode, setProductCode] = useState("");

  const [page, setPage] = useState(1);
  const [items, setItems] = useState<LineRow[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<VoucherDetail | null>(null);

  const custRef = useRef<HTMLInputElement>(null);

  const selectedRow = items.find((r) => r.Nxct_Ma === selectedId);
  const selectedVoucherCode = selectedRow?.Nx_SoPhieu || "";

  const runSearch = useCallback(async (targetPage = page) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(targetPage),
        pageSize: "100",
        all: chkAll ? "1" : "0",
      });
      if (!chkAll) {
        if (chkType && lnx) qs.set("lnx", lnx);
        if (chkDate) {
          if (from) qs.set("from", from);
          if (to) qs.set("to", to);
        }
        if (chkCode && code.trim()) qs.set("code", code.trim());
        if (chkCustomer && customer.trim()) qs.set("customer", customer.trim());
        if (chkProduct) {
          if (productName.trim()) qs.set("productName", productName.trim());
          if (productCode.trim()) qs.set("productCode", productCode.trim());
        }
      }
      const res = await fetch(`/api/vouchers/lines?${qs.toString()}`);
      if (res.ok) {
        const d = await res.json();
        const list: LineRow[] = d.items || [];
        setItems(list);
        setTotal(d.total || 0);
        setTotalPages(d.totalPages || 1);
        setSelectedId(list[0]?.Nxct_Ma ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, [chkAll, chkType, lnx, chkDate, from, to, chkCode, code, chkCustomer, customer, chkProduct, productName, productCode, page]);

  useEffect(() => {
    runSearch(page);
  }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  async function openDetail(vCode: string) {
    if (!vCode) return;
    const res = await fetch(`/api/vouchers/${encodeURIComponent(vCode)}`);
    if (res.ok) setDetail(await res.json());
  }

  async function handleDelete(vCode: string) {
    if (!vCode || !confirm(`Xoá chứng từ ${vCode} và phiếu thu/chi liên kết?`)) return;
    const res = await fetch(`/api/vouchers/${encodeURIComponent(vCode)}`, { method: "DELETE" });
    if (res.ok) {
      setDetail(null);
      runSearch(page);
    }
  }

  // Exact FrmTimKiemNhapXuat hotkeys
  useHotkeys({
    F3: () => { setChkCustomer(true); setChkAll(false); setTimeout(() => custRef.current?.focus(), 20); },
    F5: () => router.push("/vouchers/new?type=1"),
    F6: () => { if (selectedVoucherCode) window.open(`/vouchers/${encodeURIComponent(selectedVoucherCode)}/print`, "_blank"); },
    F7: () => { setPage(1); runSearch(1); },
    F8: () => { if (selectedVoucherCode) openDetail(selectedVoucherCode); },
    F9: () => { if (selectedVoucherCode) handleDelete(selectedVoucherCode); },
    F12: () => { if (detail) setDetail(null); else router.push("/"); },
    Escape: () => setDetail(null),
  });

  return (
    <MdiWindow
      title="TÌM KIẾM HOÁ ĐƠN NHẬP XUẤT"
      footer={
        <>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => selectedVoucherCode && openDetail(selectedVoucherCode)}
              disabled={!selectedVoucherCode}
              className="tabas-win-btn min-w-[110px]"
            >
              Chọn (F8)
            </button>
            <button
              type="button"
              onClick={() => selectedVoucherCode && window.open(`/vouchers/${encodeURIComponent(selectedVoucherCode)}/print`, "_blank")}
              disabled={!selectedVoucherCode}
              className="tabas-win-btn min-w-[110px]"
            >
              In phiếu (F6)
            </button>
          </div>

          <div className="flex items-center gap-3 text-[13px]">
            <span className="text-[#c00000] font-bold">
              {chkAll ? "Tìm tất cả hoá đơn có" : "Kết quả tìm kiếm có"}{" "}
              <span className="mx-1 tabular-nums">{formatNumber(total, 0).replace(/\./g, " ")}</span>{" "}
              dòng được tìm thấy
              {loading && " (đang tải...)"}
            </span>
            {totalPages > 1 && (
              <span className="flex items-center gap-1 text-[11px]">
                <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-1.5 py-0.5 border border-slate-400 bg-white disabled:opacity-40">&lt;</button>
                <span className="font-mono">{page}/{totalPages}</span>
                <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-1.5 py-0.5 border border-slate-400 bg-white disabled:opacity-40">&gt;</button>
              </span>
            )}
          </div>

          <button type="button" onClick={() => router.push("/")} className="tabas-win-btn min-w-[110px]">
            Thoát (F12)
          </button>
        </>
      }
    >
      {/* 4-Row Checkbox Filter Panel (Exact 1-to-1 layout from Screenshot 3) */}
      <form
        onSubmit={(e) => { e.preventDefault(); setPage(1); runSearch(1); }}
        className="px-4 py-2 space-y-2 text-[12px] shrink-0"
      >
        {/* Row 1 */}
        <div className="grid grid-cols-12 items-center gap-2">
          <label className="col-span-3 md:col-span-2 flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={chkType} onChange={(e) => { setChkType(e.target.checked); if (e.target.checked) setChkAll(false); }} />
            <span className={chkType ? "text-slate-900 font-medium" : "text-slate-500"}>Loại hoá đơn</span>
          </label>
          <select
            value={lnx}
            disabled={!chkType || chkAll}
            onChange={(e) => setLnx(e.target.value)}
            className="col-span-5 md:col-span-4 tabas-input"
          >
            <option value="4">Xuất hàng bán</option>
            <option value="101">Xuất hàng bán hàng ngày</option>
            <option value="99">Xuất bán lẻ</option>
            <option value="100">Xuất bán siêu thị</option>
            <option value="1">Nhập hàng từ nhà cung cấp</option>
            <option value="2">Nhập hàng trả lại</option>
            <option value="3">Nhập hàng tồn đầu kỳ</option>
            <option value="5">Xuất nội bộ</option>
            <option value="7">Nhập nội bộ</option>
            <option value="6">Xuất trả lại NCC</option>
            <option value="88">Phiếu báo giá</option>
          </select>
          <label className="col-span-4 md:col-span-6 flex items-center gap-3 pl-4 cursor-pointer">
            <span className="text-[#c00000] font-bold">Tìm tất cả hoá đơn</span>
            <input type="checkbox" checked={chkAll} onChange={(e) => setChkAll(e.target.checked)} className="w-4 h-4 accent-[#1f5ca8]" />
          </label>
        </div>

        {/* Row 2 */}
        <div className="grid grid-cols-12 items-center gap-2">
          <label className="col-span-3 md:col-span-2 flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={chkDate} onChange={(e) => { setChkDate(e.target.checked); if (e.target.checked) setChkAll(false); }} />
            <span className={chkDate ? "text-slate-900 font-medium" : "text-slate-500"}>Lập từ ngày:</span>
          </label>
          <input
            type="date"
            value={from}
            disabled={!chkDate || chkAll}
            onChange={(e) => setFrom(e.target.value)}
            className="col-span-4 md:col-span-2 tabas-input"
          />
          <span className="col-span-1 text-center font-semibold">Đến ngày:</span>
          <input
            type="date"
            value={to}
            disabled={!chkDate || chkAll}
            onChange={(e) => setTo(e.target.value)}
            className="col-span-4 md:col-span-2 tabas-input"
          />
        </div>

        {/* Row 3 */}
        <div className="grid grid-cols-12 items-center gap-2">
          <label className="col-span-3 md:col-span-2 flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={chkCode} onChange={(e) => { setChkCode(e.target.checked); if (e.target.checked) setChkAll(false); }} />
            <span className={chkCode ? "text-slate-900 font-medium" : "text-slate-500"}>Mã hoá đơn</span>
          </label>
          <input
            value={code}
            onFocus={() => { setChkCode(true); setChkAll(false); }}
            onChange={(e) => setCode(e.target.value)}
            className="col-span-3 md:col-span-3 tabas-input font-mono"
          />
          <label className="col-span-3 md:col-span-2 flex items-center gap-2 pl-4 cursor-pointer">
            <input type="checkbox" checked={chkCustomer} onChange={(e) => { setChkCustomer(e.target.checked); if (e.target.checked) setChkAll(false); }} />
            <span className={chkCustomer ? "text-slate-900 font-medium" : "text-slate-500"}>Tên khách hàng</span>
          </label>
          <input
            ref={custRef}
            value={customer}
            onFocus={() => { setChkCustomer(true); setChkAll(false); }}
            onChange={(e) => setCustomer(e.target.value)}
            className="col-span-3 md:col-span-5 tabas-input"
          />
        </div>

        {/* Row 4 */}
        <div className="grid grid-cols-12 items-center gap-2">
          <label className="col-span-3 md:col-span-2 flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={chkProduct} onChange={(e) => { setChkProduct(e.target.checked); if (e.target.checked) setChkAll(false); }} />
            <span className={chkProduct ? "text-slate-900 font-medium" : "text-slate-500"}>Tên sản phẩm [Mã SP]</span>
          </label>
          <input
            value={productName}
            placeholder="Tên sản phẩm..."
            onFocus={() => { setChkProduct(true); setChkAll(false); }}
            onChange={(e) => setProductName(e.target.value)}
            className="col-span-4 md:col-span-3 tabas-input"
          />
          <input
            value={productCode}
            placeholder="Mã SP..."
            onFocus={() => { setChkProduct(true); setChkAll(false); }}
            onChange={(e) => setProductCode(e.target.value)}
            className="col-span-2 md:col-span-2 tabas-input font-mono ml-0 md:ml-4"
          />
          <div className="col-span-3 md:col-span-5 flex justify-end">
            <button type="submit" className="tabas-win-btn w-full max-w-[240px] py-2 font-bold">
              Tìm kiếm (F7)
            </button>
          </div>
        </div>
      </form>

      {/* Split-Pane TrueOleDBGrid (Exact 1-to-1 match to Screenshot 3) */}
      <div className="flex-1 min-h-0 border border-[#7c8799] bg-white overflow-auto">
        <table className="tabas-grid">
          <thead>
            <tr className="tabas-split-banner">
              <th colSpan={12}>Danh sách hoá đơn đã lập</th>
            </tr>
            <tr className="tabas-split-sub">
              <th colSpan={8}>Thông tin hoá đơn</th>
              <th colSpan={4} className="tabas-split-divider">Thông tin khách hàng</th>
            </tr>
            <tr>
              <th className="w-[88px] text-left">Số hoá đơn</th>
              <th className="w-[88px] text-center">Ngày lập</th>
              <th className="w-[70px] text-left">Mã SP</th>
              <th className="min-w-[210px] text-left">Tên hàng</th>
              <th className="w-[68px] text-right">Số lượng</th>
              <th className="w-[82px] text-right">Đơn giá</th>
              <th className="w-[92px] text-right">Tổng tiền</th>
              <th className="w-[92px] text-right">Thanh toán</th>
              <th className="tabas-split-divider min-w-[160px] text-left">Tên KH</th>
              <th className="min-w-[180px] text-left">Địa chỉ</th>
              <th className="w-[105px] text-left">Điện thoại</th>
              <th className="w-[80px] text-left">Fax</th>
            </tr>
          </thead>
          <tbody>
            {items.map((r) => {
              const isSel = r.Nxct_Ma === selectedId;
              return (
                <tr
                  key={r.Nxct_Ma}
                  onClick={() => setSelectedId(r.Nxct_Ma)}
                  onDoubleClick={() => openDetail(r.Nx_SoPhieu)}
                  className={`cursor-pointer ${isSel ? "selected-row" : ""}`}
                >
                  <td className="font-mono">{r.Nx_SoPhieu}</td>
                  <td className="text-center font-mono">{formatDate(r.Nx_Ngay)}</td>
                  <td className="font-mono">{r.Sp_Msp}</td>
                  <td className="max-w-[260px] truncate">{r.Sp_Ten}</td>
                  <td className="text-right tabular-nums">{formatNumber(r.Nxct_SoLuong)}</td>
                  <td className="text-right tabular-nums">{Math.round(r.Nxct_Gia)}</td>
                  <td className="text-right tabular-nums">{Math.round(r.Nxct_ThanhTien)}</td>
                  <td className="text-right tabular-nums">{Math.round(r.Nx_ThanhToan)}</td>
                  <td className="tabas-split-divider max-w-[190px] truncate">{r.Kh_Ten}</td>
                  <td className="max-w-[220px] truncate">{r.Kh_DiaChi}</td>
                  <td className="font-mono">{r.Kh_Tel}</td>
                  <td className="font-mono">{r.Kh_Fax}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Voucher Detail Popup (Chọn F8) */}
      {detail && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-[#f2f3f5] border-2 border-[#1f5ca8] shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-3 py-1.5 bg-[#1f5ca8] text-white flex items-center justify-between text-xs font-bold">
              <span>Chi tiết hoá đơn: {detail.header.Nx_SoPhieu} — {VOUCHER_TYPES[detail.header.Nx_Lnx_Ma]?.label}</span>
              <button onClick={() => setDetail(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="p-3 overflow-y-auto space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-2 bg-white border border-[#c6ccd6] p-2">
                <div><strong>Khách hàng / NCC:</strong> {detail.header.Kh_Ten}</div>
                <div><strong>Ngày lập:</strong> {formatDateTime(detail.header.Nx_Ngay)}</div>
                <div><strong>Địa chỉ:</strong> {detail.header.Kh_DiaChi || "—"}</div>
                <div><strong>NV quản lý:</strong> {detail.header.StaffName || "—"}</div>
              </div>
              <table className="tabas-grid">
                <thead>
                  <tr>
                    <th className="w-10 text-center">STT</th>
                    <th className="text-left">Tên hàng hoá</th>
                    <th className="text-left w-24">Kho</th>
                    <th className="text-center w-16">ĐVT</th>
                    <th className="text-right w-20">SL</th>
                    <th className="text-right w-24">Đơn giá</th>
                    <th className="text-right w-14">CK%</th>
                    <th className="text-right w-28">Thành tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.lines.map((ln, idx) => (
                    <tr key={ln.Nxct_Ma}>
                      <td className="text-center">{idx + 1}</td>
                      <td>{ln.Sp_Ten}</td>
                      <td>{ln.WarehouseName}</td>
                      <td className="text-center">{ln.Sp_DonVi}</td>
                      <td className="text-right tabular-nums">{formatNumber(ln.Nxct_SoLuong)}</td>
                      <td className="text-right tabular-nums">{formatVND(ln.Nxct_Gia, "")}</td>
                      <td className="text-right tabular-nums">{ln.Nxct_ChietKhau || 0}%</td>
                      <td className="text-right font-bold tabular-nums">{formatVND(ln.Nxct_TienSauVat, "")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex justify-end gap-6 pt-1 font-semibold">
                <span>Tổng tiền: <strong className="text-[#162259]">{formatVND(detail.header.Nx_TongSauThue)}</strong></span>
                <span>Thanh toán: <strong className="text-emerald-700">{formatVND(detail.header.Nx_ThanhToan)}</strong></span>
              </div>
            </div>
            <div className="px-3 py-1.5 bg-[#e9ebee] border-t border-[#bcc2cc] flex justify-between">
              <button onClick={() => handleDelete(detail.header.Nx_SoPhieu)} className="tabas-win-btn text-rose-700">Xoá phiếu (F9)</button>
              <div className="flex gap-2">
                <button onClick={() => router.push(`/labels?voucher=${encodeURIComponent(detail.header.Nx_SoPhieu)}`)} className="tabas-win-btn">In 3 Tem</button>
                <button onClick={() => window.open(`/vouchers/${encodeURIComponent(detail.header.Nx_SoPhieu)}/print`, "_blank")} className="tabas-win-btn">In phiếu (F6)</button>
                <button onClick={() => setDetail(null)} className="tabas-win-btn">Thoát (F12)</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </MdiWindow>
  );
}

export default function VouchersPage() {
  return (
    <Suspense fallback={<div className="p-4 text-xs">Đang mở...</div>}>
      <FrmTimKiemNhapXuatContent />
    </Suspense>
  );
}
