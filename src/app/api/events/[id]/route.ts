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
  const eventId = Number(id);
  if (!eventId) {
    return NextResponse.json({ error: "ID kegiatan tidak valid." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const title = String(body.title ?? "").trim();
    const category = String(body.category ?? "pengumuman").trim();
    const eventDate = String(body.event_date ?? "").trim();
    const eventTime = String(body.event_time ?? "").trim();
    const location = String(body.location ?? "").trim();
    const description = String(body.description ?? "").trim();
    const budgetEstimate = Math.max(0, Math.round(Number(body.budget_estimate ?? 0)));
    const status = ["akan_datang", "berlangsung", "selesai", "dibatalkan"].includes(body.status)
      ? body.status
      : "akan_datang";
    const pic = String(body.pic ?? "").trim();
    const isPinned = body.is_pinned ? 1 : 0;

    if (!title || !eventDate) {
      return NextResponse.json(
        { error: "Judul kegiatan dan tanggal wajib diisi." },
        { status: 400 }
      );
    }

    const updated = await queryOne(
      `UPDATE public.events
       SET title = $1, category = $2, event_date = $3, event_time = $4, location = $5,
           description = $6, budget_estimate = $7, status = $8, pic = $9, is_pinned = $10
       WHERE id = $11
       RETURNING *`,
      [
        title,
        category,
        eventDate,
        eventTime,
        location,
        description,
        budgetEstimate,
        status,
        pic,
        isPinned,
        eventId,
      ]
    );

    if (!updated) {
      return NextResponse.json({ error: "Kegiatan tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ event: updated });
  } catch (err) {
    console.error("Update event error:", err);
    return NextResponse.json({ error: "Gagal memperbarui kegiatan." }, { status: 500 });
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
  const eventId = Number(id);
  if (!eventId) {
    return NextResponse.json({ error: "ID kegiatan tidak valid." }, { status: 400 });
  }

  const changes = await execute("DELETE FROM public.events WHERE id = $1", [eventId]);
  if (changes === 0) {
    return NextResponse.json({ error: "Kegiatan tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
