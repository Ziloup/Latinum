# Latinum

Single-user PWA for re-entering and deepening Latin by reading classical texts:
click any word for meaning, morphology, lemma and translation, with aligned
parallel views. German UI first; Latin text is language-independent.

## Stack: 

React 18 + TypeScript + Vite, PWA via `vite-plugin-pwa` (offline app shell + text JSON).
Plain CSS, serif-first calm theme. Optional Supabase auth/data for sync;
text content is static JSON, versioned in this repo.

## Commands

```
npm install
npm run dev             # dev server
npm run build           # typecheck + production build
npm run preview         # serve the production build
npm run review:content  # validate + render curated content (see CONTENT.md)
npm run icons           # regenerate PWA icons
```

## Status

- Milestone 1: scaffold, PWA, curated Novicius texts — **Phaedrus 1.1, Lupus et agnus**
  and **Phaedrus 1.4, Canis per fluvium carnem ferens** — sentence reader with word
  card, macron toggle and parallel view with click-linked alignment.
- Milestone 2 (learning layer): connected-word highlighting (adj-noun, subj-verb,
  prep-obj), per-word saving with global word list, filters and CSV export,
  reading progress, sentence bookmarks with notes, context essays.
- Account & sync (optional): Supabase Auth with email + password or username +
  password (single user) with local-first storage. Without an account, word
  list, bookmarks, progress and settings are stored locally in the browser.
  When signed in, changes are pushed to Supabase and server data is merged on
  login / via "Jetzt synchronisieren".
- See [CONTENT.md](CONTENT.md) for the content schema, sources and curation decisions.

## Supabase setup

The schema lives in `supabase/migrations/0001_latinum_schema.sql`:
`profiles`, `reading_progress`, `word_list`, `bookmarks`, `settings` — all with
row level security scoped to `auth.uid()`.

1. Copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_ANON_KEY` from your Supabase project (Project Settings → API).
   `.env.local` is gitignored — never commit credentials (this repo is public).
2. Without these values the app works fully local-first and shows a setup note
   on the home screen; with them you can register/sign in under "Konto & Sync"
   using email or username + password. Login is entirely optional — without an
   account, word list, bookmarks and progress are stored locally in the browser.
