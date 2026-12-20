export type VoucherDirection = "in" | "out" | "transfer_out" | "transfer_in" | "quote";

export interface VoucherTypeMeta {
  code: number;
  prefix: string;
  label: string;
  shortLabel: string;
  direction: VoucherDirection;
  partnerType: 1 | 2 | 3 | 0; // 1=Supplier, 2=Customer, 3=Staff, 0=Any
  defaultPriceTier: "import" | "wholesale" | "retail" | "tier2";
  defaultNdtc: number | null; // Linked tbNDTC when immediate payment > 0
  color: string;
}

export const VOUCHER_TYPES: Record<number, VoucherTypeMeta> = {
  1: {
    code: 1,
    prefix: "NCC",
    label: "Nhập hàng từ nhà cung cấp",
    shortLabel: "Nhập NCC",
    direction: "in",
    partnerType: 1,
    defaultPriceTier: "import",
    defaultNdtc: 7,
    color: "bg-blue-100 text-blue-800 border-blue-200",
  },
  2: {
    code: 2,
    prefix: "NTL",
    label: "Nhập hàng khách trả lại",
    shortLabel: "Khách trả lại",
    direction: "in",
    partnerType: 2,
    defaultPriceTier: "wholesale",
    defaultNdtc: 5,
    color: "bg-cyan-100 text-cyan-800 border-cyan-200",
  },
  3: {
    code: 3,
    prefix: "NTO",
    label: "Nhập hàng tồn đầu kỳ",
    shortLabel: "Tồn đầu kỳ",
    direction: "in",
    partnerType: 0,
    defaultPriceTier: "import",
    defaultNdtc: null,
    color: "bg-slate-100 text-slate-800 border-slate-200",
  },
  4: {
    code: 4,
    prefix: "XBA",
    label: "Xuất hàng bán buôn",
    shortLabel: "Bán buôn",
    direction: "out",
    partnerType: 2,
    defaultPriceTier: "wholesale",
    defaultNdtc: 6,
    color: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  5: {
    code: 5,
    prefix: "NBO",
    label: "Xuất chuyển kho nội bộ",
    shortLabel: "Xuất nội bộ",
    direction: "transfer_out",
    partnerType: 3,
    defaultPriceTier: "import",
    defaultNdtc: null,
    color: "bg-amber-100 text-amber-800 border-amber-200",
  },
  6: {
    code: 6,
    prefix: "XTL",
    label: "Xuất trả lại nhà cung cấp",
    shortLabel: "Trả lại NCC",
    direction: "out",
    partnerType: 1,
    defaultPriceTier: "import",
    defaultNdtc: 2,
    color: "bg-orange-100 text-orange-800 border-orange-200",
  },
  7: {
    code: 7,
    prefix: "XNBO",
    label: "Nhập kho nội bộ",
    shortLabel: "Nhập nội bộ",
    direction: "transfer_in",
    partnerType: 3,
    defaultPriceTier: "import",
    defaultNdtc: null,
    color: "bg-yellow-100 text-yellow-800 border-yellow-200",
  },
  88: {
    code: 88,
    prefix: "BG",
    label: "Phiếu báo giá sản phẩm",
    shortLabel: "Báo giá",
    direction: "quote",
    partnerType: 2,
    defaultPriceTier: "wholesale",
    defaultNdtc: null,
    color: "bg-purple-100 text-purple-800 border-purple-200",
  },
  99: {
    code: 99,
    prefix: "XBL",
    label: "Xuất bán lẻ",
    shortLabel: "Bán lẻ",
    direction: "out",
    partnerType: 2,
    defaultPriceTier: "wholesale",
    defaultNdtc: 6,
    color: "bg-teal-100 text-teal-800 border-teal-200",
  },
  100: {
    code: 100,
    prefix: "XST",
    label: "Xuất bán siêu thị",
    shortLabel: "Siêu thị",
    direction: "out",
    partnerType: 2,
    defaultPriceTier: "wholesale",
    defaultNdtc: 6,
    color: "bg-indigo-100 text-indigo-800 border-indigo-200",
  },
  101: {
    code: 101,
    prefix: "XHN",
    label: "Xuất hàng bán hàng ngày (POS)",
    shortLabel: "Bán hàng ngày",
    direction: "out",
    partnerType: 2,
    defaultPriceTier: "wholesale",
    defaultNdtc: 6,
    color: "bg-green-100 text-green-800 border-green-200",
  },
};

export const VOUCHER_TYPE_LIST = Object.values(VOUCHER_TYPES);

export const STOCK_IN_CODES = [1, 2, 3, 7];
export const STOCK_OUT_CODES = [4, 5, 6, 99, 100, 101];
export const SALES_CODES = [4, 99, 100, 101];

export const PARTNER_TYPES: Record<number, { code: number; label: string }> = {
  1: { code: 1, label: "Nhà cung cấp" },
  2: { code: 2, label: "Khách hàng" },
  3: { code: 3, label: "Nhân viên QL" },
};

export const CASH_TYPES: Record<number, { code: number; label: string; prefix: string }> = {
  1: { code: 1, label: "Phiếu thu", prefix: "Thu" },
  2: { code: 2, label: "Phiếu chi", prefix: "Chi" },
};

export const PAYMENT_METHODS: Record<number, string> = {
  1: "Tiền mặt",
  2: "Chuyển khoản",
};

export const COMPANY_INFO = {
  name: process.env.COMPANY_NAME || "Cửa hàng Hải Trang",
  address:
    process.env.COMPANY_ADDRESS ||
    "31 Nguyễn Thiệp - Đồng Xuân - Hoàn Kiếm - Hà Nội",
  phone: process.env.COMPANY_PHONE || "",
};

export const LEGACY_MENU_PERMISSIONS = [
  { key: "mnuQL_Xuat_Banbuon", label: "Xuất bán buôn" },
  { key: "mnuQL_Xuat_Banle", label: "Xuất bán lẻ" },
  { key: "mnuQL_Xuat_HangNgay", label: "Xuất bán hàng ngày" },
  { key: "mnuQL_Nhap_Nhacungcap", label: "Nhập hàng NCC" },
  { key: "mnuQL_Nhap_Tralai", label: "Nhập khách trả lại" },
  { key: "mnuQL_Xuat_Noibo", label: "Xuất nội bộ" },
  { key: "mnuQL_Thu", label: "Quản lý Thu" },
  { key: "mnuQL_Chi", label: "Quản lý Chi" },
  { key: "mnutk_hoadon", label: "Tìm kiếm hóa đơn" },
  { key: "mnutk_thuchi", label: "Tìm kiếm thu chi" },
  { key: "htmnu_nguoidung", label: "Quản lý người dùng" },
  { key: "htMnu_SaoLuuKhoiPhuc", label: "Sao lưu / khôi phục" },
  { key: "Kmnu_KetXuat", label: "Kết xuất dữ liệu" },
  { key: "Kmnu_KetChuyen", label: "Kết chuyển dữ liệu" },
];
