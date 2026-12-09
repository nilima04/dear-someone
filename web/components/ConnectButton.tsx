"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function ConnectButton({ toUser, name, already, email }: { toUser: string; name: string; already: boolean; email: string | null }) {
  const router = useRouter();
  const supabase = supabaseBrowser();
  const [sent, setSent] = useState(already);

  if (email) {
    return (
      <div className="card center">
        <h3>You both want to keep talking</h3>
        <p style={{ margin: 0 }}>Say hi to {name}: <b style={{ overflowWrap: "anywhere" }}>{email}</b></p>
      </div>
    );
  }
  async function connect() {
    const { error } = await supabase.from("connects").insert({ to_user: toUser });
    if (!error || error.code === "23505") { setSent(true); router.refresh(); }
  }
  return (
    <div className="card center">
      <h3>Want to keep talking?</h3>
      {sent ? (
        <p className="small" style={{ margin: 0 }}>Got it. If {name} says yes too, you&apos;ll both see each other&apos;s Rutgers email right here.</p>
      ) : (
        <>
          <p className="small" style={{ marginTop: 0 }}>If you both say yes, you&apos;ll see each other&apos;s Rutgers email. They won&apos;t know unless it&apos;s mutual.</p>
          <button className="btn" onClick={connect}>Yes, I&apos;d like that</button>
        </>
      )}
    </div>
  );
}
