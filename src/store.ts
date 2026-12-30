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
    commit({
      ...state,
      words: exists ? state.words.filter((w) => w.id !== id) : [...state.words, { ...word, id }],
    });
  },
  removeWord(id: string) {
    commit({ ...state, words: state.words.filter((w) => w.id !== id) });
  },
  toggleBookmark(b: Omit<Bookmark, 'id' | 'note'>) {
    const id = bookmarkId(b.textId, b.sentenceId);
    const exists = state.bookmarks.some((x) => x.id === id);
    if (exists) {
      commit({ ...state, bookmarks: state.bookmarks.filter((x) => x.id !== id) });
    } else {
      commit({ ...state, bookmarks: [...state.bookmarks, { ...b, id, note: '' }] });
    }
  },
  removeBookmark(id: string) {
    commit({ ...state, bookmarks: state.bookmarks.filter((b) => b.id !== id) });
  },
  setBookmarkNote(id: string, note: string) {
    commit({
      ...state,
      bookmarks: state.bookmarks.map((b) => (b.id === id ? { ...b, note } : b)),
    });
  },
  updateProgress(textId: string, lastSentence: number, total: number) {
    const prev = state.progress[textId];
    if (prev && prev.lastSentence === lastSentence) return;
    commit({
      ...state,
      progress: {
        ...state.progress,
        [textId]: {
          lastSentence,
          percent: Math.round(((lastSentence + 1) / total) * 100),
          finished: lastSentence >= total - 1,
        },
      },
    });
  },
  setSetting<K extends keyof StoreState['settings']>(key: K, value: StoreState['settings'][K]) {
    commit({ ...state, settings: { ...state.settings, [key]: value } });
  },
};
