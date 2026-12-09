import Link from "next/link";
import { redirect } from "next/navigation";
import DeleteAccount from "@/components/DeleteAccount";
import { getUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Account() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const { data: packet } = await supabase.from("packets").select("status").eq("user_id", user.id).maybeSingle();

  return (
    <main className="wrap fade">
      <p className="kicker">Account</p>
      <h1 className="step-title">Your account</h1>
      <div className="card">
        <p style={{ margin: 0 }}>Signed in as <b style={{ overflowWrap: "anywhere" }}>{user.email}</b></p>
        <p className="small" style={{ marginBottom: 0 }}>
          Packet: {packet?.status === "sealed" ? "sealed" : packet ? "draft" : "not started"} ·{" "}
          <Link href="/start">Go to my packet</Link>
        </p>
      </div>
      <div className="card">
        <h3>What we keep, and for how long</h3>
        <p style={{ margin: 0 }}>
          Your email, quiz answers, letter, prompts and photos are kept only until 30 days after February 14, then deleted.
          Your quiz answers are never shown to anyone. Read the full <Link href="/privacy">privacy page</Link>.
        </p>
      </div>
      <DeleteAccount />
    </main>
  );
}
