import { useEffect, useState } from 'react';
import { listManifests, loadText, type Manifest, type TextContent } from './content';
import Reader from './Reader';
import Words from './Words';
import Bookmarks from './Bookmarks';
import Account from './Account';
import { ThemeToggle } from './theme';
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

  if (error) {
    return (
      <main className="app-main">
        <div className="screen-header-row">
          <h1>Latinum</h1>
          <ThemeToggle />
        </div>
        <p className="error">{error}</p>
      </main>
    );
  }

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
      <header className="home-header">
        <div>
          <p className="eyebrow">Lateinische Bibliothek</p>
          <h1>Latinum</h1>
          <p className="subtitle">Latein lesen, Satz für Satz.</p>
        </div>
        <ThemeToggle />
      </header>

      <nav className="home-nav" aria-label="Sammlungen">
        <button className="nav-tile" onClick={() => setScreen('words')}>
          <span className="nav-tile-label">Wortliste</span>
          <span className="nav-tile-count">{store.words.length}</span>
          <span className="nav-tile-hint">Gespeicherte Vokabeln</span>
        </button>
        <button className="nav-tile" onClick={() => setScreen('bookmarks')}>
          <span className="nav-tile-label">Lesezeichen</span>
          <span className="nav-tile-count">{store.bookmarks.length}</span>
          <span className="nav-tile-hint">Gespeicherte Sätze</span>
        </button>
      </nav>

      <Account />

      <section className="library" aria-labelledby="library-title">
        <div className="section-heading">
          <h2 id="library-title">Bibliothek</h2>
          <span className="section-meta">{manifests?.length ?? '…'} Texte</span>
        </div>

        {!manifests ? (
          <p>Lade …</p>
        ) : (
          <ul className="text-list">
            {manifests.map((m) => {
              const progress = store.progress[m.id];
              return (
                <li key={m.id} className="text-item card">
                  <div className="text-item-main">
                    <div className="text-item-title">
                      <strong>{m.title}</strong>
                      <span className="badge">{m.levelLabelDe}</span>
                    </div>
                    <div className="text-meta">{m.author} · {m.reference}</div>
                    {progress && (
                      <div className="progress-line">
                        <span>{progress.percent}%</span>
                        <div className="progress-track" aria-hidden="true">
                          <span style={{ width: `${progress.percent}%` }} />
                        </div>
                        <span>{progress.finished ? 'fertig ✓' : `Satz ${progress.lastSentence + 1}`}</span>
                      </div>
                    )}
                  </div>
                  <button
                    className="read-button"
                    onClick={() => openText(m.id, progress && !progress.finished ? progress.lastSentence : 0)}
                  >
                    {progress ? (progress.finished ? 'Nochmal lesen' : 'Weiterlesen') : 'Lesen'}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
