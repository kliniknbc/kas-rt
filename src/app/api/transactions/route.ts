import { NextResponse } from "next/server";
import { canManageFinance, getCurrentUser } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") ?? "";
  const category = searchParams.get("category") ?? "";
  const year = searchParams.get("year") ?? "";
  const month = searchParams.get("month") ?? "";
  const search = (searchParams.get("search") ?? "").trim();
  const eventId = searchParams.get("event_id") ?? "";

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (type === "masuk" || type === "keluar") {
    params.push(type);
    conditions.push(`t.type = $${params.length}`);
  }
  if (category) {
    params.push(category);
    conditions.push(`t.category = $${params.length}`);
  }
  if (year && month) {
    params.push(`${year}-${String(Number(month)).padStart(2, "0")}`);
    conditions.push(`substr(t.date, 1, 7) = $${params.length}`);
  } else if (year) {
    params.push(year);
    conditions.push(`substr(t.date, 1, 4) = $${params.length}`);
  }
  if (eventId) {
    params.push(Number(eventId));
    conditions.push(`t.event_id = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    const p = `$${params.length}`;
    conditions.push(
      `(t.description ILIKE ${p} OR t.category ILIKE ${p} OR t.reference_no ILIKE ${p} OR COALESCE(r.head_of_family, '') ILIKE ${p})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const [transactions, allTotalsRow] = await Promise.all([
    query<{ type: string; amount: number }>(
      `SELECT t.*, r.head_of_family AS resident_name, r.block_house AS resident_block,
              e.title AS event_title, u.name AS created_by_name
       FROM public.transactions t
       LEFT JOIN public.residents r ON r.id = t.resident_id
       LEFT JOIN public.events e ON e.id = t.event_id
       LEFT JOIN public.users u ON u.id = t.created_by
       ${whereClause}
       ORDER BY t.date DESC, t.id DESC`,
      params
    ),
    queryOne<{ inc: number; exp: number }>(
      `SELECT
        COALESCE(SUM(CASE WHEN type = 'masuk' THEN amount ELSE 0 END), 0) AS inc,
        COALESCE(SUM(CASE WHEN type = 'keluar' THEN amount ELSE 0 END), 0) AS exp
       FROM public.transactions`
    ),
  ]);

  let totalIncome = 0;
  let totalExpense = 0;
  for (const tx of transactions) {
    if (tx.type === "masuk") totalIncome += tx.amount;
    else totalExpense += tx.amount;
  }

  const allTotals = allTotalsRow ?? { inc: 0, exp: 0 };

  return NextResponse.json({
    transactions,
    summary: {
      totalIncome,
      totalExpense,
      net: totalIncome - totalExpense,
      currentBalance: allTotals.inc - allTotals.exp,
    },
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageFinance(user.role)) {
    return NextResponse.json(
      { error: "Hanya Admin atau Bendahara yang dapat mencatat transaksi." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const date = String(body.date ?? "").trim();
    const type = body.type === "keluar" ? "keluar" : body.type === "masuk" ? "masuk" : null;
    const category = String(body.category ?? "").trim();
    const description = String(body.description ?? "").trim();
    const amount = Math.round(Number(body.amount));
    const paymentMethod = ["tunai", "transfer", "qris"].includes(body.payment_method)
      ? body.payment_method
      : "tunai";
    const referenceNo = String(body.reference_no ?? "").trim();
    const residentId = body.resident_id ? Number(body.resident_id) : null;
    const eventId = body.event_id ? Number(body.event_id) : null;

    if (!date || !type || !category || !description || !Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "Tanggal, jenis, kategori, keterangan, dan nominal (> 0) wajib diisi." },
        { status: 400 }
      );
    }

    const created = await queryOne(
      `INSERT INTO public.transactions (date, type, category, description, amount, payment_method, reference_no, resident_id, event_id, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        date,
        type,
        category,
        description,
        amount,
        paymentMethod,
        referenceNo,
        residentId,
        eventId,
        user.id,
      ]
    );

    return NextResponse.json({ transaction: created }, { status: 201 });
  } catch (err) {
    console.error("Create transaction error:", err);
    return NextResponse.json({ error: "Gagal menyimpan transaksi." }, { status: 500 });
  }
}
