import { useEffect, useMemo, useState } from 'react';
import { listManifests, loadText, type Manifest, type TextContent } from './content';
import Reader from './Reader';
import Popup from './Popup';
import { AccountIcon, BookmarkIcon, WordsIcon } from './icons';
import Words from './Words';
import Bookmarks from './Bookmarks';
import Account from './Account';
import { ThemeToggle } from './theme';
import { useSession } from './auth';
import { activateSync, deactivateSync } from './sync';
import { useStore } from './store';

type PopupName = 'account' | 'words' | 'bookmarks';

export default function App() {
  const store = useStore();
  const session = useSession();
  const [manifests, setManifests] = useState<Manifest[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [popup, setPopup] = useState<PopupName | null>(null);
  const [collapsedLevels, setCollapsedLevels] = useState<Set<string>>(() => new Set());
  const [reader, setReader] = useState<{ content: TextContent; sentenceIdx: number } | null>(null);

  useEffect(() => {
    listManifests().then(setManifests).catch((e) => setError(String(e)));
  }, []);

  useEffect(() => {
    if (session) activateSync(session);
    else deactivateSync();
  }, [session]);

  const levelGroups = useMemo(() => {
    const groups = new Map<string, { label: string; manifests: Manifest[] }>();
    for (const manifest of manifests ?? []) {
      const group: { label: string; manifests: Manifest[] } = groups.get(manifest.level) ?? {
        label: manifest.levelLabelDe,
        manifests: [],
      };
      group.manifests.push(manifest);
      groups.set(manifest.level, group);
    }
    return [...groups.entries()].map(([level, group]) => ({ level, ...group }));
  }, [manifests]);

  const openText = (textId: string, sentenceIdx = 0) => {
    setPopup(null);
    loadText(textId)
      .then((content) => setReader({ content, sentenceIdx }))
      .catch((e) => setError(String(e)));
  };

  const toggleLevel = (level: string) => {
    setCollapsedLevels((current) => {
      const next = new Set(current);
      if (next.has(level)) next.delete(level);
      else next.add(level);
      return next;
    });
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

  return (
    <main className="app-main home-main">
      <header className="home-header">
        <nav className="icon-nav" aria-label="Werkzeuge">
          <button
            type="button"
            className={session || popup === 'account' ? 'icon-button active' : 'icon-button'}
            onClick={() => setPopup('account')}
            title="Konto & Sync"
            aria-label="Konto & Sync"
          >
            <AccountIcon />
            {session && <span className="icon-status-dot" aria-hidden="true" />}
          </button>
          <button
            type="button"
            className={popup === 'words' ? 'icon-button active' : 'icon-button'}
            onClick={() => setPopup('words')}
            title="Wortliste"
            aria-label={`Wortliste (${store.words.length})`}
          >
            <WordsIcon />
            {store.words.length > 0 && <span className="icon-count">{store.words.length}</span>}
          </button>
          <button
            type="button"
            className={popup === 'bookmarks' ? 'icon-button active' : 'icon-button'}
            onClick={() => setPopup('bookmarks')}
            title="Lesezeichen"
            aria-label={`Lesezeichen (${store.bookmarks.length})`}
          >
            <BookmarkIcon />
            {store.bookmarks.length > 0 && <span className="icon-count">{store.bookmarks.length}</span>}
          </button>
        </nav>

        <div className="home-title">
          <p className="eyebrow">Lateinische Bibliothek</p>
          <h1>Latinum</h1>
          <p className="subtitle">Latein lesen, Satz für Satz.</p>
        </div>
        <ThemeToggle />
      </header>

      <section className="library" aria-labelledby="library-title">
        <div className="section-heading">
          <h2 id="library-title">Bibliothek</h2>
          <span className="section-meta">{manifests?.length ?? '…'} Texte</span>
        </div>

        {!manifests ? (
          <p>Lade …</p>
        ) : levelGroups.length === 0 ? (
          <p>Keine Texte verfügbar.</p>
        ) : (
          <div className="level-groups">
            {levelGroups.map((group) => {
              const collapsed = collapsedLevels.has(group.level);
              const listId = `level-${group.level}`;
              return (
                <section className="level-group" key={group.level}>
                  <button
                    type="button"
                    className="level-toggle"
                    onClick={() => toggleLevel(group.level)}
                    aria-expanded={!collapsed}
                    aria-controls={listId}
                  >
                    <span className="level-title">{group.label}</span>
                    <span className="level-count">
                      {group.manifests.length} {group.manifests.length === 1 ? 'Text' : 'Texte'}
                    </span>
                    <span className="level-chevron" aria-hidden="true">{collapsed ? '+' : '−'}</span>
                  </button>

                  {!collapsed && (
                    <ul className="text-list" id={listId}>
                      {group.manifests.map((m) => {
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
              );
            })}
          </div>
        )}
      </section>

      {popup === 'account' && (
        <Popup title="Konto & Sync" onClose={() => setPopup(null)}>
          <Account />
        </Popup>
      )}
      {popup === 'words' && (
        <Popup title="Wortliste" onClose={() => setPopup(null)} wide>
          <Words onOpenSentence={openText} />
        </Popup>
      )}
      {popup === 'bookmarks' && (
        <Popup title="Lesezeichen" onClose={() => setPopup(null)}>
          <Bookmarks onOpenSentence={openText} />
        </Popup>
      )}
    </main>
  );
}
