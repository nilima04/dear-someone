import { NextResponse } from "next/server";
import { getEvent, getUser } from "@/lib/supabase/server";

// Sends each person to the right screen for where they are in the process.
export async function GET(request: Request) {
  const go = (path: string) => NextResponse.redirect(new URL(path, request.url));
  const { supabase, user } = await getUser();
  if (!user) return go("/login");

  const [{ data: profile }, { data: packet }, event] = await Promise.all([
    supabase.from("profiles").select("id").eq("id", user.id).maybeSingle(),
    supabase.from("packets").select("status").eq("user_id", user.id).maybeSingle(),
    getEvent(),
  ]);
  const now = Date.now();
  if (now >= new Date(event.reveal_at).getTime()) return go("/reveal");
  if (packet && packet.status !== "draft") return go("/sealed");
  if (now >= new Date(event.seal_deadline).getTime()) return go("/sealed");
  if (!profile) return go("/quiz");
  return go("/write");
}
