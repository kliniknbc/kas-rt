"use client";

import React, { useCallback, useEffect, useState } from "react";
import * as XLSX from "xlsx";
import {
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Grid3X3,
  ListChecks,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import { csvEscape, formatDateID, formatRupiah, getTodayISO } from "@/lib/format";
import {
  MONTH_NAMES,
  type DuesPayment,
  type PaymentMethod,
  type Resident,
  type SessionUser,
} from "@/lib/types";

interface DuesRow {
  resident: Resident;
  payment: DuesPayment | null;
  status: "lunas" | "belum";
  amount: number;
  months: Record<
    number,
    { status: "lunas" | "belum"; amount: number; paid_at: string | null }
  >;
}

interface DuesSummary {
  totalResidents: number;
  paidCount: number;
  unpaidCount: number;
  totalCollected: number;
  totalTarget: number;
  totalOutstanding: number;
}

const emptyResidentForm = {
  kk_number: "",
  head_of_family: "",
  block_house: "",
  phone: "",
  status: "aktif" as "aktif" | "nonaktif",
  monthly_fee: "50000",
  notes: "",
};

export default function WargaIuranPage() {
  const now = new Date();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [defaultFee, setDefaultFee] = useState(50000);
  const [activeTab, setActiveTab] = useState<"iuran" | "warga">("iuran");

  // Dues state
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [duesView, setDuesView] = useState<"monthly" | "matrix">("monthly");
  const [statusFilter, setStatusFilter] = useState<"all" | "lunas" | "belum">("all");
  const [duesSearch, setDuesSearch] = useState("");
  const [duesRows, setDuesRows] = useState<DuesRow[]>([]);
  const [duesSummary, setDuesSummary] = useState<DuesSummary>({
    totalResidents: 0,
    paidCount: 0,
    unpaidCount: 0,
    totalCollected: 0,
    totalTarget: 0,
    totalOutstanding: 0,
  });
  const [loadingDues, setLoadingDues] = useState(true);

  // Pay modal
  const [payTarget, setPayTarget] = useState<{
    resident: Resident;
    year: number;
    month: number;
  } | null>(null);
  const [payForm, setPayForm] = useState({
    amount: "50000",
    payment_method: "tunai" as PaymentMethod,
    paid_at: getTodayISO(),
    notes: "",
  });
  const [savingPay, setSavingPay] = useState(false);

  // Residents state
  const [residents, setResidents] = useState<Resident[]>([]);
  const [resSearch, setResSearch] = useState("");
  const [loadingRes, setLoadingRes] = useState(true);
  const [resModalOpen, setResModalOpen] = useState(false);
  const [editingResId, setEditingResId] = useState<number | null>(null);
  const [resForm, setResForm] = useState(emptyResidentForm);
  const [savingRes, setSavingRes] = useState(false);
  const [resError, setResError] = useState("");

  const canManage = user?.role === "admin" || user?.role === "bendahara";

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        setUser(d.user ?? null);
        if (d.settings?.default_monthly_fee) {
          setDefaultFee(d.settings.default_monthly_fee);
        }
      });
  }, []);

  const fetchDues = useCallback(async () => {
    setLoadingDues(true);
    try {
      const res = await fetch(`/api/dues?year=${year}&month=${month}`);
      const data = await res.json();
      setDuesRows(data.rows ?? []);
      if (data.summary) setDuesSummary(data.summary);
    } finally {
      setLoadingDues(false);
    }
  }, [year, month]);

  const fetchResidents = useCallback(async () => {
    setLoadingRes(true);
    try {
      const params = new URLSearchParams();
      if (resSearch.trim()) params.set("search", resSearch.trim());
      const res = await fetch(`/api/residents?${params.toString()}`);
      const data = await res.json();
      setResidents(data.residents ?? []);
    } finally {
      setLoadingRes(false);
    }
  }, [resSearch]);

  useEffect(() => {
    fetchDues();
  }, [fetchDues]);

  useEffect(() => {
    fetchResidents();
  }, [fetchResidents]);

  function openPayModal(resident: Resident, targetYear: number, targetMonth: number) {
    setPayTarget({ resident, year: targetYear, month: targetMonth });
    setPayForm({
      amount: String(resident.monthly_fee || defaultFee),
      payment_method: "tunai",
      paid_at: getTodayISO(),
      notes: "",
    });
  }

  async function handleConfirmPay(e: React.FormEvent) {
    e.preventDefault();
    if (!payTarget) return;
    setSavingPay(true);
    try {
      const res = await fetch("/api/dues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resident_id: payTarget.resident.id,
          year: payTarget.year,
          month: payTarget.month,
          status: "lunas",
          amount: Number(payForm.amount),
          payment_method: payForm.payment_method,
          paid_at: payForm.paid_at,
          notes: payForm.notes,
        }),
      });
      if (res.ok) {
        setPayTarget(null);
        fetchDues();
      }
    } finally {
      setSavingPay(false);
    }
  }

  async function handleRevertDues(resident: Resident, targetYear: number, targetMonth: number) {
    if (
      !window.confirm(
        `Batalkan status LUNAS iuran ${MONTH_NAMES[targetMonth - 1]} ${targetYear} untuk ${resident.head_of_family}? Transaksi kas terkait juga akan dihapus.`
      )
    ) {
      return;
    }
    const res = await fetch("/api/dues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        resident_id: resident.id,
        year: targetYear,
        month: targetMonth,
        status: "belum",
      }),
    });
    if (res.ok) {
      fetchDues();
    }
  }

  function openAddResident() {
    setEditingResId(null);
    setResForm({ ...emptyResidentForm, monthly_fee: String(defaultFee) });
    setResError("");
    setResModalOpen(true);
  }

  function openEditResident(r: Resident) {
    setEditingResId(r.id);
    setResForm({
      kk_number: r.kk_number,
      head_of_family: r.head_of_family,
      block_house: r.block_house,
      phone: r.phone,
      status: r.status,
      monthly_fee: String(r.monthly_fee),
      notes: r.notes,
    });
    setResError("");
    setResModalOpen(true);
  }

  async function handleSaveResident(e: React.FormEvent) {
    e.preventDefault();
    setResError("");
    setSavingRes(true);
    try {
      const url = editingResId
        ? `/api/residents/${editingResId}`
        : "/api/residents";
      const method = editingResId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...resForm,
          monthly_fee: Number(resForm.monthly_fee),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResError(data.error || "Gagal menyimpan data warga.");
        return;
      }
      setResModalOpen(false);
      fetchResidents();
      fetchDues();
    } finally {
      setSavingRes(false);
    }
  }

  async function handleDeleteResident(r: Resident) {
    if (
      !window.confirm(
        `Hapus data warga "${r.head_of_family} (${r.block_house})"? Riwayat iuran warga ini juga akan terhapus.`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/residents/${r.id}`, { method: "DELETE" });
    if (res.ok) {
      fetchResidents();
      fetchDues();
    }
  }

  const filteredDues = duesRows.filter((row) => {
    if (statusFilter !== "all" && row.status !== statusFilter) return false;
    if (duesSearch.trim()) {
      const q = duesSearch.toLowerCase();
      return (
        row.resident.head_of_family.toLowerCase().includes(q) ||
        row.resident.block_house.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const yearOptions = [
    now.getFullYear() + 1,
    now.getFullYear(),
    now.getFullYear() - 1,
    now.getFullYear() - 2,
  ];

  const paidPct =
    duesSummary.totalResidents > 0
      ? Math.round((duesSummary.paidCount / duesSummary.totalResidents) * 100)
      : 0;

  function handleExportCSV() {
    if (activeTab === "warga") {
      if (residents.length === 0) return;
      const headers = [
        "No",
        "Blok / Rumah",
        "Kepala Keluarga",
        "No. KK",
        "No. HP",
        "Iuran Bulanan (Rp)",
        "Status",
        "Catatan",
      ];
      const lines = [
        headers.map(csvEscape).join(","),
        ...residents.map((r, idx) =>
          [
            idx + 1,
            r.block_house,
            r.head_of_family,
            r.kk_number || "-",
            r.phone || "-",
            r.monthly_fee,
            r.status,
            r.notes || "",
          ]
            .map(csvEscape)
            .join(",")
        ),
      ];
      const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Data-Warga-RT-${getTodayISO()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    if (duesRows.length === 0) return;
    const headers = [
      "No",
      "Blok / Rumah",
      "Kepala Keluarga",
      ...MONTH_NAMES,
      "Total Lunas (Rp)",
    ];
    const lines = [
      headers.map(csvEscape).join(","),
      ...duesRows.map((row, idx) => {
        let totalPaid = 0;
        const mCols = MONTH_NAMES.map((_, i) => {
          const cell = row.months[i + 1];
          if (cell?.status === "lunas") {
            totalPaid += cell.amount;
            return cell.amount;
          }
          return 0;
        });
        return [
          idx + 1,
          row.resident.block_house,
          row.resident.head_of_family,
          ...mCols,
          totalPaid,
        ]
          .map(csvEscape)
          .join(",");
      }),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Rekap-Iuran-Warga-${year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleExportExcel() {
    if (residents.length === 0 && duesRows.length === 0) return;
    const wb = XLSX.utils.book_new();

    // Sheet 1: Daftar Warga
    const residentSheetRows = [
      [
        "No",
        "Blok / Rumah",
        "Kepala Keluarga",
        "No. KK",
        "No. HP",
        "Iuran Bulanan (Rp)",
        "Status",
        "Catatan",
      ],
      ...residents.map((r, idx) => [
        idx + 1,
        r.block_house,
        r.head_of_family,
        r.kk_number || "-",
        r.phone || "-",
        r.monthly_fee,
        r.status === "aktif" ? "Aktif" : "Nonaktif",
        r.notes || "",
      ]),
    ];
    const wsResidents = XLSX.utils.aoa_to_sheet(residentSheetRows);
    wsResidents["!cols"] = [
      { wch: 5 },
      { wch: 16 },
      { wch: 24 },
      { wch: 18 },
      { wch: 16 },
      { wch: 18 },
      { wch: 10 },
      { wch: 30 },
    ];

    // Sheet 2: Rekap Iuran 12 Bulan
    const monthlyTotals = Array(12).fill(0) as number[];
    let grandTotal = 0;
    const duesMatrixRows = [
      [`REKAP IURAN BULANAN WARGA TAHUN ${year}`],
      [],
      ["No", "Blok / Rumah", "Kepala Keluarga", ...MONTH_NAMES, "Total (Rp)"],
      ...duesRows.map((row, idx) => {
        let rowTotal = 0;
        const mCols = MONTH_NAMES.map((_, i) => {
          const cell = row.months[i + 1];
          if (cell?.status === "lunas") {
            monthlyTotals[i] += cell.amount;
            rowTotal += cell.amount;
            return cell.amount;
          }
          return 0;
        });
        grandTotal += rowTotal;
        return [
          idx + 1,
          row.resident.block_house,
          row.resident.head_of_family,
          ...mCols,
          rowTotal,
        ];
      }),
      ["", "", "TOTAL", ...monthlyTotals, grandTotal],
    ];
    const wsDues = XLSX.utils.aoa_to_sheet(duesMatrixRows);
    wsDues["!cols"] = [
      { wch: 5 },
      { wch: 16 },
      { wch: 24 },
      ...MONTH_NAMES.map(() => ({ wch: 12 })),
      { wch: 16 },
    ];

    if (activeTab === "warga") {
      XLSX.utils.book_append_sheet(wb, wsResidents, "Daftar Warga");
      XLSX.utils.book_append_sheet(wb, wsDues, `Rekap Iuran ${year}`);
      XLSX.writeFile(wb, `Data-Warga-RT-${getTodayISO()}.xlsx`);
    } else {
      XLSX.utils.book_append_sheet(wb, wsDues, `Rekap Iuran ${year}`);
      XLSX.utils.book_append_sheet(wb, wsResidents, "Daftar Warga");
      XLSX.writeFile(wb, `Rekap-Iuran-Warga-${year}.xlsx`);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Data Warga & Iuran Bulanan
          </h1>
          <p className="text-sm text-slate-500">
            Pantau status pembayaran iuran warga (otomatis tercatat ke Kas RT) dan kelola daftar KK
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportExcel}
            disabled={residents.length === 0 && duesRows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 transition disabled:opacity-50 cursor-pointer"
            title="Download Excel (.xlsx) berisi Daftar Warga dan Rekap Iuran 12 Bulan"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel
          </button>
          <button
            onClick={handleExportCSV}
            disabled={activeTab === "warga" ? residents.length === 0 : duesRows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition disabled:opacity-50 cursor-pointer"
            title="Download CSV (.csv)"
          >
            <Download className="h-4 w-4" />
            CSV
          </button>
          {canManage && (
            <button
              onClick={openAddResident}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 transition cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              Tambah Warga
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-xl bg-white p-1 ring-1 ring-slate-200/80 shadow-xs">
        <button
          onClick={() => setActiveTab("iuran")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition cursor-pointer ${
            activeTab === "iuran"
              ? "bg-emerald-600 text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <ListChecks className="h-4 w-4" />
          Pelacakan Iuran
        </button>
        <button
          onClick={() => setActiveTab("warga")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition cursor-pointer ${
            activeTab === "warga"
              ? "bg-emerald-600 text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Plus className="h-4 w-4" />
          Daftar Warga ({residents.length} KK)
        </button>
      </div>

      {activeTab === "iuran" ? (
        <div className="space-y-5">
          {/* Dues KPI */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
              <p className="text-xs text-slate-500">
                Status Lunas ({MONTH_NAMES[month - 1]} {year})
              </p>
              <p className="mt-1.5 text-xl font-bold text-emerald-600">
                {duesSummary.paidCount} / {duesSummary.totalResidents} KK ({paidPct}%)
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full bg-emerald-500 rounded-full"
                  style={{ width: `${paidPct}%` }}
                />
              </div>
            </div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
              <p className="text-xs text-slate-500">Total Iuran Terkumpul</p>
              <p className="mt-1.5 text-xl font-bold text-slate-900">
                {formatRupiah(duesSummary.totalCollected)}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Target: {formatRupiah(duesSummary.totalTarget)}
              </p>
            </div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
              <p className="text-xs text-slate-500">Belum Lunas / Tunggakan</p>
              <p className="mt-1.5 text-xl font-bold text-amber-600">
                {duesSummary.unpaidCount} KK ({formatRupiah(duesSummary.totalOutstanding)})
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Bulan {MONTH_NAMES[month - 1]} {year}
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium outline-none focus:border-emerald-500 focus:bg-white"
              >
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm font-medium outline-none focus:border-emerald-500 focus:bg-white"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>

              {duesView === "monthly" && (
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs">
                  {(["all", "lunas", "belum"] as const).map((s) => (
                    <button
                      key={s}
                      onClick={() => setStatusFilter(s)}
                      className={`rounded-lg px-3 py-1.5 font-medium transition cursor-pointer ${
                        statusFilter === s
                          ? "bg-white text-slate-900 shadow-xs"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {s === "all"
                        ? "Semua"
                        : s === "lunas"
                        ? "Lunas"
                        : "Belum Lunas"}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={duesSearch}
                  onChange={(e) => setDuesSearch(e.target.value)}
                  placeholder="Cari nama atau blok..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs">
                <button
                  onClick={() => setDuesView("monthly")}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-medium cursor-pointer ${
                    duesView === "monthly"
                      ? "bg-white text-emerald-700 shadow-xs"
                      : "text-slate-500"
                  }`}
                >
                  <ListChecks className="h-3.5 w-3.5" />
                  Bulanan
                </button>
                <button
                  onClick={() => setDuesView("matrix")}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-medium cursor-pointer ${
                    duesView === "matrix"
                      ? "bg-white text-emerald-700 shadow-xs"
                      : "text-slate-500"
                  }`}
                >
                  <Grid3X3 className="h-3.5 w-3.5" />
                  Matriks {year}
                </button>
              </div>
            </div>
          </div>

          {/* Dues Content */}
          <div className="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/80 overflow-hidden">
            {loadingDues ? (
              <div className="p-8 text-center text-sm text-slate-400">
                Memuat data iuran...
              </div>
            ) : duesView === "monthly" ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Blok / Rumah</th>
                      <th className="px-4 py-3 font-semibold">Kepala Keluarga</th>
                      <th className="px-4 py-3 font-semibold">Nominal</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Tgl Bayar & Metode</th>
                      {canManage && (
                        <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredDues.map((row) => {
                      const isPaid = row.status === "lunas";
                      return (
                        <tr key={row.resident.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3.5 font-semibold text-slate-800 whitespace-nowrap">
                            {row.resident.block_house}
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-medium text-slate-800">
                              {row.resident.head_of_family}
                            </p>
                            {row.resident.phone && (
                              <p className="text-xs text-slate-400">
                                {row.resident.phone}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap font-medium text-slate-700">
                            {formatRupiah(row.amount)}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            {isPaid ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Lunas
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                                <XCircle className="h-3.5 w-3.5" />
                                Belum Lunas
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-500">
                            {isPaid && row.payment ? (
                              <div>
                                <p className="text-slate-700 font-medium">
                                  {formatDateID(row.payment.paid_at)}
                                </p>
                                <p className="uppercase text-[11px] text-slate-400">
                                  {row.payment.payment_method}
                                </p>
                              </div>
                            ) : (
                              "-"
                            )}
                          </td>
                          {canManage && (
                            <td className="px-4 py-3.5 whitespace-nowrap text-right">
                              {isPaid ? (
                                <button
                                  onClick={() =>
                                    handleRevertDues(row.resident, year, month)
                                  }
                                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition cursor-pointer"
                                >
                                  Batalkan
                                </button>
                              ) : (
                                <button
                                  onClick={() =>
                                    openPayModal(row.resident, year, month)
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition cursor-pointer"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  Tandai Lunas
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              /* 12-Month Matrix View */
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50/80 uppercase text-slate-500">
                    <tr>
                      <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 font-semibold min-w-44">
                        Warga
                      </th>
                      {MONTH_NAMES.map((m) => (
                        <th
                          key={m}
                          className="px-2 py-3 text-center font-semibold min-w-12"
                        >
                          {m.slice(0, 3)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredDues.map((row) => (
                      <tr key={row.resident.id} className="hover:bg-slate-50/50">
                        <td className="sticky left-0 z-10 bg-white px-4 py-2.5 border-r border-slate-100">
                          <p className="font-semibold text-slate-800">
                            {row.resident.block_house}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate max-w-40">
                            {row.resident.head_of_family}
                          </p>
                        </td>
                        {MONTH_NAMES.map((m, idx) => {
                          const mNum = idx + 1;
                          const cell = row.months[mNum];
                          const isPaid = cell?.status === "lunas";
                          return (
                            <td key={m} className="px-1.5 py-2.5 text-center">
                              <button
                                type="button"
                                disabled={!canManage}
                                title={`${row.resident.head_of_family} - ${m} ${year}: ${
                                  isPaid ? "Lunas" : "Belum Lunas"
                                }`}
                                onClick={() => {
                                  if (!canManage) return;
                                  if (isPaid) {
                                    handleRevertDues(row.resident, year, mNum);
                                  } else {
                                    openPayModal(row.resident, year, mNum);
                                  }
                                }}
                                className={`mx-auto flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                                  isPaid
                                    ? "bg-emerald-100 border-emerald-300 text-emerald-700"
                                    : "bg-slate-50 border-slate-200 text-slate-300 hover:border-amber-300"
                                } ${canManage ? "cursor-pointer" : "cursor-default"}`}
                              >
                                {isPaid ? <Check className="h-3.5 w-3.5" /> : "·"}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Residents List Tab */
        <div className="space-y-4">
          <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={resSearch}
                onChange={(e) => setResSearch(e.target.value)}
                placeholder="Cari nama kepala keluarga, blok, no KK, HP..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:bg-white"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/80 overflow-hidden">
            {loadingRes ? (
              <div className="p-8 text-center text-sm text-slate-400">
                Memuat daftar warga...
              </div>
            ) : residents.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Belum ada data warga.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Blok / Rumah</th>
                      <th className="px-4 py-3 font-semibold">Kepala Keluarga</th>
                      <th className="px-4 py-3 font-semibold">Kontak</th>
                      <th className="px-4 py-3 font-semibold">Iuran / Bln</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      {canManage && (
                        <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {residents.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3.5 font-semibold text-slate-800 whitespace-nowrap">
                          {r.block_house}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-slate-800">
                            {r.head_of_family}
                          </p>
                          {r.kk_number && (
                            <p className="text-xs text-slate-400">
                              KK: {r.kk_number}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600">
                          {r.phone ? (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3 w-3 text-slate-400" />
                              {r.phone}
                            </span>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap font-medium text-slate-700">
                          {formatRupiah(r.monthly_fee)}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              r.status === "aktif"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-slate-100 text-slate-500 border border-slate-200"
                            }`}
                          >
                            {r.status === "aktif" ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>
                        {canManage && (
                          <td className="px-4 py-3.5 whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => openEditResident(r)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-emerald-600 cursor-pointer"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteResident(r)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pay Dues Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl ring-1 ring-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Catat Pembayaran Iuran
                </h3>
                <p className="text-xs text-slate-500">
                  {payTarget.resident.head_of_family} ({payTarget.resident.block_house}) ·{" "}
                  {MONTH_NAMES[payTarget.month - 1]} {payTarget.year}
                </p>
              </div>
              <button
                onClick={() => setPayTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmPay} className="p-5 space-y-4">
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
                Pembayaran ini akan otomatis dicatat sebagai <strong>Kas Masuk (Iuran Bulanan)</strong>.
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nominal (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={payForm.amount}
                    onChange={(e) =>
                      setPayForm({ ...payForm, amount: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Bayar
                  </label>
                  <input
                    type="date"
                    required
                    value={payForm.paid_at}
                    onChange={(e) =>
                      setPayForm({ ...payForm, paid_at: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Metode Pembayaran
                </label>
                <select
                  value={payForm.payment_method}
                  onChange={(e) =>
                    setPayForm({
                      ...payForm,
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
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  value={payForm.notes}
                  onChange={(e) =>
                    setPayForm({ ...payForm, notes: e.target.value })
                  }
                  placeholder="Contoh: Transfer via m-Banking"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayTarget(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingPay}
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {savingPay ? "Menyimpan..." : "Simpan & Tandai Lunas"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Resident Form Modal */}
      {resModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl ring-1 ring-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingResId ? "Edit Data Warga" : "Tambah Data Warga (KK)"}
              </h3>
              <button
                onClick={() => setResModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveResident} className="p-5 space-y-4">
              {resError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
                  {resError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Kepala Keluarga *
                  </label>
                  <input
                    type="text"
                    required
                    value={resForm.head_of_family}
                    onChange={(e) =>
                      setResForm({ ...resForm, head_of_family: e.target.value })
                    }
                    placeholder="Bpk. Ahmad Fauzi"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Blok / No. Rumah *
                  </label>
                  <input
                    type="text"
                    required
                    value={resForm.block_house}
                    onChange={(e) =>
                      setResForm({ ...resForm, block_house: e.target.value })
                    }
                    placeholder="Blok C No. 01"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nomor KK (Opsional)
                  </label>
                  <input
                    type="text"
                    value={resForm.kk_number}
                    onChange={(e) =>
                      setResForm({ ...resForm, kk_number: e.target.value })
                    }
                    placeholder="3201..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    No. HP / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={resForm.phone}
                    onChange={(e) =>
                      setResForm({ ...resForm, phone: e.target.value })
                    }
                    placeholder="0812-xxxx-xxxx"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nominal Iuran / Bulan (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={resForm.monthly_fee}
                    onChange={(e) =>
                      setResForm({ ...resForm, monthly_fee: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status Warga
                  </label>
                  <select
                    value={resForm.status}
                    onChange={(e) =>
                      setResForm({
                        ...resForm,
                        status: e.target.value as "aktif" | "nonaktif",
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                  >
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif / Pindah</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan
                </label>
                <input
                  type="text"
                  value={resForm.notes}
                  onChange={(e) =>
                    setResForm({ ...resForm, notes: e.target.value })
                  }
                  placeholder="Contoh: Warga kontrak / Pengurus RT"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-emerald-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingRes}
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  {savingRes ? "Menyimpan..." : "Simpan Data Warga"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
