"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { formatDateID, formatRupiah, getTodayISO } from "@/lib/format";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  MONTH_NAMES,
  type PaymentMethod,
  type Resident,
  type RTEvent,
  type SessionUser,
  type Transaction,
  type TransactionType,
} from "@/lib/types";

interface TxSummary {
  totalIncome: number;
  totalExpense: number;
  net: number;
  currentBalance: number;
}

const emptyForm = {
  date: getTodayISO(),
  type: "masuk" as TransactionType,
  category: INCOME_CATEGORIES[0] as string,
  description: "",
  amount: "",
  payment_method: "tunai" as PaymentMethod,
  reference_no: "",
  resident_id: "",
  event_id: "",
};

export default function TransaksiPage() {
  const now = new Date();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState<TxSummary>({
    totalIncome: 0,
    totalExpense: 0,
    net: 0,
    currentBalance: 0,
  });
  const [residents, setResidents] = useState<Resident[]>([]);
  const [events, setEvents] = useState<RTEvent[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [filterType, setFilterType] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterYear, setFilterYear] = useState(String(now.getFullYear()));
  const [filterMonth, setFilterMonth] = useState("");
  const [search, setSearch] = useState("");

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const canManage = user?.role === "admin" || user?.role === "bendahara";

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterType) params.set("type", filterType);
      if (filterCategory) params.set("category", filterCategory);
      if (filterYear) params.set("year", filterYear);
      if (filterMonth) params.set("month", filterMonth);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/transactions?${params.toString()}`);
      const data = await res.json();
      setTransactions(data.transactions ?? []);
      if (data.summary) setSummary(data.summary);
    } finally {
      setLoading(false);
    }
  }, [filterType, filterCategory, filterYear, filterMonth, search]);

  useEffect(() => {
    Promise.all([
      fetch("/api/auth/me").then((r) => r.json()),
      fetch("/api/residents").then((r) => r.json()),
      fetch("/api/events").then((r) => r.json()),
    ]).then(([me, resData, evData]) => {
      setUser(me.user ?? null);
      setResidents(resData.residents ?? []);
      setEvents(evData.events ?? []);
    });
  }, []);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  function openCreateModal(defaultType: TransactionType = "masuk") {
    setEditingId(null);
    setForm({
      ...emptyForm,
      date: getTodayISO(),
      type: defaultType,
      category:
        defaultType === "masuk" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
    });
    setFormError("");
    setModalOpen(true);
  }

  function openEditModal(tx: Transaction) {
    setEditingId(tx.id);
    setForm({
      date: tx.date.slice(0, 10),
      type: tx.type,
      category: tx.category,
      description: tx.description,
      amount: String(tx.amount),
      payment_method: tx.payment_method,
      reference_no: tx.reference_no ?? "",
      resident_id: tx.resident_id ? String(tx.resident_id) : "",
      event_id: tx.event_id ? String(tx.event_id) : "",
    });
    setFormError("");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      const payload = {
        ...form,
        amount: Number(form.amount),
        resident_id: form.resident_id ? Number(form.resident_id) : null,
        event_id: form.event_id ? Number(form.event_id) : null,
      };
      const url = editingId
        ? `/api/transactions/${editingId}`
        : "/api/transactions";
      const method = editingId ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Gagal menyimpan transaksi.");
        return;
      }
      setModalOpen(false);
      fetchTransactions();
    } catch {
      setFormError("Terjadi kesalahan jaringan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(tx: Transaction) {
    if (
      !window.confirm(
        `Hapus transaksi "${tx.description}" senilai ${formatRupiah(tx.amount)}?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/transactions/${tx.id}`, { method: "DELETE" });
    if (res.ok) {
      fetchTransactions();
    }
  }

  const allCategories = Array.from(
    new Set([...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES])
  );
  const modalCategories =
    form.type === "masuk" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const yearOptions = [
    now.getFullYear() + 1,
    now.getFullYear(),
    now.getFullYear() - 1,
    now.getFullYear() - 2,
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Kas Masuk & Keluar
          </h1>
          <p className="text-sm text-slate-500">
            Buku pencatatan pemasukan dan pengeluaran kas RT secara transparan
          </p>
        </div>

        {canManage ? (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => openCreateModal("masuk")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Catat Pemasukan
            </button>
            <button
              onClick={() => openCreateModal("keluar")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-rose-700 transition cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Catat Pengeluaran
            </button>
          </div>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 self-start">
            <Eye className="h-3.5 w-3.5" />
            Mode Lihat Saja (Warga)
          </span>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-emerald-600 p-4 text-white shadow-xs">
          <div className="flex items-center justify-between text-xs text-emerald-100">
            <span>Saldo Kas Real-Time</span>
            <Wallet className="h-4 w-4" />
          </div>
          <p className="mt-2 text-xl font-bold">
            {formatRupiah(summary.currentBalance)}
          </p>
        </div>
        <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
          <p className="text-xs text-slate-500">Total Pemasukan (Filter)</p>
          <p className="mt-2 text-xl font-bold text-emerald-600">
            +{formatRupiah(summary.totalIncome)}
          </p>
        </div>
        <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
          <p className="text-xs text-slate-500">Total Pengeluaran (Filter)</p>
          <p className="mt-2 text-xl font-bold text-rose-600">
            -{formatRupiah(summary.totalExpense)}
          </p>
        </div>
        <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
          <p className="text-xs text-slate-500">Selisih Periode Filter</p>
          <p
            className={`mt-2 text-xl font-bold ${
              summary.net >= 0 ? "text-slate-900" : "text-rose-600"
            }`}
          >
            {formatRupiah(summary.net)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200/80">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari keterangan, no. bukti, nama warga..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:bg-white"
            />
          </div>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:bg-white"
          >
            <option value="">Semua Jenis</option>
            <option value="masuk">Kas Masuk</option>
            <option value="keluar">Kas Keluar</option>
          </select>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:bg-white"
          >
            <option value="">Semua Kategori</option>
            {allCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-sm outline-none focus:border-emerald-500 focus:bg-white"
            >
              <option value="">Semua Bln</option>
              {MONTH_NAMES.map((m, i) => (
                <option key={m} value={String(i + 1)}>
                  {m}
                </option>
              ))}
            </select>
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              className="w-24 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-sm outline-none focus:border-emerald-500 focus:bg-white"
            >
              <option value="">Semua</option>
              {yearOptions.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/80 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">
            Memuat data transaksi...
          </div>
        ) : transactions.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ada transaksi yang cocok dengan filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tanggal</th>
                  <th className="px-4 py-3 font-semibold">Keterangan</th>
                  <th className="px-4 py-3 font-semibold">Kategori</th>
                  <th className="px-4 py-3 font-semibold">Metode</th>
                  <th className="px-4 py-3 font-semibold text-right">Nominal</th>
                  {canManage && (
                    <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((tx) => {
                  const isIn = tx.type === "masuk";
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/60 transition">
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600">
                        <p className="font-medium text-slate-800">
                          {formatDateID(tx.date)}
                        </p>
                        {tx.reference_no && (
                          <p className="text-[11px] text-slate-400">
                            #{tx.reference_no}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 min-w-56">
                        <div className="flex items-start gap-2.5">
                          <span
                            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                              isIn
                                ? "bg-emerald-50 text-emerald-600"
                                : "bg-rose-50 text-rose-600"
                            }`}
                          >
                            {isIn ? (
                              <ArrowDownLeft className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div>
                            <p className="font-medium text-slate-800">
                              {tx.description}
                            </p>
                            <div className="mt-0.5 flex flex-wrap gap-2 text-[11px] text-slate-400">
                              {tx.resident_name && (
                                <span>
                                  Warga: {tx.resident_name} ({tx.resident_block})
                                </span>
                              )}
                              {tx.event_title && (
                                <span className="text-teal-600">
                                  Kegiatan: {tx.event_title}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                          {tx.category}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs uppercase text-slate-500">
                        {tx.payment_method}
                      </td>
                      <td
                        className={`px-4 py-3.5 whitespace-nowrap text-right font-semibold ${
                          isIn ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {isIn ? "+" : "-"}
                        {formatRupiah(tx.amount)}
                      </td>
                      {canManage && (
                        <td className="px-4 py-3.5 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => openEditModal(tx)}
                              title="Edit"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-emerald-600 transition cursor-pointer"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(tx)}
                              title="Hapus"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Form */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl ring-1 ring-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? "Edit Transaksi Kas" : "Catat Transaksi Kas Baru"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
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

              {/* Type Switch */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      type: "masuk",
                      category: INCOME_CATEGORIES[0],
                    }))
                  }
                  className={`rounded-xl border py-2.5 text-sm font-semibold transition cursor-pointer ${
                    form.type === "masuk"
                      ? "bg-emerald-50 border-emerald-500 text-emerald-700"
                      : "border-slate-200 text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  Kas Masuk (+)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      type: "keluar",
                      category: EXPENSE_CATEGORIES[0],
                    }))
                  }
                  className={`rounded-xl border py-2.5 text-sm font-semibold transition cursor-pointer ${
                    form.type === "keluar"
                      ? "bg-rose-50 border-rose-500 text-rose-700"
                      : "border-slate-200 text-slate-500 hover:bg-slate-50"
                  }`}
                >
                  Kas Keluar (-)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nominal (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={form.amount}
                    onChange={(e) =>
                      setForm({ ...form, amount: e.target.value })
                    }
                    placeholder="50000"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kategori
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  >
                    {modalCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Metode Pembayaran
                  </label>
                  <select
                    value={form.payment_method}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        payment_method: e.target.value as PaymentMethod,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  >
                    <option value="tunai">Tunai</option>
                    <option value="transfer">Transfer Bank</option>
                    <option value="qris">QRIS</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Keterangan
                </label>
                <textarea
                  required
                  rows={2}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Contoh: Pembelian lampu LED untuk pos ronda"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    No. Bukti / Kuitansi (Opsional)
                  </label>
                  <input
                    type="text"
                    value={form.reference_no}
                    onChange={(e) =>
                      setForm({ ...form, reference_no: e.target.value })
                    }
                    placeholder="KWT-001"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Terkait Warga (Opsional)
                  </label>
                  <select
                    value={form.resident_id}
                    onChange={(e) =>
                      setForm({ ...form, resident_id: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  >
                    <option value="">-- Tidak dipilih --</option>
                    {residents.map((r) => (
                      <option key={r.id} value={String(r.id)}>
                        {r.block_house} - {r.head_of_family}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Terkait Kegiatan RT (Opsional)
                </label>
                <select
                  value={form.event_id}
                  onChange={(e) =>
                    setForm({ ...form, event_id: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                >
                  <option value="">-- Tidak terkait kegiatan --</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={String(ev.id)}>
                      {ev.title} ({formatDateID(ev.event_date)})
                    </option>
                  ))}
                </select>
              </div>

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
                  {saving ? "Menyimpan..." : "Simpan Transaksi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
