import { NextResponse } from "next/server";
import { isFlagged } from "@/lib/moderation";
import { getUser } from "@/lib/supabase/server";

export async function POST() {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const { data: packet } = await supabase.from("packets").select("letter, sign_off, prompts").eq("user_id", user.id).maybeSingle();
  if (!packet) return NextResponse.json({ error: "No packet found." }, { status: 404 });

  const text = [packet.letter, packet.sign_off ?? "", ...((packet.prompts as { answer?: string }[]) ?? []).map((p) => p.answer ?? "")].join("\n");
  if (await isFlagged(text)) {
    return NextResponse.json(
      { error: "Something in your packet didn't pass our community check. Please keep it kind and respectful, then try again." },
      { status: 422 }
    );
  }

  // The database runs its own checks (length, contact info, deadline) and does the actual sealing.
  const { error } = await supabase.rpc("seal_packet");
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
