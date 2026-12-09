"use client";
import { useState } from "react";

export default function ShareBox({ count }: { count: number }) {
  const [note, setNote] = useState("");
  const text = `I just sealed a letter to someone I haven't met yet. It opens February 14, one time only. ${count.toLocaleString()} letters sealed at Rutgers so far.`;
  const url = typeof window !== "undefined" ? window.location.origin : "";

  async function share() {
    try {
      if (navigator.share) await navigator.share({ text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); setNote("Copied"); }
    } catch {
      /* person closed the share sheet */
    }
  }
  return (
    <div className="card">
      <h3>Tell people you&apos;re in</h3>
      <p style={{ margin: "0 0 14px", padding: "14px 16px", background: "var(--bg)", borderRadius: 12, fontSize: 17 }}>{text}</p>
      <button className="btn" onClick={share}>Share</button>
      <span className="small" style={{ marginLeft: 10 }}>{note}</span>
    </div>
  );
}
