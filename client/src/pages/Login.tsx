import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, LockKeyhole, Sparkles } from "lucide-react";
import { Link, useLocation } from "wouter";

type AuthReply = { authenticated?: boolean; error?: string };

export default function Login() {
  const [, setLocation] = useLocation();
  const [creating, setCreating] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch(`/api/pareek/auth/${creating ? "signup" : "login"}`, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(creating ? { firstName: firstName.trim(), lastName: lastName.trim() } : {}), email: email.trim(), password }),
      });
      const data = await response.json() as AuthReply;
      if (!response.ok || !data.authenticated) throw new Error(data.error || "We couldn't sign you in.");
      setLocation("/");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Please try again."); }
    finally { setBusy(false); }
  }

  return <main className="auth-page">
    <header className="auth-header"><Link className="brand" href="/"><span className="brand-mark"><span>p</span></span><span className="brand-name">pareek<span>tech</span><small>AI Solutions</small></span></Link><Link className="back-home" href="/"><ArrowLeft size={15} /> Back to site</Link></header>
    <section className="auth-card">
      <span className="auth-icon"><LockKeyhole size={22} /></span>
      <p className="eyebrow">PAREEK TECH · PRIVATE AI CHAT</p>
      <h1>{creating ? "Create your account" : "Sign in to Pareek AI"}</h1>
      <p className="auth-intro">{creating ? "Tell us your name and set up your Pareek AI account." : "Use your email as your ID. Your chat is available after you sign in."}</p>
      <form key={creating ? "signup" : "login"} className={`auth-form${creating ? " is-signup" : ""}`} onSubmit={(event) => void submit(event)}>
        {creating && <div className="auth-name-row">
          <label className="auth-stagger" style={{ "--field-order": 0 } as React.CSSProperties}>First name<input type="text" autoComplete="given-name" required maxLength={100} value={firstName} onChange={(event) => setFirstName(event.target.value)} placeholder="First name" /></label>
          <label className="auth-stagger" style={{ "--field-order": 1 } as React.CSSProperties}>Last name<input type="text" autoComplete="family-name" required maxLength={100} value={lastName} onChange={(event) => setLastName(event.target.value)} placeholder="Last name" /></label>
        </div>}
        <label className={creating ? "auth-stagger" : undefined} style={creating ? { "--field-order": 2 } as React.CSSProperties : undefined}>Email ID<input type="email" autoComplete="email" required maxLength={320} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
        <label className={creating ? "auth-stagger" : undefined} style={creating ? { "--field-order": 3 } as React.CSSProperties : undefined}>Password<input type="password" autoComplete={creating ? "new-password" : "current-password"} required minLength={creating ? 9 : undefined} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={creating ? "At least 9 characters" : "Your password"} /></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-primary" disabled={busy}>{busy ? "Please wait…" : creating ? "Create account" : "Sign in"}<ArrowRight size={16} /></button>
      </form>
      <p className="auth-switch">{creating ? "Already have an account?" : "New to Pareek AI?"} <button type="button" onClick={() => { setCreating(!creating); setError(""); }}> {creating ? "Sign in" : "Create an account"}</button></p>
      <small className="auth-footnote"><Sparkles size={13} /> Your name and email help personalize your AI account. Your chat remains in this browser session.</small>
    </section>
  </main>;
}
