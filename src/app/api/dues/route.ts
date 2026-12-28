import { NextResponse } from "next/server";
import { canManageFinance, getCurrentUser } from "@/lib/auth";
import { execute, query, queryOne } from "@/lib/db";
import { getTodayISO } from "@/lib/format";
import { MONTH_NAMES, type DuesPayment, type Resident } from "@/lib/types";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const now = new Date();
  const year = Number(searchParams.get("year")) || now.getFullYear();
  const month = Number(searchParams.get("month")) || now.getMonth() + 1;

  const [residents, yearPayments] = await Promise.all([
    query<Resident>(
      "SELECT * FROM public.residents WHERE status = 'aktif' ORDER BY block_house ASC, head_of_family ASC"
    ),
    query<DuesPayment>("SELECT * FROM public.dues_payments WHERE year = $1", [year]),
  ]);

  const paymentMap = new Map<string, DuesPayment>();
  for (const p of yearPayments) {
    paymentMap.set(`${p.resident_id}-${p.month}`, p);
  }

  let paidCount = 0;
  let totalCollected = 0;
  let totalTarget = 0;

  const rows = residents.map((resident) => {
    const payment = paymentMap.get(`${resident.id}-${month}`) ?? null;
    const isPaid = payment?.status === "lunas";
    totalTarget += resident.monthly_fee;
    if (isPaid && payment) {
      paidCount += 1;
      totalCollected += payment.amount;
    }

    const months: Record<number, { status: "lunas" | "belum"; amount: number; paid_at: string | null }> = {};
    for (let m = 1; m <= 12; m++) {
      const mp = paymentMap.get(`${resident.id}-${m}`);
      months[m] = {
        status: mp?.status === "lunas" ? "lunas" : "belum",
        amount: mp?.amount ?? resident.monthly_fee,
        paid_at: mp?.paid_at ?? null,
      };
    }

    return {
      resident,
      payment,
      status: isPaid ? ("lunas" as const) : ("belum" as const),
      amount: payment?.amount ?? resident.monthly_fee,
      months,
    };
  });

  return NextResponse.json({
    year,
    month,
    summary: {
      totalResidents: residents.length,
      paidCount,
      unpaidCount: Math.max(0, residents.length - paidCount),
      totalCollected,
      totalTarget,
      totalOutstanding: Math.max(0, totalTarget - totalCollected),
    },
    rows,
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageFinance(user.role)) {
    return NextResponse.json(
      { error: "Hanya Admin atau Bendahara yang dapat memperbarui status iuran." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const residentId = Number(body.resident_id);
    const year = Number(body.year);
    const month = Number(body.month);
    const status = body.status === "belum" ? "belum" : "lunas";
    const paymentMethod = ["tunai", "transfer", "qris"].includes(body.payment_method)
      ? body.payment_method
      : "tunai";
    const paidAt = String(body.paid_at ?? "").trim() || getTodayISO();
    const notes = String(body.notes ?? "").trim();

    if (!residentId || !year || month < 1 || month > 12) {
      return NextResponse.json({ error: "Parameter iuran tidak valid." }, { status: 400 });
    }

    const resident = await queryOne<Resident>(
      "SELECT * FROM public.residents WHERE id = $1",
      [residentId]
    );

    if (!resident) {
      return NextResponse.json({ error: "Data warga tidak ditemukan." }, { status: 404 });
    }

    const amount =
      body.amount !== undefined && Number(body.amount) > 0
        ? Math.round(Number(body.amount))
        : resident.monthly_fee || 50000;

    const existing = await queryOne<DuesPayment>(
      "SELECT * FROM public.dues_payments WHERE resident_id = $1 AND year = $2 AND month = $3",
      [residentId, year, month]
    );

    if (status === "belum") {
      if (existing) {
        if (existing.transaction_id) {
          await execute("DELETE FROM public.transactions WHERE id = $1", [
            existing.transaction_id,
          ]);
        }
        await execute("DELETE FROM public.dues_payments WHERE id = $1", [existing.id]);
      }
      return NextResponse.json({ ok: true, status: "belum" });
    }

    // Mark as lunas & auto-sync with transactions table
    const monthName = MONTH_NAMES[month - 1];
    const txDesc = `Iuran bulanan ${monthName} ${year} - ${resident.head_of_family} (${resident.block_house})`;
    const refNo = `IUR-${year}${String(month).padStart(2, "0")}-${String(residentId).padStart(3, "0")}`;

    if (existing && existing.transaction_id) {
      await execute(
        `UPDATE public.transactions
         SET date = $1, amount = $2, payment_method = $3, description = $4
         WHERE id = $5`,
        [paidAt, amount, paymentMethod, txDesc, existing.transaction_id]
      );

      await execute(
        `UPDATE public.dues_payments
         SET amount = $1, status = 'lunas', paid_at = $2, payment_method = $3, notes = $4
         WHERE id = $5`,
        [amount, paidAt, paymentMethod, notes, existing.id]
      );
    } else {
      const txRow = await queryOne<{ id: number }>(
        `INSERT INTO public.transactions (date, type, category, description, amount, payment_method, reference_no, resident_id, event_id, created_by)
         VALUES ($1, 'masuk', 'Iuran Bulanan', $2, $3, $4, $5, $6, NULL, $7)
         RETURNING id`,
        [paidAt, txDesc, amount, paymentMethod, refNo, residentId, user.id]
      );

      const txId = txRow!.id;

      if (existing) {
        await execute(
          `UPDATE public.dues_payments
           SET amount = $1, status = 'lunas', paid_at = $2, payment_method = $3, transaction_id = $4, notes = $5
           WHERE id = $6`,
          [amount, paidAt, paymentMethod, txId, notes, existing.id]
        );
      } else {
        await execute(
          `INSERT INTO public.dues_payments (resident_id, year, month, amount, status, paid_at, payment_method, transaction_id, notes)
           VALUES ($1, $2, $3, $4, 'lunas', $5, $6, $7, $8)`,
          [residentId, year, month, amount, paidAt, paymentMethod, txId, notes]
        );
      }
    }

    return NextResponse.json({ ok: true, status: "lunas" });
  } catch (err) {
    console.error("Update dues error:", err);
    return NextResponse.json({ error: "Gagal memperbarui status iuran." }, { status: 500 });
  }
}
