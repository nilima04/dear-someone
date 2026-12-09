"""
Dear Someone matching script.

Run it once, after the sealing deadline and before reveal:

    # dry run with fake people (no database needed)
    python match.py --fake 500

    # real run: reads sealed packets from Supabase and writes the matches
    python match.py --db "$DATABASE_URL"            # preview only, writes nothing
    python match.py --db "$DATABASE_URL" --write    # saves the matches

How it works
  1. Rules decide which pairs are allowed (tracks, mutual interest, dealbreakers).
  2. Every allowed pair gets a score from 0 to 1.
  3. A maximum weight matching pairs everyone at once, so nobody is left with leftovers.
  4. People left unmatched on the friend side can join an existing friend pair as a trio.

Everything runs on your own machine. No letters or answers are sent to any outside service.
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from collections import defaultdict
from itertools import combinations

import networkx as nx
from sklearn.feature_extraction.text import TfidfVectorizer

# ── Tunable settings ───────────────────────────────────────────
WEIGHTS = {"values": 0.35, "lifestyle": 0.25, "personality": 0.15, "interests": 0.25}
MIN_SCORE = 0.40          # pairs below this are never matched
TOP_K = 40                # keep each person's 40 best options (keeps the math fast)
TRIO_MIN_SCORE = 0.45     # a leftover joins a friend pair only if they fit both people this well

# Answer options, in order, so "how far apart" means something.
PACE = ["Slow and cozy", "Balanced", "Always on the go"]
FAITH = ["Not important", "Somewhat", "Very important"]
ENERGY = ["Stay in with one or two people", "Have a small group dinner", "Go out for a big night"]
OFTEN = ["Every couple of weeks", "About once a week", "A few times a week"]

# BFI-10: (question key, trait, reverse-scored?)
BFI = [("b0", "E", True), ("b1", "A", False), ("b2", "C", True), ("b3", "N", True), ("b4", "O", True),
       ("b5", "E", False), ("b6", "A", True), ("b7", "C", False), ("b8", "N", False), ("b9", "O", False)]


# ── Turning answers into numbers ───────────────────────────────
def ordinal_sim(a, b, scale):
    """1.0 if the same answer, 0.0 if opposite ends, None if either is missing."""
    if a not in scale or b not in scale:
        return None
    return 1 - abs(scale.index(a) - scale.index(b)) / (len(scale) - 1)


def same_sim(a, b, partial=0.3):
    if not a or not b:
        return None
    return 1.0 if a == b else partial


def mean(xs, default=0.5):
    xs = [x for x in xs if x is not None]
    return sum(xs) / len(xs) if xs else default


def traits(quiz):
    t = defaultdict(list)
    for key, trait, rev in BFI:
        v = quiz.get(key)
        if isinstance(v, (int, float)):
            t[trait].append(6 - v if rev else v)
    return {k: sum(v) / len(v) for k, v in t.items()}


def attachment(quiz):
    """Returns 'secure', 'anxious', 'avoidant' or None."""
    try:
        anx = (quiz["anx1"] + quiz["anx2"]) / 2
        avo = (quiz["avo1"] + 6 - quiz["avo2"]) / 2
    except (KeyError, TypeError):
        return None
    if anx < 3 and avo < 3:
        return "secure"
    return "anxious" if anx >= avo else "avoidant"


# ── Layer 1: who is allowed to match ───────────────────────────
def attracted(a, b):
    return bool(a.get("gender")) and bool(b.get("gender")) \
        and b["gender"] in (a.get("interested_in") or []) \
        and a["gender"] in (b.get("interested_in") or [])


def match_kind(a, b):
    """'partner', 'friend', or None if they can't be matched."""
    ta, tb = a["track"], b["track"]
    if {ta, tb} == {"friend", "partner"}:
        return None
    if ta == "friend" or tb == "friend":
        return "friend"                       # friend+friend or friend+either
    mutual = attracted(a, b)
    if ta == "partner" or tb == "partner":   # partner+partner or partner+either
        kind = "partner" if mutual else None
    else:                                    # either+either
        kind = "partner" if mutual else "friend"
    if kind == "partner":
        kids = {a["quiz"].get("kids"), b["quiz"].get("kids")}
        if {"Yes", "No"} <= kids:            # dealbreaker
            return None
    return kind


