import { NextResponse } from "next/server";
import sharp from "sharp";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
const MAX_BYTES = 4 * 1024 * 1024;

/** Checks the person is signed in, has a profile, and their packet is still an open draft. */
async function canEdit() {
  const { supabase, user } = await getUser();
  if (!user) return { error: "Please sign in again.", status: 401 as const };
  const [{ data: profile }, { data: packet }, { data: open }] = await Promise.all([
    supabase.from("profiles").select("id").eq("id", user.id).maybeSingle(),
    supabase.from("packets").select("status").eq("user_id", user.id).maybeSingle(),
    supabase.rpc("before_deadline"),
  ]);
  if (!profile) return { error: "Finish the quiz first.", status: 400 as const };
  if (packet && packet.status !== "draft") return { error: "Your packet is sealed.", status: 403 as const };
  if (!open) return { error: "Sealing is closed.", status: 403 as const };
  return { user };
}

function slotFrom(v: unknown) {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 2 ? n : null;
}

export async function POST(req: Request) {
  const check = await canEdit();
  if (!("user" in check) || !check.user) return NextResponse.json({ error: check.error }, { status: check.status });
  const uid = check.user.id;

  const form = await req.formData();
  const slot = slotFrom(form.get("slot"));
  const file = form.get("file");
  if (slot === null || !(file instanceof Blob)) return NextResponse.json({ error: "Bad upload." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "That photo is too big." }, { status: 413 });

  // Re-encode on the server: fixes rotation, resizes, and removes ALL metadata (including GPS location).
  let out: Buffer;
  try {
    out = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 1080, height: 1350, fit: "cover", position: "attention" })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    return NextResponse.json({ error: "We couldn't read that photo. Try a JPG or PNG." }, { status: 400 });
  }

  const admin = supabaseAdmin();
  const path = `${uid}/${slot}.webp`;
  const up = await admin.storage.from("photos").upload(path, out, { contentType: "image/webp", upsert: true });
  if (up.error) return NextResponse.json({ error: "Upload failed. Try again." }, { status: 500 });
  const row = await admin.from("photos").upsert({ user_id: uid, slot, path });
  if (row.error) return NextResponse.json({ error: "Upload failed. Try again." }, { status: 500 });

  const { data } = await admin.storage.from("photos").createSignedUrl(path, 3600);
  return NextResponse.json({ url: data?.signedUrl });
}

export async function DELETE(req: Request) {
  const check = await canEdit();
  if (!("user" in check) || !check.user) return NextResponse.json({ error: check.error }, { status: check.status });
  const slot = slotFrom(new URL(req.url).searchParams.get("slot"));
  if (slot === null) return NextResponse.json({ error: "Bad request." }, { status: 400 });

  const admin = supabaseAdmin();
  const path = `${check.user.id}/${slot}.webp`;
  await admin.storage.from("photos").remove([path]);
  await admin.from("photos").delete().eq("user_id", check.user.id).eq("slot", slot);
  return NextResponse.json({ ok: true });
}
