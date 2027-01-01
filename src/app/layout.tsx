import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Alamat Aplikasi Dipindahkan — Kas RT",
  description:
    "Aplikasi Kas RT telah dipindahkan ke alamat baru: https://kas-rt-multi.vercel.app/",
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
