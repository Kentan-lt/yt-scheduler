import { NextRequest, NextResponse } from "next/server";
import { writeMetadata } from "../../../../lib/claude";

export async function POST(req: NextRequest) {
  const { kind, notes } = await req.json();
  if (!notes?.trim()) return NextResponse.json({ error: "Describe the video first." }, { status: 400 });
  try {
    return NextResponse.json(await writeMetadata({ kind: kind === "short" ? "short" : "long", notes }));
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
