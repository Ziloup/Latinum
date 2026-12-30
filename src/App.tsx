import { useEffect, useState } from 'react';
import { listTextIds, loadText, type TextContent } from './content';
import Reader from './Reader';

export default function App() {
  const [textIds, setTextIds] = useState<string[] | null>(null);
  const [content, setContent] = useState<TextContent | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listTextIds().then(setTextIds).catch((e) => setError(String(e)));
  }, []);

  useEffect(() => {
    if (!textIds || textIds.length === 0) return;
    loadText(textIds[0]).then(setContent).catch((e) => setError(String(e)));
  }, [textIds]);

  if (error) return <main className="app-main"><p className="error">{error}</p></main>;
  if (!textIds) return <main className="app-main"><p>Lade …</p></main>;

  if (content) return <Reader content={content} onBack={() => setContent(null)} />;

  return (
    <main className="app-main">
      <h1>Latinum</h1>
      <p className="subtitle">Latein lesen, Satz für Satz.</p>
      <ul className="text-list">
        {textIds.map((id) => (
          <li key={id}>
            <button className="text-link" onClick={() => loadText(id).then(setContent)}>
              {id}
            </button>
          </li>
        ))}
      </ul>
      {textIds.length === 0 && <p>Noch keine Texte vorhanden.</p>}
    </main>
  );
}
