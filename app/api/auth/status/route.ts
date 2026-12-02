import { NextResponse } from "next/server";
import { youtubeClient } from "../../../../lib/google";

export async function GET() {
  try {
    const yt = await youtubeClient();
    if (!yt) return NextResponse.json({ connected: false });
    const res = await yt.channels.list({ part: ["snippet"], mine: true });
    const ch = res.data.items?.[0];
    return NextResponse.json({ connected: true, channel: ch?.snippet?.title ?? "(no channel)" });
  } catch (e) {
    return NextResponse.json({ connected: false, error: (e as Error).message });
  }
}
