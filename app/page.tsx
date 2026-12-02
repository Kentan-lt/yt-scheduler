"use client";

import { useEffect, useState } from "react";

type Kind = "short" | "long";
type Video = { id: string; title: string; kind: Kind; publishAt: string | null; privacy: string; uploadedAt: string };
type Metadata = { titles: string[]; description: string; tags: string[] };
type Times = { summary: string; suggestions: { weekday: string; localTime: string; kind: string; reason: string }[] };
type Calendar = { items: { date: string; localTime: string; kind: Kind; title: string; idea: string }[] };

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error ?? r.statusText);
  return data;
}

export default function Home() {
  const [tab, setTab] = useState<"upload" | "times" | "calendar">("upload");
  const [status, setStatus] = useState<{ connected: boolean; channel?: string; error?: string } | null>(null);
  const [videos, setVideos] = useState<Video[]>([]);
  // Upload form state, shared with the calendar tab so a planned idea can prefill it.
  const [kind, setKind] = useState<Kind>("short");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState("");
  const [when, setWhen] = useState(""); // datetime-local value

  const loadVideos = () => fetch("/api/videos").then((r) => r.json()).then(setVideos);
  useEffect(() => {
    fetch("/api/auth/status").then((r) => r.json()).then(setStatus);
    loadVideos();
  }, []);

  const prefill = (p: { kind: Kind; title: string; idea?: string; date?: string; time?: string }) => {
    setKind(p.kind);
    setTitle(p.title);
    if (p.idea) setDescription(p.idea);
    if (p.date && p.time) setWhen(`${p.date}T${p.time}`);
    setTab("upload");
  };

  return (
    <main>
      <header>
        <h1>YT Scheduler</h1>
        {status?.connected ? (
          <span className="muted">Connected: <b>{status.channel}</b> · <a href="/api/auth/google">reconnect</a></span>
        ) : (
          <a href="/api/auth/google"><button>Connect YouTube channel</button></a>
        )}
      </header>
      {status?.error && <p className="error">YouTube: {status.error}</p>}

      <div className="tabs">
        <button className={tab === "upload" ? "active" : ""} onClick={() => setTab("upload")}>Schedule upload</button>
        <button className={tab === "times" ? "active" : ""} onClick={() => setTab("times")}>Best posting times</button>
        <button className={tab === "calendar" ? "active" : ""} onClick={() => setTab("calendar")}>Content calendar</button>
      </div>

      {tab === "upload" && (
        <UploadForm
          {...{ kind, setKind, title, setTitle, description, setDescription, tags, setTags, when, setWhen }}
          onDone={loadVideos}
        />
      )}
      {tab === "times" && <TimesPanel onPick={(t) => setWhen(t)} goUpload={() => setTab("upload")} />}
      {tab === "calendar" && <CalendarPanel onUse={prefill} />}

      <section className="card">
        <h2>Uploaded &amp; scheduled</h2>
        {videos.length === 0 ? (
          <p className="muted">Nothing yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Title</th><th>Type</th><th>Goes live</th><th /></tr></thead>
              <tbody>
                {videos.map((v) => (
                  <tr key={v.id}>
                    <td>{v.title}</td>
                    <td><span className="badge">{v.kind === "short" ? "Short" : "Long-form"}</span></td>
                    <td>{v.publishAt ? new Date(v.publishAt).toLocaleString() : `Immediately (${v.privacy})`}</td>
                    <td><a href={`https://studio.youtube.com/video/${v.id}/edit`} target="_blank">Studio ↗</a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

function UploadForm(p: {
  kind: Kind; setKind: (k: Kind) => void; title: string; setTitle: (s: string) => void;
  description: string; setDescription: (s: string) => void; tags: string; setTags: (s: string) => void;
  when: string; setWhen: (s: string) => void; onDone: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [thumb, setThumb] = useState<File | null>(null);
  const [privacy, setPrivacy] = useState("public");
  const [notes, setNotes] = useState("");
  const [meta, setMeta] = useState<Metadata | null>(null);
  const [busy, setBusy] = useState<"" | "ai" | "upload">("");
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});

  const generate = async () => {
    setBusy("ai"); setMsg({});
    try {
      const m = await postJson<Metadata>("/api/ai/metadata", { kind: p.kind, notes: notes || p.title || p.description });
      setMeta(m);
      p.setTitle(m.titles[0] ?? "");
      p.setDescription(m.description);
      p.setTags(m.tags.join(", "));
    } catch (e) { setMsg({ err: (e as Error).message }); }
    setBusy("");
  };

  const upload = async () => {
    if (!file) return setMsg({ err: "Choose a video file." });
    setBusy("upload"); setMsg({});
    const fd = new FormData();
    fd.set("video", file);
    if (thumb) fd.set("thumbnail", thumb);
    fd.set("kind", p.kind);
    fd.set("title", p.title);
    fd.set("description", p.description);
    fd.set("tags", p.tags);
    fd.set("privacy", privacy);
    if (p.when) fd.set("publishAt", new Date(p.when).toISOString());
    try {
      const r = await fetch("/api/videos", { method: "POST", body: fd });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      setMsg({ ok: data.publishAt ? `Scheduled for ${new Date(data.publishAt).toLocaleString()}` : "Uploaded." });
      setFile(null); setThumb(null); p.setTitle(""); p.setDescription(""); p.setTags(""); p.setWhen(""); setMeta(null); setNotes("");
      p.onDone();
    } catch (e) { setMsg({ err: (e as Error).message }); }
    setBusy("");
  };

  return (
    <section className="card">
      <h2>Schedule an upload</h2>
      <div className="row">
        <div>
          <label>Type</label>
          <select value={p.kind} onChange={(e) => p.setKind(e.target.value as Kind)}>
            <option value="short">Short (vertical, ≤ 3 min)</option>
            <option value="long">Long-form video</option>
          </select>
        </div>
        <div>
          <label>Video file</label>
          <input type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </div>
        <div>
          <label>Thumbnail (optional)</label>
          <input type="file" accept="image/png,image/jpeg" onChange={(e) => setThumb(e.target.files?.[0] ?? null)} />
        </div>
      </div>

      <label>What&apos;s the video about? (for Claude)</label>
      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Topic, key points, audience, tone…" />
      <div className="actions">
        <button className="secondary" onClick={generate} disabled={busy !== ""}>
          {busy === "ai" ? "Claude is writing…" : "✨ Write title, description & tags"}
        </button>
      </div>
      {meta && meta.titles.length > 1 && (
        <>
          <label>Other title options (click to use)</label>
          <div className="chips">
            {meta.titles.map((t) => <span key={t} className="chip" onClick={() => p.setTitle(t)}>{t}</span>)}
          </div>
        </>
      )}

      <label>Title ({p.title.length}/100)</label>
      <input value={p.title} maxLength={100} onChange={(e) => p.setTitle(e.target.value)} />
      <label>Description</label>
      <textarea value={p.description} onChange={(e) => p.setDescription(e.target.value)} />
      <label>Tags (comma-separated)</label>
      <input value={p.tags} onChange={(e) => p.setTags(e.target.value)} />

      <div className="row">
        <div>
          <label>Publish at ({tz()}) — leave empty to publish now</label>
          <input type="datetime-local" value={p.when} onChange={(e) => p.setWhen(e.target.value)} />
        </div>
        {!p.when && (
          <div>
            <label>Visibility when publishing now</label>
            <select value={privacy} onChange={(e) => setPrivacy(e.target.value)}>
              <option value="public">Public</option>
              <option value="unlisted">Unlisted</option>
              <option value="private">Private</option>
            </select>
          </div>
        )}
      </div>

      <div className="actions">
        <button onClick={upload} disabled={busy !== ""}>
          {busy === "upload" ? "Uploading… (keep this tab open)" : p.when ? "Upload & schedule" : "Upload"}
        </button>
      </div>
      {msg.err && <p className="error">{msg.err}</p>}
      {msg.ok && <p className="ok">{msg.ok}</p>}
    </section>
  );
}

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
function nextOccurrence(weekday: string, hhmm: string) {
  const target = WEEKDAYS.indexOf(weekday.toLowerCase());
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m || 0, 0, 0);
  let add = (target - d.getDay() + 7) % 7;
  if (add === 0 && d <= new Date()) add = 7;
  d.setDate(d.getDate() + (target < 0 ? 1 : add));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function TimesPanel({ onPick, goUpload }: { onPick: (t: string) => void; goUpload: () => void }) {
  const [audience, setAudience] = useState("");
  const [res, setRes] = useState<Times | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const run = async () => {
    setBusy(true); setErr("");
    try { setRes(await postJson<Times>("/api/ai/times", { timeZone: tz(), audience })); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return (
    <section className="card">
      <h2>Best posting times</h2>
      <p className="muted">Claude looks at your channel&apos;s recent uploads (publish time + views) and suggests weekly slots in {tz()}.</p>
      <label>Anything about your audience? (optional)</label>
      <input value={audience} onChange={(e) => setAudience(e.target.value)} placeholder="e.g. mostly US students, watch after school" />
      <div className="actions"><button onClick={run} disabled={busy}>{busy ? "Thinking…" : "Suggest times"}</button></div>
      {err && <p className="error">{err}</p>}
      {res && (
        <>
          <p>{res.summary}</p>
          <div className="table-wrap">
            <table>
              <thead><tr><th>When</th><th>For</th><th>Why</th><th /></tr></thead>
              <tbody>
                {res.suggestions.map((s, i) => (
                  <tr key={i}>
                    <td>{s.weekday} {s.localTime}</td>
                    <td>{s.kind}</td>
                    <td>{s.reason}</td>
                    <td><button className="secondary" onClick={() => { onPick(nextOccurrence(s.weekday, s.localTime)); goUpload(); }}>Use next</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

function CalendarPanel({ onUse }: { onUse: (p: { kind: Kind; title: string; idea: string; date: string; time: string }) => void }) {
  const [niche, setNiche] = useState("");
  const [weeks, setWeeks] = useState(2);
  const [shorts, setShorts] = useState(3);
  const [longs, setLongs] = useState(1);
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [res, setRes] = useState<Calendar | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const run = async () => {
    setBusy(true); setErr("");
    try {
      setRes(await postJson<Calendar>("/api/ai/calendar", { niche, weeks, shortsPerWeek: shorts, longPerWeek: longs, startDate, timeZone: tz() }));
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return (
    <section className="card">
      <h2>Content calendar</h2>
      <label>Channel niche / what you make</label>
      <textarea value={niche} onChange={(e) => setNiche(e.target.value)} placeholder="e.g. budget home cooking, 10-minute recipes" />
      <div className="row">
        <div><label>Start date</label><input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></div>
        <div><label>Weeks</label><input type="number" min={1} max={8} value={weeks} onChange={(e) => setWeeks(+e.target.value)} /></div>
        <div><label>Shorts / week</label><input type="number" min={0} max={21} value={shorts} onChange={(e) => setShorts(+e.target.value)} /></div>
        <div><label>Long-form / week</label><input type="number" min={0} max={7} value={longs} onChange={(e) => setLongs(+e.target.value)} /></div>
      </div>
      <div className="actions"><button onClick={run} disabled={busy}>{busy ? "Planning…" : "Plan my calendar"}</button></div>
      {err && <p className="error">{err}</p>}
      {res && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Type</th><th>Title &amp; idea</th><th /></tr></thead>
            <tbody>
              {res.items.map((it, i) => (
                <tr key={i}>
                  <td>{it.date} {it.localTime}</td>
                  <td><span className="badge">{it.kind === "short" ? "Short" : "Long-form"}</span></td>
                  <td><b>{it.title}</b><br /><span className="muted">{it.idea}</span></td>
                  <td><button className="secondary" onClick={() => onUse({ kind: it.kind, title: it.title, idea: it.idea, date: it.date, time: it.localTime })}>Schedule this</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
