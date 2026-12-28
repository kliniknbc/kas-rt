"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  Pin,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { formatDateID, formatRupiah } from "@/lib/format";
import {
  EVENT_CATEGORY_LABELS,
  MONTH_NAMES,
  type RTEvent,
  type RTSettings,
  type Transaction,
} from "@/lib/types";

interface DashboardData {
  settings: RTSettings;
  balance: number;
  totalIncome: number;
  totalExpense: number;
  monthIncome: number;
  monthExpense: number;
  currentYear: number;
  currentMonth: number;
  duesSummary: {
    year: number;
    month: number;
    totalActiveResidents: number;
    paidCount: number;
    unpaidCount: number;
    totalCollected: number;
    totalTarget: number;
  };
  monthlyTrend: Array<{
    year: number;
    month: number;
    label: string;
    income: number;
    expense: number;
  }>;
  recentTransactions: Transaction[];
  upcomingEvents: RTEvent[];
  myDues: {
    residentName: string;
    blockHouse: string;
    year: number;
    paidMonths: number[];
  } | null;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((res) => res.json())
      .then((json) => setData(json))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-56 rounded-lg bg-slate-200" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-slate-200/70" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-slate-200/70" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center text-slate-500 ring-1 ring-slate-200">
        Gagal memuat data dashboard.
      </div>
    );
  }

  const duesPct =
    data.duesSummary.totalActiveResidents > 0
      ? Math.round(
          (data.duesSummary.paidCount / data.duesSummary.totalActiveResidents) * 100
        )
      : 0;

  const maxTrend = Math.max(
    1,
    ...data.monthlyTrend.flatMap((m) => [m.income, m.expense])
  );

  const curMonthName = MONTH_NAMES[data.currentMonth - 1];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Dashboard Kas {data.settings.rt_name}
          </h1>
          <p className="text-sm text-slate-500">
            Ringkasan keuangan real-time periode {curMonthName} {data.currentYear}
          </p>
        </div>
        {data.settings.bank_info && (
          <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200/80 px-3.5 py-2 text-xs text-emerald-800">
            <CreditCard className="h-4 w-4 text-emerald-600 shrink-0" />
            <span className="font-medium">Rekening Kas: {data.settings.bank_info}</span>
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-5 text-white shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-emerald-100">
              Saldo Kas Saat Ini
            </span>
            <div className="rounded-xl bg-white/15 p-2">
              <Wallet className="h-4 w-4 text-white" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold tracking-tight">
            {formatRupiah(data.balance)}
          </p>
          <p className="mt-2 text-xs text-emerald-100/90">
            Total masuk {formatRupiah(data.totalIncome)} · keluar{" "}
            {formatRupiah(data.totalExpense)}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/80">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Pemasukan {curMonthName}
            </span>
            <div className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {formatRupiah(data.monthIncome)}
          </p>
          <p className="mt-2 text-xs text-emerald-600 font-medium">
            Kas masuk bulan berjalan
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/80">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Pengeluaran {curMonthName}
            </span>
            <div className="rounded-xl bg-rose-50 p-2 text-rose-600">
              <TrendingDown className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">
            {formatRupiah(data.monthExpense)}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Selisih bulan ini:{" "}
            <span
              className={
                data.monthIncome - data.monthExpense >= 0
                  ? "font-semibold text-emerald-600"
                  : "font-semibold text-rose-600"
              }
            >
              {formatRupiah(data.monthIncome - data.monthExpense)}
            </span>
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/80">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Iuran {curMonthName}
            </span>
            <div className="rounded-xl bg-amber-50 p-2 text-amber-600">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <p className="text-2xl font-bold text-slate-900">
              {data.duesSummary.paidCount}/{data.duesSummary.totalActiveResidents}
            </p>
            <span className="text-xs font-semibold text-emerald-600">
              ({duesPct}% lunas)
            </span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${duesPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Terkumpul {formatRupiah(data.duesSummary.totalCollected)} dari{" "}
            {formatRupiah(data.duesSummary.totalTarget)}
          </p>
        </div>
      </div>

      {/* Personal Dues Strip for Linked Resident */}
      {data.myDues && (
        <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/80">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Status Iuran Rumah Anda ({data.myDues.year})
              </h2>
              <p className="text-xs text-slate-500">
                {data.myDues.residentName} · {data.myDues.blockHouse}
              </p>
            </div>
            <span className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1 self-start">
              {data.myDues.paidMonths.length} / 12 Bulan Lunas
            </span>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-2">
            {MONTH_NAMES.map((mName, idx) => {
              const mNum = idx + 1;
              const isPaid = data.myDues!.paidMonths.includes(mNum);
              const isCurrent = mNum === data.currentMonth;
              return (
                <div
                  key={mName}
                  className={`rounded-xl border px-2 py-2 text-center text-xs ${
                    isPaid
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : isCurrent
                      ? "bg-amber-50 border-amber-300 text-amber-800"
                      : "bg-slate-50 border-slate-200 text-slate-500"
                  }`}
                >
                  <p className="font-semibold">{mName.slice(0, 3)}</p>
                  <p className="mt-0.5 text-[10px]">
                    {isPaid ? "Lunas" : "Belum"}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Chart + Upcoming Events */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 6-Month Cashflow Chart */}
        <div className="lg:col-span-2 rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/80">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Arus Kas 6 Bulan Terakhir
              </h2>
              <p className="text-xs text-slate-500">
                Perbandingan pemasukan dan pengeluaran kas RT
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                Pemasukan
              </span>
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-400" />
                Pengeluaran
              </span>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-56 pt-4">
            {data.monthlyTrend.map((m) => {
              const incPct = Math.max(4, Math.round((m.income / maxTrend) * 100));
              const expPct = Math.max(4, Math.round((m.expense / maxTrend) * 100));
              return (
                <div
                  key={`${m.year}-${m.month}`}
                  className="flex flex-col items-center h-full justify-end group"
                >
                  <div className="w-full flex items-end justify-center gap-1 sm:gap-1.5 h-44">
                    <div className="relative flex-1 max-w-7 h-full flex items-end">
                      <div
                        title={`Masuk: ${formatRupiah(m.income)}`}
                        className="w-full rounded-t-md bg-emerald-500 hover:bg-emerald-600 transition-all"
                        style={{ height: `${m.income > 0 ? incPct : 2}%` }}
                      />
                    </div>
                    <div className="relative flex-1 max-w-7 h-full flex items-end">
                      <div
                        title={`Keluar: ${formatRupiah(m.expense)}`}
                        className="w-full rounded-t-md bg-rose-400 hover:bg-rose-500 transition-all"
                        style={{ height: `${m.expense > 0 ? expPct : 2}%` }}
                      />
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] font-medium text-slate-600 text-center">
                    {m.label}
                  </p>
                  <p className="text-[10px] text-slate-400 hidden sm:block">
                    {m.income >= 1000000
                      ? `${(m.income / 1000000).toFixed(1)}jt`
                      : `${Math.round(m.income / 1000)}rb`}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Upcoming Events */}
        <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/80 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-emerald-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Informasi Kegiatan
              </h2>
            </div>
            <Link
              href="/kegiatan"
              className="text-xs font-medium text-emerald-600 hover:text-emerald-700"
            >
              Lihat semua
            </Link>
          </div>

          {data.upcomingEvents.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              Belum ada agenda kegiatan mendatang.
            </p>
          ) : (
            <div className="space-y-3 flex-1">
              {data.upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 hover:border-emerald-200 transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center rounded-md bg-emerald-100/80 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                      {EVENT_CATEGORY_LABELS[ev.category] ?? ev.category}
                    </span>
                    {ev.is_pinned === 1 && (
                      <Pin className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                    )}
                  </div>
                  <p className="mt-1.5 text-sm font-semibold text-slate-800 leading-snug">
                    {ev.title}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDateID(ev.event_date)}
                    </span>
                    {ev.location && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="h-3 w-3" />
                        {ev.location}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200/80">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Transaksi Kas Terbaru
            </h2>
            <p className="text-xs text-slate-500">
              Catatan mutasi pemasukan dan pengeluaran terbaru
            </p>
          </div>
          <Link
            href="/transaksi"
            className="text-xs font-medium text-emerald-600 hover:text-emerald-700"
          >
            Kelola transaksi →
          </Link>
        </div>

        {data.recentTransactions.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">
            Belum ada transaksi tercatat.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.recentTransactions.map((tx) => {
              const isIn = tx.type === "masuk";
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        isIn
                          ? "bg-emerald-50 text-emerald-600"
                          : "bg-rose-50 text-rose-600"
                      }`}
                    >
                      {isIn ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {tx.description}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDateID(tx.date)} · {tx.category} ·{" "}
                        <span className="uppercase">{tx.payment_method}</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-semibold ${
                        isIn ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {isIn ? "+" : "-"}
                      {formatRupiah(tx.amount)}
                    </p>
                    {tx.event_title && (
                      <p className="text-[10px] text-slate-400 truncate max-w-36">
                        {tx.event_title}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
