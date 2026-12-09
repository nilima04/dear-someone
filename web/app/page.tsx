import AgeGate from "@/components/AgeGate";
import Envelope from "@/components/Envelope";
import { formatEastern } from "@/lib/content";
import { getEvent, supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Home() {
  const supabase = await supabaseServer();
  const [{ data: count }, event] = await Promise.all([supabase.rpc("sealed_count"), getEvent()]);
  const closed = Date.now() >= new Date(event.seal_deadline).getTime();

  return (
    <main className="wrap fade">
      <Envelope state="peek" />
      <h1 className="center" style={{ fontSize: "clamp(44px,10vw,64px)", margin: "36px 0 10px" }}>Dear Someone</h1>
      <p className="tally">
        <b>{(count ?? 0).toLocaleString()}</b>letters sealed at Rutgers
      </p>
      <p className="lede">
        A one-time letter exchange. Write to someone you haven&apos;t met yet and build a little profile to go with it.
        Everything stays sealed until February 14, when you and your pen pal open each other&apos;s at the same moment.
      </p>
      <AgeGate closed={closed} />
      {!closed && (
        <p className="small center" style={{ marginTop: 18 }}>
          Seal yours by {formatEastern(event.seal_deadline)} (Eastern). Rutgers email required.
        </p>
      )}
    </main>
  );
}
