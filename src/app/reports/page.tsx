"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, RefreshCw, Printer, LogOut } from "lucide-react";
import { MdiWindow } from "@/components/MdiWindow";
import { DesktopButton } from "@/components/DesktopButton";
import { useHotkeys } from "@/lib/useHotkeys";
import { exportToCsv, formatDateTime, formatNumber, formatVND } from "@/lib/format";
import { VOUCHER_TYPES } from "@/lib/constants";

type ReportTab = "ar" | "ap" | "sales" | "cashflow" | "vat";

interface DebtRow {
  Kh_Ma: number;
  Kh_Ten: string;
  RegionName: string;
  Kh_Tel: string;
  OpeningDebt: number;
  PeriodIncrease: number;
  PeriodPaid: number;
  ClosingDebt: number;
}
interface SalesData {
  byGroup: { GroupName: string; Qty: number; Revenue: number; EstCost: number; EstProfit: number }[];
  byCustomer: { Kh_Ma: number; Kh_Ten: string; RegionName: string; InvoiceCount: number; Revenue: number; Paid: number }[];
  register: { Nx_SoPhieu: string; Nx_Ngay: string; Nx_Lnx_Ma: number; Kh_Ten: string; Kh_MaSoThue: string; Subtotal: number; TaxRate: number; VatAmount: number; Total: number }[];
}
interface CashflowData {
  byCategory: { Tc_Ltc_Ma: number; CategoryName: string; VoucherCount: number; TotalAmount: number }[];
  byMethod: { Tc_HT_ma: number; MethodName: string; TotalIn: number; TotalOut: number }[];
}

