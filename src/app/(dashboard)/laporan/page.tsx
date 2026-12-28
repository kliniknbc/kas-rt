"use client";

import React, { useCallback, useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { Download, FileSpreadsheet, Printer } from "lucide-react";
import { csvEscape, formatDateID, formatRupiah, getTodayISO } from "@/lib/format";
import { MONTH_NAMES, type RTSettings } from "@/lib/types";

interface ReportData {
  mode: "monthly" | "yearly";
  year: number;
  month: number;
  periodLabel: string;
  settings: RTSettings;
  summary: {
    openingBalance: number;
    periodIncome: number;
    periodExpense: number;
    netChange: number;
    closingBalance: number;
  };
  incomeByCategory: Array<{ category: string; total: number }>;
  expenseByCategory: Array<{ category: string; total: number }>;
  monthlyBreakdown: Array<{
    month: number;
    label: string;
    income: number;
    expense: number;
    net: number;
  }>;
  transactions: Array<{
    id: number;
    date: string;
    type: "masuk" | "keluar";
    category: string;
    description: string;
    amount: number;
    payment_method: string;
    reference_no: string;
    running_balance: number;
  }>;
  duesRows: Array<{
    resident_id: number;
    head_of_family: string;
    block_house: string;
    status: string;
    paid_months: number;
    total_paid: number;
    paid_at: string;
  }>;
}

export default function LaporanPage() {
  const now = new Date();
  const [mode, setMode] = useState<"monthly" | "yearly">("monthly");
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/reports?mode=${mode}&year=${year}&month=${month}`
      );
      const data = await res.json();
      setReport(data);
    } finally {
      setLoading(false);
    }
  }, [mode, year, month]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  function handleExportCSV() {
    if (!report) return;
    const headers = [
      "Tanggal",
      "No. Bukti",
      "Jenis",
      "Kategori",
      "Keterangan",
      "Metode",
      "Pemasukan (Rp)",
      "Pengeluaran (Rp)",
      "Saldo Berjalan (Rp)",
    ];

    const lines = [
      `Laporan Keuangan Kas ${report.settings.rt_name} - ${report.periodLabel}`,
      `Saldo Awal Periode,${report.summary.openingBalance}`,
      `Total Pemasukan,${report.summary.periodIncome}`,
      `Total Pengeluaran,${report.summary.periodExpense}`,
      `Saldo Akhir Periode,${report.summary.closingBalance}`,
      "",
      headers.map(csvEscape).join(","),
      ...report.transactions.map((tx) =>
        [
          tx.date,
          tx.reference_no || "-",
          tx.type === "masuk" ? "Masuk" : "Keluar",
          tx.category,
          tx.description,
          tx.payment_method.toUpperCase(),
          tx.type === "masuk" ? tx.amount : 0,
          tx.type === "keluar" ? tx.amount : 0,
          tx.running_balance,
        ]
          .map(csvEscape)
          .join(",")
      ),
    ];

    const bom = "\uFEFF";
    const blob = new Blob([bom + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const slug =
      mode === "monthly"
        ? `${year}-${String(month).padStart(2, "0")}`
        : `${year}`;
    a.download = `Laporan-Kas-RT-${slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleExportExcel() {
    if (!report) return;
    const wb = XLSX.utils.book_new();

    // Sheet 1: Ringkasan
    const summaryRows = [
      [`LAPORAN KEUANGAN KAS ${report.settings.rt_name.toUpperCase()}`],
      [report.settings.area_name],
      [`Periode: ${report.periodLabel}`],
      [],
      ["Keterangan", "Jumlah (Rp)"],
      ["Saldo Awal Periode", report.summary.openingBalance],
      ["Total Pemasukan", report.summary.periodIncome],
      ["Total Pengeluaran", report.summary.periodExpense],
      ["Selisih (Surplus/Defisit)", report.summary.netChange],
      ["Saldo Akhir Periode", report.summary.closingBalance],
      [],
      ["RINCIAN PEMASUKAN PER KATEGORI", "Jumlah (Rp)"],
      ...report.incomeByCategory.map((c) => [c.category, c.total]),
      [],
      ["RINCIAN PENGELUARAN PER KATEGORI", "Jumlah (Rp)"],
      ...report.expenseByCategory.map((c) => [c.category, c.total]),
    ];
    const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
    wsSummary["!cols"] = [{ wch: 38 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, wsSummary, "Ringkasan");

    // Sheet 2: Buku Kas
    const txRows = [
      [
        "No",
        "Tanggal",
        "No. Bukti",
        "Kategori",
        "Keterangan",
        "Metode",
        "Masuk (Rp)",
        "Keluar (Rp)",
        "Saldo (Rp)",
      ],
      [
        "",
        "",
        "",
        "",
        "Saldo Awal Periode",
        "",
        "",
        "",
        report.summary.openingBalance,
      ],
      ...report.transactions.map((tx, idx) => [
        idx + 1,
        tx.date,
        tx.reference_no || "-",
        tx.category,
        tx.description,
        tx.payment_method.toUpperCase(),
        tx.type === "masuk" ? tx.amount : 0,
        tx.type === "keluar" ? tx.amount : 0,
        tx.running_balance,
      ]),
    ];
    const wsTx = XLSX.utils.aoa_to_sheet(txRows);
    wsTx["!cols"] = [
      { wch: 5 },
      { wch: 12 },
      { wch: 16 },
      { wch: 22 },
      { wch: 42 },
      { wch: 10 },
      { wch: 15 },
      { wch: 15 },
      { wch: 16 },
    ];
    XLSX.utils.book_append_sheet(wb, wsTx, "Buku Kas");

    // Sheet 3: Rekap Iuran Warga
    const duesSheetRows = [
      ["No", "Blok / Rumah", "Kepala Keluarga", "Status Iuran", "Total Dibayar (Rp)", "Tanggal Bayar"],
      ...report.duesRows.map((d, idx) => [
        idx + 1,
        d.block_house,
        d.head_of_family,
        d.status,
        d.total_paid,
        d.paid_at,
      ]),
    ];
    const wsDues = XLSX.utils.aoa_to_sheet(duesSheetRows);
    wsDues["!cols"] = [
      { wch: 5 },
      { wch: 16 },
      { wch: 26 },
      { wch: 16 },
      { wch: 18 },
      { wch: 14 },
    ];
    XLSX.utils.book_append_sheet(wb, wsDues, "Rekap Iuran");

    const slug =
      mode === "monthly"
        ? `${year}-${String(month).padStart(2, "0")}`
        : `${year}`;
    XLSX.writeFile(wb, `Laporan-Kas-RT-${slug}.xlsx`);
  }

  const yearOptions = [
    now.getFullYear() + 1,
    now.getFullYear(),
    now.getFullYear() - 1,
    now.getFullYear() - 2,
  ];

  return (
    <div className="space-y-6">
      {/* Screen Header & Controls */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Laporan Keuangan & Export
          </h1>
          <p className="text-sm text-slate-500">
            Laporan kas bulanan/tahunan resmi lengkap dengan export PDF, Excel, dan CSV
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => window.print()}
            disabled={!report}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Cetak / Simpan PDF
          </button>
          <button
            onClick={handleExportExcel}
            disabled={!report}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel (.xlsx)
          </button>
          <button
            onClick={handleExportCSV}
            disabled={!report}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Period Selector */}
      <div className="no-print rounded-2xl bg-white p-4 ring-1 ring-slate-200/80 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-sm">
          <button
            onClick={() => setMode("monthly")}
            className={`rounded-lg px-4 py-1.5 font-semibold transition cursor-pointer ${
              mode === "monthly"
                ? "bg-white text-emerald-700 shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Laporan Bulanan
          </button>
          <button
            onClick={() => setMode("yearly")}
            className={`rounded-lg px-4 py-1.5 font-semibold transition cursor-pointer ${
              mode === "yearly"
                ? "bg-white text-emerald-700 shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Laporan Tahunan
          </button>
        </div>

        {mode === "monthly" && (
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm font-medium outline-none focus:border-emerald-500 focus:bg-white"
          >
            {MONTH_NAMES.map((m, idx) => (
              <option key={m} value={idx + 1}>
                {m}
              </option>
            ))}
          </select>
        )}

        <select
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm font-medium outline-none focus:border-emerald-500 focus:bg-white"
        >
          {yearOptions.map((y) => (
            <option key={y} value={y}>
              Tahun {y}
            </option>
          ))}
        </select>
      </div>

      {loading || !report ? (
        <div className="rounded-2xl bg-white p-10 text-center text-sm text-slate-400 ring-1 ring-slate-200/80">
          Menyiapkan laporan keuangan...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Formal Print Header (visible when printing to PDF) */}
          <div className="print-only border-b-2 border-slate-800 pb-4 mb-6 text-center">
            <h1 className="text-xl font-bold uppercase tracking-wide text-slate-900">
              LAPORAN KEUANGAN KAS {report.settings.rt_name}
            </h1>
            <p className="text-sm text-slate-700 mt-0.5">
              {report.settings.area_name}
            </p>
            <p className="text-xs font-semibold text-slate-600 mt-1">
              Periode: {report.periodLabel} · Dicetak tanggal {formatDateID(getTodayISO())}
            </p>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print-break-avoid">
            <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
              <p className="text-xs text-slate-500">Saldo Awal Periode</p>
              <p className="mt-1.5 text-lg sm:text-xl font-bold text-slate-800">
                {formatRupiah(report.summary.openingBalance)}
              </p>
            </div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
              <p className="text-xs text-slate-500">Total Pemasukan</p>
              <p className="mt-1.5 text-lg sm:text-xl font-bold text-emerald-600">
                +{formatRupiah(report.summary.periodIncome)}
              </p>
            </div>
            <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200/80">
              <p className="text-xs text-slate-500">Total Pengeluaran</p>
              <p className="mt-1.5 text-lg sm:text-xl font-bold text-rose-600">
                -{formatRupiah(report.summary.periodExpense)}
              </p>
            </div>
            <div className="rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
              <p className="text-xs text-emerald-800 font-medium">
                Saldo Akhir ({report.periodLabel})
              </p>
              <p className="mt-1.5 text-lg sm:text-xl font-bold text-emerald-900">
                {formatRupiah(report.summary.closingBalance)}
              </p>
            </div>
          </div>

          {/* Category Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print-break-avoid">
            <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/80">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                Rincian Pemasukan per Kategori
              </h2>
              {report.incomeByCategory.length === 0 ? (
                <p className="text-xs text-slate-400">Tidak ada pemasukan.</p>
              ) : (
                <div className="space-y-2">
                  {report.incomeByCategory.map((item) => (
                    <div
                      key={item.category}
                      className="flex items-center justify-between text-sm"
                    >
                      <span className="text-slate-600">{item.category}</span>
                      <span className="font-semibold text-emerald-700">
                        {formatRupiah(item.total)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white p-5 ring-1 ring-slate-200/80">
              <h2 className="text-sm font-bold text-slate-900 mb-3">
                Rincian Pengeluaran per Kategori
              </h2>
              {report.expenseByCategory.length === 0 ? (
                <p className="text-xs text-slate-400">Tidak ada pengeluaran.</p>
              ) : (
                <div className="space-y-2">
                  {report.expenseByCategory.map((item) => (
                    <div
                      key={item.category}
                      className="flex items-center justify-between text-sm"
                    >
                      <span className="text-slate-600">{item.category}</span>
                      <span className="font-semibold text-rose-700">
                        {formatRupiah(item.total)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Yearly Monthly Breakdown */}
          {report.mode === "yearly" && report.monthlyBreakdown.length > 0 && (
            <div className="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/80 overflow-hidden print-break-avoid">
              <div className="border-b border-slate-100 px-5 py-3.5">
                <h2 className="text-sm font-bold text-slate-900">
                  Rekapitulasi Bulanan Tahun {report.year}
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Bulan</th>
                      <th className="px-4 py-2.5 font-semibold text-right">Pemasukan</th>
                      <th className="px-4 py-2.5 font-semibold text-right">Pengeluaran</th>
                      <th className="px-4 py-2.5 font-semibold text-right">Surplus / Defisit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.monthlyBreakdown.map((m) => (
                      <tr key={m.month}>
                        <td className="px-4 py-2.5 font-medium text-slate-800">
                          {m.label}
                        </td>
                        <td className="px-4 py-2.5 text-right text-emerald-700">
                          {formatRupiah(m.income)}
                        </td>
                        <td className="px-4 py-2.5 text-right text-rose-700">
                          {formatRupiah(m.expense)}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-semibold ${
                            m.net >= 0 ? "text-slate-800" : "text-rose-700"
                          }`}
                        >
                          {formatRupiah(m.net)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Buku Kas Detail */}
          <div className="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200/80 overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">
                Buku Kas Detail ({report.periodLabel})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Tanggal</th>
                    <th className="px-3.5 py-2.5 font-semibold">Keterangan</th>
                    <th className="px-3.5 py-2.5 font-semibold">Kategori</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Masuk</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Keluar</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Saldo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr className="bg-slate-50/70 font-semibold text-slate-700">
                    <td className="px-3.5 py-2.5" colSpan={5}>
                      Saldo Awal Periode {report.periodLabel}
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      {formatRupiah(report.summary.openingBalance)}
                    </td>
                  </tr>
                  {report.transactions.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-6 text-center text-slate-400"
                      >
                        Tidak ada mutasi transaksi pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    report.transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-600">
                          {formatDateID(tx.date)}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-800">
                          {tx.description}
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-500">
                          {tx.category}
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap text-right text-emerald-700 font-medium">
                          {tx.type === "masuk" ? formatRupiah(tx.amount) : "-"}
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap text-right text-rose-700 font-medium">
                          {tx.type === "keluar" ? formatRupiah(tx.amount) : "-"}
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap text-right font-semibold text-slate-800">
                          {formatRupiah(tx.running_balance)}
                        </td>
                      </tr>
                    ))
                  )}
                  <tr className="bg-emerald-50/70 font-bold text-slate-900">
                    <td className="px-3.5 py-3" colSpan={3}>
                      Total Mutasi & Saldo Akhir
                    </td>
                    <td className="px-3.5 py-3 text-right text-emerald-700">
                      {formatRupiah(report.summary.periodIncome)}
                    </td>
                    <td className="px-3.5 py-3 text-right text-rose-700">
                      {formatRupiah(report.summary.periodExpense)}
                    </td>
                    <td className="px-3.5 py-3 text-right text-emerald-900">
                      {formatRupiah(report.summary.closingBalance)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Print Signatures */}
          <div className="print-only print-break-avoid mt-10 pt-4">
            <div className="grid grid-cols-2 gap-8 text-center text-sm">
              <div>
                <p className="text-slate-600">Mengetahui,</p>
                <p className="font-semibold text-slate-900">
                  Ketua {report.settings.rt_name}
                </p>
                <div className="h-20" />
                <p className="font-bold underline text-slate-900">
                  {report.settings.ketua_rt}
                </p>
              </div>
              <div>
                <p className="text-slate-600">Dibuat oleh,</p>
                <p className="font-semibold text-slate-900">
                  Bendahara {report.settings.rt_name}
                </p>
                <div className="h-20" />
                <p className="font-bold underline text-slate-900">
                  {report.settings.bendahara_name}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
