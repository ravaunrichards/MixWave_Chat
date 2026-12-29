import { useEffect, useState, type FormEvent } from "react";
import { createClient, type Session } from "@supabase/supabase-js";
import MixWaveChat from "./MixWaveChat";
import "./standalone.css";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
const supabase = url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.auth.getSession().then(({ data }) => { if (active) setSession(data.session); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!supabase || !session) { setDisplayName(""); return; }
    let active = true;
    void supabase.from("profiles").select("display_name,username").eq("id", session.user.id).maybeSingle().then(({ data }) => {
      if (active) setDisplayName(data?.display_name || data?.username || session.user.email || "TIKORA member");
    });
    return () => { active = false; };
  }, [session?.user.id]);

  const signIn = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setError("");
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (authError) throw authError;
      setPassword("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut({ scope: "local" });
    setSession(null);
  };

  if (!supabase) return <main className="chat-auth-shell"><section className="chat-auth-card"><h1>MixWave Chat</h1><p>Configure the existing TIKORA Supabase URL and publishable key to enable shared account sign-in.</p></section></main>;
  if (!session) return (
    <main className="chat-auth-shell">
      <form className="chat-auth-card" onSubmit={event => void signIn(event)}>
        <span className="chat-auth-kicker">MIXWAVE / COMMUNICATIONS</span><h1>MixWave Chat</h1><p>Sign in with your existing TIKORA account. Chat uses the same identity and messaging database.</p>
        <label>Email<input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} /></label>
        <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} /></label>
        {error && <p className="chat-auth-error" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? "SIGNING IN…" : "SIGN IN"}</button>
      </form>
    </main>
  );

  return <main className="chat-app-shell">
    <header className="chat-app-topbar"><a href="/" className="chat-app-brand">mix<span>wave</span><small>CHAT</small></a><div><span>{displayName}</span><button onClick={() => void signOut()}>SIGN OUT</button></div></header>
    <div className="chat-app-content"><MixWaveChat supabase={supabase} userId={session.user.id} displayName={displayName} /></div>
  </main>;
}
