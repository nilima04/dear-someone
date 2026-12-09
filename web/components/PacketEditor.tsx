"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Envelope, { shapeFor } from "@/components/Envelope";
import { CONTACT, formatEastern, PROMPTS, STARTERS, type PromptAnswer, type Track } from "@/lib/content";
import { supabaseBrowser } from "@/lib/supabase/client";

type Props = {
  track: Track;
  deadline: string;
  initial: { letter: string; signOff: string; prompts: PromptAnswer[]; photos: (string | null)[] };
};

/** Shrinks a photo in the browser before upload (keeps uploads small and drops hidden metadata). */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Couldn't read that photo"))), "image/jpeg", 0.85));
}

export default function PacketEditor({ track, deadline, initial }: Props) {
  const router = useRouter();
  const supabase = supabaseBrowser();
  const [letter, setLetter] = useState(initial.letter);
  const [signOff, setSignOff] = useState(initial.signOff);
  const [prompts, setPrompts] = useState<PromptAnswer[]>(() =>
    [0, 1, 2].map((k) => initial.prompts[k] ?? { prompt: PROMPTS[k * 3], answer: "" })
  );
  const [photos, setPhotos] = useState(initial.photos);
  const [uploading, setUploading] = useState<number | null>(null);
  const [saved, setSaved] = useState<"saved" | "saving" | "error">("saved");
  const [err, setErr] = useState("");
  const [sealing, setSealing] = useState("");
  const first = useRef(true);
  const shape = shapeFor(track);

  const len = letter.trim().length;
  const hasContact = CONTACT.test([letter, signOff, ...prompts.map((p) => p.answer)].join("\n"));

  async function save() {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return false;
    setSaved("saving");
    // update (not upsert): the draft row is created at the end of the quiz, and users may only edit these columns.
    const { error } = await supabase.from("packets").update({
      letter,
      sign_off: signOff.trim() || null,
      prompts: prompts.filter((p) => p.answer.trim()).map((p) => ({ prompt: p.prompt, answer: p.answer.trim() })),
      updated_at: new Date().toISOString(),
    }).eq("user_id", data.user.id);
    setSaved(error ? "error" : "saved");
    return !error;
  }

  // Autosave a moment after typing stops.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setSaved("saving");
    const t = setTimeout(save, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letter, signOff, prompts]);

  function addStarter(s: string) {
    setLetter((l) => (l.trim() ? l.replace(/\s*$/, "\n\n") : "") + s + " ");
  }

  async function upload(slot: number, file?: File) {
    if (!file) return;
    setErr("");
    if (!file.type.startsWith("image/")) return setErr("That file isn't a photo.");
    setUploading(slot);
    try {
      const body = new FormData();
      body.append("slot", String(slot));
      body.append("file", await shrink(file), "photo.jpg");
      const res = await fetch("/api/photo", { method: "POST", body });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || "Upload failed");
      setPhotos((p) => p.map((u, k) => (k === slot ? out.url : u)));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(null);
    }
  }

  async function removePhoto(slot: number) {
    const res = await fetch(`/api/photo?slot=${slot}`, { method: "DELETE" });
    if (res.ok) setPhotos((p) => p.map((u, k) => (k === slot ? null : u)));
  }

  async function seal() {
    setErr("");
    if (!(await save())) return setErr("Couldn't save your latest changes. Check your connection and try again.");
    const res = await fetch("/api/seal", { method: "POST" });
    const out = await res.json();
    if (!res.ok) return setErr(out.error || "Couldn't seal your packet.");
    setSealing("open rise");
    setTimeout(() => setSealing("open"), 250);
    setTimeout(() => setSealing("x"), 1150);
    setTimeout(() => setSealing("sealed"), 1800);
    setTimeout(() => router.replace("/sealed"), 3100);
  }

  if (sealing) {
    return (
      <div className="overlay">
        <Envelope state={sealing === "x" ? "" : sealing} track={track} />
        <p className="env-cap">{sealing.includes("open") ? "Folding it up…" : "Sealing it…"}</p>
      </div>
    );
  }

  return (
    <>
      <p className="kicker">Your pen pal packet</p>
      <div className="part" style={{ marginTop: 10 }}>
        <div className="sheet">
          <svg className="mark" viewBox={shape.vb} aria-hidden="true"><path d={shape.d} /></svg>
          <p className="dear">Dear Someone,</p>
          <textarea aria-label="Your letter" maxLength={5000} value={letter} onChange={(e) => setLetter(e.target.value)}
            placeholder="Start anywhere. What would you want them to know about you?" />
          <div className="from">— <input aria-label="Sign off with a first name or nickname" maxLength={24} value={signOff}
            onChange={(e) => setSignOff(e.target.value)} placeholder="first name" /></div>
        </div>
        <div className="chips">
          {STARTERS.map((s) => <button key={s} className="chip" onClick={() => addStarter(s)}>{s}</button>)}
        </div>
      </div>

      <div className="part">
        <h2 className="hd">Your profile</h2>
        <p>Three photos and three prompts to go with your letter. Photos of your world work great: your desk, your favorite spot on campus, your cat. Faces are optional.</p>
        <div className="prof">
          {[0, 1, 2].map((k) => (
            <div key={k} style={{ display: "contents" }}>
              <div className={`ph${photos[k] ? " has" : ""}`}>
                {photos[k] && <img src={photos[k]!} alt={`Your photo ${k + 1}`} />}
                {!photos[k] && (
                  <label>
                    <input type="file" accept="image/*" aria-label={`Add photo ${k + 1}`} onChange={(e) => upload(k, e.target.files?.[0])} />
                    <span>{uploading === k ? "Uploading…" : `+ Add photo ${k + 1}`}</span>
                  </label>
                )}
                {photos[k] && <button className="rm" aria-label={`Remove photo ${k + 1}`} onClick={() => removePhoto(k)}>×</button>}
              </div>
              <div className="pr">
                <select aria-label={`Prompt ${k + 1}`} value={prompts[k].prompt}
                  onChange={(e) => setPrompts((p) => p.map((x, j) => (j === k ? { ...x, prompt: e.target.value } : x)))}>
                  {PROMPTS.map((p) => <option key={p}>{p}</option>)}
                </select>
                <textarea aria-label={`Answer ${k + 1}`} maxLength={140} placeholder="Your answer" value={prompts[k].answer}
                  onChange={(e) => setPrompts((p) => p.map((x, j) => (j === k ? { ...x, answer: e.target.value } : x)))} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {hasContact && (
        <p className="warn">Looks like there&apos;s contact info or a handle in your packet. Take it out for now. You can share it once you both agree to connect.</p>
      )}
      {err && <p className="err">{err}</p>}
      <p className="small" style={{ marginTop: 24 }}>Seal by {formatEastern(deadline)} (Eastern). Once sealed, it can&apos;t be edited.</p>

      <div className="wfoot">
        <span className="small">
          Letter: {len} characters · {len < 150 ? "aim for 150+" : "looking good"} ·{" "}
          {saved === "saving" ? "Saving…" : saved === "error" ? "Not saved" : "Saved"}
        </span>
        <button className="btn" disabled={hasContact || len < 40 || uploading !== null} onClick={seal}>Seal it</button>
      </div>
    </>
  );
}
