"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function SafetyActions({ userId, name }: { userId: string; name: string }) {
  const router = useRouter();
  const supabase = supabaseBrowser();
  const [mode, setMode] = useState<"" | "report" | "block">("");
  const [reason, setReason] = useState("");
  const [done, setDone] = useState("");

  async function report() {
    const { error } = await supabase.from("reports").insert({ reported: userId, reason: reason.trim() });
    setDone(error ? "Couldn't send the report. Try again." : "Thanks. We'll review it.");
    if (!error) setMode("");
  }
  async function block() {
    await supabase.from("blocks").insert({ blocked: userId });
    router.refresh();
  }

  return (
    <div className="card" style={{ marginTop: 18 }}>
      <h3>Something feel off?</h3>
      {done && <p className="small">{done}</p>}
      {mode === "" && (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className="btn ghost" onClick={() => setMode("report")}>Report</button>
          <button className="btn ghost" onClick={() => setMode("block")}>Block {name}</button>
        </div>
      )}
      {mode === "report" && (
        <>
          <textarea className="input" style={{ minHeight: 100, padding: 12 }} maxLength={500} value={reason}
            onChange={(e) => setReason(e.target.value)} placeholder="What happened? Only the organizers will see this." />
          <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
            <button className="btn" disabled={!reason.trim()} onClick={report}>Send report</button>
            <button className="link" onClick={() => setMode("")}>Cancel</button>
          </div>
        </>
      )}
      {mode === "block" && (
        <>
          <p style={{ marginTop: 0 }}>You won&apos;t see each other&apos;s packets anymore. This can&apos;t be undone.</p>
          <div style={{ display: "flex", gap: 10 }}>
            <button className="btn" onClick={block}>Block</button>
            <button className="link" onClick={() => setMode("")}>Cancel</button>
          </div>
        </>
      )}
    </div>
  );
}
