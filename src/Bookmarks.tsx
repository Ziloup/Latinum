import { actions, useStore } from './store';

interface BookmarksProps {
  onOpenSentence: (textId: string, sentenceIdx: number) => void;
}

export default function Bookmarks({ onOpenSentence }: BookmarksProps) {
  const { bookmarks } = useStore();

  return (
    <div className="bookmarks-popup">
      <p className="subtitle">{bookmarks.length} gespeicherte Sätze</p>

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
    </div>
  );
}
