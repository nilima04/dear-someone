import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/server";

/** Deletes the signed-in person's photos and account. Everything else is removed by cascade. */
export async function DELETE() {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const admin = supabaseAdmin();
  const { data: files } = await admin.storage.from("photos").list(user.id);
  if (files?.length) await admin.storage.from("photos").remove(files.map((f) => `${user.id}/${f.name}`));
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return NextResponse.json({ error: "Couldn't delete your account. Try again." }, { status: 500 });
  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
