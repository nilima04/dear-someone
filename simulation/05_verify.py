"""Step 5: check what every student saw on reveal day (from 04_reveal.sql) against the matches."""
import json
import os
OUT = os.environ.get("OUT", "/tmp/ds-sim")
from collections import defaultdict
res = {r["uid"]: r for r in json.load(open(os.path.join(OUT, "seen.json")))}
mem = json.load(open(os.path.join(OUT, "members.json")))
ppl = {p["uid"]: p for p in json.load(open(os.path.join(OUT, "people.json")))}
groups = defaultdict(list); kind = {}; my_match = {}
for m in mem:
    groups[m["match_id"]].append(m["uid"]); kind[m["match_id"]] = m["kind"]; my_match[m["uid"]] = m["match_id"]

fails = defaultdict(list)
FORBIDDEN = {"quiz", "gender", "interested_in", "track", "agreed_at"}
def attracted(a, b):
    return a["gender"] and b["gender"] and b["gender"] in (a["interested_in"] or []) and a["gender"] in (b["interested_in"] or [])

for uid, r in res.items():
    out = r["result"]; p = ppl[uid]
    if r["own_rows"] != 1: fails["sees more than own packet"].append(uid)
    if uid not in my_match:
        if out != {"matched": False}: fails["unmatched user got a match"].append(uid)
        continue
    if p["role"] != "seal": fails["draft got matched"].append(uid)
    mid = my_match[uid]
    expected = sorted(x for x in groups[mid] if x != uid)
    seen = sorted(x["id"] for x in out["people"])
    if seen != expected: fails["sees wrong people"].append(uid)
    if out["kind"] != kind[mid]: fails["wrong kind"].append(uid)
    for x in out["people"]:
        if FORBIDDEN & set(x): fails["private field leaked"].append(uid)
        if x["email"] is not None: fails["email shown without consent"].append(uid)
        if any(not ph["path"].startswith(x["id"] + "/") for ph in x["photos"]): fails["photo path wrong"].append(uid)
        if len(x["photos"]) != ppl[x["id"]]["n_photos"]: fails["photo count wrong"].append(uid)

for mid, us in groups.items():
    tracks = [ppl[u]["track"] for u in us]
    if kind[mid] == "partner":
        if len(us) != 2 or not attracted(ppl[us[0]], ppl[us[1]]): fails["partner match not mutual"].append(mid)
        if "friend" in tracks: fails["friend-seeker in partner match"].append(mid)
    else:
        if "partner" in tracks: fails["partner-seeker in friend match"].append(mid)

drafts = [u for u, p in ppl.items() if p["role"] != "seal"]
n = len(res)
def check(ok, name, detail):
    print(f"CHECK|reveal day|{'PASS' if ok else 'FAIL'}|{name}|{detail}")
def bad(*keys):
    return sum(len(fails.get(k, [])) for k in keys)
matched = len(my_match)
check(bad("sees wrong people", "wrong kind") == 0, "Everyone sees exactly their match, and it's mutual",
      f"opened the site as all {n} students; {matched} matched, {bad('sees wrong people', 'wrong kind')} saw the wrong people")
check(all(res[u]["result"] == {"matched": False} for u in drafts) and bad("draft got matched", "unmatched user got a match") == 0,
      "People who never sealed get 'no match'", f"{len(drafts)} unsealed students checked")
check(bad("sees more than own packet") == 0, "Still can't browse other packets after reveal", f"{bad('sees more than own packet')} could")
check(bad("private field leaked") == 0, "Quiz answers, gender and track stay private",
      f"{bad('private field leaked')} leaks across {matched} reveals")
check(bad("email shown without consent") == 0, "Emails hidden until both people tap 'keep talking'",
      f"{bad('email shown without consent')} emails shown early")
check(bad("photo path wrong", "photo count wrong") == 0, "Photos belong to the right person, none missing",
      f"{bad('photo path wrong', 'photo count wrong')} problems")
check(bad("partner match not mutual") == 0, "Partner matches are mutually attracted", f"{bad('partner match not mutual')} one-sided")
check(bad("friend-seeker in partner match", "partner-seeker in friend match") == 0, "Friend-only students never land in a partner match",
      f"{bad('friend-seeker in partner match', 'partner-seeker in friend match')} mix-ups")
