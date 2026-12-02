import { NextRequest, NextResponse } from "next/server";
import { createReadStream, createWriteStream, promises as fs } from "fs";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import { randomUUID } from "crypto";
import { youtubeClient } from "../../../lib/google";
import { addVideo, getVideos, UPLOAD_DIR } from "../../../lib/store";

export const maxDuration = 3600;

export async function GET() {
  return NextResponse.json(await getVideos());
}

async function saveTemp(file: File) {
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const p = path.join(UPLOAD_DIR, `${randomUUID()}${path.extname(file.name)}`);
  await pipeline(Readable.fromWeb(file.stream() as never), createWriteStream(p));
  return p;
}

export async function POST(req: NextRequest) {
  const yt = await youtubeClient();
  if (!yt) return NextResponse.json({ error: "Connect your YouTube channel first." }, { status: 401 });

  const form = await req.formData();
  const video = form.get("video");
  const thumbnail = form.get("thumbnail");
  if (!(video instanceof File) || video.size === 0) {
    return NextResponse.json({ error: "Choose a video file." }, { status: 400 });
  }
  const kind = form.get("kind") === "short" ? "short" : "long";
  let title = String(form.get("title") ?? "").trim();
  let description = String(form.get("description") ?? "");
  const tags = String(form.get("tags") ?? "").split(",").map((t) => t.trim()).filter(Boolean);
  const publishAtRaw = String(form.get("publishAt") ?? ""); // ISO string from the browser, or ""
  const privacyNow = (String(form.get("privacy") ?? "public") as "public" | "unlisted" | "private");

  if (!title) return NextResponse.json({ error: "Title is required." }, { status: 400 });
  if (kind === "short" && !/#shorts/i.test(title + description)) description = `${description}\n\n#Shorts`.trim();
  title = title.slice(0, 100);

  let publishAt: string | null = null;
  if (publishAtRaw) {
    const d = new Date(publishAtRaw);
    if (isNaN(d.getTime()) || d.getTime() < Date.now() + 60_000) {
      return NextResponse.json({ error: "Schedule time must be in the future." }, { status: 400 });
    }
    publishAt = d.toISOString();
  }

  const videoPath = await saveTemp(video);
  try {
    // A scheduled video must be uploaded as private; YouTube flips it to public at publishAt.
    const res = await yt.videos.insert({
      part: ["snippet", "status"],
      requestBody: {
        snippet: { title, description, tags, categoryId: String(form.get("categoryId") || "22") },
        status: {
          privacyStatus: publishAt ? "private" : privacyNow,
          ...(publishAt ? { publishAt } : {}),
          selfDeclaredMadeForKids: form.get("madeForKids") === "true",
        },
      },
      media: { body: createReadStream(videoPath) },
    });
    const id = res.data.id!;

    if (thumbnail instanceof File && thumbnail.size > 0) {
      const thumbPath = await saveTemp(thumbnail);
      try {
        await yt.thumbnails.set({ videoId: id, media: { body: createReadStream(thumbPath) } });
      } catch (e) {
        console.warn("Thumbnail upload failed (custom thumbnails need a verified channel):", (e as Error).message);
      } finally {
        await fs.rm(thumbPath, { force: true });
      }
    }

    const record = {
      id,
      title,
      kind,
      publishAt,
      privacy: publishAt ? ("public" as const) : privacyNow,
      uploadedAt: new Date().toISOString(),
    } as const;
    await addVideo(record);
    return NextResponse.json(record);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  } finally {
    await fs.rm(videoPath, { force: true });
  }
}