# ── Layer 2: how good is the pair ──────────────────────────────
def pair_score(a, b, kind, interest_sim):
    qa, qb = a["quiz"], b["quiz"]
    parts = {}

    vals = [ordinal_sim(qa.get("pace"), qb.get("pace"), PACE), same_sim(qa.get("focus"), qb.get("focus"))]
    if kind == "partner":
        vals.append(ordinal_sim(qa.get("faith"), qb.get("faith"), FAITH))
    parts["values"] = mean(vals)

    ta, tb = a["traits"], b["traits"]
    def tsim(k):
        return 1 - abs(ta[k] - tb[k]) / 4 if k in ta and k in tb else None

    life = [ordinal_sim(qa.get("energy"), qb.get("energy"), ENERGY),
            same_sim(qa.get("hang"), qb.get("hang"), partial=0.4),
            ordinal_sim(qa.get("often"), qb.get("often"), OFTEN)]
    if all(x is None for x in life):          # partner track didn't answer these
        life = [tsim("E"), ordinal_sim(qa.get("pace"), qb.get("pace"), PACE)]
    parts["lifestyle"] = mean(life)

    # Similarity matters most for openness and extraversion (what you like to do together).
    pw = {"O": 0.35, "E": 0.35, "C": 0.15, "A": 0.15}
    got = {k: tsim(k) for k in pw if tsim(k) is not None}
    parts["personality"] = sum(pw[k] * v for k, v in got.items()) / sum(pw[k] for k in got) if got else 0.5

    parts["interests"] = interest_sim

    score = sum(WEIGHTS[k] * v for k, v in parts.items())

    if kind == "partner":
        styles = {a["attach"], b["attach"]}
        if styles == {"anxious", "avoidant"}:
            score -= 0.15                      # the painful push-pull combo
        elif styles == {"secure"}:
            score += 0.05
    return max(0.0, min(1.0, score))


def interest_matrix(people):
    """Shared interests from letters and prompt answers, using TF-IDF similarity (runs locally)."""
    texts = [p["text"] or "" for p in people]
    if not any(t.strip() for t in texts):
        return [[0.5] * len(people) for _ in people]
    vec = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), min_df=1, sublinear_tf=True)
    X = vec.fit_transform(texts)
    sim = (X @ X.T).toarray()
    # Raw cosine scores for short texts are small; 0.3 already means "lots in common".
    return [[min(1.0, s / 0.3) for s in row] for row in sim]


# ── Layer 3: pair everyone at once ─────────────────────────────
def run_matching(people):
    for p in people:
        p["quiz"] = p.get("quiz") or {}
        p["traits"] = traits(p["quiz"])
        p["attach"] = attachment(p["quiz"])
    ix = interest_matrix(people)

    options = defaultdict(list)   # person index -> [(score, other index, kind)]
    for i, j in combinations(range(len(people)), 2):
        kind = match_kind(people[i], people[j])
        if not kind:
            continue
        s = pair_score(people[i], people[j], kind, ix[i][j])
        if s >= MIN_SCORE:
            options[i].append((s, j, kind))
            options[j].append((s, i, kind))

    G = nx.Graph()
    G.add_nodes_from(range(len(people)))
    for i, opts in options.items():
        for s, j, kind in sorted(opts, reverse=True)[:TOP_K]:
            G.add_edge(i, j, weight=s, kind=kind)

    pairs = nx.max_weight_matching(G, maxcardinality=True)
    matches = []
    matched = set()
    for i, j in pairs:
        e = G[i][j]
        matches.append({"kind": e["kind"], "members": [i, j], "score": e["weight"]})
        matched |= {i, j}

    # Leftovers on the friend side can join a friend pair as a trio.
    for i in range(len(people)):
        if i in matched or people[i]["track"] == "partner":
            continue
        best = None
        for m in matches:
            if m["kind"] != "friend" or len(m["members"]) > 2:
                continue
            a, b = m["members"]
            ka, kb = match_kind(people[i], people[a]), match_kind(people[i], people[b])
            if not (ka and kb):   # must be allowed to match both of them
                continue
            sa = pair_score(people[i], people[a], "friend", ix[i][a])
            sb = pair_score(people[i], people[b], "friend", ix[i][b])
            s = min(sa, sb)
            if s >= TRIO_MIN_SCORE and (best is None or s > best[0]):
                best = (s, m)
        if best:
            best[1]["members"].append(i)
            matched.add(i)

    unmatched = [i for i in range(len(people)) if i not in matched]
    return matches, unmatched


