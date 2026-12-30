# Latinum

Single-user PWA for re-entering and deepening Latin by reading classical texts:
click any word for meaning, morphology, lemma and translation, with aligned
parallel views. German UI first; Latin text is language-independent.

## Stack

React 18 + TypeScript + Vite, PWA via `vite-plugin-pwa` (offline app shell + text JSON).
Plain CSS, serif-first calm theme. Supabase auth/data comes in a later milestone;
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

- Milestone 1 (in progress): scaffold, PWA, first curated text
  **Phaedrus 1.1, Lupus et agnus** (Novicius), sentence reader with word card,
  macron toggle and parallel view with click-linked alignment.
- See [CONTENT.md](CONTENT.md) for the content schema, sources and curation decisions.
