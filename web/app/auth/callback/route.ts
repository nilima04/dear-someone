import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

// Where the "Sign in" link in the email lands. It finishes the login, then sends people on.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const supabase = await supabaseServer();

  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as "email" | "magiclink" | "signup" })).error;
  }
  return NextResponse.redirect(new URL(ok ? "/start" : "/login?error=link", request.url));
}
