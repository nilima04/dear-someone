"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Turnstile from "@/components/Turnstile";
import { emailAllowed } from "@/lib/content";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function Login() {
  const router = useRouter();
  const supabase = supabaseBrowser();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [captcha, setCaptcha] = useState("");
  const needCaptcha = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("error") === "link") {
      setErr("That sign-in link expired or was already used. Send yourself a new one.");
    }
  }, []);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!emailAllowed(email)) {
      setErr("Use your Rutgers email (@rutgers.edu or @scarletmail.rutgers.edu).");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: {
        shouldCreateUser: true,
        captchaToken: captcha || undefined,
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    setBusy(false);
    if (error) setErr(error.message.includes("Database error") ? "Only Rutgers emails can join." : error.message);
    else setSent(true);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: "email" });
    setBusy(false);
    if (error) setErr("That code didn't work. Check it or send a new one.");
    else router.replace("/start");
  }

  return (
    <main className="wrap fade" style={{ maxWidth: 480 }}>
      <p className="kicker">Sign in</p>
      <h1 className="step-title">{sent ? "Check your email" : "What’s your Rutgers email?"}</h1>
      {!sent ? (
        <form onSubmit={send}>
          <input className="input" type="email" inputMode="email" autoComplete="email" required
            placeholder="netid@scarletmail.rutgers.edu" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Turnstile onToken={setCaptcha} />
          {err && <p className="err">{err}</p>}
          <button className="btn" style={{ width: "100%", marginTop: 14 }} disabled={busy || (needCaptcha && !captcha)}>
            {busy ? "Sending…" : "Send me a code"}
          </button>
          <p className="small" style={{ marginTop: 14 }}>
            We only use your email to sign you in. It&apos;s never shown to your pen pal.
          </p>
        </form>
      ) : (
        <form onSubmit={verify}>
          <p style={{ color: "var(--soft)", marginTop: 0 }}>
            We sent an email to {email}. Tap the <b>Sign in</b> link in it, on this same device and browser.
            If your email shows a 6-digit code instead, enter it here:
          </p>
          <input className="input" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={10}
            required placeholder="123456" value={code} onChange={(e) => setCode(e.target.value)}
            style={{ fontSize: 24, letterSpacing: 6, textAlign: "center" }} />
          {err && <p className="err">{err}</p>}
          <button className="btn" style={{ width: "100%", marginTop: 14 }} disabled={busy || code.trim().length < 6}>
            {busy ? "Checking…" : "Continue"}
          </button>
          <button type="button" className="link" onClick={() => { setSent(false); setCode(""); }}>Use a different email</button>
        </form>
      )}
    </main>
  );
}