function ReportsContent() {
  const router = useRouter();
  const params = useSearchParams();
  const initTab = (params.get("tab") || "ar") as ReportTab;
  const [tab, setTab] = useState<ReportTab>(["ar", "ap", "sales", "cashflow", "vat"].includes(initTab) ? initTab : "ar");
  const [from, setFrom] = useState("2026-01-01");
  const [to, setTo] = useState("2026-12-31");
  const [loading, setLoading] = useState(false);

  const [debts, setDebts] = useState<{ items: DebtRow[]; totals: { openingDebt: number; periodIncrease: number; periodPaid: number; closingDebt: number } } | null>(null);
  const [sales, setSales] = useState<SalesData | null>(null);
  const [cashflow, setCashflow] = useState<CashflowData | null>(null);

  useEffect(() => {
    const t = params.get("tab") as ReportTab;
    if (t && ["ar", "ap", "sales", "cashflow", "vat"].includes(t)) setTab(t);
  }, [params]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ from, to }).toString();
      if (tab === "ar" || tab === "ap") {
        const res = await fetch(`/api/reports/debts?type=${tab === "ar" ? 2 : 1}&${qs}`);
        if (res.ok) setDebts(await res.json());
      } else if (tab === "sales" || tab === "vat") {
        const res = await fetch(`/api/reports/sales?${qs}`);
        if (res.ok) setSales(await res.json());
      } else {
        const res = await fetch(`/api/reports/cashflow?${qs}`);
        if (res.ok) setCashflow(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [tab, from, to]);

  useEffect(() => { load(); }, [load]);

  function exportCurrent() {
    if ((tab === "ar" || tab === "ap") && debts) {
      exportToCsv(`cong_no_${tab}_${from}_${to}.csv`, ["Đối tác", "Khu vực", "ĐT", "Đầu kỳ", "Phát sinh", "Đã trả", "Cuối kỳ"], debts.items.map((r) => [r.Kh_Ten, r.RegionName || "", r.Kh_Tel || "", r.OpeningDebt, r.PeriodIncrease, r.PeriodPaid, r.ClosingDebt]));
    } else if (tab === "sales" && sales) {
      exportToCsv(`doanh_thu_${from}_${to}.csv`, ["Nhóm hàng", "SL bán", "Doanh thu", "Giá vốn", "Lãi gộp"], sales.byGroup.map((r) => [r.GroupName, r.Qty, r.Revenue, r.EstCost, r.EstProfit]));
    } else if (tab === "vat" && sales) {
      exportToCsv(`bang_ke_vat_${from}_${to}.csv`, ["Số phiếu", "Ngày", "Loại", "Đối tác", "MST", "Trước thuế", "Thuế%", "Tiền VAT", "Tổng"], sales.register.map((r) => [r.Nx_SoPhieu, formatDateTime(r.Nx_Ngay), VOUCHER_TYPES[r.Nx_Lnx_Ma]?.shortLabel || r.Nx_Lnx_Ma, r.Kh_Ten, r.Kh_MaSoThue || "", r.Subtotal, r.TaxRate, r.VatAmount, r.Total]));
    }
  }

  useHotkeys({
    F7: () => load(),
    F8: () => load(),
    F10: () => window.print(),
    F12: () => router.push("/"),
  });

  return (
    <MdiWindow
      title="Báo cáo tổng hợp & Phân tích công nợ"
      subtitle="FrmBCTongHop"
      hotkeyHint="F7/F8: Thực hiện · F10: In báo cáo · F12: Thoát"
      footer={
        <>
          <div className="flex flex-wrap gap-1.5">
            <DesktopButton variant="primary" hotkey="F7" icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />} onClick={load}>Thực hiện</DesktopButton>
            <DesktopButton variant="success" hotkey="F10" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => window.print()}>In báo cáo</DesktopButton>
            <DesktopButton icon={<Download className="w-3.5 h-3.5" />} onClick={exportCurrent}>Kết xuất Excel/CSV</DesktopButton>
          </div>
          <DesktopButton hotkey="F12" icon={<LogOut className="w-3.5 h-3.5" />} onClick={() => router.push("/")}>Thoát</DesktopButton>
        </>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#b9c8dc] pb-1">
        <div className="flex flex-wrap gap-1">
          {[
            { key: "ar", label: "Công nợ Khách hàng" },
            { key: "ap", label: "Công nợ NCC" },
            { key: "sales", label: "Lãi lỗ & Doanh thu" },
            { key: "cashflow", label: "Tổng hợp Thu - Chi" },
            { key: "vat", label: "Bảng kê Hoá đơn / VAT" },
          ].map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key as ReportTab)}
              className={`px-3 py-1 rounded-t-[4px] text-xs font-semibold border border-b-0 ${
                tab === t.key ? "bg-white border-[#8ba3c2] text-[#174a8c]" : "bg-[#e2eaf5] text-slate-600"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          <span className="tabas-label">Từ:</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="tabas-input" />
          <span className="tabas-label">đến:</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="tabas-input" />
        </div>
      </div>

      {(tab === "ar" || tab === "ap") && debts && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
            <div className="tabas-panel px-3 py-2 flex justify-between"><span>Nợ đầu kỳ:</span><strong className="tabular-nums">{formatVND(debts.totals.openingDebt)}</strong></div>
            <div className="tabas-panel px-3 py-2 flex justify-between"><span>Phát sinh tăng:</span><strong className="text-blue-700 tabular-nums">{formatVND(debts.totals.periodIncrease)}</strong></div>
            <div className="tabas-panel px-3 py-2 flex justify-between"><span>Đã thanh toán:</span><strong className="text-emerald-700 tabular-nums">{formatVND(debts.totals.periodPaid)}</strong></div>
            <div className="tabas-panel px-3 py-2 flex justify-between"><span>Nợ cuối kỳ:</span><strong className="text-rose-700 tabular-nums">{formatVND(debts.totals.closingDebt)}</strong></div>
          </div>
          <div className="tabas-panel flex-1 overflow-auto">
            <table className="tabas-grid">
              <thead>
                <tr><th className="text-left">Đối tác</th><th className="text-left w-36">Khu vực</th><th className="text-right w-32">Đầu kỳ</th><th className="text-right w-32">Phát sinh</th><th className="text-right w-32">Đã trả</th><th className="text-right w-32">Cuối kỳ</th></tr>
              </thead>
              <tbody>
                {debts.items.map((r) => (
                  <tr key={r.Kh_Ma}>
                    <td className="font-semibold">{r.Kh_Ten}</td>
                    <td>{r.RegionName}</td>
                    <td className="text-right tabular-nums">{formatVND(r.OpeningDebt, "")}</td>
                    <td className="text-right tabular-nums text-blue-700">{formatVND(r.PeriodIncrease, "")}</td>
                    <td className="text-right tabular-nums text-emerald-700">{formatVND(r.PeriodPaid, "")}</td>
                    <td className={`text-right tabular-nums font-bold ${r.ClosingDebt > 0 ? "text-rose-700" : "text-emerald-700"}`}>{formatVND(r.ClosingDebt, "")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === "sales" && sales && (
        <div className="tabas-panel flex-1 overflow-auto">
          <table className="tabas-grid">
            <thead>
              <tr><th className="text-left">Nhóm hàng</th><th className="text-right w-24">SL bán</th><th className="text-right w-36">Doanh thu</th><th className="text-right w-36">Giá vốn (Sp_GiaNhap)</th><th className="text-right w-36">Lãi gộp</th><th className="text-right w-20">Tỷ suất</th></tr>
            </thead>
            <tbody>
              {sales.byGroup.map((g, i) => (
                <tr key={i}>
                  <td className="font-semibold">{g.GroupName}</td>
                  <td className="text-right tabular-nums">{formatNumber(g.Qty)}</td>
                  <td className="text-right tabular-nums font-bold">{formatVND(g.Revenue, "")}</td>
                  <td className="text-right tabular-nums">{formatVND(g.EstCost, "")}</td>
                  <td className={`text-right tabular-nums font-bold ${g.EstProfit >= 0 ? "text-emerald-700" : "text-rose-700"}`}>{formatVND(g.EstProfit, "")}</td>
                  <td className="text-right tabular-nums">{g.Revenue > 0 ? ((g.EstProfit / g.Revenue) * 100).toFixed(1) : "0.0"}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "cashflow" && cashflow && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 flex-1 overflow-auto">
          <div className="tabas-panel overflow-auto">
            <table className="tabas-grid">
              <thead><tr><th className="w-16 text-center">Loại</th><th className="text-left">Nội dung Thu - Chi</th><th className="w-16 text-right">Phiếu</th><th className="w-32 text-right">Tổng tiền</th></tr></thead>
              <tbody>
                {cashflow.byCategory.map((c, idx) => (
                  <tr key={idx}>
                    <td className={`text-center font-bold ${c.Tc_Ltc_Ma === 1 ? "text-emerald-700" : "text-rose-700"}`}>{c.Tc_Ltc_Ma === 1 ? "Thu" : "Chi"}</td>
                    <td>{c.CategoryName}</td>
                    <td className="text-right tabular-nums">{c.VoucherCount}</td>
                    <td className="text-right font-bold tabular-nums">{formatVND(c.TotalAmount, "")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="tabas-panel overflow-auto">
            <table className="tabas-grid">
              <thead><tr><th className="text-left">Hình thức thanh toán</th><th className="text-right">Tổng Thu</th><th className="text-right">Tổng Chi</th><th className="text-right">Chênh lệch</th></tr></thead>
              <tbody>
                {cashflow.byMethod.map((m) => (
                  <tr key={m.Tc_HT_ma}>
                    <td className="font-semibold">{m.MethodName}</td>
                    <td className="text-right tabular-nums text-emerald-700 font-bold">{formatVND(m.TotalIn, "")}</td>
                    <td className="text-right tabular-nums text-rose-700 font-bold">{formatVND(m.TotalOut, "")}</td>
                    <td className="text-right tabular-nums font-bold">{formatVND(m.TotalIn - m.TotalOut, "")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "vat" && sales && (
        <div className="tabas-panel flex-1 overflow-auto">
          <table className="tabas-grid">
            <thead>
              <tr><th className="text-left w-28">Số phiếu</th><th className="text-left w-36">Ngày</th><th className="text-left">Đối tác</th><th className="text-left w-28">MST</th><th className="text-right w-28">Trước thuế</th><th className="text-right w-16">Thuế%</th><th className="text-right w-24">VAT</th><th className="text-right w-28">Tổng tiền</th></tr>
            </thead>
            <tbody>
              {sales.register.map((r) => (
                <tr key={r.Nx_SoPhieu}>
                  <td className="font-mono font-bold">{r.Nx_SoPhieu}</td>
                  <td className="font-mono text-[11px]">{formatDateTime(r.Nx_Ngay)}</td>
                  <td>{r.Kh_Ten}</td>
                  <td className="font-mono text-[11px]">{r.Kh_MaSoThue}</td>
                  <td className="text-right tabular-nums">{formatVND(r.Subtotal, "")}</td>
                  <td className="text-right tabular-nums">{r.TaxRate}%</td>
                  <td className="text-right tabular-nums">{formatVND(r.VatAmount, "")}</td>
                  <td className="text-right tabular-nums font-bold">{formatVND(r.Total, "")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </MdiWindow>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-slate-700 font-semibold">Đang mở báo cáo...</div>}>
      <ReportsContent />
    </Suspense>
  );
}
