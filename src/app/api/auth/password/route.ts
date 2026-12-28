import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { execute, hashPasswordSync, queryOne, verifyPasswordSync } from "@/lib/db";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Belum login." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");

    if (!currentPassword || newPassword.length < 6) {
      return NextResponse.json(
        { error: "Password baru minimal 6 karakter." },
        { status: 400 }
      );
    }

    const row = await queryOne<{ password_hash: string }>(
      "SELECT password_hash FROM public.users WHERE id = $1",
      [user.id]
    );

    if (!row || !verifyPasswordSync(currentPassword, row.password_hash)) {
      return NextResponse.json(
        { error: "Password saat ini tidak sesuai." },
        { status: 400 }
      );
    }

    const newHash = hashPasswordSync(newPassword);
    await execute("UPDATE public.users SET password_hash = $1 WHERE id = $2", [
      newHash,
      user.id,
    ]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Password change error:", err);
    return NextResponse.json({ error: "Gagal mengubah password." }, { status: 500 });
  }
}
