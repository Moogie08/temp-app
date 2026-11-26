"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";

function LoginBrand() {
  return (
    <div className="login-brand"><Image src="/pcc-logo-transparent.png" alt="Polynesian Cultural Center — One ʻOhana Sharing Aloha" width={2048} height={716} priority /></div>
  );
}

function FeatureIcon({ kind }: { kind: "chart" | "idea" | "people" }) {
  if (kind === "chart") return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 26V16h6v10H5Zm9 0V9h6v17h-6Zm9 0V4h5v22h-5Z" /></svg>;
  if (kind === "idea") return <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3a10 10 0 0 0-6 18v3h12v-3a10 10 0 0 0-6-18Zm-4 24h8m-7 3h6" /><path d="M16 8v9m-4-5 4 5 4-5" /></svg>;
  return <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="10" r="4" /><circle cx="6" cy="13" r="3" /><circle cx="26" cy="13" r="3" /><path d="M8 27v-3a8 8 0 0 1 16 0v3H8Zm-6-1v-2a6 6 0 0 1 5-6m23 8v-2a6 6 0 0 0-5-6" /></svg>;
}

function FieldIcon({ kind }: { kind: "mail" | "lock" }) {
  return kind === "mail" ? <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3" /></svg>;
}

function MicrosoftMark() {
  return <span className="microsoft-mark" aria-hidden="true"><i /><i /><i /><i /></span>;
}

export default function LoginScreen({ onSignIn }: { onSignIn: (keepSignedIn: boolean) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [message, setMessage] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    onSignIn(keepSignedIn);
  }

  return (
    <main className="login-screen">
      <section className="login-story" aria-label="About the PCC AI Data Assistant">
        <div className="login-story-image" />
        <div className="login-story-content">
          <LoginBrand />
          <div className="login-intro">
            <p className="login-eyebrow">AI DATA ASSISTANT</p>
            <h1>Turn data into<br />deeper impact.</h1>
            <p className="login-lede">Get insights about PCC’s visitors, marketing,<br className="login-desktop-break" /> sales and more with the power of AI.</p>
          </div>
          <div className="login-features">
            <div className="login-feature"><span className="login-feature-icon"><FeatureIcon kind="chart" /></span><div><strong>Explore</strong><p>Discover trends and opportunities<br className="login-desktop-break" /> across visitors, marketing, and sales.</p></div></div>
            <div className="login-feature"><span className="login-feature-icon"><FeatureIcon kind="idea" /></span><div><strong>Ask</strong><p>Get instant answers to your questions<br className="login-desktop-break" /> with AI.</p></div></div>
            <div className="login-feature"><span className="login-feature-icon"><FeatureIcon kind="people" /></span><div><strong>Take action</strong><p>Make informed decisions to create<br className="login-desktop-break" /> greater impact.</p></div></div>
          </div>
        </div>
        <svg className="login-pattern login-pattern-left" viewBox="0 0 600 170" preserveAspectRatio="none" aria-hidden="true"><path d="M-30 170 90 60l55 50 70-72 62 68 72-78 80 79 94-102 100 96M-30 145 90 35l55 50 70-72 62 68 72-78 80 79 94-102 100 96M-30 120 90 10l55 50 70-45 62 68 72-53 80 79 94-77 100 71" /><path d="M-20 84 51 150m1-115 70 72m92-99-1 105m63-64-1 93m150-92 1 93m97-124 1 99" /></svg>
      </section>

      <section className="login-panel" aria-label="Sign in">
        <div className="login-card-wrap">
          <div className="login-card">
            <LoginBrand />
            <header className="login-card-heading"><h2>Welcome back</h2><p>Sign in to your AI Data Assistant</p></header>
            <form className="login-form" onSubmit={submit}>
              <label htmlFor="login-email">Email address</label>
              <div className="login-input-wrap"><FieldIcon kind="mail" /><input id="login-email" type="email" autoComplete="username" placeholder="name@pcc.com" value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
              <label htmlFor="login-password">Password</label>
              <div className="login-input-wrap"><FieldIcon kind="lock" /><input id="login-password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} required /><button type="button" className="password-toggle" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? "Hide password" : "Show password"}><svg viewBox="0 0 24 24" aria-hidden="true">{showPassword ? <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></> : <><path d="M3 3 21 21M10.6 5.2A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a16 16 0 0 1-3.1 3.8M6.2 6.3C3.5 8 2 12 2 12s3.5 7 10 7c1.3 0 2.5-.3 3.5-.8" /></>}</svg></button></div>
              <div className="login-options"><label className="keep-signed-in"><input type="checkbox" checked={keepSignedIn} onChange={(event) => setKeepSignedIn(event.target.checked)} /><span className="login-checkbox" aria-hidden="true">✓</span><span>Keep me signed in</span></label><button type="button" className="forgot-link" onClick={() => setMessage("Please contact your PCC administrator to reset your password.")}>Forgot password?</button></div>
              {message && <p className="login-message" role="status">{message}</p>}
              <button type="submit" className="sign-in-button">Sign in <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-6-7 7 7-7 7" /></svg></button>
            </form>
            <div className="login-divider"><span />or<span /></div>
            <button type="button" className="microsoft-button" onClick={() => setMessage("Microsoft sign-in will be available when PCC authentication is connected.")}><MicrosoftMark />Sign in with Microsoft</button>
          </div>
          <svg className="login-pattern login-pattern-right" viewBox="0 0 600 170" preserveAspectRatio="none" aria-hidden="true"><path d="M-30 170 90 60l55 50 70-72 62 68 72-78 80 79 94-102 100 96M-30 145 90 35l55 50 70-72 62 68 72-78 80 79 94-102 100 96M-30 120 90 10l55 50 70-45 62 68 72-53 80 79 94-77 100 71" /><path d="M-20 84 51 150m1-115 70 72m92-99-1 105m63-64-1 93m150-92 1 93m97-124 1 99" /></svg>
        </div>
      </section>
      <p className="login-demo-note">Preview site · Sign-in is a visual demo</p>
    </main>
  );
}
