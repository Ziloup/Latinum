import { actions, useStore } from './store';
import { ThemeToggle } from './theme';

interface BookmarksProps {
  onBack: () => void;
  onOpenSentence: (textId: string, sentenceIdx: number) => void;
}

export default function Bookmarks({ onBack, onOpenSentence }: BookmarksProps) {
  const { bookmarks } = useStore();

  return (
    <main className="app-main">
      <header className="screen-header">
        <div className="screen-header-row">
          <button className="linklike" onClick={onBack}>← Bibliothek</button>
          <ThemeToggle />
        </div>
        <h1>Lesezeichen</h1>
        <p className="subtitle">{bookmarks.length} gespeicherte Sätze</p>
      </header>

      {bookmarks.length === 0 ? (
        <p>Noch keine Lesezeichen. Öffne einen Text und tippe 🔖 in der Kopfzeile, um den aktuellen Satz zu speichern.</p>
      ) : (
        <ul className="bookmark-list">
          {bookmarks.map((b) => (
            <li key={b.id} className="card bookmark-item">
              <p className="sentence latin">{b.sentenceText}</p>
              <p className="text-meta">{b.textId} · {b.sentenceId}</p>
              <input
                className="note-input"
                placeholder="Notiz …"
                value={b.note}
                onChange={(e) => actions.setBookmarkNote(b.id, e.target.value)}
              />
              <div className="bookmark-actions">
                <button className="read-button" onClick={() => onOpenSentence(b.textId, b.sentenceIdx)}>Öffnen</button>
                <button className="linklike" onClick={() => actions.removeBookmark(b.id)}>Entfernen</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
