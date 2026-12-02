import { NextRequest, NextResponse } from "next/server";
import { suggestTimes } from "../../../../lib/claude";
import { recentUploadStats } from "../../../../lib/google";

export async function POST(req: NextRequest) {
  const { timeZone, audience } = await req.json();
  try {
    const history = await recentUploadStats().catch(() => []);
    return NextResponse.json(await suggestTimes({ timeZone: timeZone || "UTC", audience, history }));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
