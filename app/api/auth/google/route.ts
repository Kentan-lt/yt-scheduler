import { NextResponse } from "next/server";
import { oauthClient, SCOPES } from "../../../../lib/google";

export async function GET() {
  const url = oauthClient().generateAuthUrl({
    access_type: "offline",
    prompt: "consent", // always return a refresh token
    scope: SCOPES,
  });
  return NextResponse.redirect(url);
}
