#!/usr/bin/env node
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const onlySentence = args.includes('--sentence')
  ? args[args.indexOf('--sentence') + 1]
  : null;
const lemmaArg = args.includes('--lemma')
  ? args[args.indexOf('--lemma') + 1]
  : null;

const errors = [];
const fail = (msg) => errors.push(msg);

function loadText(textId) {
  const dir = join(root, 'public', 'content', textId);
  const manifestPath = join(dir, 'manifest.json');
  if (!existsSync(manifestPath)) {
    fail(`manifest missing: ${manifestPath}`);
    return null;
  }
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const latin = JSON.parse(readFileSync(join(dir, manifest.files.latin), 'utf8'));
  const de = JSON.parse(readFileSync(join(dir, manifest.files.de), 'utf8'));
  const dictionary = JSON.parse(readFileSync(join(dir, manifest.files.dictionary), 'utf8'));
  return { dir, manifest, latin, de, dictionary };
}

const VALID_RELS = new Set(['adj-noun', 'subj-verb', 'prep-obj']);
const VALID_POS = new Set(['prep', 'conj', 'noun', 'verb', 'participle', 'adj', 'pronoun', 'adv', 'numeral', 'interj']);

function validateText({ dir, manifest, latin, de, dictionary }) {
  if (latin.id !== manifest.id || de.id !== manifest.id) fail('text id mismatch between manifest and content files');
  if (manifest.files.essays && !existsSync(join(dir, manifest.files.essays))) {
    fail(`essays file missing: ${manifest.files.essays}`);
  }
  const deById = new Map(de.sentences.map((s) => [s.id, s]));
  const laById = new Map(latin.sentences.map((s) => [s.id, s]));
  if (deById.size !== de.sentences.length) fail('duplicate de sentence ids');
  if (laById.size !== latin.sentences.length) fail('duplicate latin sentence ids');

  const lemmasUsed = new Set();
  for (const s of latin.sentences) {
    s.tokens.forEach((t, i) => {
      if (t.i !== i) fail(`${s.id}: token index ${t.i} != position ${i}`);
      for (const key of ['text', 'textMacron', 'norm', 'lemma', 'pos', 'analysis']) {
        if (!t[key]) fail(`${s.id} token ${i}: missing ${key}`);
      }
      if (!VALID_POS.has(t.pos)) fail(`${s.id} token ${i} (${t.norm}): invalid pos '${t.pos}'`);
      if (!Array.isArray(t.dict) || t.dict.length === 0) fail(`${s.id} token ${i} (${t.norm}): empty dict glosses`);
      if (typeof t.v !== 'number' || t.v < 1) fail(`${s.id} token ${i} (${t.norm}): invalid verse ${t.v}`);
      lemmasUsed.add(t.lemma);
      for (const link of t.links ?? []) {
        if (!VALID_RELS.has(link.rel)) fail(`${s.id} token ${i}: invalid link rel '${link.rel}'`);
        const target = s.tokens[link.to];
        if (!target) fail(`${s.id} token ${i} (${t.norm}): link target ${link.to} out of range`);
        else if (target.i === t.i) fail(`${s.id} token ${i}: self-link`);
      }
    });
    for (const deId of s.alignment?.de ?? []) {
      if (!deById.has(deId)) fail(`${s.id}: alignment references unknown de sentence '${deId}'`);
    }
  }

  for (const s of de.sentences) {
    s.tokens.forEach((t, i) => {
      if (t.i !== i) fail(`${s.id}: de token index ${t.i} != position ${i}`);
      if (!t.text) fail(`${s.id}: de token ${i} missing text`);
    });
    const la = laById.get(s.alignment?.la);
    if (!la) {
      fail(`${s.id}: alignment references unknown latin sentence '${s.alignment?.la}'`);
      continue;
    }
    if (!la.alignment.de.includes(s.id)) fail(`${s.id}: latin sentence ${la.id} does not list this de sentence back`);
    const seenLa = new Set();
    for (const [laIdx, deIdx] of s.alignment.map) {
      if (!la.tokens[laIdx]) fail(`${s.id}: map latin index ${laIdx} out of range`);
      if (!s.tokens[deIdx]) fail(`${s.id}: map de index ${deIdx} out of range`);
      seenLa.add(laIdx);
    }
  }

  for (const lemma of lemmasUsed) {
    if (!dictionary.lemmas[lemma]) fail(`dictionary.json: missing entry for lemma '${lemma}'`);
  }
  for (const lemma of Object.keys(dictionary.lemmas)) {
    const entry = dictionary.lemmas[lemma];
    if (!entry.gloss) fail(`dictionary.json: lemma '${lemma}' has no gloss`);
  }
}

