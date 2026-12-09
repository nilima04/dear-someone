"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function DeleteAccount() {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function del() {
    setBusy(true);
    const res = await fetch("/api/account", { method: "DELETE" });
    setBusy(false);
    if (!res.ok) return setErr("Couldn't delete your account. Try again.");
    router.replace("/");
    router.refresh();
  }
  async function signOut() {
    await supabaseBrowser().auth.signOut();
    router.replace("/");
    router.refresh();
  }

  return (
    <>
      <div className="card">
        <h3>Delete everything</h3>
        <p style={{ marginTop: 0 }}>This removes your account, quiz answers, letter, prompts, photos and match right away. It can&apos;t be undone.</p>
        {err && <p className="err">{err}</p>}
        {!confirm ? (
          <button className="btn ghost" onClick={() => setConfirm(true)}>Delete my account</button>
        ) : (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button className="btn" disabled={busy} onClick={del}>{busy ? "Deleting…" : "Yes, delete everything"}</button>
            <button className="link" onClick={() => setConfirm(false)}>Cancel</button>
          </div>
        )}
      </div>
      <button className="link" onClick={signOut}>Sign out</button>
    </>
  );
}
