import crypto from "node:crypto";
import { Pool, types } from "pg";
import type { RTSettings } from "./types";

// Parse PostgreSQL BIGINT (OID 20) and NUMERIC (OID 1700) as JavaScript numbers
types.setTypeParser(20, (val: string) => parseInt(val, 10));
types.setTypeParser(1700, (val: string) => parseFloat(val));

const globalForDb = globalThis as unknown as {
  __kasRtPool?: Pool;
  __kasRtSessionSecret?: string;
};

export function hashPasswordSync(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPasswordSync(password: string, stored: string): boolean {
  const [salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function getPool(): Pool {
  if (globalForDb.__kasRtPool) {
    return globalForDb.__kasRtPool;
  }
  const connectionString =
    process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL belum diatur. Tambahkan connection string PostgreSQL Supabase di environment variable."
    );
  }
  const isLocal =
    connectionString.includes("localhost") ||
    connectionString.includes("127.0.0.1");

  const pool = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });

  globalForDb.__kasRtPool = pool;
  return pool;
}

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const res = await getPool().query(text, params);
  return res.rows as T[];
}

export async function queryOne<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T | null> {
  const res = await getPool().query(text, params);
  return (res.rows[0] as T | undefined) ?? null;
}

export async function execute(
  text: string,
  params: unknown[] = []
): Promise<number> {
  const res = await getPool().query(text, params);
  return res.rowCount ?? 0;
}

export async function getSettings(): Promise<RTSettings> {
  const rows = await query<{ key: string; value: string }>(
    "SELECT key, value FROM public.settings"
  );
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    rt_name: map.get("rt_name") ?? "RT 05 / RW 03",
    area_name: map.get("area_name") ?? "Lingkungan Warga",
    default_monthly_fee:
      Number(map.get("default_monthly_fee") ?? "50000") || 50000,
    ketua_rt: map.get("ketua_rt") ?? "Ketua RT",
    bendahara_name: map.get("bendahara_name") ?? "Bendahara RT",
    bank_info: map.get("bank_info") ?? "",
  };
}

export async function getSessionSecret(): Promise<string> {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (globalForDb.__kasRtSessionSecret) return globalForDb.__kasRtSessionSecret;

  const row = await queryOne<{ value: string }>(
    "SELECT value FROM public.settings WHERE key = 'session_secret'"
  );
  if (row?.value) {
    globalForDb.__kasRtSessionSecret = row.value;
    return row.value;
  }

  const generated = crypto.randomBytes(32).toString("hex");
  await execute(
    `INSERT INTO public.settings (key, value)
     VALUES ('session_secret', $1)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [generated]
  );
  globalForDb.__kasRtSessionSecret = generated;
  return generated;
}
