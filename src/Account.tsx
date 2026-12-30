import { useState } from 'react';
import { useSession } from './auth';
import { pull } from './sync';
import { supabase, supabaseConfigured } from './supabase';

export default function Account() {
  const session = useSession();
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!supabaseConfigured) {
    return (
      <section className="card account">
        <h2>Konto &amp; Sync</h2>
        <p>
          Supabase ist noch nicht konfiguriert. Trage <code>VITE_SUPABASE_URL</code> und{' '}
          <code>VITE_SUPABASE_ANON_KEY</code> in <code>.env.local</code> ein (Vorlage:{' '}
          <code>.env.example</code>). Bis dahin bleiben alle Daten lokal im Browser.
        </p>
      </section>
    );
  }

  const run = async (
    fn: () => Promise<{ error: { message: string } | null }>,
    okMessage: string,
  ) => {
    setBusy(true);
    setMessage(null);
    const { error } = await fn();
    setBusy(false);
    setMessage(error ? error.message : okMessage);
  };

  const resolveEmail = async (): Promise<string | null> => {
    const id = identifier.trim();
    if (id.includes('@')) return id;
    const { data, error } = await supabase!.rpc('get_email_by_username', { p_username: id });
    if (error || !data) return null;
    return data as string;
  };

  if (!session) {
    return (
      <section className="card account">
        <h2>Konto &amp; Sync</h2>
        <p>
          Optional: Ein Konto mit Benutzername + Passwort — Wortliste, Lesezeichen und
          Fortschritt werden synchronisiert. Ohne Konto bleiben alle Daten lokal im Browser.
        </p>
        <form
          className="account-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setMessage(null);
            const resolved = await resolveEmail();
            if (!resolved) {
              setBusy(false);
              setMessage('Benutzername nicht gefunden');
              return;
            }
            const { error } = await supabase!.auth.signInWithPassword({
              email: resolved,
              password,
            });
            setBusy(false);
            setMessage(error ? error.message : 'Angemeldet');
          }}
        >
          <input
            type="text"
            required
            placeholder="E-Mail oder Benutzername"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
          />
          <input
            type="password"
            required
            placeholder="Passwort"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button className="read-button" disabled={busy} type="submit">Anmelden</button>
        </form>
        <form
          className="account-form"
          onSubmit={(e) => {
            e.preventDefault();
            void run(
              () =>
                supabase!.auth.signUp({
                  email,
                  password,
                  options: { data: { username: username.trim() || null } },
                }),
              'Registriert — falls nötig bitte E-Mail bestätigen',
            );
          }}
        >
          <input type="email" required placeholder="E-Mail" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input
            type="text"
            placeholder="Benutzername (optional)"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <input
            type="password"
            required
            placeholder="Passwort"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button className="linklike" disabled={busy} type="submit">
            Registrieren
          </button>
        </form>
        {message && <p className="account-message">{message}</p>}
      </section>
    );
  }

  return (
    <section className="card account">
      <h2>Konto &amp; Sync</h2>
      <p>Angemeldet als {session.user.email}</p>
      <div className="bookmark-actions">
        <button
          className="read-button"
          onClick={() => {
            setMessage(null);
            void pull(session.user.id).then(() => setMessage('Synchronisiert'));
          }}
        >
          Jetzt synchronisieren
        </button>
        <button className="linklike" onClick={() => void supabase!.auth.signOut()}>Abmelden</button>
      </div>
      {message && <p className="account-message">{message}</p>}
    </section>
  );
}
