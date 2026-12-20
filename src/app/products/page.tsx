"use client";

import React, { useEffect, useState, useCallback, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Plus, Edit3, Trash2, Search, Printer, Barcode, LogOut, X } from "lucide-react";
import { MdiWindow } from "@/components/MdiWindow";
import { DesktopButton } from "@/components/DesktopButton";
import { useHotkeys } from "@/lib/useHotkeys";
import { formatNumber, formatVND } from "@/lib/format";

interface Product {
  Sp_Ma: number;
  Sp_Msp: string;
  Sp_Ten: string;
  Sp_DonVi: string;
  Sp_N_Ma: number;
  GroupName: string;
  Sp_GiaNhap: number;
  sp_GiaXuat: number;
  sp_GiaXuat1: number;
  sp_GiaXuat2: number;
  Sp_TonDinhMuc: number;
  StockQty: number;
  Sp_XuatXu: string;
  Sp_CongDung: string;
  Sp_ThanhPhan: string;
  Sp_NCC: string;
  Sp_DC: string;
}
interface Group { N_Ma: number; N_Ten: string; N_GhiChu: string; ProductCount?: number; }
interface Warehouse { K_Ma: number; K_Ten: string; K_GhiChu: string; }
interface Region { V_Ma: number; V_Ten: string; V_GhiChu: string; }
interface CashCat { Ndtc_Ma: number; Ndtc_Loai: number; Ndtc_Ten: string; }

const EMPTY_PRODUCT = {
  Sp_Ten: "", Sp_DonVi: "cái", Sp_N_Ma: 0,
  Sp_GiaNhap: 0, sp_GiaXuat: 0, sp_GiaXuat1: 0, sp_GiaXuat2: 0,
  Sp_TonDinhMuc: 0, Sp_Msp: "", Sp_XuatXu: "", Sp_CongDung: "",
  Sp_ThanhPhan: "", Sp_NCC: "", Sp_DC: "",
};

