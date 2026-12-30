# Content curation — Latinum

Curated texts live in `public/content/<text-id>/`. This file documents the schema and the
curation state of the first text, **Phaedrus 1.1, Lupus et agnus** (`phaedrus-lupus-et-agnus`).

## Files per text

- `manifest.json` — metadata, level, source bibliography, curation notes.
- `latin.json` — sentences with fully annotated tokens.
- `de.json` — aligned German translation with token-level alignment maps.
- `dictionary.json` — lemma entries used by this text.
- `essays-de.md` — context essays (historical / linguistic / reception), referenced from the manifest as `files.essays`.
- `../index.json` — list of all available text ids (drives the library screen).

## Schema notes

**Reading unit**: grammatical sentence (10 sentences for this fable). Each token carries
`v`, the verse number (1–15) of the Mueller edition, so verse/meter features can be added
without schema rework.

**Token** (`latin.json`):

| field | meaning |
| --- | --- |
| `i` | token index within the sentence |
| `v` | verse number (1–15) |
| `text` / `textMacron` | display form incl. punctuation; macrons deferred, currently identical |
| `norm` | normalized form (lowercase, no punctuation/quotes) |
| `lemma` | dictionary lemma; key into `dictionary.json` |
| `pos` | prep, conj, noun, verb, participle, adj, pronoun, adv, numeral, interj |
| `morph` | structured features (`case`, `number`, `gender`, `person`, `tense`, `voice`, `gov` for prepositions) |
| `analysis` | compact German analysis of the exact form (word card) |
| `dict` | short German glosses |
| `links` | `{ to, rel }` token index pairs; `rel` ∈ `adj-noun` (incl. participle/demonstrative concord), `subj-verb`, `prep-obj` |

**Alignment**: a Latin sentence lists its German sentence ids in `alignment.de`.
Each German sentence points back via `alignment.la` and carries `alignment.map` as
`[latinTokenIndex, deTokenIndex]` pairs. Word-to-word where possible, phrase-level where
word order differs; not every token is mapped. One Latin sentence may map to several
German sentences (s009 → de-s009a + de-s009b).

## Sources (all public domain)

- **Latin**: Phaedrus, *Fabulae Aesopiae*, ed. L. Mueller, Teubner 1876, via
  [Perseus](https://www.perseus.tufts.edu/hopper/text?doc=Perseus:text:1999.02.0118:book=1:poem=1).
- **German**: J. G. Gericke, *Phaeders Aesopische Fabeln*, 2. Aufl., Korn, Breslau 1788
  (metrical translation, Fable 1 = "Das Lamm und der Wolf"), via
  [archive.org](https://archive.org/details/10242436bsb). Fraktur OCR corrected against the
  scan (leaf 15) and a second OCR pass; original spelling largely kept.
- **Verification only**: Riley/Smart English translation (Gutenberg #25512) and
  Raschig's 1853 school edition (archive.org), used for sense checks and notes on
  `laniger`, `fauce`, `haustus`, `liquor`, `viribus`, `timens`.

## Curation decisions worth knowing

- Perseus capitalizes the first word of every printed verse; capitals were normalized to
  sentence boundaries. Text follows Mueller (`male dixit`, not Raschig's `maledixit`).
- `siti compulsi` (s001): `siti` is abl. sg. of *sitis* (cause); `compulsi` is nom. pl.
  participle agreeing with *lupus et agnus* — it cannot be ablative (that would be *compulso*).
- `haec` (s010) is nom. sg. fem. of *hic* (variant of *hae*), agreeing with *fabula*.
- `aquam bibenti` (s004): dat. sg. present participle referring to *mihi* ("while I was drinking").
- Dictionary glosses are compiled by the curator based on standard school dictionaries
  (Georges, Lewis & Short); they are **not** a direct extraction from Georges.

## Paradigms (word-card full view)

Each `dictionary.json` lemma has a `paradigm` object used by the word card's full view:

- `kind: "table"` — `title`, optional `note`, `columns`, `rows` (noun: Kasus × Singular/Plural;
  adjective/pronoun: Kasus × Sg./Pl. × m/f/n; verb: Person × Präsens/Imperfekt/Perfekt).
  The current token form is highlighted in the table when it appears there.
- `kind: "none"` — uninflected word class (prepositions, adverbs, …).
- `kind: "flag"` — paradigm **not yet verified**, shown as a review note instead of a table.

Tables are curator-made: regular patterns are rule-generated, irregulars (sum, possum, infero,
deponents, pronouns) are explicit. **Flagged for manual review: `laniger`, `mensis`, `sitis`.**
Defective verbs (`inquam`, `aio`, `quaeso`) list only attested forms.

Inspect any lemma with:

```
npm run review:content -- --lemma compello
```

The full view also lists every other occurrence of the lemma in the text; clicking one
navigates to that sentence and opens that word.

## Review workflow

```
npm run review:content            # validate + render every sentence with all annotations
npm run review:content -- --sentence s004   # render a single sentence
```

The script fails on schema violations: bad token indices, invalid link targets/rels,
broken alignment references, missing dictionary entries, empty glosses. Use its rendered
output to proofread each sentence; annotation quality is the product.
