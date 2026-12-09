"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import Envelope, { HEART, STAR } from "@/components/Envelope";
import { GENDERS, LIKERT, questionsFor, TRACKS, type Gender, type Track } from "@/lib/content";
import { supabaseBrowser } from "@/lib/supabase/client";

type Step = "track" | "about" | "quiz" | "consent" | "opening";

const ICONS: Record<Track, React.ReactNode> = {
  friend: <svg viewBox="0 0 100 100"><path d={STAR} /></svg>,
  partner: <svg viewBox="0 0 100 94"><path d={HEART} /></svg>,
  either: (
    <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="14" /><g opacity=".55"><circle cx="50" cy="20" r="14" /><circle cx="80" cy="50" r="14" /><circle cx="50" cy="80" r="14" /><circle cx="20" cy="50" r="14" /></g></svg>
  ),
};

export default function Quiz() {
  const router = useRouter();
  const supabase = supabaseBrowser();
  const [step, setStep] = useState<Step>("track");
  const [track, setTrack] = useState<Track | null>(null);
  const [name, setName] = useState("");
  const [gender, setGender] = useState<Gender | null>(null);
  const [into, setInto] = useState<Gender[]>([]);
  const [i, setI] = useState(0);
  const [ans, setAns] = useState<Record<string, string | number>>({});
  const [consent, setConsent] = useState(false);
  const [err, setErr] = useState("");
  const [env, setEnv] = useState("");
  const qs = useMemo(() => (track ? questionsFor(track) : []), [track]);
  const dating = track === "partner" || track === "either";

  function pick(t: Track) {
    setTrack(t);
    setI(0);
    setAns({});
    setStep("about");
  }

  function answer(key: string, v: string | number) {
    setAns((a) => ({ ...a, [key]: v }));
    setTimeout(() => (i < qs.length - 1 ? setI(i + 1) : setStep("consent")), 240);
  }

  async function finish() {
    setErr("");
    const { data } = await supabase.auth.getUser();
    if (!data.user || !track) return router.replace("/login");
    const { error } = await supabase.from("profiles").upsert({
      id: data.user.id,
      first_name: name.trim(),
      track,
      gender: dating ? gender : null,
      interested_in: dating ? into : null,
      quiz: ans,
      agreed_at: new Date().toISOString(),
    });
    if (error) return setErr("Couldn't save your answers. " + error.message);
    await supabase.from("packets").upsert(
      { user_id: data.user.id, sign_off: name.trim() },
      { onConflict: "user_id", ignoreDuplicates: true }
    );
    setStep("opening");
    requestAnimationFrame(() => setEnv("in"));
    setTimeout(() => setEnv("in open"), 1000);
    setTimeout(() => setEnv("in open rise"), 1650);
    setTimeout(() => router.replace("/write"), 2900);
  }

  if (step === "opening") {
    return (
      <div className="overlay">
        <Envelope state={env} track={track} />
        <p className="env-cap">{env.includes("open") ? "Open it up…" : "Something’s arriving…"}</p>
      </div>
    );
  }

  return (
    <main className="wrap fade" key={step + i}>
      {step === "track" && (
        <>
          <p className="kicker">Step 1</p>
          <h1 className="step-title">Who are you hoping to meet?</h1>
          <div className="choices">
            {TRACKS.map((t) => (
              <button key={t.id} className={`choice track${track === t.id ? " sel" : ""}`} onClick={() => pick(t.id)}>
                {ICONS[t.id]}
                <div><b>{t.title}</b><span>{t.blurb}</span></div>
              </button>
            ))}
          </div>
        </>
      )}

      {step === "about" && (
        <>
          <p className="kicker">Step 2</p>
          <h1 className="step-title">A little about you</h1>
          <label className="small" htmlFor="nm">What should your pen pal call you? First name or nickname.</label>
          <input id="nm" className="input" maxLength={24} value={name} onChange={(e) => setName(e.target.value)} style={{ margin: "6px 0 22px" }} />
          {dating && (
            <>
              <p style={{ fontWeight: 600, margin: "0 0 8px" }}>I am a…</p>
              <div className="choices" style={{ gridTemplateColumns: "repeat(3,minmax(0,1fr))" }}>
                {GENDERS.map((g) => (
                  <button key={g.id} className={`choice${gender === g.id ? " sel" : ""}`} onClick={() => setGender(g.id)}>{g.label}</button>
                ))}
              </div>
              <p style={{ fontWeight: 600, margin: "22px 0 8px" }}>I’d like to date… <span className="small">(pick any)</span></p>
              <div className="choices" style={{ gridTemplateColumns: "repeat(3,minmax(0,1fr))" }}>
                {GENDERS.map((g) => (
                  <button key={g.id} aria-pressed={into.includes(g.id)} className={`choice${into.includes(g.id) ? " sel" : ""}`}
                    onClick={() => setInto((x) => (x.includes(g.id) ? x.filter((y) => y !== g.id) : [...x, g.id]))}>
                    {g.id === "woman" ? "Women" : g.id === "man" ? "Men" : "Nonbinary people"}
                  </button>
                ))}
              </div>
            </>
          )}
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 28 }}>
            <button className="link" onClick={() => setStep("track")}>← Back</button>
            <button className="btn" disabled={!name.trim() || (dating && (!gender || into.length === 0))} onClick={() => setStep("quiz")}>Next</button>
          </div>
        </>
      )}

      {step === "quiz" && qs[i] && (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: "var(--soft)" }}>
            <span>{qs[i].section}</span><span>{i + 1} of {qs.length}</span>
          </div>
          <div className="prog"><i style={{ width: `${(i / qs.length) * 100}%` }} /></div>
          {qs[i].stem && <p style={{ color: "var(--soft)", margin: "0 0 6px" }}>{qs[i].stem}</p>}
          <h1 className="step-title">{qs[i].text}</h1>
          <div className={qs[i].likert ? "likert" : "choices"}>
            {(qs[i].likert
              ? LIKERT.map((l, v): [string, string | number] => [l, v + 1])
              : (qs[i].options ?? []).map((o): [string, string | number] => [o, o])
            ).map(([label, v]) => (
              <button key={label} className={`choice${ans[qs[i].key] === v ? " sel" : ""}`} onClick={() => answer(qs[i].key, v)}>{label}</button>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 24 }}>
            <button className="link" onClick={() => (i > 0 ? setI(i - 1) : setStep("about"))}>← Back</button>
            <span className="small">{qs[i].source ?? ""}</span>
          </div>
        </>
      )}

      {step === "consent" && (
        <>
          <p className="kicker">Almost there</p>
          <h1 className="step-title">Your answers stay private</h1>
          <div className="card">
            <p style={{ marginTop: 0 }}>Your quiz answers are used only to find your pen pal. They&apos;re never shown to anyone, including your match.</p>
            <p style={{ marginBottom: 0 }}>Everything you share is deleted 30 days after February 14. You can delete it sooner anytime from your account page.</p>
          </div>
          <label className="agree">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>I understand and I&apos;m in.</span>
          </label>
          {err && <p className="err">{err}</p>}
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <button className="link" onClick={() => { setStep("quiz"); setI(qs.length - 1); }}>← Back</button>
            <button className="btn" disabled={!consent} onClick={finish}>Open my stationery</button>
          </div>
        </>
      )}
    </main>
  );
}