function ProductsContent() {
  const router = useRouter();
  const params = useSearchParams();
  const initialTab = (params.get("tab") || "products") as "products" | "groups" | "warehouses" | "regions" | "cashcats";
  const [tab, setTab] = useState(initialTab);
  const [q, setQ] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Product[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [groups, setGroups] = useState<Group[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [cashCats, setCashCats] = useState<CashCat[]>([]);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_PRODUCT);

  const [simpleName, setSimpleName] = useState("");
  const [simpleNote, setSimpleNote] = useState("");
  const [simpleLoai, setSimpleLoai] = useState(1);

  const groupRef = useRef<HTMLSelectElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = params.get("tab");
    if (t && ["products", "groups", "warehouses", "regions", "cashcats"].includes(t)) {
      setTab(t as typeof tab);
    }
  }, [params]);

  const loadLookups = useCallback(async () => {
    const [g, w, r, c] = await Promise.all([
      fetch("/api/groups").then((x) => x.json()),
      fetch("/api/warehouses").then((x) => x.json()),
      fetch("/api/regions").then((x) => x.json()),
      fetch("/api/cash-categories").then((x) => x.json()),
    ]);
    setGroups(g.items || []);
    setWarehouses(w.items || []);
    setRegions(r.items || []);
    setCashCats(c.items || []);
  }, []);

  const loadProducts = useCallback(async () => {
    const qs = new URLSearchParams({ page: String(page), pageSize: "40" });
    if (q) qs.set("q", q);
    if (groupFilter) qs.set("groupId", groupFilter);
    const res = await fetch(`/api/products?${qs.toString()}`);
    if (res.ok) {
      const d = await res.json();
      const list: Product[] = d.items || [];
      setItems(list);
      setTotal(d.total || 0);
      setTotalPages(d.totalPages || 1);
      if (list.length > 0) setSelectedId(list[0].Sp_Ma);
    }
  }, [q, groupFilter, page]);

  useEffect(() => { loadLookups(); }, [loadLookups]);
  useEffect(() => { loadProducts(); }, [loadProducts]);

  function openNewProduct() {
    setEditingId(null);
    setForm({ ...EMPTY_PRODUCT, Sp_N_Ma: groups[0]?.N_Ma || 1 });
    setModalOpen(true);
  }

  function openEditProduct(p: Product) {
    setEditingId(p.Sp_Ma);
    setForm({
      Sp_Ten: p.Sp_Ten || "", Sp_DonVi: p.Sp_DonVi || "", Sp_N_Ma: p.Sp_N_Ma || groups[0]?.N_Ma || 1,
      Sp_GiaNhap: Number(p.Sp_GiaNhap || 0), sp_GiaXuat: Number(p.sp_GiaXuat || 0),
      sp_GiaXuat1: Number(p.sp_GiaXuat1 || 0), sp_GiaXuat2: Number(p.sp_GiaXuat2 || 0),
      Sp_TonDinhMuc: Number(p.Sp_TonDinhMuc || 0), Sp_Msp: p.Sp_Msp || "",
      Sp_XuatXu: p.Sp_XuatXu || "", Sp_CongDung: p.Sp_CongDung || "",
      Sp_ThanhPhan: p.Sp_ThanhPhan || "", Sp_NCC: p.Sp_NCC || "", Sp_DC: p.Sp_DC || "",
    });
    setModalOpen(true);
  }

  async function saveProduct(e?: React.FormEvent) {
    e?.preventDefault();
    const res = await fetch(editingId ? `/api/products/${editingId}` : "/api/products", {
      method: editingId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const d = await res.json();
    if (!res.ok) return alert(d.error || "Không thể lưu sản phẩm");
    setModalOpen(false);
    loadProducts();
  }

  async function deleteProduct(p?: Product) {
    const target = p || items.find((x) => x.Sp_Ma === selectedId);
    if (!target || !confirm(`Xoá sản phẩm "${target.Sp_Ten}"?`)) return;
    const res = await fetch(`/api/products/${target.Sp_Ma}`, { method: "DELETE" });
    if (!res.ok) {
      const d = await res.json();
      return alert(d.error || "Không thể xoá");
    }
    loadProducts();
  }

  async function addSimple(e: React.FormEvent) {
    e.preventDefault();
    if (!simpleName.trim()) return;
    let url = "/api/groups";
    let body: Record<string, unknown> = { N_Ten: simpleName, N_GhiChu: simpleNote };
    if (tab === "warehouses") { url = "/api/warehouses"; body = { K_Ten: simpleName, K_GhiChu: simpleNote }; }
    else if (tab === "regions") { url = "/api/regions"; body = { V_Ten: simpleName, V_GhiChu: simpleNote }; }
    else if (tab === "cashcats") { url = "/api/cash-categories"; body = { Ndtc_Ten: simpleName, Ndtc_Loai: simpleLoai }; }
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) { setSimpleName(""); setSimpleNote(""); loadLookups(); }
    else { const d = await res.json(); alert(d.error || "Lỗi thêm danh mục"); }
  }

  async function deleteSimple(endpoint: string, id: number) {
    if (!confirm("Xoá mục danh mục này?")) return;
    const res = await fetch(`${endpoint}?id=${id}`, { method: "DELETE" });
    if (!res.ok) { const d = await res.json(); alert(d.error || "Không thể xoá"); return; }
    loadLookups();
  }

  // Exact FrmSanPham hotkeys!
  useHotkeys({
    F3: () => groupRef.current?.focus(),
    F5: () => { if (tab === "products") openNewProduct(); },
    F6: () => {
      if (tab === "products" && selectedId) {
        const p = items.find((x) => x.Sp_Ma === selectedId);
        if (p) openEditProduct(p);
      }
    },
    F7: () => { if (tab === "products") { searchRef.current?.focus(); loadProducts(); } },
    F8: () => { if (modalOpen) saveProduct(); },
    F9: () => { if (tab === "products") deleteProduct(); },
    F10: () => window.print(),
    F12: () => { if (modalOpen) setModalOpen(false); else router.push("/"); },
    Escape: () => setModalOpen(false),
  });

  return (
    <MdiWindow
      title="Quản lý sản phẩm - Hàng hoá & Danh mục"
      subtitle="FrmSanPham"
      hotkeyHint="F3: Nhóm SP · F5: Thêm · F6: Sửa · F7: Tìm · F9: Xoá · F10: In · F12: Thoát"
      footer={
        <>
          <div className="flex flex-wrap gap-1.5">
            {tab === "products" && (
              <>
                <DesktopButton variant="primary" hotkey="F5" icon={<Plus className="w-3.5 h-3.5" />} onClick={openNewProduct}>Thêm</DesktopButton>
                <DesktopButton hotkey="F6" icon={<Edit3 className="w-3.5 h-3.5" />} disabled={!selectedId} onClick={() => {
                  const p = items.find((x) => x.Sp_Ma === selectedId);
                  if (p) openEditProduct(p);
                }}>Sửa</DesktopButton>
                <DesktopButton variant="danger" hotkey="F9" icon={<Trash2 className="w-3.5 h-3.5" />} disabled={!selectedId} onClick={() => deleteProduct()}>Xoá</DesktopButton>
                <DesktopButton variant="success" hotkey="F10" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => window.print()}>In</DesktopButton>
                {selectedId && (
                  <Link
                    href={`/labels?sp=${selectedId}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] bg-indigo-600 hover:bg-indigo-700 text-white text-[12px] font-semibold border border-indigo-800 shadow-sm"
                  >
                    <Barcode className="w-3.5 h-3.5" /> In mã vạch / 3 Tem
                  </Link>
                )}
              </>
            )}
          </div>
          <DesktopButton hotkey="F12" icon={<LogOut className="w-3.5 h-3.5" />} onClick={() => router.push("/")}>Thoát</DesktopButton>
        </>
      }
    >
      {/* Classic Tab Strip */}
      <div className="flex flex-wrap gap-1 border-b border-[#b9c8dc] pb-1">
        {[
          { key: "products", label: `Sản phẩm (${total})` },
          { key: "groups", label: `Nhóm ngành hàng (${groups.length})` },
          { key: "warehouses", label: `Kho hàng (${warehouses.length})` },
          { key: "regions", label: `Khu vực / Vùng (${regions.length})` },
          { key: "cashcats", label: `Nội dung Thu - Chi (${cashCats.length})` },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as typeof tab)}
            className={`px-3 py-1 rounded-t-[4px] text-xs font-semibold border border-b-0 ${
              tab === t.key
                ? "bg-white border-[#8ba3c2] text-[#174a8c]"
                : "bg-[#e2eaf5] border-[#bccbdc] text-slate-600 hover:bg-[#edf3fb]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "products" ? (
        <>
          <form onSubmit={(e) => { e.preventDefault(); setPage(1); loadProducts(); }} className="tabas-panel p-2.5 flex flex-wrap items-center gap-2 text-xs">
            <label className="tabas-label">Nhóm sản phẩm (F3):</label>
            <select ref={groupRef} value={groupFilter} onChange={(e) => { setGroupFilter(e.target.value); setPage(1); }} className="tabas-input">
              <option value="">-- Tất cả nhóm --</option>
              {groups.map((g) => <option key={g.N_Ma} value={g.N_Ma}>{g.N_Ten} ({g.ProductCount})</option>)}
            </select>
            <label className="tabas-label">Tên / Mã SP:</label>
            <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nhập tên sản phẩm hoặc mã vạch..." className="tabas-input flex-1 min-w-[200px]" />
            <DesktopButton type="submit" variant="primary" hotkey="F7" icon={<Search className="w-3.5 h-3.5" />}>Tìm</DesktopButton>
          </form>

          <div className="tabas-panel flex-1 overflow-auto">
            <table className="tabas-grid">
              <thead>
                <tr>
                  <th className="w-24 text-left">Mã SP</th>
                  <th className="w-32 text-left">Nhóm sản phẩm</th>
                  <th className="text-left min-w-[220px]">Tên sản phẩm</th>
                  <th className="w-20 text-center">Đơn vị</th>
                  <th className="w-24 text-right">Giá nhập</th>
                  <th className="w-24 text-right">Giá bán buôn</th>
                  <th className="w-24 text-right">Giá siêu thị</th>
                  <th className="w-24 text-right">Giá bán lẻ</th>
                  <th className="w-20 text-right">Tồn định mức</th>
                  <th className="w-36 text-left">Xuất xứ</th>
                  <th className="w-36 text-left">Công dụng</th>
                  <th className="w-36 text-left">Thành phần</th>
                  <th className="w-36 text-left">Nhà cung cấp</th>
                  <th className="w-40 text-left">Địa chỉ</th>
                </tr>
              </thead>
              <tbody>
                {items.map((p) => (
                  <tr
                    key={p.Sp_Ma}
                    onClick={() => setSelectedId(p.Sp_Ma)}
                    onDoubleClick={() => openEditProduct(p)}
                    className={`cursor-pointer ${selectedId === p.Sp_Ma ? "selected-row" : ""}`}
                  >
                    <td className="font-mono text-[11px]">{p.Sp_Msp || p.Sp_Ma}</td>
                    <td>{p.GroupName}</td>
                    <td className="font-medium">{p.Sp_Ten}</td>
                    <td className="text-center">{p.Sp_DonVi}</td>
                    <td className="text-right tabular-nums">{Math.round(p.Sp_GiaNhap || 0)}</td>
                    <td className="text-right tabular-nums">{Math.round(p.sp_GiaXuat || 0)}</td>
                    <td className="text-right tabular-nums">{Math.round(p.sp_GiaXuat1 || 0)}</td>
                    <td className="text-right tabular-nums">{Math.round(p.sp_GiaXuat2 || 0)}</td>
                    <td className="text-right tabular-nums">{formatNumber(p.Sp_TonDinhMuc)}</td>
                    <td className="truncate max-w-[160px]">{p.Sp_XuatXu}</td>
                    <td className="truncate max-w-[160px]">{p.Sp_CongDung}</td>
                    <td className="truncate max-w-[160px]">{p.Sp_ThanhPhan}</td>
                    <td className="truncate max-w-[160px]">{p.Sp_NCC}</td>
                    <td className="truncate max-w-[180px]">{p.Sp_DC}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-700 px-1">
            <span>Trang {page} / {totalPages} ({formatNumber(total, 0)} sản phẩm) — Nhấp đúp để sửa</span>
            <div className="flex gap-1.5">
              <DesktopButton disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="py-1 px-2.5 text-[11px]">Trước</DesktopButton>
              <DesktopButton disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="py-1 px-2.5 text-[11px]">Sau</DesktopButton>
            </div>
          </div>
        </>
      ) : (
        <div className="tabas-panel p-3 flex-1 flex flex-col gap-3">
          <form onSubmit={addSimple} className="flex flex-wrap gap-2 items-end">
            <div className="flex-1 min-w-[200px]">
              <label className="tabas-label block mb-1">Tên mới</label>
              <input required value={simpleName} onChange={(e) => setSimpleName(e.target.value)} className="tabas-input w-full" />
            </div>
            {tab === "cashcats" ? (
              <div>
                <label className="tabas-label block mb-1">Loại</label>
                <select value={simpleLoai} onChange={(e) => setSimpleLoai(Number(e.target.value))} className="tabas-input">
                  <option value={1}>Thu</option>
                  <option value={2}>Chi</option>
                </select>
              </div>
            ) : (
              <div className="flex-1 min-w-[160px]">
                <label className="tabas-label block mb-1">Ghi chú</label>
                <input value={simpleNote} onChange={(e) => setSimpleNote(e.target.value)} className="tabas-input w-full" />
              </div>
            )}
            <DesktopButton type="submit" variant="primary" icon={<Plus className="w-3.5 h-3.5" />}>Thêm mới</DesktopButton>
          </form>

          <div className="flex-1 overflow-auto">
            <table className="tabas-grid">
              <thead>
                <tr>
                  <th className="w-20 text-left">Mã</th>
                  <th className="text-left">Tên</th>
                  <th className="text-left">{tab === "cashcats" ? "Loại" : "Ghi chú"}</th>
                  <th className="w-16 text-center">Xoá</th>
                </tr>
              </thead>
              <tbody>
                {tab === "groups" && groups.map((g) => (
                  <tr key={g.N_Ma}>
                    <td className="font-mono">{g.N_Ma}</td>
                    <td className="font-semibold">{g.N_Ten} ({g.ProductCount})</td>
                    <td>{g.N_GhiChu}</td>
                    <td className="text-center"><button onClick={() => deleteSimple("/api/groups", g.N_Ma)} className="text-rose-600"><Trash2 className="w-3.5 h-3.5 inline" /></button></td>
                  </tr>
                ))}
                {tab === "warehouses" && warehouses.map((w) => (
                  <tr key={w.K_Ma}>
                    <td className="font-mono">{w.K_Ma}</td>
                    <td className="font-semibold">{w.K_Ten}</td>
                    <td>{w.K_GhiChu}</td>
                    <td className="text-center"><button onClick={() => deleteSimple("/api/warehouses", w.K_Ma)} className="text-rose-600"><Trash2 className="w-3.5 h-3.5 inline" /></button></td>
                  </tr>
                ))}
                {tab === "regions" && regions.map((r) => (
                  <tr key={r.V_Ma}>
                    <td className="font-mono">{r.V_Ma}</td>
                    <td className="font-semibold">{r.V_Ten}</td>
                    <td>{r.V_GhiChu}</td>
                    <td className="text-center"><button onClick={() => deleteSimple("/api/regions", r.V_Ma)} className="text-rose-600"><Trash2 className="w-3.5 h-3.5 inline" /></button></td>
                  </tr>
                ))}
                {tab === "cashcats" && cashCats.map((c) => (
                  <tr key={c.Ndtc_Ma}>
                    <td className="font-mono">{c.Ndtc_Ma}</td>
                    <td className="font-semibold">{c.Ndtc_Ten}</td>
                    <td>{c.Ndtc_Loai === 1 ? "Thu" : "Chi"}</td>
                    <td className="text-center"><button onClick={() => deleteSimple("/api/cash-categories", c.Ndtc_Ma)} className="text-rose-600"><Trash2 className="w-3.5 h-3.5 inline" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Product Edit Modal (FrmSanPhamChiTiet) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={saveProduct} className="bg-white border-2 border-[#1f5ca8] rounded-md shadow-2xl w-full max-w-2xl overflow-hidden">
            <div className="px-4 py-2 bg-[#1f5ca8] text-white flex items-center justify-between font-bold text-sm">
              <span>{editingId ? `Chi tiết sản phẩm #${editingId}` : "Thêm sản phẩm mới"}</span>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="sm:col-span-2">
                <label className="tabas-label block mb-1">Tên sản phẩm *</label>
                <input required autoFocus value={form.Sp_Ten} onChange={(e) => setForm({ ...form, Sp_Ten: e.target.value })} className="tabas-input w-full" />
              </div>
              <div>
                <label className="tabas-label block mb-1">Mã SP / Barcode (Sp_Msp)</label>
                <input value={form.Sp_Msp} onChange={(e) => setForm({ ...form, Sp_Msp: e.target.value })} className="tabas-input w-full font-mono" />
              </div>
              <div>
                <label className="tabas-label block mb-1">Đơn vị tính *</label>
                <input required value={form.Sp_DonVi} onChange={(e) => setForm({ ...form, Sp_DonVi: e.target.value })} className="tabas-input w-full" />
              </div>
              <div>
                <label className="tabas-label block mb-1">Nhóm hàng *</label>
                <select value={form.Sp_N_Ma} onChange={(e) => setForm({ ...form, Sp_N_Ma: Number(e.target.value) })} className="tabas-input w-full">
                  {groups.map((g) => <option key={g.N_Ma} value={g.N_Ma}>{g.N_Ten}</option>)}
                </select>
              </div>
              <div>
                <label className="tabas-label block mb-1">Tồn định mức</label>
                <input type="number" value={form.Sp_TonDinhMuc} onChange={(e) => setForm({ ...form, Sp_TonDinhMuc: Number(e.target.value) || 0 })} className="tabas-input w-full" />
              </div>
              <div>
                <label className="tabas-label block mb-1">Giá nhập</label>
                <input type="number" value={form.Sp_GiaNhap} onChange={(e) => setForm({ ...form, Sp_GiaNhap: Number(e.target.value) || 0 })} className="tabas-input w-full" />
              </div>
              <div>
                <label className="tabas-label block mb-1">Giá xuất (chính)</label>
                <input type="number" value={form.sp_GiaXuat} onChange={(e) => setForm({ ...form, sp_GiaXuat: Number(e.target.value) || 0 })} className="tabas-input w-full" />
              </div>
              <div>
                <label className="tabas-label block mb-1">Giá xuất 1 (lẻ / tem)</label>
                <input type="number" value={form.sp_GiaXuat1} onChange={(e) => setForm({ ...form, sp_GiaXuat1: Number(e.target.value) || 0 })} className="tabas-input w-full" />
              </div>
              <div>
                <label className="tabas-label block mb-1">Giá xuất 2</label>
                <input type="number" value={form.sp_GiaXuat2} onChange={(e) => setForm({ ...form, sp_GiaXuat2: Number(e.target.value) || 0 })} className="tabas-input w-full" />
              </div>
              <div className="sm:col-span-2 pt-2 border-t text-[11px] font-bold text-[#174a8c] uppercase">Thông tin in 3 Tem phụ Hải Trang</div>
              <div>
                <label className="tabas-label block mb-1">Xuất xứ</label>
                <input value={form.Sp_XuatXu} onChange={(e) => setForm({ ...form, Sp_XuatXu: e.target.value })} className="tabas-input w-full" />
              </div>
              <div>
                <label className="tabas-label block mb-1">Thành phần</label>
                <input value={form.Sp_ThanhPhan} onChange={(e) => setForm({ ...form, Sp_ThanhPhan: e.target.value })} className="tabas-input w-full" />
              </div>
              <div className="sm:col-span-2">
                <label className="tabas-label block mb-1">Công dụng</label>
                <input value={form.Sp_CongDung} onChange={(e) => setForm({ ...form, Sp_CongDung: e.target.value })} className="tabas-input w-full" />
              </div>
              <div>
                <label className="tabas-label block mb-1">Nhà cung cấp</label>
                <input value={form.Sp_NCC} onChange={(e) => setForm({ ...form, Sp_NCC: e.target.value })} className="tabas-input w-full" />
              </div>
              <div>
                <label className="tabas-label block mb-1">Địa chỉ trên tem</label>
                <input value={form.Sp_DC} onChange={(e) => setForm({ ...form, Sp_DC: e.target.value })} className="tabas-input w-full" />
              </div>
            </div>
            <div className="px-4 py-2 bg-[#e8edf5] border-t flex justify-end gap-2">
              <DesktopButton hotkey="F12" onClick={() => setModalOpen(false)}>Bỏ qua</DesktopButton>
              <DesktopButton type="submit" variant="primary" hotkey="F8">Ghi lại</DesktopButton>
            </div>
          </form>
        </div>
      )}
    </MdiWindow>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-slate-700 font-semibold">Đang mở danh mục sản phẩm...</div>}>
      <ProductsContent />
    </Suspense>
  );
}
