import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import {
  actions,
  setSyncHooks,
  type Bookmark,
  type SavedWord,
  type StoreState,
  type TextProgress,
} from './store';

const WORD_CONFLICT = 'user_id,text_id,sentence_id,token_index';
const BOOKMARK_CONFLICT = 'user_id,text_id,sentence_id';

interface WordRow {
  text_id: string;
  text_title: string | null;
  level: string | null;
  sentence_id: string;
  sentence_idx: number;
  token_index: number;
  form: string;
  lemma: string;
  pos: string | null;
  gloss: string | null;
  sentence_text: string | null;
}

interface BookmarkRow {
  text_id: string;
  sentence_id: string;
  sentence_idx: number;
  sentence_text: string | null;
  note: string;
}

interface ProgressRow {
  text_id: string;
  last_sentence: number;
  percent: number;
  finished: boolean;
}

async function upsertWord(userId: string, w: SavedWord) {
  const { error } = await supabase!.from('word_list').upsert(
    {
      user_id: userId,
      text_id: w.textId,
      text_title: w.textTitle,
      level: w.level,
      sentence_id: w.sentenceId,
      sentence_idx: w.sentenceIdx,
      token_index: w.tokenIndex,
      form: w.form,
      lemma: w.lemma,
      pos: w.pos,
      gloss: w.gloss,
      sentence_text: w.sentenceText,
    },
    { onConflict: WORD_CONFLICT },
  );
  if (error) console.error('sync: word upsert failed', error.message);
}

async function deleteWord(userId: string, id: string) {
  const [textId, sentenceId, tokenIndex] = id.split(':');
  const { error } = await supabase!
    .from('word_list')
    .delete()
    .eq('user_id', userId)
    .eq('text_id', textId)
    .eq('sentence_id', sentenceId)
    .eq('token_index', Number(tokenIndex));
  if (error) console.error('sync: word delete failed', error.message);
}

async function upsertBookmark(userId: string, b: Bookmark) {
  const { error } = await supabase!.from('bookmarks').upsert(
    {
      user_id: userId,
      text_id: b.textId,
      sentence_id: b.sentenceId,
      sentence_idx: b.sentenceIdx,
      sentence_text: b.sentenceText,
      note: b.note,
    },
    { onConflict: BOOKMARK_CONFLICT },
  );
  if (error) console.error('sync: bookmark upsert failed', error.message);
}

async function deleteBookmark(userId: string, id: string) {
  const [textId, sentenceId] = id.split(':');
  const { error } = await supabase!
    .from('bookmarks')
    .delete()
    .eq('user_id', userId)
    .eq('text_id', textId)
    .eq('sentence_id', sentenceId);
  if (error) console.error('sync: bookmark delete failed', error.message);
}

async function upsertProgress(userId: string, textId: string, p: TextProgress) {
  const { error } = await supabase!.from('reading_progress').upsert(
    {
      user_id: userId,
      text_id: textId,
      last_sentence: p.lastSentence,
      percent: p.percent,
      finished: p.finished,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,text_id' },
  );
  if (error) console.error('sync: progress upsert failed', error.message);
}

async function upsertSettings(userId: string, s: StoreState['settings']) {
  const { error } = await supabase!.from('settings').upsert(
    {
      user_id: userId,
      macrons: s.macrons,
      parallel: s.parallel,
      connected: s.connected,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (error) console.error('sync: settings upsert failed', error.message);
}

export async function pull(userId: string) {
  if (!supabase) return;
  const [wordsRes, bookmarksRes, progressRes] = await Promise.all([
    supabase.from('word_list').select('*').eq('user_id', userId),
    supabase.from('bookmarks').select('*').eq('user_id', userId),
    supabase.from('reading_progress').select('*').eq('user_id', userId),
  ]);
  if (wordsRes.error) console.error('sync: pull words failed', wordsRes.error.message);
  if (bookmarksRes.error) console.error('sync: pull bookmarks failed', bookmarksRes.error.message);
  if (progressRes.error) console.error('sync: pull progress failed', progressRes.error.message);

  const words: SavedWord[] = ((wordsRes.data ?? []) as WordRow[]).map((r) => ({
    id: `${r.text_id}:${r.sentence_id}:${r.token_index}`,
    textId: r.text_id,
    textTitle: r.text_title ?? '',
    level: r.level ?? '',
    sentenceId: r.sentence_id,
    sentenceIdx: r.sentence_idx,
    tokenIndex: r.token_index,
    form: r.form,
    lemma: r.lemma,
    pos: r.pos ?? '',
    gloss: r.gloss ?? '',
    sentenceText: r.sentence_text ?? '',
  }));
  const bookmarks: Bookmark[] = ((bookmarksRes.data ?? []) as BookmarkRow[]).map((r) => ({
    id: `${r.text_id}:${r.sentence_id}`,
    textId: r.text_id,
    sentenceId: r.sentence_id,
    sentenceIdx: r.sentence_idx,
    sentenceText: r.sentence_text ?? '',
    note: r.note,
  }));
  const progress: Record<string, TextProgress> = {};
  for (const r of (progressRes.data ?? []) as ProgressRow[]) {
    progress[r.text_id] = { lastSentence: r.last_sentence, percent: r.percent, finished: r.finished };
  }
  actions.mergeServer({ words, bookmarks, progress });
}

export function activateSync(session: Session) {
  if (!supabase) return;
  const userId = session.user.id;
  setSyncHooks({
    onWordUpsert: (w) => void upsertWord(userId, w),
    onWordDelete: (id) => void deleteWord(userId, id),
    onBookmarkUpsert: (b) => void upsertBookmark(userId, b),
    onBookmarkDelete: (id) => void deleteBookmark(userId, id),
    onProgress: (textId, p) => void upsertProgress(userId, textId, p),
    onSettings: (s) => void upsertSettings(userId, s),
  });
  const username = (session.user.user_metadata?.username as string | undefined) ?? null;
  void supabase.from('profiles').upsert(
    { id: userId, email: session.user.email ?? null, username },
    { onConflict: 'id' },
  );
  void pull(userId);
}

export function deactivateSync() {
  setSyncHooks({});
}
