"use client";
import { useState } from "react";
import { HEART } from "@/components/Envelope";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function HeartButton({ toUser, target, initial }: { toUser: string; target: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const supabase = supabaseBrowser();

  async function toggle() {
    const next = !on;
    setOn(next);
    const { error } = next
      ? await supabase.from("hearts").insert({ to_user: toUser, target })
      : await supabase.from("hearts").delete().match({ to_user: toUser, target });
    if (error && error.code !== "23505") setOn(!next);
  }

  return (
    <button className={`likeb${on ? " on" : ""}`} aria-label="Heart this" aria-pressed={on} onClick={toggle}>
      <svg viewBox="-6 -6 112 106" aria-hidden="true"><path d={HEART} /></svg>
    </button>
  );
}
