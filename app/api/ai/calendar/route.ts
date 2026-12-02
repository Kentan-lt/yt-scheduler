import { NextRequest, NextResponse } from "next/server";
import { planCalendar } from "../../../../lib/claude";

export async function POST(req: NextRequest) {
  const b = await req.json();
  if (!b.niche?.trim()) return NextResponse.json({ error: "Describe your channel's niche." }, { status: 400 });
  try {
    return NextResponse.json(
      await planCalendar({
        niche: b.niche,
        startDate: b.startDate || new Date().toISOString().slice(0, 10),
        weeks: Math.min(Math.max(Number(b.weeks) || 2, 1), 8),
        shortsPerWeek: Math.min(Math.max(Number(b.shortsPerWeek) || 3, 0), 21),
        longPerWeek: Math.min(Math.max(Number(b.longPerWeek) || 1, 0), 7),
        timeZone: b.timeZone || "UTC",
      }),
    );
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
