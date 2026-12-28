import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getSettings, query, queryOne } from "@/lib/db";
import { formatShortMonth } from "@/lib/format";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const curY = now.getFullYear();
  const curM = now.getMonth() + 1;
  const monthPrefix = `${curY}-${pad2(curM)}`;

  const [
    settings,
    totalsRow,
    monthTotalsRow,
    activeResidentsRow,
    paidDuesRow,
    recentTransactions,
    upcomingEvents,
  ] = await Promise.all([
    getSettings(),
    queryOne<{ total_income: number; total_expense: number }>(
      `SELECT
        COALESCE(SUM(CASE WHEN type = 'masuk' THEN amount ELSE 0 END), 0) AS total_income,
        COALESCE(SUM(CASE WHEN type = 'keluar' THEN amount ELSE 0 END), 0) AS total_expense
       FROM public.transactions`
    ),
    queryOne<{ month_income: number; month_expense: number }>(
      `SELECT
        COALESCE(SUM(CASE WHEN type = 'masuk' THEN amount ELSE 0 END), 0) AS month_income,
        COALESCE(SUM(CASE WHEN type = 'keluar' THEN amount ELSE 0 END), 0) AS month_expense
       FROM public.transactions
       WHERE substr(date, 1, 7) = $1`,
      [monthPrefix]
    ),
    queryOne<{ cnt: number; target: number }>(
      "SELECT COUNT(*) AS cnt, COALESCE(SUM(monthly_fee), 0) AS target FROM public.residents WHERE status = 'aktif'"
    ),
    queryOne<{ cnt: number; collected: number }>(
      `SELECT COUNT(*) AS cnt, COALESCE(SUM(dp.amount), 0) AS collected
       FROM public.dues_payments dp
       JOIN public.residents r ON r.id = dp.resident_id
       WHERE dp.year = $1 AND dp.month = $2 AND dp.status = 'lunas' AND r.status = 'aktif'`,
      [curY, curM]
    ),
    query(
      `SELECT t.*, r.head_of_family AS resident_name, r.block_house AS resident_block,
              e.title AS event_title, u.name AS created_by_name
       FROM public.transactions t
       LEFT JOIN public.residents r ON r.id = t.resident_id
       LEFT JOIN public.events e ON e.id = t.event_id
       LEFT JOIN public.users u ON u.id = t.created_by
       ORDER BY t.date DESC, t.id DESC
       LIMIT 8`
    ),
    query(
      `SELECT e.*,
        COALESCE((SELECT SUM(amount) FROM public.transactions WHERE event_id = e.id AND type = 'keluar'), 0) AS actual_expense,
        COALESCE((SELECT SUM(amount) FROM public.transactions WHERE event_id = e.id AND type = 'masuk'), 0) AS actual_income
       FROM public.events e
       WHERE e.status IN ('akan_datang', 'berlangsung') OR e.is_pinned = 1
       ORDER BY e.is_pinned DESC, e.event_date ASC
       LIMIT 5`
    ),
  ]);

  const totals = totalsRow ?? { total_income: 0, total_expense: 0 };
  const monthTotals = monthTotalsRow ?? { month_income: 0, month_expense: 0 };
  const activeResidents = activeResidentsRow ?? { cnt: 0, target: 0 };
  const paidDues = paidDuesRow ?? { cnt: 0, collected: 0 };

  // Last 6 months trend in one grouped query
  const trendMonths: Array<{ year: number; month: number; prefix: string }> = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(curY, curM - 1 - i, 1);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    trendMonths.push({ year: y, month: m, prefix: `${y}-${pad2(m)}` });
  }
  const trendRows = await query<{ ym: string; income: number; expense: number }>(
    `SELECT substr(date, 1, 7) AS ym,
      COALESCE(SUM(CASE WHEN type = 'masuk' THEN amount ELSE 0 END), 0) AS income,
      COALESCE(SUM(CASE WHEN type = 'keluar' THEN amount ELSE 0 END), 0) AS expense
     FROM public.transactions
     WHERE substr(date, 1, 7) = ANY($1)
     GROUP BY ym`,
    [trendMonths.map((t) => t.prefix)]
  );
  const trendMap = new Map(trendRows.map((r) => [r.ym, r]));
  const monthlyTrend = trendMonths.map((t) => {
    const row = trendMap.get(t.prefix);
    return {
      year: t.year,
      month: t.month,
      label: formatShortMonth(t.year, t.month),
      income: row?.income ?? 0,
      expense: row?.expense ?? 0,
    };
  });

  let myDues: { residentName: string; blockHouse: string; year: number; paidMonths: number[] } | null = null;
  if (user.resident_id) {
    const resRow = await queryOne<{ head_of_family: string; block_house: string }>(
      "SELECT head_of_family, block_house FROM public.residents WHERE id = $1",
      [user.resident_id]
    );
    if (resRow) {
      const paidRows = await query<{ month: number }>(
        "SELECT month FROM public.dues_payments WHERE resident_id = $1 AND year = $2 AND status = 'lunas'",
        [user.resident_id, curY]
      );
      myDues = {
        residentName: resRow.head_of_family,
        blockHouse: resRow.block_house,
        year: curY,
        paidMonths: paidRows.map((r) => r.month),
      };
    }
  }

  return NextResponse.json({
    settings,
    balance: totals.total_income - totals.total_expense,
    totalIncome: totals.total_income,
    totalExpense: totals.total_expense,
    monthIncome: monthTotals.month_income,
    monthExpense: monthTotals.month_expense,
    currentYear: curY,
    currentMonth: curM,
    duesSummary: {
      year: curY,
      month: curM,
      totalActiveResidents: activeResidents.cnt,
      paidCount: paidDues.cnt,
      unpaidCount: Math.max(0, activeResidents.cnt - paidDues.cnt),
      totalCollected: paidDues.collected,
      totalTarget: activeResidents.target,
    },
    monthlyTrend,
    recentTransactions,
    upcomingEvents,
    myDues,
  });
}
