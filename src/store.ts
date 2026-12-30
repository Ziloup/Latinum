import { useSyncExternalStore } from 'react';

export interface SavedWord {
  id: string;
  textId: string;
  textTitle: string;
  level: string;
  sentenceId: string;
  sentenceIdx: number;
  tokenIndex: number;
  form: string;
  lemma: string;
  pos: string;
  gloss: string;
  sentenceText: string;
}

export interface Bookmark {
  id: string;
  textId: string;
  sentenceId: string;
  sentenceIdx: number;
  sentenceText: string;
  note: string;
}

export interface TextProgress {
  lastSentence: number;
  percent: number;
  finished: boolean;
}

export interface StoreState {
  words: SavedWord[];
  bookmarks: Bookmark[];
  progress: Record<string, TextProgress>;
  settings: { macrons: boolean; parallel: boolean; connected: boolean };
}

export interface SyncHooks {
  onWordUpsert?: (w: SavedWord) => void;
  onWordDelete?: (id: string) => void;
  onBookmarkUpsert?: (b: Bookmark) => void;
  onBookmarkDelete?: (id: string) => void;
  onProgress?: (textId: string, p: TextProgress) => void;
  onSettings?: (s: StoreState['settings']) => void;
}

let syncHooks: SyncHooks = {};

export function setSyncHooks(hooks: SyncHooks) {
  syncHooks = hooks;
}

const KEY = 'latinum.store.v1';

const defaultState: StoreState = {
  words: [],
  bookmarks: [],
  progress: {},
  settings: { macrons: false, parallel: false, connected: true },
};

function load(): StoreState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw) as Partial<StoreState>;
    return {
      ...defaultState,
      ...parsed,
      settings: { ...defaultState.settings, ...(parsed.settings ?? {}) },
    };
  } catch {
    return defaultState;
  }
}

let state: StoreState = load();
const listeners = new Set<() => void>();

function commit(next: StoreState) {
  state = next;
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useStore(): StoreState {
  return useSyncExternalStore(subscribe, () => state);
}

export const wordId = (textId: string, sentenceId: string, tokenIndex: number) =>
  `${textId}:${sentenceId}:${tokenIndex}`;

export const bookmarkId = (textId: string, sentenceId: string) => `${textId}:${sentenceId}`;

export const actions = {
  toggleWord(word: SavedWord) {
    const id = wordId(word.textId, word.sentenceId, word.tokenIndex);
    const exists = state.words.some((w) => w.id === id);
    if (exists) {
      commit({ ...state, words: state.words.filter((w) => w.id !== id) });
      syncHooks.onWordDelete?.(id);
    } else {
      const saved = { ...word, id };
      commit({ ...state, words: [...state.words, saved] });
      syncHooks.onWordUpsert?.(saved);
    }
  },
  removeWord(id: string) {
    commit({ ...state, words: state.words.filter((w) => w.id !== id) });
    syncHooks.onWordDelete?.(id);
  },
  toggleBookmark(b: Omit<Bookmark, 'id' | 'note'>) {
    const id = bookmarkId(b.textId, b.sentenceId);
    const exists = state.bookmarks.some((x) => x.id === id);
    if (exists) {
      commit({ ...state, bookmarks: state.bookmarks.filter((x) => x.id !== id) });
      syncHooks.onBookmarkDelete?.(id);
    } else {
      const saved: Bookmark = { ...b, id, note: '' };
      commit({ ...state, bookmarks: [...state.bookmarks, saved] });
      syncHooks.onBookmarkUpsert?.(saved);
    }
  },
  removeBookmark(id: string) {
    commit({ ...state, bookmarks: state.bookmarks.filter((b) => b.id !== id) });
    syncHooks.onBookmarkDelete?.(id);
  },
  setBookmarkNote(id: string, note: string) {
    const existing = state.bookmarks.find((b) => b.id === id);
    commit({
      ...state,
      bookmarks: state.bookmarks.map((b) => (b.id === id ? { ...b, note } : b)),
    });
    if (existing) syncHooks.onBookmarkUpsert?.({ ...existing, note });
  },
  updateProgress(textId: string, lastSentence: number, total: number) {
    const prev = state.progress[textId];
    if (prev && prev.lastSentence === lastSentence) return;
    const entry: TextProgress = {
      lastSentence,
      percent: Math.round(((lastSentence + 1) / total) * 100),
      finished: lastSentence >= total - 1,
    };
    commit({ ...state, progress: { ...state.progress, [textId]: entry } });
    syncHooks.onProgress?.(textId, entry);
  },
  setSetting<K extends keyof StoreState['settings']>(key: K, value: StoreState['settings'][K]) {
    const settings = { ...state.settings, [key]: value };
    commit({ ...state, settings });
    syncHooks.onSettings?.(settings);
  },
  mergeServer(data: { words: SavedWord[]; bookmarks: Bookmark[]; progress: Record<string, TextProgress> }) {
    const words = new Map(state.words.map((w) => [w.id, w]));
    for (const w of data.words) if (!words.has(w.id)) words.set(w.id, w);
    const bookmarks = new Map(state.bookmarks.map((b) => [b.id, b]));
    for (const b of data.bookmarks) if (!bookmarks.has(b.id)) bookmarks.set(b.id, b);
    const progress = { ...state.progress };
    for (const [textId, p] of Object.entries(data.progress)) {
      const local = progress[textId];
      if (!local || p.percent > local.percent) progress[textId] = p;
    }
    commit({ ...state, words: [...words.values()], bookmarks: [...bookmarks.values()], progress });
  },
};
