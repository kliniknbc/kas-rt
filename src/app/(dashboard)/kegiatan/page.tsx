"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  Clock,
  Eye,
  MapPin,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  User,
  Wallet,
  X,
} from "lucide-react";
import { formatDateID, formatRupiah, getTodayISO } from "@/lib/format";
import {
  EVENT_CATEGORY_LABELS,
  EVENT_STATUS_LABELS,
  type EventCategory,
  type EventStatus,
  type RTEvent,
  type SessionUser,
} from "@/lib/types";

const emptyEventForm = {
  title: "",
  category: "kerja_bakti" as EventCategory,
  event_date: getTodayISO(),
  event_time: "",
  location: "",
  description: "",
  budget_estimate: "0",
  status: "akan_datang" as EventStatus,
  pic: "",
  is_pinned: false,
};

export default function KegiatanPage() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [events, setEvents] = useState<RTEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const [filterStatus, setFilterStatus] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyEventForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const canManage = user?.role === "admin" || user?.role === "bendahara";

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setUser(d.user ?? null));
  }, []);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterStatus) params.set("status", filterStatus);
      if (filterCategory) params.set("category", filterCategory);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/events?${params.toString()}`);
      const data = await res.json();
      setEvents(data.events ?? []);
    } finally {
      setLoading(false);
    }
  }, [filterStatus, filterCategory, search]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  function openCreate() {
    setEditingId(null);
    setForm({ ...emptyEventForm, event_date: getTodayISO() });
    setFormError("");
    setModalOpen(true);
  }

  function openEdit(ev: RTEvent) {
    setEditingId(ev.id);
    setForm({
      title: ev.title,
      category: ev.category,
      event_date: ev.event_date.slice(0, 10),
      event_time: ev.event_time ?? "",
      location: ev.location ?? "",
      description: ev.description ?? "",
      budget_estimate: String(ev.budget_estimate ?? 0),
      status: ev.status,
      pic: ev.pic ?? "",
      is_pinned: ev.is_pinned === 1,
    });
    setFormError("");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      const url = editingId ? `/api/events/${editingId}` : "/api/events";
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          budget_estimate: Number(form.budget_estimate) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Gagal menyimpan kegiatan.");
        return;
      }
      setModalOpen(false);
      fetchEvents();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(ev: RTEvent) {
    if (!window.confirm(`Hapus informasi kegiatan "${ev.title}"?`)) return;
    const res = await fetch(`/api/events/${ev.id}`, { method: "DELETE" });
    if (res.ok) fetchEvents();
  }

  async function togglePin(ev: RTEvent) {
    await fetch(`/api/events/${ev.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...ev,
        is_pinned: ev.is_pinned === 1 ? 0 : 1,
      }),
    });
    fetchEvents();
  }

  function statusBadge(status: EventStatus) {
    switch (status) {
      case "akan_datang":
        return "bg-sky-50 text-sky-700 border-sky-200";
      case "berlangsung":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "selesai":
        return "bg-slate-100 text-slate-600 border-slate-200";
      case "dibatalkan":
        return "bg-rose-50 text-rose-700 border-rose-200";
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Informasi Kegiatan RT
          </h1>
          <p className="text-sm text-slate-500">
            Pengumuman, jadwal kerja bakti, rapat warga, dan transparansi anggaran kegiatan
          </p>
        </div>
        {canManage ? (
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition self-start cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Tambah Kegiatan
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 self-start">
            <Eye className="h-3.5 w-3.5" />
            Mode Lihat Saja (Warga)
          </span>
        )}
      </div>

      {/* Filter bar */}
      <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul, lokasi, PIC..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:bg-white"
          />
        </div>
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:bg-white"
        >
          <option value="">Semua Kategori</option>
          {(Object.keys(EVENT_CATEGORY_LABELS) as EventCategory[]).map((k) => (
            <option key={k} value={k}>
              {EVENT_CATEGORY_LABELS[k]}
            </option>
          ))}
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:bg-white"
        >
          <option value="">Semua Status</option>
          {(Object.keys(EVENT_STATUS_LABELS) as EventStatus[]).map((k) => (
            <option key={k} value={k}>
              {EVENT_STATUS_LABELS[k]}
            </option>
          ))}
        </select>
      </div>

      {/* Events List */}
      {loading ? (
        <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-400 ring-1 ring-slate-200/80">
          Memuat informasi kegiatan...
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center text-sm text-slate-500 ring-1 ring-slate-200/80">
          Belum ada kegiatan yang sesuai filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {events.map((ev) => {
            const actualExp = ev.actual_expense ?? 0;
            const actualInc = ev.actual_income ?? 0;
            return (
              <div
                key={ev.id}
                className={`rounded-2xl bg-white p-5 shadow-xs ring-1 transition flex flex-col justify-between ${
                  ev.is_pinned === 1
                    ? "ring-amber-300/90 bg-gradient-to-b from-amber-50/30 to-white"
                    : "ring-slate-200/80"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex rounded-lg bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        {EVENT_CATEGORY_LABELS[ev.category] ?? ev.category}
                      </span>
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusBadge(
                          ev.status
                        )}`}
                      >
                        {EVENT_STATUS_LABELS[ev.status]}
                      </span>
                      {ev.is_pinned === 1 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          <Pin className="h-3 w-3" />
                          Penting
                        </span>
                      )}
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => togglePin(ev)}
                          title={ev.is_pinned === 1 ? "Lepas sematan" : "Sematkan"}
                          className={`rounded-lg p-1.5 transition cursor-pointer ${
                            ev.is_pinned === 1
                              ? "text-amber-500 bg-amber-50 hover:bg-amber-100"
                              : "text-slate-400 hover:bg-slate-100"
                          }`}
                        >
                          <Pin className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => openEdit(ev)}
                          title="Edit"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-emerald-600 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(ev)}
                          title="Hapus"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  <h3 className="mt-3 text-base font-bold text-slate-900">
                    {ev.title}
                  </h3>

                  <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      <span>{formatDateID(ev.event_date)}</span>
                    </div>
                    {ev.event_time && (
                      <div className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span>{ev.event_time}</span>
                      </div>
                    )}
                    {ev.location && (
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span className="truncate">{ev.location}</span>
                      </div>
                    )}
                    {ev.pic && (
                      <div className="flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span className="truncate">PIC: {ev.pic}</span>
                      </div>
                    )}
                  </div>

                  {ev.description && (
                    <p className="mt-3 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                      {ev.description}
                    </p>
                  )}
                </div>

                {/* Budget & Cash Realization Footer */}
                {(ev.budget_estimate > 0 || actualExp > 0 || actualInc > 0) && (
                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Wallet className="h-3.5 w-3.5 text-slate-400" />
                      Estimasi:{" "}
                      <strong className="text-slate-800">
                        {formatRupiah(ev.budget_estimate)}
                      </strong>
                    </span>
                    {actualInc > 0 && (
                      <span className="text-emerald-700">
                        Donasi/Masuk: <strong>+{formatRupiah(actualInc)}</strong>
                      </span>
                    )}
                    {actualExp > 0 && (
                      <span className="text-rose-700">
                        Realisasi Keluar: <strong>-{formatRupiah(actualExp)}</strong>
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl ring-1 ring-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? "Edit Informasi Kegiatan" : "Tambah Informasi Kegiatan RT"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4">
              {formError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Judul Kegiatan / Pengumuman *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Contoh: Kerja Bakti Pembersihan Saluran Air"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kategori
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as EventCategory })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  >
                    {(Object.keys(EVENT_CATEGORY_LABELS) as EventCategory[]).map(
                      (k) => (
                        <option key={k} value={k}>
                          {EVENT_CATEGORY_LABELS[k]}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as EventStatus })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  >
                    {(Object.keys(EVENT_STATUS_LABELS) as EventStatus[]).map((k) => (
                      <option key={k} value={k}>
                        {EVENT_STATUS_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.event_date}
                    onChange={(e) =>
                      setForm({ ...form, event_date: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Waktu
                  </label>
                  <input
                    type="text"
                    value={form.event_time}
                    onChange={(e) =>
                      setForm({ ...form, event_time: e.target.value })
                    }
                    placeholder="07:30 - 10:00 WIB"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Lokasi
                  </label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) =>
                      setForm({ ...form, location: e.target.value })
                    }
                    placeholder="Balai Warga RT 05"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Penanggung Jawab (PIC)
                  </label>
                  <input
                    type="text"
                    value={form.pic}
                    onChange={(e) => setForm({ ...form, pic: e.target.value })}
                    placeholder="Bpk. Eko Prasetyo"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Estimasi Anggaran dari Kas RT (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.budget_estimate}
                  onChange={(e) =>
                    setForm({ ...form, budget_estimate: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Detail / Deskripsi Kegiatan
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Tuliskan rincian agenda, perlengkapan yang perlu dibawa warga, dll..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_pinned}
                  onChange={(e) =>
                    setForm({ ...form, is_pinned: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Sematkan sebagai pengumuman penting (tampil di paling atas)</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan Kegiatan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
