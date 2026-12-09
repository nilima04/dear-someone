import { redirect } from "next/navigation";
import ConnectButton from "@/components/ConnectButton";
import Countdown from "@/components/Countdown";
import Envelope from "@/components/Envelope";
import HeartButton from "@/components/HeartButton";
import SafetyActions from "@/components/SafetyActions";
import type { PromptAnswer } from "@/lib/content";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getEvent, getUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Person = {
  id: string;
  first_name: string | null;
  letter: string;
  sign_off: string | null;
  prompts: PromptAnswer[];
  photos: { slot: number; path: string }[];
  my_hearts: string[];
  their_hearts: string[];
  i_connect: boolean;
  email: string | null;
};
type Match = { matched: boolean; kind?: "friend" | "partner"; people?: Person[] } | null;

const LABEL: Record<string, string> = { letter: "your letter" };
const describe = (t: string) =>
  LABEL[t] ?? (t.startsWith("photo") ? `photo ${Number(t.split(":")[1]) + 1}` : `prompt ${Number(t.split(":")[1]) + 1}`);

export default async function Reveal() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const [{ data }, event] = await Promise.all([supabase.rpc("get_my_match"), getEvent()]);
  const match = data as Match;

  if (match === null) {
    return (
      <main className="wrap fade center">
        <Envelope state="sealed" />
        <h1 style={{ fontSize: "clamp(34px,7vw,48px)", margin: "30px 0 10px" }}>Not yet</h1>
        <p className="lede">Packets open February 14. <Countdown to={event.reveal_at} /> to go.</p>
      </main>
    );
  }

  if (!match.matched) {
    return (
      <main className="wrap fade center">
        <Envelope />
        <h1 style={{ fontSize: "clamp(34px,7vw,48px)", margin: "30px 0 10px" }}>No match this time</h1>
        <p className="lede">
          We couldn&apos;t find a strong match for you this year, and we didn&apos;t want to force one. Thank you for writing.
          Your letter was the brave part.
        </p>
      </main>
    );
  }

  const people = match.people ?? [];
  if (people.length === 0) {
    return (
      <main className="wrap fade center">
        <h1 style={{ fontSize: "clamp(34px,7vw,48px)", margin: "30px 0 10px" }}>Nothing to show</h1>
        <p className="lede">This packet isn&apos;t available anymore.</p>
      </main>
    );
  }

  // Short-lived links to the match's photos, created only for paths the database just returned for this user.
  const admin = supabaseAdmin();
  const paths = people.flatMap((p) => p.photos.map((ph) => ph.path));
  const { data: signed } = paths.length ? await admin.storage.from("photos").createSignedUrls(paths, 3600) : { data: [] };
  const urlFor = (path: string) => signed?.find((s) => s.path === path)?.signedUrl;

  return (
    <main className="wrap fade">
      <p className="kicker center">February 14</p>
      <h1 className="center" style={{ fontSize: "clamp(36px,7vw,52px)", margin: "6px 0 10px" }}>
        {people.length > 1 ? "Meet your pen pals" : `Meet ${people[0].first_name || "your pen pal"}`}
      </h1>
      <p className="lede">
        {match.kind === "partner" ? "Your match" : people.length > 1 ? "Your pen pals" : "Your pen pal"} is opening your packet
        right now too. Tap the heart on anything you love.
      </p>

      {people.map((p) => (
        <section key={p.id} style={{ marginBottom: 40 }}>
          {p.their_hearts.length > 0 && (
            <p className="card center" style={{ fontWeight: 600 }}>
              {p.first_name || "They"} hearted {p.their_hearts.map(describe).join(", ")} ♥
            </p>
          )}
          <div className="prof">
            <div style={{ position: "relative" }}>
              <div className="lt">{`Dear Someone,\n\n${p.letter}${p.sign_off ? `\n\n— ${p.sign_off}` : ""}`}</div>
              <HeartButton toUser={p.id} target="letter" initial={p.my_hearts.includes("letter")} />
            </div>
            {[0, 1, 2].map((k) => {
              const ph = p.photos.find((x) => x.slot === k);
              const url = ph && urlFor(ph.path);
              const pr = p.prompts[k];
              return (
                <div key={k} style={{ display: "contents" }}>
                  {url && (
                    <div className="ph has">
                      <img src={url} alt={`${p.first_name || "Their"} photo ${k + 1}`} />
                      <HeartButton toUser={p.id} target={`photo:${k}`} initial={p.my_hearts.includes(`photo:${k}`)} />
                    </div>
                  )}
                  {pr?.answer && (
                    <div className="pr">
                      <b>{pr.prompt}</b>
                      <p>{pr.answer}</p>
                      <HeartButton toUser={p.id} target={`prompt:${k}`} initial={p.my_hearts.includes(`prompt:${k}`)} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div style={{ maxWidth: 460, margin: "22px auto 0" }}>
            <ConnectButton toUser={p.id} name={p.first_name || "them"} already={p.i_connect} email={p.email} />
            <SafetyActions userId={p.id} name={p.first_name || "them"} />
          </div>
        </section>
      ))}
    </main>
  );
}
