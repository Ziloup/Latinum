import { useEffect, useMemo, useState } from 'react';
import type { DeSentence, LatinToken, TextContent } from './content';

interface ReaderProps {
  content: TextContent;
  onBack: () => void;
}

interface DeSelection {
  sentenceId: string;
  tokenIndex: number;
}

export default function Reader({ content, onBack }: ReaderProps) {
  const [sentenceIdx, setSentenceIdx] = useState(0);
  const [macrons, setMacrons] = useState(false);
  const [parallel, setParallel] = useState(false);
  const [selectedLa, setSelectedLa] = useState<number | null>(null);
  const [selectedDe, setSelectedDe] = useState<DeSelection | null>(null);

  const sentence = content.latin[sentenceIdx];
  const deSentences = useMemo(
    () => sentence.alignment.de.map((id) => content.de.find((d) => d.id === id)).filter((d): d is DeSentence => Boolean(d)),
    [content.de, sentence],
  );

  useEffect(() => {
    setSelectedLa(null);
    setSelectedDe(null);
  }, [sentenceIdx]);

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

  const connectedLa = useMemo(() => {
    const set = new Set<number>();
    if (selectedLa === null) return set;
    const token = sentence.tokens[selectedLa];
    for (const link of token.links) set.add(link.to);
    sentence.tokens.forEach((t) => {
      for (const link of t.links) if (link.to === selectedLa) set.add(t.i);
    });
    return set;
  }, [sentence, selectedLa]);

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

  const wordDisplay = (t: LatinToken) => (macrons ? t.textMacron : t.text);

  return (
    <div className="reader">
      <header className="topbar">
        <button className="linklike" onClick={onBack}>← Bibliothek</button>
        <div className="topbar-title">
          <strong>{content.manifest.title}</strong>
          <span className="badge">{content.manifest.levelLabelDe}</span>
        </div>
        <div className="topbar-actions">
          <button className={macrons ? 'toggle active' : 'toggle'} onClick={() => setMacrons((v) => !v)} title="Makron ein-/ausblenden">Ā</button>
          <button className={parallel ? 'toggle active' : 'toggle'} onClick={() => setParallel((v) => !v)} title="Parallelansicht">DE</button>
        </div>
      </header>

      <main className="reader-main">
        <p className="progress">
          Satz {sentenceIdx + 1} von {content.latin.length} · Verse {sentence.verses.join('–')}
        </p>

        <section className="card sentence-card">
          <p className="sentence latin">
            {sentence.tokens.map((t) => (
              <button
                key={t.i}
                className={
                  'word' +
                  (selectedLa === t.i ? ' selected' : '') +
                  (connectedLa.has(t.i) ? ' connected' : '') +
                  (alignedLa.has(t.i) ? ' aligned' : '')
                }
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

        {parallel && (
          <section className="card sentence-card german">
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
        <div className="overlay" onClick={() => { setSelectedLa(null); setSelectedDe(null); }}>
          <aside className="word-card" onClick={(e) => e.stopPropagation()}>
            {selectedToken && (
              <>
                <header>
                  <h2>{selectedToken.norm}</h2>
                  <span className="badge">{selectedToken.pos}</span>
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
                  <h2>{selectedDeToken.text}</h2>
                  <span className="badge">de</span>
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
            <button className="close" onClick={() => { setSelectedLa(null); setSelectedDe(null); }}>Schließen</button>
          </aside>
        </div>
      )}
    </div>
  );
}
