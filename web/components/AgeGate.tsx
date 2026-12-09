"use client";
import Link from "next/link";
import { useState } from "react";

export default function AgeGate({ closed }: { closed: boolean }) {
  const [ok, setOk] = useState(false);
  if (closed) {
    return (
      <div className="center">
        <p className="lede">Sealing is closed for this year. Already sealed yours?</p>
        <Link className="btn" href="/login">Sign in to see your packet</Link>
      </div>
    );
  }
  return (
    <>
      <label className="agree">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
        <span>
          I&apos;m 18 or older and I agree to the <Link href="/terms">community rules</Link>: be kind, keep it
          respectful, and no contact info in letters.
        </span>
      </label>
      <div className="center">
        {ok ? (
          <Link className="btn" href="/login">Begin</Link>
        ) : (
          <button className="btn" disabled>Begin</button>
        )}
        <p className="small" style={{ marginTop: 14 }}>Already started? <Link href="/login">Sign in</Link></p>
      </div>
    </>
  );
}
