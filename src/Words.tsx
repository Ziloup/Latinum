import { useMemo, useState } from 'react';
import { actions, useStore } from './store';
import { ThemeToggle } from './theme';

interface WordsProps {
  onBack: () => void;
  onOpenSentence: (textId: string, sentenceIdx: number) => void;
}

function exportCsv(rows: { form: string; lemma: string; pos: string; gloss: string; textTitle: string; sentenceText: string }[]) {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const header = ['Form', 'Lemma', 'Wordart', 'Bedeutung', 'Text', 'Satz'];
  const lines = [header, ...rows.map((w) => [w.form, w.lemma, w.pos, w.gloss, w.textTitle, w.sentenceText])];
  const csv = lines.map((r) => r.map(esc).join(';')).join('\r\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'latinum-wortliste.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export default function Words({ onBack, onOpenSentence }: WordsProps) {
  const { words } = useStore();
  const [textFilter, setTextFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [posFilter, setPosFilter] = useState('all');

  const textOptions = useMemo(() => {
    const map = new Map<string, string>();
    words.forEach((w) => map.set(w.textId, w.textTitle));
    return [...map.entries()];
  }, [words]);
  const levels = useMemo(() => [...new Set(words.map((w) => w.level))], [words]);
  const positions = useMemo(() => [...new Set(words.map((w) => w.pos))], [words]);

  const filtered = words.filter(
    (w) =>
      (textFilter === 'all' || w.textId === textFilter) &&
      (levelFilter === 'all' || w.level === levelFilter) &&
      (posFilter === 'all' || w.pos === posFilter),
  );

  return (
    <main className="app-main wide">
      <header className="screen-header">
        <div className="screen-header-row">
          <button className="linklike" onClick={onBack}>← Bibliothek</button>
          <ThemeToggle />
        </div>
        <h1>Wortliste</h1>
        <p className="subtitle">{filtered.length} von {words.length} gespeicherten Wörtern</p>
      </header>

      <div className="filters">
        <label>
          Text{' '}
          <select value={textFilter} onChange={(e) => setTextFilter(e.target.value)}>
            <option value="all">Alle</option>
            {textOptions.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
          </select>
        </label>
        <label>
          Level{' '}
          <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)}>
            <option value="all">Alle</option>
            {levels.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </label>
        <label>
          Wordart{' '}
          <select value={posFilter} onChange={(e) => setPosFilter(e.target.value)}>
            <option value="all">Alle</option>
            {positions.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <button className="read-button" onClick={() => exportCsv(filtered)} disabled={filtered.length === 0}>
          CSV exportieren
        </button>
      </div>

      {filtered.length === 0 ? (
        <p>Noch keine Wörter gespeichert. Öffne einen Text, klicke ein Wort an und wähle „Wort zur Wortliste“.</p>
      ) : (
        <div className="table-scroll">
          <table className="word-table">
            <thead>
              <tr><th>Form</th><th>Lemma</th><th>Wordart</th><th>Bedeutung</th><th>Text / Satz</th><th></th></tr>
            </thead>
            <tbody>
              {filtered.map((w) => (
                <tr key={w.id}>
                  <td>{w.form}</td>
                  <td>{w.lemma}</td>
                  <td>{w.pos}</td>
                  <td>{w.gloss}</td>
                  <td>
                    <button className="linklike" onClick={() => onOpenSentence(w.textId, w.sentenceIdx)}>
                      {w.textTitle} · {w.sentenceId}
                    </button>
                    <div className="sentence-quote">{w.sentenceText}</div>
                  </td>
                  <td><button className="linklike" onClick={() => actions.removeWord(w.id)}>Entfernen</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
