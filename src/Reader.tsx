import { useEffect, useMemo, useRef, useState } from 'react';
import { loadEssays, type DeSentence, type LatinToken, type LinkRel, type Paradigm, type TextContent } from './content';
import { actions, bookmarkId, useStore, wordId } from './store';
import { ThemeToggle } from './theme';
import { InfoIcon, WordsIcon } from './icons';

interface ReaderProps {
  content: TextContent;
  initialSentence: number;
  onBack: () => void;
}

interface DeSelection {
  sentenceId: string;
  tokenIndex: number;
}

interface Occurrence {
  sentenceIdx: number;
  sentenceId: string;
  tokenIndex: number;
  text: string;
  verse: number;
  sentenceText: string;
}

function ParadigmTable({ paradigm, currentForm }: { paradigm?: Paradigm; currentForm: string }) {
  if (!paradigm) return <p className="text-meta">Keine Flexionstabelle verfügbar.</p>;
  if (paradigm.kind !== 'table' || !paradigm.columns || !paradigm.rows) {
    return <p className="text-meta">{paradigm.note}</p>;
  }
  return (
    <div className="paradigm">
      <h3>{paradigm.title}</h3>
      {paradigm.note && <p className="text-meta">{paradigm.note}</p>}
      <div className="paradigm-scroll">
        <table>
          <thead>
            <tr>{paradigm.columns.map((c) => <th key={c}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {paradigm.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j} className={j > 0 && cell.toLowerCase() === currentForm ? 'current-form' : ''}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Essays({ markdown }: { markdown: string }) {
  return (
    <section className="card essays">
      {markdown.split('\n').map((line, i) => {
        if (line.startsWith('## ')) return <h3 key={i}>{line.slice(3)}</h3>;
        if (line.startsWith('# ')) return <h2 key={i}>{line.slice(2)}</h2>;
        if (!line.trim()) return null;
        return <p key={i}>{line}</p>;
      })}
    </section>
  );
}

export default function Reader({ content, initialSentence, onBack }: ReaderProps) {
  const store = useStore();
  const { settings } = store;
  const [sentenceIdx, setSentenceIdx] = useState(initialSentence);
  const [selectedLa, setSelectedLa] = useState<number | null>(null);
  const [selectedDe, setSelectedDe] = useState<DeSelection | null>(null);
  const [hoveredLa, setHoveredLa] = useState<number | null>(null);
  const [showEssays, setShowEssays] = useState(false);
  const [essays, setEssays] = useState<string | null>(null);
  const [fullView, setFullView] = useState(false);
  const pendingToken = useRef<number | null>(null);

  const sentence = content.latin[sentenceIdx];
  const sentenceText = sentence.tokens.map((t) => t.text).join(' ');
  const deSentences = useMemo(
    () => sentence.alignment.de.map((id) => content.de.find((d) => d.id === id)).filter((d): d is DeSentence => Boolean(d)),
    [content.de, sentence],
  );

  useEffect(() => {
    setSelectedLa(null);
    setSelectedDe(null);
    setHoveredLa(null);
    setFullView(false);
    actions.updateProgress(content.manifest.id, sentenceIdx, content.latin.length);
    if (pendingToken.current !== null) {
      setSelectedLa(pendingToken.current);
      pendingToken.current = null;
    }
  }, [sentenceIdx, content.manifest.id, content.latin.length]);

  useEffect(() => {
    setFullView(false);
  }, [selectedLa, selectedDe]);

  useEffect(() => {
    if (!showEssays || essays !== null || !content.manifest.files.essays) return;
    loadEssays(content.manifest.id, content.manifest.files.essays).then(setEssays);
  }, [showEssays, essays, content.manifest]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedLa(null);
        setSelectedDe(null);
      } else if (e.key === 'ArrowRight') {
        setSentenceIdx((i) => Math.min(i + 1, content.latin.length - 1));
      } else if (e.key === 'ArrowLeft') {
        setSentenceIdx((i) => Math.max(i - 1, 0));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [content.latin.length]);

  const activeLa = hoveredLa ?? selectedLa;
  const connections = useMemo(() => {
    const map = new Map<number, LinkRel>();
    if (activeLa === null || !settings.connected) return map;
    const token = sentence.tokens[activeLa];
    for (const link of token.links) map.set(link.to, link.rel);
    sentence.tokens.forEach((t) => {
      for (const link of t.links) if (link.to === activeLa) map.set(t.i, link.rel);
    });
    return map;
  }, [sentence, activeLa, settings.connected]);

  const alignedDe = useMemo(() => {
    const set = new Set<string>();
    if (selectedLa === null) return set;
    for (const d of deSentences) {
      for (const [la, de] of d.alignment.map) {
        if (la === selectedLa) set.add(`${d.id}:${de}`);
      }
    }
    return set;
  }, [deSentences, selectedLa]);

  const alignedLa = useMemo(() => {
    const set = new Set<number>();
    if (!selectedDe) return set;
    const d = deSentences.find((s) => s.id === selectedDe.sentenceId);
    if (!d) return set;
    for (const [la, de] of d.alignment.map) {
      if (de === selectedDe.tokenIndex) set.add(la);
    }
    return set;
  }, [deSentences, selectedDe]);

  const selectedToken: LatinToken | null = selectedLa === null ? null : sentence.tokens[selectedLa];
  const selectedDeSentence = selectedDe ? deSentences.find((d) => d.id === selectedDe.sentenceId) : undefined;
  const selectedDeToken = selectedDeSentence && selectedDe ? selectedDeSentence.tokens[selectedDe.tokenIndex] : null;
  const selectedDeAlignedLa =
    selectedDe && selectedDeSentence
      ? selectedDeSentence.alignment.map.filter(([, de]) => de === selectedDe.tokenIndex).map(([la]) => sentence.tokens[la])
      : [];

  const occurrences = useMemo<Occurrence[]>(() => {
    if (!selectedToken) return [];
    const result: Occurrence[] = [];
    content.latin.forEach((s, si) => {
      s.tokens.forEach((t) => {
        if (t.lemma === selectedToken.lemma && !(s.id === sentence.id && t.i === selectedToken.i)) {
          result.push({
            sentenceIdx: si,
            sentenceId: s.id,
            tokenIndex: t.i,
            text: t.text,
            verse: t.v,
            sentenceText: s.tokens.map((x) => x.text).join(' '),
          });
        }
      });
    });
    return result;
  }, [content.latin, selectedToken, sentence.id]);

  const openOccurrence = (target: Occurrence) => {
    if (target.sentenceIdx === sentenceIdx) {
      setSelectedLa(target.tokenIndex);
      setSelectedDe(null);
    } else {
      pendingToken.current = target.tokenIndex;
      setSentenceIdx(target.sentenceIdx);
    }
  };

  const wordDisplay = (t: LatinToken) => (settings.macrons ? t.textMacron : t.text);
  const bookmarked = store.bookmarks.some((b) => b.id === bookmarkId(content.manifest.id, sentence.id));
  const saved = selectedToken
    ? store.words.some((w) => w.id === wordId(content.manifest.id, sentence.id, selectedToken.i))
    : false;

  const toggleSaveWord = (t: LatinToken) => {
    actions.toggleWord({
      id: wordId(content.manifest.id, sentence.id, t.i),
      textId: content.manifest.id,
      textTitle: content.manifest.title,
      level: content.manifest.level,
      sentenceId: sentence.id,
      sentenceIdx,
      tokenIndex: t.i,
      form: t.norm,
      lemma: t.lemma,
      pos: t.pos,
      gloss: t.dict.join(', '),
      sentenceText,
    });
  };

  return (
    <div className="reader">
      <header className="topbar reader-topbar">
        <button className="linklike" onClick={onBack}>← Bibliothek</button>
        <div className="topbar-title">
          <strong>{content.manifest.title}</strong>
          <span className="badge">{content.manifest.levelLabelDe}</span>
        </div>
        <div className="topbar-actions">
          <ThemeToggle />
          <button className={settings.macrons ? 'toggle active' : 'toggle'} onClick={() => actions.setSetting('macrons', !settings.macrons)} title="Makron ein-/ausblenden">Ā</button>
          <button className={settings.parallel ? 'toggle active' : 'toggle'} onClick={() => actions.setSetting('parallel', !settings.parallel)} title="Parallelansicht">DE</button>
          <button className={settings.connected ? 'toggle active' : 'toggle'} onClick={() => actions.setSetting('connected', !settings.connected)} title="Verknüpfte Wörter hervorheben">Bezüge</button>
          <button className={bookmarked ? 'toggle active' : 'toggle'} onClick={() => actions.toggleBookmark({ textId: content.manifest.id, sentenceId: sentence.id, sentenceIdx, sentenceText })} title="Satz als Lesezeichen">🔖</button>
          {content.manifest.files.essays && (
            <button className={showEssays ? 'toggle active' : 'toggle'} onClick={() => setShowEssays((v) => !v)} title="Kontext-Essays">Kontext</button>
          )}
        </div>
      </header>

      <main className="reader-main">
        <p className="progress">
          Satz {sentenceIdx + 1} von {content.latin.length} · Verse {sentence.verses.join('–')}
          {store.progress[content.manifest.id] && ` · ${store.progress[content.manifest.id].percent}% gelesen`}
        </p>

        {settings.connected && (
          <p className="legend">
            <span className="rel-adj-noun">Adjektiv–Nomen</span>
            <span className="rel-subj-verb">Subjekt–Verb</span>
            <span className="rel-prep-obj">Präposition–Nomen</span>
          </p>
        )}

        <section className="card sentence-card latin-card">
          <p className="sentence latin">
            {sentence.tokens.map((t) => (
              <button
                key={t.i}
                className={
                  'word' +
                  (selectedLa === t.i ? ' selected' : '') +
                  (alignedLa.has(t.i) ? ' aligned' : '') +
                  (connections.has(t.i) ? ` rel-${connections.get(t.i)}` : '')
                }
                onMouseEnter={() => setHoveredLa(t.i)}
                onMouseLeave={() => setHoveredLa(null)}
                onFocus={() => setHoveredLa(t.i)}
                onBlur={() => setHoveredLa(null)}
                onClick={() => {
                  setSelectedLa(t.i);
                  setSelectedDe(null);
                }}
              >
                {wordDisplay(t)}
              </button>
            ))}
          </p>
        </section>

        {settings.parallel && (
          <section className="card sentence-card german german-card">
            {deSentences.map((d) => (
              <p className="sentence" key={d.id}>
                {d.tokens.map((t) => (
                  <button
                    key={t.i}
                    className={
                      'word' +
                      (selectedDe?.sentenceId === d.id && selectedDe.tokenIndex === t.i ? ' selected' : '') +
                      (alignedDe.has(`${d.id}:${t.i}`) ? ' aligned' : '')
                    }
                    onClick={() => {
                      setSelectedDe({ sentenceId: d.id, tokenIndex: t.i });
                      setSelectedLa(null);
                    }}
                  >
                    {t.text}{' '}
                  </button>
                ))}
              </p>
            ))}
          </section>
        )}

        {showEssays && content.manifest.files.essays && (
          essays !== null ? <Essays markdown={essays} /> : <p>Lade Essays …</p>
        )}

        <nav className="pager">
          <button onClick={() => setSentenceIdx((i) => Math.max(i - 1, 0))} disabled={sentenceIdx === 0}>← Zurück</button>
          <button
            onClick={() => setSentenceIdx((i) => Math.min(i + 1, content.latin.length - 1))}
            disabled={sentenceIdx === content.latin.length - 1}
          >
            Weiter →
          </button>
        </nav>
      </main>

      {(selectedToken || selectedDeToken) && (
        <div className="overlay reader-overlay" onClick={() => { setSelectedLa(null); setSelectedDe(null); }}>
          <aside
            className="word-card"
            role="dialog"
            aria-modal="true"
            aria-label="Wortdetails"
            onClick={(e) => e.stopPropagation()}
          >
            {selectedToken && (
              <>
                <header>
                  <div className="word-card-heading">
                    <h2>{selectedToken.lemma}</h2>
                    <button
                      type="button"
                      className="word-info-button"
                      onClick={() => setFullView((v) => !v)}
                      title="Flexion und Vorkommen"
                      aria-label="Flexion und Vorkommen"
                      aria-expanded={fullView}
                      aria-controls="word-details"
                    >
                      <InfoIcon />
                    </button>
                    <span className="badge">{selectedToken.pos}</span>
                  </div>
                  <button
                    type="button"
                    className="save-word wordlist-button"
                    onClick={() => toggleSaveWord(selectedToken)}
                    title={saved ? 'Wort aus der Wortliste entfernen' : 'Wort zur Wortliste hinzufügen'}
                    aria-pressed={saved}
                  >
                    <WordsIcon />
                    <span>{saved ? 'Gemerkt ✓' : 'Wortliste'}</span>
                  </button>
                </header>
                <p className="analysis">{selectedToken.analysis}</p>
                <p className="gloss">{selectedToken.dict.join(' · ')}</p>
                {content.dictionary[selectedToken.lemma] && (
                  <p className="dictionary-entry">
                    <strong>{selectedToken.lemma}</strong> — {content.dictionary[selectedToken.lemma].forms}
                    <br />
                    {content.dictionary[selectedToken.lemma].gloss}
                  </p>
                )}
                {fullView && (
                  <div className="full-view" id="word-details">
                    <ParadigmTable
                      paradigm={content.dictionary[selectedToken.lemma]?.paradigm}
                      currentForm={selectedToken.norm}
                    />
                    <h3>Vorkommen in diesem Text</h3>
                    {occurrences.length === 0 ? (
                      <p className="text-meta">Keine weiteren Vorkommen dieses Lemmas im Text.</p>
                    ) : (
                      <ul className="occurrence-list">
                        {occurrences.map((o, idx) => (
                          <li key={idx}>
                            <button className="linklike" onClick={() => openOccurrence(o)}>
                              {o.sentenceId}, Vers {o.verse}: {o.text}
                            </button>
                            <div className="sentence-quote">{o.sentenceText}</div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
                {selectedToken.links.length > 0 && (
                  <p className="links">
                    Bezüge:{' '}
                    {selectedToken.links.map((l) => (
                      <button key={`${l.rel}-${l.to}`} className="linklike" onClick={() => setSelectedLa(l.to)}>
                        {sentence.tokens[l.to].norm} ({l.rel})
                      </button>
                    ))}
                  </p>
                )}
                {alignedDe.size > 0 && (
                  <p className="links">
                    Deutsch:{' '}
                    {deSentences.flatMap((d) =>
                      d.alignment.map
                        .filter(([la]) => la === selectedLa)
                        .map(([, de]) => (
                          <button key={`${d.id}-${de}`} className="linklike" onClick={() => setSelectedDe({ sentenceId: d.id, tokenIndex: de })}>
                            {d.tokens[de].text}
                          </button>
                        )),
                    )}
                  </p>
                )}
              </>
            )}
            {selectedDeToken && (
              <>
                <header>
                  <div className="word-card-heading">
                    <h2>{selectedDeToken.text}</h2>
                    <span className="badge">de</span>
                  </div>
                </header>
                <p className="gloss">Zugehörige lateinische Wörter:</p>
                <p className="links">
                  {selectedDeAlignedLa.length === 0 && <span>Keine Wortalignment hinterlegt (Phrasenalignment).</span>}
                  {selectedDeAlignedLa.map((t) => (
                    <button key={t.i} className="linklike" onClick={() => { setSelectedLa(t.i); setSelectedDe(null); }}>
                      {t.norm}
                    </button>
                  ))}
                </p>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
