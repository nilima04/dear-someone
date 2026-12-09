import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** Supabase client that acts as the signed-in user. Row-level security applies. */
export async function supabaseServer() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Called from a Server Component: the middleware refreshes the session instead.
          }
        },
      },
    }
  );
}

export async function getUser() {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

export type EventInfo = { seal_deadline: string; reveal_at: string };

export async function getEvent(): Promise<EventInfo> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from("event").select("seal_deadline, reveal_at").single();
  if (error || !data) throw new Error("Event settings missing. Did you run supabase/schema.sql?");
  return data;
}
