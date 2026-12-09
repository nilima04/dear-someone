// Deletes ALL accounts, packets and photos. Run this 30 days after February 14 to keep the privacy promise.
//   node scripts/purge.mjs          → shows how many accounts would be deleted
//   node scripts/purge.mjs --yes    → actually deletes everything
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your environment (e.g. from .env.local).
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.");
  process.exit(1);
}
const admin = createClient(url, key, { auth: { persistSession: false } });

const users = [];
for (let page = 1; ; page++) {
  const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw error;
  users.push(...data.users);
  if (data.users.length < 1000) break;
}
console.log(`${users.length} accounts found.`);
if (!process.argv.includes("--yes")) {
  console.log("Dry run. Add --yes to delete them all.");
  process.exit(0);
}

let done = 0;
for (const u of users) {
  const { data: files } = await admin.storage.from("photos").list(u.id);
  if (files?.length) await admin.storage.from("photos").remove(files.map((f) => `${u.id}/${f.name}`));
  const { error } = await admin.auth.admin.deleteUser(u.id); // cascades to profile, packet, matches, hearts…
  if (error) console.error(`Couldn't delete ${u.id}: ${error.message}`);
  else done++;
}
console.log(`Deleted ${done} of ${users.length} accounts and their photos.`);