function render({ manifest, latin, de, dictionary }) {
  const deById = new Map(de.sentences.map((s) => [s.id, s]));
  const line = '─'.repeat(78);
  const out = [];
  out.push(`${manifest.title} (${manifest.reference}) — Level: ${manifest.level}`);
  out.push(line);
  let tokenCount = 0;
  let linkCount = 0;
  for (const s of latin.sentences) {
    if (onlySentence && s.id !== onlySentence) continue;
    tokenCount += s.tokens.length;
    linkCount += s.tokens.reduce((n, t) => n + (t.links?.length ?? 0), 0);
    out.push(`\n${s.id.toUpperCase()}  verses ${s.verses.join('–')}`);
    out.push(s.tokens.map((t) => t.text).join(' '));
    out.push('-'.repeat(78));
    for (const t of s.tokens) {
      const morph = Object.entries(t.morph ?? {}).map(([k, v]) => `${k}:${v}`).join(' ');
      const links = (t.links ?? []).map((l) => `${l.rel}→${s.tokens[l.to].norm}`).join(', ');
      out.push(
        `  ${String(t.i).padStart(2)} v${String(t.v).padStart(2)} ${t.text.padEnd(14)} ` +
        `${t.lemma.padEnd(12)} ${t.pos.padEnd(10)} ${morph.padEnd(38)} ${t.dict.join(' / ')}`,
      );
      out.push(`      ${t.analysis}${links ? `  [${links}]` : ''}`);
    }
    for (const deId of s.alignment.de) {
      const d = deById.get(deId);
      out.push(`  DE ${d.id}: ${d.text}`);
      const pairs = d.alignment.map
        .map(([la, de]) => `${s.tokens[la].norm}↔${d.tokens[de].text.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '')}`)
        .join('  ');
      out.push(`      alignment: ${pairs}`);
    }
  }
  out.push(`\n${line}`);
  out.push(`Sentences shown: token count ${tokenCount}, link count ${linkCount}`);
  out.push(`Dictionary lemmas: ${Object.keys(dictionary.lemmas).length}`);
  return out.join('\n');
}

let failed = false;
for (const entry of JSON.parse(readFileSync(join(root, 'public', 'content', 'index.json'), 'utf8'))) {
  const text = loadText(entry.id);
  if (!text) {
    failed = true;
    continue;
  }
  const before = errors.length;
  validateText(text);
  if (errors.length > before) {
    failed = true;
    continue;
  }
  if (lemmaArg) {
    const entry = text.dictionary.lemmas[lemmaArg];
    if (!entry) {
      console.error(`lemma not found: ${lemmaArg}`);
      failed = true;
      continue;
    }
    console.log(`\n=== ${lemmaArg} ===`);
    console.log(entry.forms);
    console.log(entry.gloss);
    const p = entry.paradigm;
    if (!p) {
      console.log('(kein Paradigma)');
      continue;
    }
    console.log(p.title);
    if (p.note) console.log('Note:', p.note);
    if (p.kind === 'table' && p.columns && p.rows) {
      console.log(p.columns.join(' | '));
      for (const r of p.rows) console.log(r.join(' | '));
    } else {
      console.log('Kind:', p.kind);
    }
    continue;
  }
  console.log(render(text));
}
if (errors.length) {
  console.error('\nVALIDATION ERRORS:');
  for (const e of errors) console.error(`  - ${e}`);
  failed = true;
}
if (failed) process.exit(1);
console.log('\nOK: all content files valid.');
