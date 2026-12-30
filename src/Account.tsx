import { useState } from 'react';
import { useSession } from './auth';
import { pull } from './sync';
import { supabase, supabaseConfigured } from './supabase';

export default function Account() {
  const session = useSession();
  const [email, setEmail] = useState('');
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

  if (!session) {
    return (
      <section className="card account">
        <h2>Konto &amp; Sync</h2>
        <p>Ein Konto mit E-Mail + Passwort — Wortliste, Lesezeichen und Fortschritt werden synchronisiert.</p>
        <form
          className="account-form"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => supabase!.auth.signInWithPassword({ email, password }), 'Angemeldet');
          }}
        >
          <input type="email" required placeholder="E-Mail" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input
            type="password"
            required
            placeholder="Passwort"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button className="read-button" disabled={busy} type="submit">Anmelden</button>
          <button
            className="linklike"
            type="button"
            disabled={busy}
            onClick={() =>
              void run(
                () => supabase!.auth.signUp({ email, password }),
                'Registriert — falls nötig bitte E-Mail bestätigen',
              )
            }
          >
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
