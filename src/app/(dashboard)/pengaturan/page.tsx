"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Building2,
  KeyRound,
  Pencil,
  Plus,
  Save,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import {
  ROLE_LABELS,
  type Resident,
  type RTSettings,
  type SessionUser,
  type UserRole,
} from "@/lib/types";

interface UserRow {
  id: number;
  username: string;
  name: string;
  role: UserRole;
  resident_id: number | null;
  resident_name?: string | null;
  resident_block?: string | null;
  created_at: string;
}

export default function PengaturanPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [settings, setSettings] = useState<RTSettings>({
    rt_name: "",
    area_name: "",
    default_monthly_fee: 50000,
    ketua_rt: "",
    bendahara_name: "",
    bank_info: "",
  });

  // Password form
  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [pwMsg, setPwMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [savingPw, setSavingPw] = useState(false);

  // Settings save
  const [setMsg, setSetMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [savingSet, setSavingSet] = useState(false);

  // Users management (Admin)
  const [users, setUsers] = useState<UserRow[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [userForm, setUserForm] = useState({
    username: "",
    name: "",
    password: "",
    role: "warga" as UserRole,
    resident_id: "",
  });
  const [userError, setUserError] = useState("");
  const [savingUser, setSavingUser] = useState(false);

  const isAdmin = user?.role === "admin";

  const fetchAdminData = useCallback(async () => {
    const [uRes, rRes] = await Promise.all([
      fetch("/api/users"),
      fetch("/api/residents"),
    ]);
    if (uRes.ok) {
      const uData = await uRes.json();
      setUsers(uData.users ?? []);
    }
    if (rRes.ok) {
      const rData = await rRes.json();
      setResidents(rData.residents ?? []);
    }
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        setUser(d.user ?? null);
        if (d.settings) setSettings(d.settings);
        if (d.user?.role === "admin") {
          fetchAdminData();
        }
      });
  }, [fetchAdminData]);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwMsg({ type: "err", text: "Konfirmasi password baru tidak cocok." });
      return;
    }
    setSavingPw(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: pwForm.currentPassword,
          newPassword: pwForm.newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwMsg({ type: "err", text: data.error || "Gagal mengubah password." });
        return;
      }
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setPwMsg({ type: "ok", text: "Password berhasil diperbarui." });
    } finally {
      setSavingPw(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSetMsg(null);
    setSavingSet(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) {
        setSetMsg({ type: "err", text: data.error || "Gagal menyimpan." });
        return;
      }
      setSettings(data.settings);
      setSetMsg({
        type: "ok",
        text: "Profil & pengaturan RT berhasil disimpan.",
      });
    } finally {
      setSavingSet(false);
    }
  }

  function openAddUser() {
    setEditingUserId(null);
    setUserForm({
      username: "",
      name: "",
      password: "",
      role: "warga",
      resident_id: "",
    });
    setUserError("");
    setUserModalOpen(true);
  }

  function openEditUser(u: UserRow) {
    setEditingUserId(u.id);
    setUserForm({
      username: u.username,
      name: u.name,
      password: "",
      role: u.role,
      resident_id: u.resident_id ? String(u.resident_id) : "",
    });
    setUserError("");
    setUserModalOpen(true);
  }

  async function handleSaveUser(e: React.FormEvent) {
    e.preventDefault();
    setUserError("");
    setSavingUser(true);
    try {
      const url = editingUserId ? `/api/users/${editingUserId}` : "/api/users";
      const method = editingUserId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...userForm,
          resident_id: userForm.resident_id ? Number(userForm.resident_id) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setUserError(data.error || "Gagal menyimpan pengguna.");
        return;
      }
      setUserModalOpen(false);
      fetchAdminData();
    } finally {
      setSavingUser(false);
    }
  }

  async function handleDeleteUser(u: UserRow) {
    if (!window.confirm(`Hapus akun pengguna "${u.name} (@${u.username})"?`)) {
      return;
    }
    const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
    if (res.ok) fetchAdminData();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Pengaturan & Hak Akses
        </h1>
        <p className="text-sm text-slate-500">
          Kelola keamanan akun, profil lingkungan RT, dan hak akses pengguna
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Change Password */}
        <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/80">
          <div className="flex items-center gap-2 mb-4">
            <KeyRound className="h-5 w-5 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900">
              Ganti Password Akun
            </h2>
          </div>

          {pwMsg && (
            <div
              className={`mb-4 rounded-xl border px-3.5 py-2.5 text-sm ${
                pwMsg.type === "ok"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                  : "bg-rose-50 border-rose-200 text-rose-700"
              }`}
            >
              {pwMsg.text}
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Password Saat Ini
              </label>
              <input
                type="password"
                required
                value={pwForm.currentPassword}
                onChange={(e) =>
                  setPwForm({ ...pwForm, currentPassword: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Password Baru (min. 6 karakter)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={pwForm.newPassword}
                onChange={(e) =>
                  setPwForm({ ...pwForm, newPassword: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Konfirmasi Password Baru
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={pwForm.confirmPassword}
                onChange={(e) =>
                  setPwForm({ ...pwForm, confirmPassword: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="submit"
              disabled={savingPw}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              {savingPw ? "Menyimpan..." : "Simpan Password"}
            </button>
          </form>
        </div>

        {/* RT Profile Settings */}
        <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/80">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900">
                Profil & Pengaturan RT
              </h2>
            </div>
            {!isAdmin && (
              <span className="text-[11px] rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-500">
                Khusus Ketua RT / Admin
              </span>
            )}
          </div>

          {setMsg && (
            <div
              className={`mb-4 rounded-xl border px-3.5 py-2.5 text-sm ${
                setMsg.type === "ok"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                  : "bg-rose-50 border-rose-200 text-rose-700"
              }`}
            >
              {setMsg.text}
            </div>
          )}

          <form onSubmit={handleSaveSettings} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama RT / RW
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={settings.rt_name}
                  onChange={(e) =>
                    setSettings({ ...settings, rt_name: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Iuran Default / Bln (Rp)
                </label>
                <input
                  type="number"
                  disabled={!isAdmin}
                  value={settings.default_monthly_fee}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      default_monthly_fee: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500 disabled:bg-slate-50"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Wilayah / Alamat Perumahan
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                value={settings.area_name}
                onChange={(e) =>
                  setSettings({ ...settings, area_name: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500 disabled:bg-slate-50"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Ketua RT (Kop Laporan)
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={settings.ketua_rt}
                  onChange={(e) =>
                    setSettings({ ...settings, ketua_rt: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500 disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Bendahara (Kop Laporan)
                </label>
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={settings.bendahara_name}
                  onChange={(e) =>
                    setSettings({ ...settings, bendahara_name: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500 disabled:bg-slate-50"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Info Rekening Kas RT
              </label>
              <input
                type="text"
                disabled={!isAdmin}
                value={settings.bank_info}
                onChange={(e) =>
                  setSettings({ ...settings, bank_info: e.target.value })
                }
                placeholder="BCA 1234-5678-90 a.n. Kas RT 05"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500 disabled:bg-slate-50"
              />
            </div>

            {isAdmin && (
              <button
                type="submit"
                disabled={savingSet}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                <Save className="h-4 w-4" />
                {savingSet ? "Menyimpan..." : "Simpan Pengaturan RT"}
              </button>
            )}
          </form>
        </div>
      </div>

      {/* User Management (Admin Only) */}
      {isAdmin && (
        <div className="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/80 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-emerald-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Manajemen Akun Pengguna
                </h2>
                <p className="text-xs text-slate-500">
                  Atur akun login untuk Ketua RT, Bendahara, dan Warga
                </p>
              </div>
            </div>
            <button
              onClick={openAddUser}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 self-start cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Tambah Akun
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Nama</th>
                  <th className="px-4 py-3 font-semibold">Username</th>
                  <th className="px-4 py-3 font-semibold">Hak Akses</th>
                  <th className="px-4 py-3 font-semibold">Tertaut Warga</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {u.name}
                    </td>
                    <td className="px-4 py-3 text-slate-600">@{u.username}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          u.role === "admin"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : u.role === "bendahara"
                            ? "bg-teal-50 text-teal-700 border border-teal-200"
                            : "bg-slate-100 text-slate-600 border border-slate-200"
                        }`}
                      >
                        {ROLE_LABELS[u.role]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {u.resident_name
                        ? `${u.resident_block} — ${u.resident_name}`
                        : "-"}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEditUser(u)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-emerald-600 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {u.id !== user?.id && (
                          <button
                            onClick={() => handleDeleteUser(u)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* User Modal */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl ring-1 ring-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingUserId ? "Edit Akun Pengguna" : "Tambah Akun Pengguna"}
              </h3>
              <button
                onClick={() => setUserModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveUser} className="p-5 space-y-4">
              {userError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
                  {userError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Username
                </label>
                <input
                  type="text"
                  required
                  disabled={!!editingUserId}
                  value={userForm.username}
                  onChange={(e) =>
                    setUserForm({ ...userForm, username: e.target.value })
                  }
                  placeholder="Contoh: warga_a04"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500 disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={userForm.name}
                  onChange={(e) =>
                    setUserForm({ ...userForm, name: e.target.value })
                  }
                  placeholder="Bpk. Agus Pratama"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {editingUserId
                    ? "Reset Password (kosongkan jika tidak diubah)"
                    : "Password (min. 6 karakter)"}
                </label>
                <input
                  type="password"
                  required={!editingUserId}
                  minLength={editingUserId ? undefined : 6}
                  value={userForm.password}
                  onChange={(e) =>
                    setUserForm({ ...userForm, password: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Hak Akses (Role)
                </label>
                <select
                  value={userForm.role}
                  onChange={(e) =>
                    setUserForm({
                      ...userForm,
                      role: e.target.value as UserRole,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                >
                  <option value="warga">Warga (Hanya Lihat)</option>
                  <option value="bendahara">Bendahara (Kelola Kas, Iuran, Kegiatan)</option>
                  <option value="admin">Ketua RT / Admin (Akses Penuh)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tautkan ke Data Warga (Opsional)
                </label>
                <select
                  value={userForm.resident_id}
                  onChange={(e) =>
                    setUserForm({ ...userForm, resident_id: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                >
                  <option value="">-- Tidak ditautkan --</option>
                  {residents.map((r) => (
                    <option key={r.id} value={String(r.id)}>
                      {r.block_house} - {r.head_of_family}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {savingUser ? "Menyimpan..." : "Simpan Akun"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
