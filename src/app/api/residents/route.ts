import { NextResponse } from "next/server";
import { canManageFinance, getCurrentUser } from "@/lib/auth";
import { getSettings, query, queryOne } from "@/lib/db";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const search = (searchParams.get("search") ?? "").trim();
  const status = searchParams.get("status") ?? "";

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (status === "aktif" || status === "nonaktif") {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    const p = `$${params.length}`;
    conditions.push(
      `(head_of_family ILIKE ${p} OR block_house ILIKE ${p} OR kk_number ILIKE ${p} OR phone ILIKE ${p})`
    );
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const residents = await query(
    `SELECT * FROM public.residents ${where} ORDER BY status ASC, block_house ASC, head_of_family ASC`,
    params
  );

  return NextResponse.json({ residents });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageFinance(user.role)) {
    return NextResponse.json(
      { error: "Hanya Admin atau Bendahara yang dapat menambah data warga." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const settings = await getSettings();
    const kkNumber = String(body.kk_number ?? "").trim();
    const headOfFamily = String(body.head_of_family ?? "").trim();
    const blockHouse = String(body.block_house ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const status = body.status === "nonaktif" ? "nonaktif" : "aktif";
    const monthlyFee =
      body.monthly_fee !== undefined && Number(body.monthly_fee) >= 0
        ? Math.round(Number(body.monthly_fee))
        : settings.default_monthly_fee;
    const notes = String(body.notes ?? "").trim();

    if (!headOfFamily || !blockHouse) {
      return NextResponse.json(
        { error: "Nama Kepala Keluarga dan Blok/Nomor Rumah wajib diisi." },
        { status: 400 }
      );
    }

    const created = await queryOne(
      `INSERT INTO public.residents (kk_number, head_of_family, block_house, phone, status, monthly_fee, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [kkNumber, headOfFamily, blockHouse, phone, status, monthlyFee, notes]
    );

    return NextResponse.json({ resident: created }, { status: 201 });
  } catch (err) {
    console.error("Create resident error:", err);
    return NextResponse.json({ error: "Gagal menambah data warga." }, { status: 500 });
  }
}
