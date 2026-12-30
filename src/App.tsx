import { useEffect, useState } from 'react';
import { listManifests, loadText, type Manifest, type TextContent } from './content';
import Reader from './Reader';
import Words from './Words';
import Bookmarks from './Bookmarks';
import Account from './Account';
import { useSession } from './auth';
import { activateSync, deactivateSync } from './sync';
import { useStore } from './store';

type Screen = 'home' | 'words' | 'bookmarks';

export default function App() {
  const store = useStore();
  const session = useSession();
  const [manifests, setManifests] = useState<Manifest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [reader, setReader] = useState<{ content: TextContent; sentenceIdx: number } | null>(null);

  useEffect(() => {
    listManifests().then(setManifests).catch((e) => setError(String(e)));
  }, []);

  useEffect(() => {
    if (session) activateSync(session);
    else deactivateSync();
  }, [session]);

  const openText = (textId: string, sentenceIdx = 0) => {
    loadText(textId)
      .then((content) => setReader({ content, sentenceIdx }))
      .catch((e) => setError(String(e)));
  };

  if (error) return <main className="app-main"><p className="error">{error}</p></main>;

  if (reader) {
    return (
      <Reader
        key={`${reader.content.manifest.id}-${reader.sentenceIdx}`}
        content={reader.content}
        initialSentence={reader.sentenceIdx}
        onBack={() => setReader(null)}
      />
    );
  }

  if (screen === 'words') {
    return <Words onBack={() => setScreen('home')} onOpenSentence={openText} />;
  }
  if (screen === 'bookmarks') {
    return <Bookmarks onBack={() => setScreen('home')} onOpenSentence={openText} />;
  }

  return (
    <main className="app-main">
      <h1>Latinum</h1>
      <p className="subtitle">Latein lesen, Satz für Satz.</p>
      <nav className="home-nav">
        <button className="linklike" onClick={() => setScreen('words')}>Wortliste ({store.words.length})</button>
        <button className="linklike" onClick={() => setScreen('bookmarks')}>Lesezeichen ({store.bookmarks.length})</button>
      </nav>

      <Account />

      {!manifests ? (
        <p>Lade …</p>
      ) : (
        <ul className="text-list">
          {manifests.map((m) => {
            const p = store.progress[m.id];
            return (
              <li key={m.id} className="text-item card">
                <div>
                  <strong>{m.title}</strong> <span className="badge">{m.levelLabelDe}</span>
                  <div className="text-meta">{m.author} · {m.reference}</div>
                  {p && (
                    <div className="text-meta">
                      Fortschritt: {p.percent}%{p.finished ? ' · fertig ✓' : ` · Satz ${p.lastSentence + 1}`}
                    </div>
                  )}
                </div>
                <button className="read-button" onClick={() => openText(m.id, p && !p.finished ? p.lastSentence : 0)}>
                  {p ? (p.finished ? 'Nochmal lesen' : 'Weiterlesen') : 'Lesen'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
