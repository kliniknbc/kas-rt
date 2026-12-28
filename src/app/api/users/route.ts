import { NextResponse } from "next/server";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { hashPasswordSync, query, queryOne } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdmin(user.role)) {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  const users = await query(
    `SELECT u.id, u.username, u.name, u.role, u.resident_id, u.created_at,
            r.head_of_family AS resident_name, r.block_house AS resident_block
     FROM public.users u
     LEFT JOIN public.residents r ON r.id = u.resident_id
     ORDER BY u.id ASC`
  );

  return NextResponse.json({ users });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdmin(user.role)) {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const username = String(body.username ?? "").trim().toLowerCase();
    const name = String(body.name ?? "").trim();
    const password = String(body.password ?? "");
    const role = ["admin", "bendahara", "warga"].includes(body.role) ? body.role : "warga";
    const residentId = body.resident_id ? Number(body.resident_id) : null;

    if (!username || !name || password.length < 6) {
      return NextResponse.json(
        { error: "Username, nama lengkap, dan password (min. 6 karakter) wajib diisi." },
        { status: 400 }
      );
    }

    const exists = await queryOne(
      "SELECT id FROM public.users WHERE LOWER(username) = $1",
      [username]
    );
    if (exists) {
      return NextResponse.json({ error: "Username sudah digunakan." }, { status: 409 });
    }

    const hash = hashPasswordSync(password);
    const created = await queryOne(
      `INSERT INTO public.users (username, name, password_hash, role, resident_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, username, name, role, resident_id, created_at`,
      [username, name, hash, role, residentId]
    );

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    console.error("Create user error:", err);
    return NextResponse.json({ error: "Gagal membuat akun pengguna." }, { status: 500 });
  }
}
