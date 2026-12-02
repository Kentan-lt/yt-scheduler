import { NextRequest, NextResponse } from "next/server";
import { oauthClient } from "../../../../lib/google";
import { saveTokens } from "../../../../lib/store";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  if (!code) return NextResponse.json({ error: req.nextUrl.searchParams.get("error") ?? "missing code" }, { status: 400 });
  const { tokens } = await oauthClient().getToken(code);
  await saveTokens(tokens as Record<string, unknown>);
  return NextResponse.redirect(new URL("/", req.url));
}
