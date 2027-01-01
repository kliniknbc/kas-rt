"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, Check, Copy, ExternalLink, Info } from "lucide-react";

const NEW_URL = "https://kas-rt-multi.vercel.app/";
const REDIRECT_SECONDS = 8;

export default function MovedNotice() {
  const [seconds, setSeconds] = useState(REDIRECT_SECONDS);
  const [autoRedirect, setAutoRedirect] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!autoRedirect) return;
    if (seconds <= 0) {
      window.location.href = NEW_URL;
      return;
    }
    const timer = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds, autoRedirect]);

  function handleCopy() {
    navigator.clipboard?.writeText(NEW_URL);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-slate-50 to-teal-50 p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white p-7 sm:p-10 shadow-sm ring-1 ring-slate-200/80 text-center space-y-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/20">
          <Info className="h-8 w-8" />
        </div>

        <div className="space-y-2">
          <span className="inline-flex items-center rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
            Pemberitahuan Penting
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Aplikasi Kas RT Telah Pindah Alamat
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Halaman ini sudah tidak digunakan lagi. Silakan akses aplikasi Kas RT
            melalui alamat baru di bawah ini dan perbarui bookmark Anda.
          </p>
        </div>

        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 flex items-center justify-between gap-3">
          <a
            href={NEW_URL}
            className="truncate text-sm sm:text-base font-semibold text-emerald-700 hover:underline text-left"
          >
            {NEW_URL}
          </a>
          <button
            type="button"
            onClick={handleCopy}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Salin</span>
              </>
            )}
          </button>
        </div>

        <div className="space-y-3">
          <a
            href={NEW_URL}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3.5 text-sm sm:text-base font-semibold text-white shadow-sm hover:bg-emerald-700 transition"
          >
            <span>Buka Alamat Baru Sekarang</span>
            <ArrowRight className="h-4 w-4" />
          </a>

          {autoRedirect ? (
            <p className="text-xs text-slate-500">
              Anda akan dialihkan otomatis dalam{" "}
              <span className="font-bold text-slate-800">{seconds} detik</span>.{" "}
              <button
                type="button"
                onClick={() => setAutoRedirect(false)}
                className="underline hover:text-slate-800 cursor-pointer"
              >
                Batalkan
              </button>
            </p>
          ) : (
            <p className="text-xs text-slate-400">
              Pengalihan otomatis dibatalkan. Klik tombol di atas untuk membuka alamat baru.
            </p>
          )}
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-center gap-1.5 text-xs text-slate-400">
          <ExternalLink className="h-3.5 w-3.5" />
          <span>Tujuan: kas-rt-multi.vercel.app</span>
        </div>
      </div>
    </div>
  );
}
