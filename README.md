# VoiceLog — Real-time Speech to Text

A web app that transcribes speech to text in real time, including sentences
that mix Hindi and English, and keeps a searchable history of past
transcriptions with full CRUD (create, read, update, delete).

Built for a hiring assignment — scope is intentionally focused rather than
exhaustive: a solid auth flow, a real-time transcription panel, and a proper
CRUD dashboard backed by PostgreSQL, rather than every possible extra.

## Live demo

- **App:** https://voicelog-frontend.onrender.com (sign up, allow microphone access, and start talking; use Chrome or Edge)
- **API health check:** https://voicelog-api.onrender.com/health

Hosted on Render’s free tier, so the first request after a period of inactivity can take about 50 seconds while the server wakes up.

## How it works

**Live transcription (primary path).** The browser's own Web Speech API
(`SpeechRecognition`) does the real-time speech-to-text, running locally in
Chrome/Edge with no network round trip per word. It's set to `en-IN` by
default, which in practice handles Hindi/English code-switching ("mujhe yeh
chahiye, can you send it today") noticeably better than `en-US`, since Google's
recognizer for that locale expects Hinglish. A Hindi-only (`hi-IN`) option is
also available from the language dropdown.

**Why not a self-hosted model for the live path?** The assignment suggests an
open-source, self-deployed STT service. I looked at Vosk and whisper.cpp
first. Vosk streams in real time and is fully offline, but its code-mixed
Hindi/English accuracy is noticeably behind Whisper's or the browser's. Whisper
is the more accurate multilingual model but isn't a streaming API — it
transcribes a finished audio clip, so "real time" there really means
record-a-chunk-then-wait, and running it well needs more CPU/RAM than a free
hosting tier reliably gives you. Given the choice, true real-time feedback with
the browser API felt like the better user experience for this use case, with
Whisper kept in as a secondary, optional path rather than the primary one:

**Optional Whisper re-transcription (API-level, not wired into the UI).** The
backend still exposes `POST /api/transcribe/whisper`, which runs an uploaded
audio clip through `whisper.cpp` via the `nodejs-whisper` package — fully open
source, runs locally, no API key. It's feature-flagged off by default
(`ENABLE_WHISPER=false`) because the model + binary want more CPU/RAM than a
free hosting tier usually offers. The frontend doesn't call it directly
(kept the recording flow to one clear path: record, save or download); it's
there to demonstrate the open-source-model integration and can be exercised
with `curl`/Postman, or wired into a button again later if needed.

**Storage + dashboard.** Every saved transcription is stored in PostgreSQL —
title, full text, language, source (`browser` or `whisper`), duration, plus
the individual recognized segments with their timestamps. The dashboard lists,
searches, downloads, edits and deletes them against a real authenticated API
(JWT), not just local state. A transcript can also be downloaded as a `.txt`
file straight from the recorder (before saving) or from the dashboard/detail
view (after saving).

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Backend | Node.js + Express + TypeScript | assignment-listed stack, typed for a larger codebase |
| Database | PostgreSQL | strong constraints/JSON support, free managed tiers everywhere |
| Auth | JWT + bcrypt | stateless, simple to scale, standard for this size of app |
| Frontend | Vite + TypeScript (no framework) | the UI is a handful of views; a hash router and `fetch` cover it without React's overhead |
| Live STT | Web Speech API | genuinely real-time, zero infra, good Hinglish support via `en-IN` |
| Optional STT | whisper.cpp (`nodejs-whisper`) | open-source, self-hosted, better raw accuracy, used as a fallback |

## Project layout

```
backend/
  src/
    config/        env loading
    db/             pool, SQL migrations, migration runner
    middleware/     auth guard, centralized error handler
    features/
      auth/         signup/login
      transcripts/   CRUD for saved transcriptions
      transcribe/    optional whisper.cpp bridge
    app.ts, server.ts
frontend/
  src/
    views/          login, signup, home (recorder + dashboard), transcript detail
    api.ts          typed fetch client
    speech.ts       Web Speech API wrapper
    router.ts       tiny hash router
```

## Running it locally

Prerequisites: Node 20+, Docker (for local Postgres) — or point `DATABASE_URL`
at any Postgres instance you already have, including a free one on
Render/Supabase/Railway.

```bash
# 1. install
npm run install:all

# 2. start Postgres locally (skip this if DATABASE_URL already points somewhere)
npm run db:up

# 3. configure env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 4. create tables
npm run migrate

# 5. run both apps (two terminals)
npm run dev:backend    # http://localhost:4000
npm run dev:frontend   # http://localhost:5173
```

Open http://localhost:5173, sign up, allow microphone access, and start
talking.

### Trying the Whisper fallback locally

```bash
# backend/.env
ENABLE_WHISPER=true
```

Then, with the API running and an auth token from `/api/auth/login`:

```bash
curl -X POST http://localhost:4000/api/transcribe/whisper \
  -H "Authorization: Bearer <token>" \
  -F "audio=@sample.wav"
```

The first call downloads the `base` ggml model (~150 MB) and builds
`whisper.cpp` on first use — that first request is slow, later ones aren't.

## Deployment

`render.yaml` is set up for a one-click Render blueprint: a free Postgres
instance, the API as a web service, and the frontend as a static site. Update
`CORS_ORIGIN` on the API and `VITE_API_BASE_URL` on the frontend once you know
the actual deployed URLs (Render assigns them on first deploy). Any other host
that runs a Node web service plus a managed Postgres instance works the same
way — Railway, Fly.io, a VPS with `pm2`, etc.

## Notable design decisions / trade-offs

- **No ORM.** Queries are plain parameterized SQL through `pg`, with
  hand-written migration files tracked in a `schema_migrations` table. For a
  schema this size (two real tables) an ORM would add a layer of indirection
  without buying much; the SQL is simple enough to just read.
- **Segments are stored, not just the final transcript.** Each final chunk the
  recognizer emits is saved with its timestamp offset, so a transcript's
  detail view can show how the recognition progressed — useful for judging
  recognition quality on code-mixed speech, not just the end result.
- **Auth is JWT, not sessions.** No server-side session store to manage;
  trade-off is no server-side revocation before expiry, acceptable at this
  scope.
- **Whisper is optional, not the default.** Keeps the live demo fast and cheap
  to host, while still showing an actual open-source-model integration rather
  than just a plan for one.

## What's intentionally left out

- Password reset / email verification
- Real-time collaborative editing of a transcript
- Pagination controls in the UI (the API supports `page`/`pageSize`; the
  dashboard currently just requests the first page)
- Automated tests — given the time box, manual verification (type-checked
  build + a boot smoke test) is what's done here
