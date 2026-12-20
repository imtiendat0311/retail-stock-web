"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Printer } from "lucide-react";
import { VOUCHER_TYPES } from "@/lib/constants";
import { formatDateTime, formatNumber, formatVND } from "@/lib/format";

interface PrintData {
  header: {
    Nx_SoPhieu: string;
    Nx_Ngay: string;
    Nx_Lnx_Ma: number;
    Kh_Ten: string;
    Kh_DiaChi: string;
    Kh_Tel: string;
    StaffName: string;
    Nx_TongTien: number;
    Nx_TongChietKhau: number;
    Nx_Thue: number;
    Nx_TienThue: number;
    Nx_TongSauThue: number;
    Nx_ThanhToan: number;
    Nx_NoCu: number;
    Nx_NoMoi: number;
    Nx_GhiChu: string;
  };
  lines: {
    Nxct_Ma: number;
    Sp_Ten: string;
    Sp_DonVi: string;
    Nxct_SoLuong: number;
    Nxct_Gia: number;
    Nxct_ChietKhau: number;
    Nxct_TienSauVat: number;
  }[];
}

export default function PrintVoucherPage() {
  const params = useParams();
  const code = String(params.code || "");
  const [data, setData] = useState<PrintData | null>(null);
  const [mode, setMode] = useState<"a4" | "k80">("a4");

  useEffect(() => {
    if (!code) return;
    fetch(`/api/vouchers/${encodeURIComponent(code)}`)
      .then((r) => r.json())
      .then(setData);
  }, [code]);

  if (!data?.header) {
    return <div className="p-8 text-center text-slate-500">Đang tải hóa đơn...</div>;
  }
  const h = data.header;
  const meta = VOUCHER_TYPES[h.Nx_Lnx_Ma];

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white py-6 px-4">
      <div className="no-print max-w-3xl mx-auto mb-4 flex items-center justify-between">
        <div className="flex gap-2">
          <button
            onClick={() => setMode("a4")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              mode === "a4" ? "bg-slate-900 text-white" : "bg-white border"
            }`}
          >
            Khổ A4 / A5
          </button>
          <button
            onClick={() => setMode("k80")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              mode === "k80" ? "bg-slate-900 text-white" : "bg-white border"
            }`}
          >
            Khổ bill 80mm
          </button>
        </div>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold shadow"
        >
          <Printer className="w-4 h-4" /> In ngay
        </button>
      </div>

      <div
        className={`mx-auto bg-white text-black shadow-lg print:shadow-none ${
          mode === "k80" ? "w-[80mm] p-3 text-[11px]" : "max-w-3xl p-8 text-sm"
        }`}
      >
        <div className="text-center border-b border-black pb-3 mb-3">
          <div className="font-black text-base uppercase">Cửa hàng Hải Trang</div>
          <div className="text-xs">31 Nguyễn Thiệp - Đồng Xuân - Hoàn Kiếm - Hà Nội</div>
          <div className="font-bold text-base uppercase mt-3">
            {meta?.label || "Hóa đơn"}
          </div>
          <div className="text-xs">
            Số: <strong className="font-mono">{h.Nx_SoPhieu}</strong> · {formatDateTime(h.Nx_Ngay)}
          </div>
        </div>

        <div className="mb-3 space-y-0.5 text-xs">
          <div>
            <strong>Khách hàng / NCC:</strong> {h.Kh_Ten}
          </div>
          {h.Kh_DiaChi && (
            <div>
              <strong>Địa chỉ:</strong> {h.Kh_DiaChi}
            </div>
          )}
          {h.Kh_Tel && (
            <div>
              <strong>ĐT:</strong> {h.Kh_Tel}
            </div>
          )}
          {h.StaffName && (
            <div>
              <strong>NV phụ trách:</strong> {h.StaffName}
            </div>
          )}
        </div>

        <table className="w-full border-collapse text-xs mb-3">
          <thead>
            <tr className="border-y border-black">
              <th className="py-1.5 text-left">STT</th>
              <th className="py-1.5 text-left">Tên hàng</th>
              <th className="py-1.5 text-right">SL</th>
              <th className="py-1.5 text-right">Giá</th>
              {mode === "a4" && <th className="py-1.5 text-right">CK</th>}
              <th className="py-1.5 text-right">T.Tiền</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-300">
            {data.lines.map((ln, idx) => (
              <tr key={ln.Nxct_Ma}>
                <td className="py-1.5">{idx + 1}</td>
                <td className="py-1.5">
                  {ln.Sp_Ten} <span className="text-[10px]">({ln.Sp_DonVi})</span>
                </td>
                <td className="py-1.5 text-right tabular-nums">{formatNumber(ln.Nxct_SoLuong)}</td>
                <td className="py-1.5 text-right tabular-nums">{formatVND(ln.Nxct_Gia, "")}</td>
                {mode === "a4" && (
                  <td className="py-1.5 text-right tabular-nums">{ln.Nxct_ChietKhau || 0}%</td>
                )}
                <td className="py-1.5 text-right font-semibold tabular-nums">
                  {formatVND(ln.Nxct_TienSauVat, "")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="border-t border-black pt-2 space-y-1 text-xs">
          <div className="flex justify-between">
            <span>Cộng tiền hàng:</span>
            <span className="tabular-nums">{formatVND(h.Nx_TongTien)}</span>
          </div>
          {h.Nx_TongChietKhau > 0 && (
            <div className="flex justify-between">
              <span>Chiết khấu:</span>
              <span className="tabular-nums">-{formatVND(h.Nx_TongChietKhau)}</span>
            </div>
          )}
          {h.Nx_TienThue > 0 && (
            <div className="flex justify-between">
              <span>Thuế VAT ({h.Nx_Thue}%):</span>
              <span className="tabular-nums">{formatVND(h.Nx_TienThue)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-sm pt-1 border-t border-dashed border-black">
            <span>Tổng thanh toán:</span>
            <span className="tabular-nums">{formatVND(h.Nx_TongSauThue)}</span>
          </div>
          <div className="flex justify-between">
            <span>Đã thanh toán:</span>
            <span className="tabular-nums">{formatVND(h.Nx_ThanhToan)}</span>
          </div>
          {h.Nx_NoCu !== 0 && (
            <div className="flex justify-between">
              <span>Nợ cũ:</span>
              <span className="tabular-nums">{formatVND(h.Nx_NoCu)}</span>
            </div>
          )}
          {h.Nx_NoMoi !== 0 && (
            <div className="flex justify-between font-semibold">
              <span>Còn nợ:</span>
              <span className="tabular-nums">{formatVND(h.Nx_NoMoi)}</span>
            </div>
          )}
        </div>

        {h.Nx_GhiChu && (
          <div className="mt-2 text-xs italic">Ghi chú: {h.Nx_GhiChu}</div>
        )}

        {mode === "a4" && (
          <div className="grid grid-cols-3 text-center text-xs mt-8 pt-2">
            <div>
              <strong>Người mua hàng</strong>
              <div className="h-14" />
              <div>(Ký, ghi rõ họ tên)</div>
            </div>
            <div>
              <strong>Thủ kho</strong>
              <div className="h-14" />
              <div>(Ký, ghi rõ họ tên)</div>
            </div>
            <div>
              <strong>Người lập phiếu</strong>
              <div className="h-14" />
              <div>(Ký, ghi rõ họ tên)</div>
            </div>
          </div>
        )}

        <div className="text-center text-[11px] mt-6 italic">
          Xin cảm ơn quý khách!
        </div>
      </div>
    </div>
  );
}
