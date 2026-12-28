import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getSettings } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  const settings = getSettings();
  if (!user) {
    return NextResponse.json({ user: null, settings }, { status: 401 });
  }
  return NextResponse.json({ user, settings });
}
