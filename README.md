# Aplikasi Kas Keuangan RT

Aplikasi web modern berbasis **Next.js + Tailwind CSS + SQLite** untuk mengelola keuangan kas RT, pelacakan iuran bulanan warga, laporan keuangan, informasi kegiatan RT, serta kontrol hak akses pengguna.

## Fitur Utama

1. **Dashboard Real-Time**
   - Saldo kas terkini, pemasukan & pengeluaran bulan berjalan, progres iuran warga, grafik arus kas 6 bulan terakhir, transaksi terbaru, serta informasi kegiatan terdekat.
2. **Pencatatan Kas Masuk & Keluar (`/transaksi`)**
   - Filter berdasarkan jenis, kategori, bulan/tahun, dan pencarian teks.
   - Tambah, edit, dan hapus transaksi (khusus Admin/Bendahara), dapat ditautkan ke data warga maupun kegiatan RT.
3. **Data Warga & Iuran Bulanan (`/warga`)**
   - Manajemen daftar KK/warga (Blok/No. Rumah, Kepala Keluarga, No. KK, No. HP, nominal iuran).
   - Pelacakan status iuran bulanan (**Lunas / Belum Lunas**) dalam tampilan daftar bulanan maupun **Matriks 12 Bulan**.
   - Menandai iuran sebagai **Lunas** otomatis mencatat pemasukan ke **Kas RT** secara real-time.
4. **Informasi Kegiatan RT (`/kegiatan`)**
   - Pengumuman dan agenda kegiatan RT (Kerja Bakti, Rapat RT, Posyandu, Keamanan, Hari Besar) dengan fitur sematkan pengumuman penting serta transparansi estimasi anggaran vs realisasi kas.
5. **Laporan Keuangan & Export (`/laporan`)**
   - Laporan **Bulanan** dan **Tahunan** (Saldo Awal, Pemasukan, Pengeluaran, Saldo Akhir, rincian per kategori, buku kas dengan saldo berjalan).
   - Export **PDF** (Cetak resmi dengan Kop RT & kolom tanda tangan), **Excel (`.xlsx`)** multi-sheet, dan **CSV (`.csv`)**.
6. **Login & Hak Akses (`/login` & `/pengaturan`)**
   - **Ketua RT / Admin**: Akses penuh (kelola kas, warga, iuran, kegiatan, profil RT, dan akun pengguna).
   - **Bendahara**: Kelola transaksi kas, warga, iuran, dan informasi kegiatan.
   - **Warga**: Mode baca saja (transparansi kas, cek status iuran sendiri, laporan, dan info kegiatan).

## Cara Menjalankan

```powershell
cd D:\kas-rt
npm run dev
```

Lalu buka browser di: **http://localhost:3000**

## Akun Demo Bawaan

| Role | Username | Password |
| :--- | :--- | :--- |
| Ketua RT / Admin | `admin` | `admin123` |
| Bendahara | `bendahara` | `bendahara123` |
| Warga (Hanya Lihat) | `warga` | `warga123` |

> Database SQLite tersimpan otomatis di `D:\kas-rt\data\kas-rt.db`.
