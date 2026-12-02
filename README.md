# YT Scheduler

A small local web app that schedules YouTube Shorts and long-form videos to your channel, with Claude to:

- write titles, descriptions and tags from your notes
- suggest posting times based on your channel's recent uploads
- plan a content calendar of Shorts and long-form videos (click "Schedule this" to prefill the upload form)

Scheduling happens on YouTube's side: the video is uploaded as **private** with a `publishAt` time, and YouTube
makes it public at that moment. Your computer doesn't need to be on at publish time, only during the upload.

## Setup

Requires Node.js 20 or later.

### 1. Google / YouTube API (once)

1. Go to https://console.cloud.google.com and create a project.
2. Under **APIs & Services → Library**, enable **YouTube Data API v3**.
3. Under **OAuth consent screen**, choose *External*, fill in the app name and your email, and add yourself
   under **Test users**.
4. Under **Credentials → Create credentials → OAuth client ID**, choose *Web application* and add this
   authorized redirect URI: `http://localhost:3000/api/auth/callback`
5. Copy the client ID and secret.

### 2. Claude API key

Create a key at https://platform.claude.com (Settings → API keys) and add credit. This is billed separately
from a Claude Pro subscription. Pro can't be used by other apps.

### 3. Run it

```bash
cp .env.example .env.local   # then fill in the four values
npm install
npm run dev
```

Open http://localhost:3000 and click **Connect YouTube channel**.

## Things to know

- **Unverified API projects:** YouTube locks videos uploaded through an API project that hasn't passed
  its API compliance audit to **private**, scheduled or not. To have scheduled videos go public, apply for
  the audit (free) with the *YouTube API Services – Audit and Quota Extension* form. Until it's approved,
  test with private uploads.
- **Quota:** the default quota is 10,000 units/day and an upload costs about 1,600, so you can upload about 6 videos a day.
- **Testing-mode logins expire after 7 days.** While the OAuth consent screen is in *Testing*, Google
  expires the refresh token weekly; click **reconnect** when that happens (or publish the consent screen).
- **Shorts:** YouTube decides by the file itself (vertical or square, 3 minutes or less). The app also adds `#Shorts`.
- **Custom thumbnails** need a phone-verified channel.
- Tokens and the upload list are stored in `data/` (gitignored). Uploads are copied there temporarily,
  then deleted after the upload.
