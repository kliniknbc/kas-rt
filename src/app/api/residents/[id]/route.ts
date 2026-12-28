import { NextResponse } from "next/server";
import { canManageFinance, getCurrentUser } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageFinance(user.role)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  const residentId = Number(id);
  if (!residentId) {
    return NextResponse.json({ error: "ID warga tidak valid." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const kkNumber = String(body.kk_number ?? "").trim();
    const headOfFamily = String(body.head_of_family ?? "").trim();
    const blockHouse = String(body.block_house ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const status = body.status === "nonaktif" ? "nonaktif" : "aktif";
    const monthlyFee = Math.max(0, Math.round(Number(body.monthly_fee ?? 50000)));
    const notes = String(body.notes ?? "").trim();

    if (!headOfFamily || !blockHouse) {
      return NextResponse.json(
        { error: "Nama Kepala Keluarga dan Blok/Nomor Rumah wajib diisi." },
        { status: 400 }
      );
    }

    const updated = await queryOne(
      `UPDATE public.residents
       SET kk_number = $1, head_of_family = $2, block_house = $3, phone = $4, status = $5, monthly_fee = $6, notes = $7
       WHERE id = $8
       RETURNING *`,
      [kkNumber, headOfFamily, blockHouse, phone, status, monthlyFee, notes, residentId]
    );

    if (!updated) {
      return NextResponse.json({ error: "Data warga tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ resident: updated });
  } catch (err) {
    console.error("Update resident error:", err);
    return NextResponse.json({ error: "Gagal memperbarui data warga." }, { status: 500 });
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
  if (!canManageFinance(user.role)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await context.params;
  const residentId = Number(id);
  if (!residentId) {
    return NextResponse.json({ error: "ID warga tidak valid." }, { status: 400 });
  }

  const changes = await execute("DELETE FROM public.residents WHERE id = $1", [residentId]);
  if (changes === 0) {
    return NextResponse.json({ error: "Data warga tidak ditemukan." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
