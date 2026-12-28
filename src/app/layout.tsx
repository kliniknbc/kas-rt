import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kas RT — Sistem Keuangan & Informasi Lingkungan",
  description:
    "Aplikasi pencatatan kas keuangan RT, iuran bulanan warga, laporan keuangan, dan informasi kegiatan RT.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-50 text-slate-800 font-sans">
        {children}
      </body>
    </html>
  );
}
