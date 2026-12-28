import { NextResponse } from "next/server";
import { canManageFinance, getCurrentUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") ?? "";
  const category = searchParams.get("category") ?? "";
  const search = (searchParams.get("search") ?? "").trim();

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (status) {
    params.push(status);
    conditions.push(`e.status = $${params.length}`);
  }
  if (category) {
    params.push(category);
    conditions.push(`e.category = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    const p = `$${params.length}`;
    conditions.push(
      `(e.title ILIKE ${p} OR e.description ILIKE ${p} OR e.location ILIKE ${p} OR e.pic ILIKE ${p})`
    );
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const events = await query(
    `SELECT e.*,
      COALESCE((SELECT SUM(amount) FROM public.transactions WHERE event_id = e.id AND type = 'keluar'), 0) AS actual_expense,
      COALESCE((SELECT SUM(amount) FROM public.transactions WHERE event_id = e.id AND type = 'masuk'), 0) AS actual_income
     FROM public.events e
     ${where}
     ORDER BY e.is_pinned DESC,
              CASE WHEN e.status IN ('akan_datang', 'berlangsung') THEN 0 ELSE 1 END ASC,
              e.event_date DESC`,
    params
  );

  return NextResponse.json({ events });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageFinance(user.role)) {
    return NextResponse.json(
      { error: "Hanya Admin atau Bendahara yang dapat menambah informasi kegiatan." },
      { status: 403 }
    );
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

    const created = await queryOne(
      `INSERT INTO public.events (title, category, event_date, event_time, location, description, budget_estimate, status, pic, is_pinned, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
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
        user.id,
      ]
    );

    return NextResponse.json({ event: created }, { status: 201 });
  } catch (err) {
    console.error("Create event error:", err);
    return NextResponse.json({ error: "Gagal menyimpan kegiatan." }, { status: 500 });
  }
}
