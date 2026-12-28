import { NextResponse } from "next/server";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { execute, getSettings } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ settings: await getSettings() });
}

export async function PUT(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAdmin(user.role)) {
    return NextResponse.json(
      { error: "Hanya Ketua RT / Admin yang dapat mengubah pengaturan RT." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const updates: Record<string, string> = {
      rt_name: String(body.rt_name ?? "").trim() || "RT 05 / RW 03",
      area_name: String(body.area_name ?? "").trim(),
      default_monthly_fee: String(Math.max(0, Math.round(Number(body.default_monthly_fee ?? 50000)))),
      ketua_rt: String(body.ketua_rt ?? "").trim(),
      bendahara_name: String(body.bendahara_name ?? "").trim(),
      bank_info: String(body.bank_info ?? "").trim(),
    };

    for (const [k, v] of Object.entries(updates)) {
      await execute(
        `INSERT INTO public.settings (key, value)
         VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [k, v]
      );
    }

    return NextResponse.json({ settings: await getSettings() });
  } catch (err) {
    console.error("Update settings error:", err);
    return NextResponse.json({ error: "Gagal menyimpan pengaturan." }, { status: 500 });
  }
}
