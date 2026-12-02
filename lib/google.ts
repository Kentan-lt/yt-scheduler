import { google } from "googleapis";
import { getTokens, saveTokens } from "./store";

export const SCOPES = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube.readonly",
];

export function oauthClient() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    throw new Error("Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local");
  }
  return new google.auth.OAuth2(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI ?? "http://localhost:3000/api/auth/callback",
  );
}

/** YouTube client authorized as the connected channel, or null if not connected. */
export async function youtubeClient() {
  const tokens = await getTokens();
  if (!tokens) return null;
  const auth = oauthClient();
  auth.setCredentials(tokens);
  // Persist refreshed access tokens so the connection survives restarts.
  auth.on("tokens", (t) => saveTokens({ ...tokens, ...t }));
  return google.youtube({ version: "v3", auth });
}

/** Recent uploads with publish time and views, used to suggest posting times. */
export async function recentUploadStats(max = 30) {
  const yt = await youtubeClient();
  if (!yt) return [];
  const ch = await yt.channels.list({ part: ["contentDetails"], mine: true });
  const uploads = ch.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploads) return [];
  const pl = await yt.playlistItems.list({ part: ["contentDetails"], playlistId: uploads, maxResults: max });
  const ids = (pl.data.items ?? []).map((i) => i.contentDetails?.videoId).filter(Boolean) as string[];
  if (!ids.length) return [];
  const vids = await yt.videos.list({ part: ["snippet", "statistics", "contentDetails"], id: ids });
  return (vids.data.items ?? []).map((v) => ({
    title: v.snippet?.title,
    publishedAt: v.snippet?.publishedAt,
    duration: v.contentDetails?.duration,
    views: Number(v.statistics?.viewCount ?? 0),
    likes: Number(v.statistics?.likeCount ?? 0),
  }));
}
