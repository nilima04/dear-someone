import type { Track } from "@/lib/content";

export const HEART = "M50 88C20 66 4 48 4 30 4 16 15 6 28 6c10 0 18 6 22 14C54 12 62 6 72 6c13 0 24 10 24 24 0 18-16 36-46 58z";
export const STAR = "M50 6l13 27 30 4-22 20 6 30-27-15-27 15 6-30L7 37l30-4z";

export function shapeFor(track?: Track | null) {
  return track === "friend" ? { d: STAR, vb: "0 0 100 100" } : { d: HEART, vb: "0 0 100 94" };
}

/** state: any of "peek", "in", "open", "rise", "sealed" (space separated) */
export default function Envelope({ state = "", track }: { state?: string; track?: Track | null }) {
  const s = shapeFor(track);
  return (
    <div className={`env ${state}`} aria-hidden="true">
      <div className="back" />
      <div className="paper">
        <svg viewBox={s.vb}>
          <path d={s.d} fill="#fffaf6" stroke="#e7a3b2" strokeWidth="2" />
          <path d="M34 34h32M30 44h40M34 54h32" stroke="#f1cdd4" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
      <div className="front" />
      <div className="flap" />
      <div className="seal" />
    </div>
  );
}
