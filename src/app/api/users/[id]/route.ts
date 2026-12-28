import { NextResponse } from "next/server";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { execute, hashPasswordSync, queryOne } from "@/lib/db";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdmin(user.role)) {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  const { id } = await context.params;
  const targetId = Number(id);
  if (!targetId) {
    return NextResponse.json({ error: "ID pengguna tidak valid." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const role = ["admin", "bendahara", "warga"].includes(body.role) ? body.role : "warga";
    const residentId = body.resident_id ? Number(body.resident_id) : null;
    const newPassword = String(body.password ?? "");

    if (!name) {
      return NextResponse.json({ error: "Nama lengkap wajib diisi." }, { status: 400 });
    }

    let updated;
    if (newPassword) {
      if (newPassword.length < 6) {
        return NextResponse.json({ error: "Password baru minimal 6 karakter." }, { status: 400 });
      }
      const hash = hashPasswordSync(newPassword);
      updated = await queryOne(
        `UPDATE public.users
         SET name = $1, role = $2, resident_id = $3, password_hash = $4
         WHERE id = $5
         RETURNING id, username, name, role, resident_id, created_at`,
        [name, role, residentId, hash, targetId]
      );
    } else {
      updated = await queryOne(
        `UPDATE public.users
         SET name = $1, role = $2, resident_id = $3
         WHERE id = $4
         RETURNING id, username, name, role, resident_id, created_at`,
        [name, role, residentId, targetId]
      );
    }

    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error("Update user error:", err);
    return NextResponse.json({ error: "Gagal memperbarui pengguna." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdmin(user.role)) {
    return NextResponse.json({ error: "Akses khusus Admin." }, { status: 403 });
  }

  const { id } = await context.params;
  const targetId = Number(id);
  if (!targetId) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }
  if (targetId === user.id) {
    return NextResponse.json({ error: "Tidak dapat menghapus akun Anda sendiri." }, { status: 400 });
  }

  await execute("DELETE FROM public.users WHERE id = $1", [targetId]);
  return NextResponse.json({ ok: true });
}
