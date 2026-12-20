"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { HelpCircle, X } from "lucide-react";

interface UserInfo {
  id: number;
  uid: string;
  name: string;
  canEdit: boolean;
}

interface MenuEntry {
  label?: string;
  href?: string;
  action?: () => void;
  hotkey?: string;
  separator?: boolean;
}

interface TopMenu {
  accel: string;
  title: string;
  items: MenuEntry[];
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [user, setUser] = useState<UserInfo | null>(null);
  const [dbOnline, setDbOnline] = useState<boolean | null>(null);
  const [dateStr, setDateStr] = useState("");
  const [timeStr, setTimeStr] = useState("");
  const menuBarRef = useRef<HTMLDivElement>(null);

  const isBareRoute =
    pathname === "/login" || pathname === "/db-config" || pathname.endsWith("/print");

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setDateStr(`${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()}`);
      setTimeStr(
        now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true })
      );
    };
    updateClock();
    const id = setInterval(updateClock, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (isBareRoute) return;
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => setDbOnline(Boolean(d.ok)))
      .catch(() => setDbOnline(false));

    fetch("/api/auth/session")
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((d) => setUser(d.user ?? null))
      .catch(() => setUser(null));
  }, [isBareRoute, pathname]);

  async function handleLogout() {
    await fetch("/api/auth/session", { method: "DELETE" });
    setUser(null);
    router.push("/login");
  }

  // Exact 6 menus matching the desktop layout (A..F, single row)
  const MENUS: TopMenu[] = [
    {
      accel: "a",
      title: "A - Hệ thống",
      items: [
        { label: "1 - Tắt chương trình / Đăng xuất", action: handleLogout, hotkey: "Alt+F4" },
        { label: "2 - Đăng nhập lại", href: "/login" },
        { label: "3 - Màn hình chính", href: "/" },
        { separator: true },
        { label: "4 - Cấu hình kết nối CSDL (SQL Server)", href: "/db-config" },
        { label: "5 - In 3 Tem mã vạch", href: "/labels" },
        { separator: true },
        { label: "5 - Đổi mật khẩu", href: "/settings" },
        { label: "6 - Phân quyền sử dụng chương trình", href: "/settings" },
        { label: "7 - Kết xuất dữ liệu (Excel / CSV)", href: "/reports" },
        { separator: true },
        { label: "8 - Bảng phím tắt (F1)", action: () => setHelpOpen(true), hotkey: "F1" },
      ],
    },
    {
      accel: "b",
      title: "B - Quản lý danh mục",
      items: [
        { label: "1 - Khu vực quản lý", href: "/products?tab=regions" },
        { label: "2 - Nhà cung cấp", href: "/partners?tab=1" },
        { label: "3 - Khách hàng", href: "/partners?tab=2" },
        { label: "4 - Nhân viên quản lý", href: "/partners?tab=3" },
        { separator: true },
        { label: "5 - Kho hàng", href: "/products?tab=warehouses" },
        { label: "6 - Nhóm ngành hàng", href: "/products?tab=groups" },
        { label: "7 - Tên Sản phẩm - Hàng hoá", href: "/products" },
        { separator: true },
        { label: "9 - Nội dung phiếu thu chi", href: "/products?tab=cashcats" },
        { label: "10 - Lập báo giá cho khách", href: "/pos?type=88" },
      ],
    },
    {
      accel: "c",
      title: "C - Quản lý chứng từ",
      items: [
        { label: "1 - Xuất hàng bán buôn", href: "/pos?type=4" },
        { label: "2 - Xuất hàng bán lẻ", href: "/pos?type=99" },
        { label: "2 - Xuất hàng bán hàng ngày", href: "/pos?type=101" },
        { label: "3 - Xuất hàng bán cho Siêu thị", href: "/pos?type=100" },
        { separator: true },
        { label: "4 - Nhập hàng từ khách hàng", href: "/vouchers/new?type=2" },
        { label: "5 - Nhập hàng từ nhà cung cấp", href: "/vouchers/new?type=1" },
        { label: "6 - Xuất trả nhà cung cấp", href: "/vouchers/new?type=6" },
        { label: "7 - Xuất / Nhập nội bộ", href: "/vouchers/new?type=5" },
        { separator: true },
        { label: "8 - Viết phiếu thu", href: "/cashbook?new=1" },
        { label: "9 - Viết phiếu chi", href: "/cashbook?new=2" },
        { separator: true },
        { label: "9 - Nhập hàng tồn ban đầu", href: "/vouchers/new?type=3" },
        { label: "10 - Nhập số nợ ban đầu", href: "/cashbook?tab=opening" },
      ],
    },
    {
      accel: "d",
      title: "D - Báo cáo tổng hợp",
      items: [
        { label: "1 - Bán hàng và thu tiền trong ngày", href: "/reports?tab=sales" },
        { label: "2 - Tổng hợp thu chi các quỹ", href: "/reports?tab=cashflow" },
        { label: "4 - Chi tiết thu chi trong ngày", href: "/cashbook" },
        { separator: true },
        { label: "7 - Hàng tồn kho theo kho", href: "/inventory" },
        { label: "8 - Hàng tồn kho theo nhóm", href: "/inventory" },
        { label: "9 - Hàng tồn so với định mức", href: "/inventory?lowStock=1" },
        { label: "12 - Bảng kê xuất nhập tồn trong tháng", href: "/inventory" },
      ],
    },
    {
      accel: "e",
      title: "E - Báo cáo phân tích",
      items: [
        { label: "5 - Tổng hợp công nợ khách hàng", href: "/reports?tab=ar" },
        { label: "6 - Tổng hợp công nợ với nhà cung cấp", href: "/reports?tab=ap" },
        { separator: true },
        { label: "9 - Bảng kê hoá đơn xuất bán / VAT", href: "/reports?tab=vat" },
        { label: "10 - Bảng kê hoá đơn nhập hàng", href: "/vouchers?lnx=1" },
        { separator: true },
        { label: "11 - Lãi lỗ theo nhóm hàng", href: "/reports?tab=sales" },
      ],
    },
    {
      accel: "f",
      title: "F - Tìm kiếm",
      items: [
        { label: "1 - Tìm phiếu thu chi", href: "/cashbook" },
        { label: "2 - Tìm hoá đơn bán hàng / nhập xuất", href: "/vouchers" },
        { separator: true },
        { label: "3 - In 3 Tem mã vạch (Hải Trang)", href: "/labels" },
      ],
    },
  ];

  useEffect(() => {
    if (isBareRoute) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "F1") {
        e.preventDefault();
        setHelpOpen((v) => !v);
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const k = e.key.toLowerCase();
        if (["a", "b", "c", "d", "e", "f"].includes(k)) {
          e.preventDefault();
          setOpenMenu((prev) => (prev === k ? null : k));
          return;
        }
      }
      if (e.key === "Escape" && (openMenu || helpOpen)) {
        setOpenMenu(null);
        setHelpOpen(false);
      }
    }

    function onClickOutside(e: MouseEvent) {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onClickOutside);
    };
  }, [isBareRoute, openMenu, helpOpen]);

  if (isBareRoute) {
    return <>{children}</>;
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[#f0f0f0] select-none">
      {/* Classic 1-Row Windows Title/Menu Bar (Exact match to desktop screenshot — NO extra toolbar!) */}
      <div
        ref={menuBarRef}
        className="no-print h-[28px] px-2 bg-[#f5f6f7] border-b border-[#b9bfc8] flex items-center justify-between shrink-0 z-40"
      >
        <div className="flex items-center gap-0.5">
          <Link
            href="/"
            className="w-5 h-5 mr-1 flex items-center justify-center rounded-[2px] bg-[#1e5aa8] text-white text-[9px] font-black"
            title="Về màn hình chính"
          >
            HT
          </Link>
          {MENUS.map((m) => {
            const isOpen = openMenu === m.accel;
            return (
              <div key={m.accel} className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(isOpen ? null : m.accel)}
                  onMouseEnter={() => {
                    if (openMenu && openMenu !== m.accel) setOpenMenu(m.accel);
                  }}
                  className={`px-2 py-[3px] text-[12px] font-semibold transition-colors ${
                    isOpen
                      ? "bg-[#316ac5] text-white"
                      : "text-[#111827] hover:bg-[#dce8f8]"
                  }`}
                >
                  <span className="underline">{m.title.slice(0, 1)}</span>
                  {m.title.slice(1)}
                </button>

                {isOpen && (
                  <div className="absolute left-0 top-full w-72 bg-[#fcfcfd] border border-[#8e97a4] shadow-[2px_4px_12px_rgba(0,0,0,0.22)] py-0.5 z-50">
                    {m.items.map((item, idx) =>
                      item.separator ? (
                        <div key={idx} className="my-0.5 border-t border-[#d1d5db]" />
                      ) : item.href ? (
                        <Link
                          key={idx}
                          href={item.href}
                          onClick={() => setOpenMenu(null)}
                          className="px-3 py-[5px] text-[12px] text-[#111827] hover:bg-[#316ac5] hover:text-white flex items-center justify-between gap-2"
                        >
                          <span>{item.label}</span>
                          {item.hotkey && (
                            <span className="text-[10px] opacity-75 font-mono">
                              {item.hotkey}
                            </span>
                          )}
                        </Link>
                      ) : (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setOpenMenu(null);
                            item.action?.();
                          }}
                          className="w-full text-left px-3 py-[5px] text-[12px] text-[#111827] hover:bg-[#316ac5] hover:text-white flex items-center justify-between gap-2"
                        >
                          <span>{item.label}</span>
                          {item.hotkey && (
                            <span className="text-[10px] opacity-75 font-mono">
                              {item.hotkey}
                            </span>
                          )}
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="hidden sm:flex items-center gap-2 text-[11px] text-[#374151]">
          <span className="font-mono text-[10px] text-[#4b5563]">
            {user ? `NV: ${user.name} (@${user.uid})` : "Chưa đăng nhập"}
          </span>
        </div>
      </div>

      {/* Full-bleed MDI Client Workspace (0 padding — matches maximized desktop forms & wallpaper) */}
      <main className="flex-1 min-h-0 flex flex-col overflow-hidden select-text">
        {children}
      </main>

      {/* Classic Windows StatusBar1 (Exact match to desktop screenshot) */}
      <footer className="no-print h-[24px] px-1 bg-[#e9eaed] border-t border-[#b5bac2] text-[11px] text-[#1f2937] flex items-center gap-[2px] shrink-0">
        <div className="flex-1 h-[18px] px-2 border border-t-[#9fa6b2] border-l-[#9fa6b2] border-b-white border-r-white flex items-center justify-between truncate">
          <span className="truncate">Sẵn sàng làm việc — {dbOnline === true ? "Đã kết nối CSDL" : dbOnline === false ? "Mất kết nối SQL" : "Đang kết nối..."}</span>
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="hidden md:inline text-[10px] text-[#1e5aa8] hover:underline font-semibold ml-2 shrink-0"
          >
            Phím tắt (F1)
          </button>
        </div>
        <div className="w-24 h-[18px] px-1.5 border border-t-[#9fa6b2] border-l-[#9fa6b2] border-b-white border-r-white flex items-center font-mono">
          {dateStr}
        </div>
        <div className="w-20 h-[18px] px-1.5 border border-t-[#9fa6b2] border-l-[#9fa6b2] border-b-white border-r-white flex items-center font-mono">
          {timeStr}
        </div>
        <div className="w-12 h-[18px] border border-t-[#9fa6b2] border-l-[#9fa6b2] border-b-white border-r-white flex items-center justify-center text-[10px]">
          CAPS
        </div>
        <div className="w-12 h-[18px] border border-t-[#9fa6b2] border-l-[#9fa6b2] border-b-white border-r-white flex items-center justify-center text-[10px]">
          NUM
        </div>
        <div className="w-10 h-[18px] border border-t-[#9fa6b2] border-l-[#9fa6b2] border-b-white border-r-white flex items-center justify-center text-[10px]">
          INS
        </div>
      </footer>

      {/* F1 Hotkey Reference Modal */}
      {helpOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="bg-[#f2f3f5] border-2 border-[#1f5ca8] shadow-2xl w-full max-w-xl overflow-hidden">
            <div className="px-3 py-1.5 bg-[#1f5ca8] text-white flex items-center justify-between text-xs font-bold">
              <div className="flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5" />
                Bảng phím tắt hệ thống
              </div>
              <button onClick={() => setHelpOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="p-3 space-y-2 text-xs text-slate-800">
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  ["Alt + A .. F", "Mở thanh Menu chính (Hệ thống → Tìm kiếm)"],
                  ["F1", "Mở / đóng bảng phím tắt"],
                  ["F3", "Tìm nhanh Khách hàng / NCC / Nhóm hàng"],
                  ["F4", "Chọn nhanh Vùng / Khu vực"],
                  ["F5", "Thêm mới / Tạo hoá đơn / Viết phiếu mới"],
                  ["F6", "In phiếu (Tìm kiếm) / Sửa bản ghi"],
                  ["F7", "Thực hiện Tìm kiếm / Lọc danh sách"],
                  ["F8", "Lưu phiếu / Ghi lại / Chọn dòng"],
                  ["F9", "Huỷ hoá đơn / Xoá dòng / Xoá phiếu"],
                  ["F10", "In hoá đơn / In danh sách / In 3 tem"],
                  ["F12", "Thoát về màn hình chính"],
                  ["Enter", "Thêm nhanh mặt hàng & chuyển ô Số lượng"],
                ].map(([k, desc]) => (
                  <div key={k} className="p-1.5 bg-white border border-[#c6ccd6] flex items-start gap-2">
                    <kbd className="px-1.5 py-0.5 bg-[#1f5ca8] text-white font-mono font-bold text-[10px] shrink-0">{k}</kbd>
                    <span>{desc}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-end pt-1">
                <button onClick={() => setHelpOpen(false)} className="tabas-win-btn">Đóng (Esc)</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
