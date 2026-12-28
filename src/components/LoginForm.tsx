"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, LogIn, User, Wallet } from "lucide-react";
import type { RTSettings } from "@/lib/types";

export default function LoginForm({ settings }: { settings: RTSettings }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal login.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(u: string, p: string) {
    setUsername(u);
    setPassword(p);
    setError("");
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-slate-50 to-teal-50 p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/20">
            <Wallet className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            Aplikasi Kas {settings.rt_name}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{settings.area_name}</p>
        </div>

        <div className="rounded-2xl bg-white p-6 sm:p-8 shadow-sm ring-1 ring-slate-200/80">
          <h2 className="text-lg font-semibold text-slate-900">Masuk ke Akun</h2>
          <p className="mt-1 text-xs text-slate-500">
            Gunakan akun Ketua RT, Bendahara, atau Warga untuk mengakses kas & informasi RT.
          </p>

          {error && (
            <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Contoh: bendahara"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 focus:ring-2 focus:ring-emerald-500/30 transition disabled:opacity-60 cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              <span>{loading ? "Memproses..." : "Masuk"}</span>
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <p className="text-xs font-medium text-slate-500 mb-2.5">
              Akun Demo (klik untuk isi otomatis):
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => fillDemo("admin", "admin123")}
                className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-2.5 py-2 text-center hover:bg-emerald-100/70 transition cursor-pointer"
              >
                <p className="text-xs font-semibold text-emerald-800">Ketua RT</p>
                <p className="text-[10px] text-emerald-600">admin</p>
              </button>
              <button
                type="button"
                onClick={() => fillDemo("bendahara", "bendahara123")}
                className="rounded-xl border border-teal-200 bg-teal-50/70 px-2.5 py-2 text-center hover:bg-teal-100/70 transition cursor-pointer"
              >
                <p className="text-xs font-semibold text-teal-800">Bendahara</p>
                <p className="text-[10px] text-teal-600">bendahara</p>
              </button>
              <button
                type="button"
                onClick={() => fillDemo("warga", "warga123")}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-center hover:bg-slate-100 transition cursor-pointer"
              >
                <p className="text-xs font-semibold text-slate-700">Warga</p>
                <p className="text-[10px] text-slate-500">warga (lihat)</p>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
