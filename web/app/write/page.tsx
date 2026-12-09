import { redirect } from "next/navigation";
import PacketEditor from "@/components/PacketEditor";
import type { PromptAnswer, Track } from "@/lib/content";
import { getEvent, getUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function WritePage() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: packet }, { data: photos }, event] = await Promise.all([
    supabase.from("profiles").select("track, first_name").eq("id", user.id).maybeSingle(),
    supabase.from("packets").select("letter, sign_off, prompts, status").eq("user_id", user.id).maybeSingle(),
    supabase.from("photos").select("slot, path").eq("user_id", user.id),
    getEvent(),
  ]);
  if (!profile) redirect("/quiz");
  if (packet && packet.status !== "draft") redirect("/sealed");
  if (Date.now() >= new Date(event.seal_deadline).getTime()) redirect("/sealed");
  if (!packet) await supabase.from("packets").insert({ user_id: user.id, sign_off: profile.first_name });

  const urls: (string | null)[] = [null, null, null];
  if (photos?.length) {
    const { data: signed } = await supabase.storage.from("photos").createSignedUrls(photos.map((p) => p.path), 3600);
    photos.forEach((p, k) => (urls[p.slot] = signed?.[k]?.signedUrl ?? null));
  }

  return (
    <main className="wrap fade">
      <PacketEditor
        track={profile.track as Track}
        initial={{
          letter: packet?.letter ?? "",
          signOff: packet?.sign_off ?? profile.first_name ?? "",
          prompts: (packet?.prompts as PromptAnswer[]) ?? [],
          photos: urls,
        }}
        deadline={event.seal_deadline}
      />
    </main>
  );
}
