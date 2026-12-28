import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getSettings, query, queryOne } from "@/lib/db";
import { MONTH_NAMES } from "@/lib/types";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const now = new Date();
  const mode = searchParams.get("mode") === "yearly" ? "yearly" : "monthly";
  const year = Number(searchParams.get("year")) || now.getFullYear();
  const month = Number(searchParams.get("month")) || now.getMonth() + 1;

  const periodStart = mode === "monthly" ? `${year}-${pad2(month)}-01` : `${year}-01-01`;
  const periodEnd =
    mode === "monthly"
      ? `${year}-${pad2(month)}-${pad2(new Date(year, month, 0).getDate())}`
      : `${year}-12-31`;

  const [settings, beforeRowRes, rawTransactions, residents] = await Promise.all([
    getSettings(),
    queryOne<{ inc: number; exp: number }>(
      `SELECT
        COALESCE(SUM(CASE WHEN type = 'masuk' THEN amount ELSE 0 END), 0) AS inc,
        COALESCE(SUM(CASE WHEN type = 'keluar' THEN amount ELSE 0 END), 0) AS exp
       FROM public.transactions
       WHERE date < $1`,
      [periodStart]
    ),
    query<{
      id: number;
      date: string;
      type: "masuk" | "keluar";
      category: string;
      description: string;
      amount: number;
      payment_method: string;
      reference_no: string;
      resident_name: string | null;
      event_title: string | null;
    }>(
      `SELECT t.*, r.head_of_family AS resident_name, r.block_house AS resident_block,
              e.title AS event_title
       FROM public.transactions t
       LEFT JOIN public.residents r ON r.id = t.resident_id
       LEFT JOIN public.events e ON e.id = t.event_id
       WHERE t.date >= $1 AND t.date <= $2
       ORDER BY t.date ASC, t.id ASC`,
      [periodStart, periodEnd]
    ),
    query<{ id: number; head_of_family: string; block_house: string; monthly_fee: number }>(
      "SELECT id, head_of_family, block_house, monthly_fee FROM public.residents WHERE status = 'aktif' ORDER BY block_house ASC"
    ),
  ]);

  const beforeRow = beforeRowRes ?? { inc: 0, exp: 0 };
  const openingBalance = beforeRow.inc - beforeRow.exp;

  let runningBalance = openingBalance;
  let periodIncome = 0;
  let periodExpense = 0;
  const incomeMap = new Map<string, number>();
  const expenseMap = new Map<string, number>();

  const transactions = rawTransactions.map((tx) => {
    if (tx.type === "masuk") {
      periodIncome += tx.amount;
      runningBalance += tx.amount;
      incomeMap.set(tx.category, (incomeMap.get(tx.category) ?? 0) + tx.amount);
    } else {
      periodExpense += tx.amount;
      runningBalance -= tx.amount;
      expenseMap.set(tx.category, (expenseMap.get(tx.category) ?? 0) + tx.amount);
    }
    return {
      ...tx,
      running_balance: runningBalance,
    };
  });

  const closingBalance = openingBalance + periodIncome - periodExpense;

  const incomeByCategory = Array.from(incomeMap.entries())
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);

  const expenseByCategory = Array.from(expenseMap.entries())
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);

  // Yearly monthly breakdown in one grouped query
  const monthlyBreakdown = [];
  if (mode === "yearly") {
    const mRows = await query<{ ym: string; income: number; expense: number }>(
      `SELECT substr(date, 1, 7) AS ym,
        COALESCE(SUM(CASE WHEN type = 'masuk' THEN amount ELSE 0 END), 0) AS income,
        COALESCE(SUM(CASE WHEN type = 'keluar' THEN amount ELSE 0 END), 0) AS expense
       FROM public.transactions
       WHERE substr(date, 1, 4) = $1
       GROUP BY ym`,
      [String(year)]
    );
    const mMap = new Map(mRows.map((r) => [r.ym, r]));
    for (let m = 1; m <= 12; m++) {
      const prefix = `${year}-${pad2(m)}`;
      const mRow = mMap.get(prefix) ?? { income: 0, expense: 0 };
      monthlyBreakdown.push({
        month: m,
        label: MONTH_NAMES[m - 1],
        income: mRow.income,
        expense: mRow.expense,
        net: mRow.income - mRow.expense,
      });
    }
  }

  // Dues status summary for export (single query instead of N+1)
  let duesRows;
  if (mode === "monthly") {
    const payRows = await query<{
      resident_id: number;
      status: string;
      amount: number;
      paid_at: string | null;
      payment_method: string;
    }>(
      "SELECT resident_id, status, amount, paid_at, payment_method FROM public.dues_payments WHERE year = $1 AND month = $2",
      [year, month]
    );
    const payMap = new Map(payRows.map((p) => [p.resident_id, p]));
    duesRows = residents.map((r) => {
      const pay = payMap.get(r.id);
      return {
        resident_id: r.id,
        head_of_family: r.head_of_family,
        block_house: r.block_house,
        status: pay?.status === "lunas" ? "Lunas" : "Belum Lunas",
        paid_months: pay?.status === "lunas" ? 1 : 0,
        total_paid: pay?.status === "lunas" ? pay.amount : 0,
        paid_at: pay?.paid_at ?? "-",
      };
    });
  } else {
    const aggRows = await query<{ resident_id: number; cnt: number; total: number }>(
      "SELECT resident_id, COUNT(*) AS cnt, COALESCE(SUM(amount), 0) AS total FROM public.dues_payments WHERE year = $1 AND status = 'lunas' GROUP BY resident_id",
      [year]
    );
    const aggMap = new Map(aggRows.map((a) => [a.resident_id, a]));
    duesRows = residents.map((r) => {
      const agg = aggMap.get(r.id) ?? { cnt: 0, total: 0 };
      return {
        resident_id: r.id,
        head_of_family: r.head_of_family,
        block_house: r.block_house,
        status: `${agg.cnt} / 12 Bulan`,
        paid_months: agg.cnt,
        total_paid: agg.total,
        paid_at: "-",
      };
    });
  }

  return NextResponse.json({
    mode,
    year,
    month,
    periodLabel: mode === "monthly" ? `${MONTH_NAMES[month - 1]} ${year}` : `Tahun ${year}`,
    settings,
    summary: {
      openingBalance,
      periodIncome,
      periodExpense,
      netChange: periodIncome - periodExpense,
      closingBalance,
    },
    incomeByCategory,
    expenseByCategory,
    monthlyBreakdown,
    transactions,
    duesRows,
  });
}
