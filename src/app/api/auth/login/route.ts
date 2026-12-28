import { NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { queryOne, verifyPasswordSync } from "@/lib/db";
import type { UserRole } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const username = String(body.username ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi." },
        { status: 400 }
      );
    }

    const row = await queryOne<{
      id: number;
      username: string;
      name: string;
      password_hash: string;
      role: UserRole;
      resident_id: number | null;
    }>(
      "SELECT id, username, name, password_hash, role, resident_id FROM public.users WHERE LOWER(username) = $1",
      [username]
    );

    if (!row || !verifyPasswordSync(password, row.password_hash)) {
      return NextResponse.json(
        { error: "Username atau password salah." },
        { status: 401 }
      );
    }

    const token = await createSessionToken(row.id);
    const response = NextResponse.json({
      user: {
        id: row.id,
        username: row.username,
        name: row.name,
        role: row.role,
        resident_id: row.resident_id,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Terjadi kesalahan saat login." }, { status: 500 });
  }
}