def summarize(people, matches, unmatched):
    by_track = defaultdict(lambda: [0, 0])
    for i, p in enumerate(people):
        by_track[p["track"]][0] += 1
        if i not in unmatched:
            by_track[p["track"]][1] += 1
    scores = sorted(m["score"] for m in matches)
    kinds = defaultdict(int)
    for m in matches:
        kinds[f'{m["kind"]} {"trio" if len(m["members"]) == 3 else "pair"}'] += 1
    print(f"\n{len(people)} sealed packets → {len(matches)} matches, {len(unmatched)} unmatched")
    for k, v in sorted(kinds.items()):
        print(f"  {k:<14}{v}")
    print("\nMatched by track:")
    for t, (n, m) in sorted(by_track.items()):
        print(f"  {t:<8}{m}/{n}  ({m / n:.0%})")
    if scores:
        q = lambda f: scores[min(len(scores) - 1, int(f * len(scores)))]
        print(f"\nPair scores: lowest {scores[0]:.2f} · median {q(.5):.2f} · highest {scores[-1]:.2f}")
    left = defaultdict(int)
    for i in unmatched:
        p = people[i]
        left[f'{p["track"]} / {p.get("gender") or "-"}'] += 1
    if left:
        print("\nWho was left unmatched (track / gender):")
        for k, v in sorted(left.items(), key=lambda x: -x[1]):
            print(f"  {k:<22}{v}")


# ── Database in / out ──────────────────────────────────────────
def load_from_db(conn):
    with conn.cursor() as cur:
        cur.execute("""
            select p.id::text, p.track, p.gender, p.interested_in, p.quiz, pk.letter, pk.prompts
              from profiles p join packets pk on pk.user_id = p.id
             where pk.status = 'sealed'
        """)
        rows = cur.fetchall()
    people = []
    for pid, track, gender, interested, quiz, letter, prompts in rows:
        answers = " ".join((x.get("answer") or "") for x in (prompts or []))
        people.append({"id": pid, "track": track, "gender": gender, "interested_in": interested or [],
                       "quiz": quiz or {}, "text": f"{letter} {answers}"})
    return people


def write_to_db(conn, people, matches):
    with conn.cursor() as cur:
        cur.execute("select count(*) from match_members")
        if cur.fetchone()[0]:
            sys.exit("Matches already exist. Delete them first (delete from matches;) if you really want to rerun.")
        for m in matches:
            cur.execute("insert into matches (kind, score) values (%s, %s) returning id", (m["kind"], round(m["score"], 3)))
            mid = cur.fetchone()[0]
            for i in m["members"]:
                cur.execute("insert into match_members (user_id, match_id) values (%s, %s)", (people[i]["id"], mid))
    conn.commit()
    print(f"\nSaved {len(matches)} matches.")


def main():
    ap = argparse.ArgumentParser(description="Dear Someone matching")
    ap.add_argument("--fake", type=int, help="test with this many fake people")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--db", help="Postgres connection string from Supabase (Settings → Database)")
    ap.add_argument("--write", action="store_true", help="actually save matches to the database")
    ap.add_argument("--show", type=int, default=3, help="print this many example matches")
    args = ap.parse_args()

    if args.fake:
        from fake_people import make_people
        people = make_people(args.fake, seed=args.seed)
        conn = None
    elif args.db:
        import psycopg  # pip install "psycopg[binary]"
        conn = psycopg.connect(args.db)
        people = load_from_db(conn)
    else:
        ap.error("use --fake N or --db URL")

    matches, unmatched = run_matching(people)
    summarize(people, matches, unmatched)

    for m in sorted(matches, key=lambda m: -m["score"])[: args.show]:
        print(f'\nExample {m["kind"]} match, score {m["score"]:.2f}:')
        for i in m["members"]:
            p = people[i]
            print(f'  · {p["track"]:<8}{(p.get("gender") or ""):<10}{p["quiz"].get("pace", ""):<18}{p["text"][:70]}')

    if conn:
        if args.write:
            write_to_db(conn, people, matches)
        else:
            print("\nPreview only. Add --write to save these matches.")


if __name__ == "__main__":
    main()
