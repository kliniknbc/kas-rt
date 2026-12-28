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
  const txId = Number(id);
  if (!txId) {
    return NextResponse.json({ error: "ID transaksi tidak valid." }, { status: 400 });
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
        { error: "Data transaksi belum lengkap atau nominal tidak valid." },
        { status: 400 }
      );
    }

    const updated = await queryOne(
      `UPDATE public.transactions
       SET date = $1, type = $2, category = $3, description = $4, amount = $5,
           payment_method = $6, reference_no = $7, resident_id = $8, event_id = $9
       WHERE id = $10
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
        txId,
      ]
    );

    if (!updated) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
    }

    // Keep linked dues payment amount & date synced if present
    await execute(
      `UPDATE public.dues_payments
       SET amount = $1, paid_at = $2, payment_method = $3
       WHERE transaction_id = $4`,
      [amount, date, paymentMethod, txId]
    );

    return NextResponse.json({ transaction: updated });
  } catch (err) {
    console.error("Update transaction error:", err);
    return NextResponse.json({ error: "Gagal memperbarui transaksi." }, { status: 500 });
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
  const txId = Number(id);
  if (!txId) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  // Remove linked dues record if this transaction was an auto-recorded dues payment
  await execute("DELETE FROM public.dues_payments WHERE transaction_id = $1", [txId]);
  const changes = await execute("DELETE FROM public.transactions WHERE id = $1", [txId]);

  if (changes === 0) {
    return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
