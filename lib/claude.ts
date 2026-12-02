import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

// Reads ANTHROPIC_API_KEY from the environment.
const client = new Anthropic();
const MODEL = "claude-opus-5-5";

const SYSTEM =
  "You are a YouTube growth assistant for a single creator. Be specific and practical. " +
  "Shorts are vertical videos up to 3 minutes; long-form is everything else.";

async function ask<T extends z.ZodType>(schema: T, prompt: string): Promise<z.infer<T>> {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("Set ANTHROPIC_API_KEY in .env.local to use Claude features.");
  const res = await client.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "medium", format: zodOutputFormat(schema) },
    system: SYSTEM,
    messages: [{ role: "user", content: prompt }],
  });
  if (res.stop_reason === "refusal") throw new Error("Claude declined this request.");
  if (!res.parsed_output) throw new Error(`Claude returned no usable output (stop: ${res.stop_reason}).`);
  return res.parsed_output;
}

export const MetadataSchema = z.object({
  titles: z.array(z.string()).describe("3 title options, max 100 characters each"),
  description: z.string(),
  tags: z.array(z.string()),
});

export function writeMetadata(input: { kind: "short" | "long"; notes: string }) {
  return ask(
    MetadataSchema,
    `Write YouTube metadata for a ${input.kind === "short" ? "Short" : "long-form video"}.
Creator's notes about the video:
${input.notes}

Give 3 title options (under 100 characters), one description (for a Short, keep it brief and include #Shorts;
for long-form, include a hook, a summary and a few relevant hashtags at the end), and 10-15 tags.`,
  );
}

export const TimesSchema = z.object({
  suggestions: z.array(
    z.object({
      weekday: z.string(),
      localTime: z.string().describe("HH:MM, 24h, in the creator's time zone"),
      kind: z.enum(["short", "long", "either"]),
      reason: z.string(),
    }),
  ),
  summary: z.string(),
});

export function suggestTimes(input: { timeZone: string; history: unknown[]; audience?: string }) {
  return ask(
    TimesSchema,
    `Suggest the best weekly posting times for this channel. Creator's time zone: ${input.timeZone}.
${input.audience ? `About the audience: ${input.audience}\n` : ""}
Recent uploads (publishedAt in UTC, with views and ISO-8601 duration; under ~3 min is usually a Short):
${JSON.stringify(input.history, null, 1)}

If there is little or no history, say so in the summary and fall back on general YouTube best practice.
Give 4-7 suggestions.`,
  );
}

export const CalendarSchema = z.object({
  items: z.array(
    z.object({
      date: z.string().describe("YYYY-MM-DD"),
      localTime: z.string().describe("HH:MM, 24h"),
      kind: z.enum(["short", "long"]),
      title: z.string(),
      idea: z.string().describe("one or two sentences on what the video covers"),
    }),
  ),
});

export function planCalendar(input: {
  niche: string;
  startDate: string;
  weeks: number;
  shortsPerWeek: number;
  longPerWeek: number;
  timeZone: string;
}) {
  return ask(
    CalendarSchema,
    `Plan a YouTube content calendar.
Channel niche / topic: ${input.niche}
Start date: ${input.startDate}, length: ${input.weeks} weeks, time zone: ${input.timeZone}
Per week: ${input.shortsPerWeek} Shorts and ${input.longPerWeek} long-form videos.
Spread them sensibly across the week, pair Shorts with long-form topics where it helps (teasers, clips), and
give each a working title and short idea.`,
  );
}
