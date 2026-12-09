import Link from "next/link";
import { redirect } from "next/navigation";
import Countdown from "@/components/Countdown";
import Envelope from "@/components/Envelope";
import ShareBox from "@/components/ShareBox";
import type { Track } from "@/lib/content";
import { getEvent, getUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Sealed() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const [{ data: profile }, { data: packet }, { data: count }, event] = await Promise.all([
    supabase.from("profiles").select("track").eq("id", user.id).maybeSingle(),
    supabase.from("packets").select("status").eq("user_id", user.id).maybeSingle(),
    supabase.rpc("sealed_count"),
    getEvent(),
  ]);
  if (Date.now() >= new Date(event.reveal_at).getTime()) redirect("/reveal");
  const sealed = packet?.status === "sealed";

  if (!sealed) {
    return (
      <main className="wrap fade center">
        <Envelope />
        <h1 style={{ fontSize: "clamp(34px,7vw,48px)", margin: "30px 0 10px" }}>
          {packet?.status === "removed" ? "Your packet was removed" : "Sealing is closed"}
        </h1>
        <p className="lede">
          {packet?.status === "removed"
            ? "It didn't follow the community rules, so it won't be part of this year's exchange."
            : "This year's letters are already sealed. Thanks for stopping by. Maybe next year!"}
        </p>
      </main>
    );
  }

  return (
    <main className="wrap fade">
      <Envelope state="sealed" track={profile?.track as Track} />
      <h1 className="center" style={{ fontSize: "clamp(36px,7vw,52px)", margin: "30px 0 10px" }}>Sealed and waiting</h1>
      <p className="lede">
        On February 14 you&apos;ll meet your {profile?.track === "partner" ? "match" : "pen pal"}, and you&apos;ll both open each
        other&apos;s packets at the same moment. Until then, it stays sealed.
      </p>
      <div className="card opens">
        <div><span className="small">Packets open</span><b>February 14</b></div>
        <div><span className="small">Countdown</span><b><Countdown to={event.reveal_at} /></b></div>
      </div>
      <ShareBox count={count ?? 0} />
      <p className="small center">Tip: add this site to your home screen so it&apos;s easy to find on the 14th.</p>
      <p className="center"><Link href="/account">Account and privacy</Link></p>
    </main>
  );
}
