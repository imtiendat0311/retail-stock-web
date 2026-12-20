"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Shield, KeyRound, LogOut, X } from "lucide-react";
import { MdiWindow } from "@/components/MdiWindow";
import { DesktopButton } from "@/components/DesktopButton";
import { useHotkeys } from "@/lib/useHotkeys";
import { LEGACY_MENU_PERMISSIONS } from "@/lib/constants";

interface DbUser {
  id: number;
  uid: string;
  name: string;
  staffName: string;
  canEdit: boolean;
  deniedMenus: string[];
}

export default function SettingsPage() {
  const router = useRouter();
  const [users, setUsers] = useState<DbUser[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editing, setEditing] = useState<DbUser | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newUser, setNewUser] = useState({ uid: "", pid: "", name: "", canEdit: true });
  const [pwForm, setPwForm] = useState({ oldPassword: "", newPassword: "" });
  const [pwMsg, setPwMsg] = useState("");

  async function loadUsers() {
    const res = await fetch("/api/users");
    if (res.ok) {
      const d = await res.json();
      setUsers(d.users || []);
      if (d.users?.length) setSelectedId(d.users[0].id);
    }
  }
  useEffect(() => { loadUsers(); }, []);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(newUser) });
    if (!res.ok) { const d = await res.json(); return alert(d.error || "Không thể tạo tài khoản"); }
    setCreateOpen(false);
    setNewUser({ uid: "", pid: "", name: "", canEdit: true });
    loadUsers();
  }

  async function savePermissions() {
    if (!editing) return;
    const res = await fetch("/api/users", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: editing.id, name: editing.name, canEdit: editing.canEdit, deniedMenus: editing.deniedMenus }) });
    if (res.ok) { setEditing(null); loadUsers(); }
  }

  async function deleteUser(u?: DbUser) {
    const target = u || users.find((x) => x.id === selectedId);
    if (!target || !confirm(`Xoá người dùng @${target.uid}?`)) return;
    const res = await fetch(`/api/users?id=${target.id}`, { method: "DELETE" });
    if (res.ok) loadUsers();
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg("");
    const res = await fetch("/api/auth/change-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(pwForm) });
    const d = await res.json();
    if (!res.ok) setPwMsg(d.error || "Lỗi đổi mật khẩu");
    else { setPwMsg("Đã đổi mật khẩu thành công!"); setPwForm({ oldPassword: "", newPassword: "" }); }
  }

  useHotkeys({
    F5: () => setCreateOpen(true),
    F6: () => { const u = users.find((x) => x.id === selectedId); if (u) setEditing(u); },
    F8: () => { if (editing) savePermissions(); },
    F9: () => deleteUser(),
    F12: () => { if (editing) setEditing(null); else if (createOpen) setCreateOpen(false); else router.push("/"); },
    Escape: () => { setEditing(null); setCreateOpen(false); },
  });

  return (
    <MdiWindow
      title="Phân quyền sử dụng chương trình & Đổi mật khẩu"
      subtitle="FrmTaoUser / FrmPhanQuyen / FrmDoiMatKhau"
      hotkeyHint="F5: Thêm · F6: Phân quyền · F9: Xoá · F12: Thoát"
      maxWidthClass="max-w-5xl"
      footer={
        <>
          <div className="flex gap-1.5">
            <DesktopButton variant="primary" hotkey="F5" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setCreateOpen(true)}>Thêm người dùng</DesktopButton>
            <DesktopButton hotkey="F6" icon={<Shield className="w-3.5 h-3.5" />} disabled={!selectedId} onClick={() => { const u = users.find((x) => x.id === selectedId); if (u) setEditing(u); }}>Phân quyền</DesktopButton>
            <DesktopButton variant="danger" hotkey="F9" icon={<Trash2 className="w-3.5 h-3.5" />} disabled={!selectedId} onClick={() => deleteUser()}>Xoá</DesktopButton>
          </div>
          <DesktopButton hotkey="F12" icon={<LogOut className="w-3.5 h-3.5" />} onClick={() => router.push("/")}>Thoát</DesktopButton>
        </>
      }
    >
      <div className="tabas-panel flex-1 overflow-auto">
        <table className="tabas-grid">
          <thead>
            <tr><th className="text-left">Tài khoản (Nd_UID)</th><th className="text-left">Tên hiển thị</th><th className="text-left">Nhân viên LK</th><th className="w-24 text-center">Quyền sửa</th><th className="w-28 text-center">Menu bị chặn</th></tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} onClick={() => setSelectedId(u.id)} onDoubleClick={() => setEditing(u)} className={`cursor-pointer ${selectedId === u.id ? "selected-row" : ""}`}>
                <td className="font-mono font-bold">@{u.uid}</td>
                <td>{u.name || "—"}</td>
                <td>{u.staffName || "—"}</td>
                <td className="text-center font-semibold">{u.canEdit ? "Có" : "Chỉ xem"}</td>
                <td className="text-center tabular-nums">{u.deniedMenus.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="tabas-panel p-3 max-w-md space-y-2 text-xs">
        <div className="flex items-center gap-1.5 font-bold text-[#174a8c]"><KeyRound className="w-3.5 h-3.5" /> Đổi mật khẩu tài khoản hiện tại</div>
        <form onSubmit={changePassword} className="flex flex-wrap gap-2">
          <input type="password" required value={pwForm.oldPassword} onChange={(e) => setPwForm({ ...pwForm, oldPassword: e.target.value })} placeholder="Mật khẩu cũ" className="tabas-input flex-1" />
          <input type="password" required value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} placeholder="Mật khẩu mới" className="tabas-input flex-1" />
          <DesktopButton type="submit" variant="primary">Cập nhật</DesktopButton>
        </form>
        {pwMsg && <div className="text-emerald-700 font-semibold">{pwMsg}</div>}
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={createUser} className="bg-white border-2 border-[#1f5ca8] rounded-md shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="px-4 py-2 bg-[#1f5ca8] text-white flex justify-between font-bold text-sm"><span>Tạo người dùng</span><button type="button" onClick={() => setCreateOpen(false)}><X className="w-4 h-4" /></button></div>
            <div className="p-4 space-y-2.5 text-xs">
              <input required autoFocus value={newUser.uid} onChange={(e) => setNewUser({ ...newUser, uid: e.target.value })} placeholder="Tên đăng nhập (Nd_UID)" className="tabas-input w-full" />
              <input required type="password" value={newUser.pid} onChange={(e) => setNewUser({ ...newUser, pid: e.target.value })} placeholder="Mật khẩu (Nd_PID)" className="tabas-input w-full" />
              <input value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} placeholder="Tên hiển thị" className="tabas-input w-full" />
              <label className="flex items-center gap-2"><input type="checkbox" checked={newUser.canEdit} onChange={(e) => setNewUser({ ...newUser, canEdit: e.target.checked })} /> Cho phép thêm/sửa (NC_Edit)</label>
            </div>
            <div className="px-4 py-2 bg-[#e8edf5] border-t flex justify-end gap-2">
              <DesktopButton hotkey="F12" onClick={() => setCreateOpen(false)}>Bỏ qua</DesktopButton>
              <DesktopButton type="submit" variant="primary" hotkey="F8">Tạo</DesktopButton>
            </div>
          </form>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border-2 border-[#1f5ca8] rounded-md shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-4 py-2 bg-[#1f5ca8] text-white flex justify-between font-bold text-sm"><span>Phân quyền: @{editing.uid}</span><button onClick={() => setEditing(null)}><X className="w-4 h-4" /></button></div>
            <div className="p-4 space-y-3 text-xs max-h-[65vh] overflow-auto">
              <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={editing.canEdit} onChange={(e) => setEditing({ ...editing, canEdit: e.target.checked })} /> Cho phép sửa dữ liệu (NC_Edit)</label>
              <div className="grid grid-cols-2 gap-1.5">
                {LEGACY_MENU_PERMISSIONS.map((perm) => (
                  <label key={perm.key} className="flex items-center gap-2 p-1.5 rounded border hover:bg-slate-50 cursor-pointer">
                    <input type="checkbox" checked={editing.deniedMenus.includes(perm.key)} onChange={() => setEditing({
                      ...editing,
                      deniedMenus: editing.deniedMenus.includes(perm.key) ? editing.deniedMenus.filter((m) => m !== perm.key) : [...editing.deniedMenus, perm.key],
                    })} />
                    <span>{perm.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="px-4 py-2 bg-[#e8edf5] border-t flex justify-end gap-2">
              <DesktopButton hotkey="F12" onClick={() => setEditing(null)}>Bỏ qua</DesktopButton>
              <DesktopButton variant="primary" hotkey="F8" onClick={savePermissions}>Ghi lại</DesktopButton>
            </div>
          </div>
        </div>
      )}
    </MdiWindow>
  );
}
