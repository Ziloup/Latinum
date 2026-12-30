export interface TokenMorph {
  case?: string;
  number?: string;
  gender?: string;
  person?: number;
  tense?: string;
  voice?: string;
  gov?: string;
}

export type LinkRel = 'adj-noun' | 'subj-verb' | 'prep-obj';

export interface TokenLink {
  to: number;
  rel: LinkRel;
}

export interface LatinToken {
  i: number;
  v: number;
  text: string;
  textMacron: string;
  norm: string;
  lemma: string;
  pos: string;
  morph: TokenMorph;
  analysis: string;
  dict: string[];
  links: TokenLink[];
}

export interface LatinSentence {
  id: string;
  verses: number[];
  tokens: LatinToken[];
  alignment: { de: string[] };
}

export interface DeToken {
  i: number;
  text: string;
}

export interface DeSentence {
  id: string;
  text: string;
  tokens: DeToken[];
  alignment: { la: string; map: [number, number][] };
}

export interface Paradigm {
  kind: 'table' | 'none' | 'flag';
  title: string;
  note?: string;
  columns?: string[];
  rows?: string[][];
}

export interface DictionaryEntry {
  pos: string;
  forms: string;
  gloss: string;
  paradigm?: Paradigm;
}

export interface SourceEntry {
  role: string;
  title: string;
  publisher: string;
  license: string;
  url: string;
  notes?: string;
}

export interface Manifest {
  id: string;
  title: string;
  titleDe: string;
  author: string;
  level: string;
  levelLabelDe: string;
  reference: string;
  files: { latin: string; de: string; dictionary: string; essays?: string };
  sources: SourceEntry[];
  curation: { method: string; readingUnit: string; macrons: string; notes: string[] };
}

export interface TextContent {
  manifest: Manifest;
  latin: LatinSentence[];
  de: DeSentence[];
  dictionary: Record<string, DictionaryEntry>;
}

const BASE = '/content';

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`);
  return (await res.json()) as T;
}

export async function listTextIds(): Promise<string[]> {
  const entries = await getJson<{ id: string }[]>(`${BASE}/index.json`);
  return entries.map((e) => e.id);
}

export async function listManifests(): Promise<Manifest[]> {
  const ids = await listTextIds();
  return Promise.all(ids.map((id) => getJson<Manifest>(`${BASE}/${id}/manifest.json`)));
}

export async function loadEssays(id: string, file: string): Promise<string> {
  const res = await fetch(`${BASE}/${id}/${file}`);
  if (!res.ok) return '';
  return res.text();
}

export async function loadText(id: string): Promise<TextContent> {
  const manifest = await getJson<Manifest>(`${BASE}/${id}/manifest.json`);
  const [latin, de, dictionary] = await Promise.all([
    getJson<{ sentences: LatinSentence[] }>(`${BASE}/${id}/${manifest.files.latin}`),
    getJson<{ sentences: DeSentence[] }>(`${BASE}/${id}/${manifest.files.de}`),
    getJson<{ lemmas: Record<string, DictionaryEntry> }>(`${BASE}/${id}/${manifest.files.dictionary}`),
  ]);
  return { manifest, latin: latin.sentences, de: de.sentences, dictionary: dictionary.lemmas };
}
