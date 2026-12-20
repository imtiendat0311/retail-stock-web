import React from "react";

/**
 * Standalone Home Screen for Cửa hàng Hải Trang.
 * Clean sky-blue gradient matching the familiar layout without legacy vendor branding or license notices.
 */
export default function HomePage() {
  return (
    <div
      className="w-full h-full flex flex-col items-center justify-center px-6 text-center select-none"
      style={{
        background:
          "linear-gradient(180deg, #e8f6fd 0%, #a5dcf2 52%, #3fb4e3 100%)",
      }}
    >
      <div className="text-[clamp(1.25rem,2.6vw,2.2rem)] font-bold tracking-wide text-[#111827] uppercase font-serif">
        Phần mềm quản lý bán hàng
      </div>
      <div className="mt-4 text-[clamp(2.4rem,5.4vw,4.5rem)] font-black tracking-wide text-[#18186c] uppercase drop-shadow-[0_1px_0_rgba(255,255,255,0.65)]">
        Cửa hàng Hải Trang
      </div>
      <div className="mt-8 w-full max-w-4xl border-t border-[#1e4f82]/70" />
      <div className="mt-4 text-sm sm:text-base font-medium text-[#0f2f4f]">
        31 Nguyễn Thiệp - Đồng Xuân - Hoàn Kiếm - Hà Nội
      </div>
    </div>
  );
}
