# GK & Trivia Hub

A free personal quiz website: Next.js (App Router, TypeScript, Tailwind) on Vercel, with Supabase for sign-in, database and file storage.

## Project layout

```
supabase/migrations/   numbered SQL files, run once each in the Supabase SQL Editor
src/app/               pages and routes
src/features/          one folder per feature (auth, questions, quizzes, attempts, ...)
src/components/        shared UI pieces (buttons, fields, icons)
src/lib/               shared helpers (Supabase clients, config)
```

## Secrets

- Real values live only in `.env.local` (ignored by git) and in Vercel's environment variables.
- `.env.example` lists the names only.
- Only the Supabase **publishable** key is used. The **secret** key (`sb_secret_...`) is never needed and must never be added.
- A GitHub Action (gitleaks) scans every push for leaked keys.

## Run locally

```bash
cp .env.example .env.local   # then fill in the values
npm install
npm run dev                  # http://localhost:3000
```

## Keep-alive

`vercel.json` calls `/api/ping` once a day. That runs the `ping()` database function so the free Supabase project does not pause.
Set `CRON_SECRET` in Vercel so only Vercel can trigger it.

## First admin

Sign up once on the site, then run `supabase/make_me_admin.sql` in the SQL Editor with your own email (do not commit your edited copy).

## Optional sample data

`supabase/sample_quiz.sql` adds one small released quiz so you can try the learner side before the admin screens exist. The removal lines are at the bottom of the file.

