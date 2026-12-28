export type UserRole = "admin" | "bendahara" | "warga";

export interface SessionUser {
  id: number;
  username: string;
  name: string;
  role: UserRole;
  resident_id: number | null;
}

export interface RTSettings {
  rt_name: string;
  area_name: string;
  default_monthly_fee: number;
  ketua_rt: string;
  bendahara_name: string;
  bank_info: string;
}

export interface Resident {
  id: number;
  kk_number: string;
  head_of_family: string;
  block_house: string;
  phone: string;
  status: "aktif" | "nonaktif";
  monthly_fee: number;
  notes: string;
  created_at: string;
}

export type TransactionType = "masuk" | "keluar";
export type PaymentMethod = "tunai" | "transfer" | "qris";

export interface Transaction {
  id: number;
  date: string;
  type: TransactionType;
  category: string;
  description: string;
  amount: number;
  payment_method: PaymentMethod;
  reference_no: string;
  resident_id: number | null;
  resident_name?: string | null;
  resident_block?: string | null;
  event_id: number | null;
  event_title?: string | null;
  created_by: number | null;
  created_by_name?: string | null;
  created_at: string;
}

export interface DuesPayment {
  id: number;
  resident_id: number;
  year: number;
  month: number;
  amount: number;
  status: "lunas" | "belum";
  paid_at: string | null;
  payment_method: PaymentMethod;
  transaction_id: number | null;
  notes: string;
}

export interface ResidentDuesRow {
  resident: Resident;
  payment: DuesPayment | null;
  status: "lunas" | "belum";
  amount: number;
}

export type EventCategory =
  | "kerja_bakti"
  | "rapat"
  | "sosial"
  | "keamanan"
  | "peringatan"
  | "pengumuman";

export type EventStatus =
  | "akan_datang"
  | "berlangsung"
  | "selesai"
  | "dibatalkan";

export interface RTEvent {
  id: number;
  title: string;
  category: EventCategory;
  event_date: string;
  event_time: string;
  location: string;
  description: string;
  budget_estimate: number;
  status: EventStatus;
  pic: string;
  is_pinned: number;
  created_by: number | null;
  created_at: string;
  actual_expense?: number;
  actual_income?: number;
}

export const INCOME_CATEGORIES = [
  "Iuran Bulanan",
  "Sumbangan / Donasi",
  "Dana Sosial",
  "Kas Kegiatan",
  "Bantuan Pemerintah / RW",
  "Lainnya",
] as const;

export const EXPENSE_CATEGORIES = [
  "Kebersihan / Sampah",
  "Keamanan / Ronda",
  "Listrik & Fasilitas Umum",
  "Kegiatan RT",
  "Santunan / Dana Sosial",
  "Perbaikan & Pemeliharaan",
  "Perlengkapan & ATK",
  "Lainnya",
] as const;

export const EVENT_CATEGORY_LABELS: Record<EventCategory, string> = {
  kerja_bakti: "Kerja Bakti",
  rapat: "Rapat RT",
  sosial: "Sosial & Posyandu",
  keamanan: "Keamanan / Ronda",
  peringatan: "Hari Besar",
  pengumuman: "Pengumuman",
};

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  akan_datang: "Akan Datang",
  berlangsung: "Berlangsung",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};

export const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Ketua RT / Admin",
  bendahara: "Bendahara",
  warga: "Warga",
};
