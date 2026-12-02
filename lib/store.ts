import { promises as fs } from "fs";
import path from "path";

export const DATA_DIR = path.join(process.cwd(), "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

export type VideoRecord = {
  id: string; // YouTube video id
  title: string;
  kind: "short" | "long";
  publishAt: string | null; // ISO time YouTube will publish it, null = published immediately
  privacy: "public" | "unlisted" | "private";
  uploadedAt: string;
};

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(path.join(DATA_DIR, file), "utf8")) as T;
  } catch {
    return fallback;
  }
}

async function writeJson(file: string, value: unknown) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(path.join(DATA_DIR, file), JSON.stringify(value, null, 2));
}

export const getTokens = () => readJson<Record<string, unknown> | null>("google-tokens.json", null);
export const saveTokens = (t: Record<string, unknown>) => writeJson("google-tokens.json", t);

export const getVideos = () => readJson<VideoRecord[]>("videos.json", []);
export async function addVideo(v: VideoRecord) {
  const all = await getVideos();
  all.unshift(v);
  await writeJson("videos.json", all);
}
