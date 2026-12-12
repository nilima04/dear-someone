"""Step 3: matching night. Reads sealed packets from the database (the same query as match.py's
load_from_db), runs the real run_matching(), and writes the matches back in one transaction."""
import json
import os
import shlex
import subprocess
import sys
import time
import uuid

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "matching"))
from match import run_matching  # noqa: E402

PSQL = shlex.split(os.environ.get("PSQL", "psql")) + ["-qtA", "-v", "ON_ERROR_STOP=1", "-d", os.environ.get("DB", "ds_test")]


def psql(sql):
    r = subprocess.run(PSQL, input=sql, capture_output=True, text=True)
    if r.returncode:
        sys.exit(r.stderr)
    return r.stdout


raw = psql("""select coalesce(json_agg(t), '[]') from (
  select p.id::text as id, p.track, p.gender, p.interested_in, p.quiz, pk.letter, pk.prompts
    from profiles p join packets pk on pk.user_id = p.id where pk.status = 'sealed') t;""")
people = []
for r in json.loads(raw):
    answers = " ".join((x.get("answer") or "") for x in (r["prompts"] or []))
    people.append({"id": r["id"], "track": r["track"], "gender": r["gender"], "interested_in": r["interested_in"] or [],
                   "quiz": r["quiz"] or {}, "text": f"{r['letter']} {answers}"})

t0 = time.time()
matches, unmatched = run_matching(people)
secs = time.time() - t0

sql = ["begin;"]
for m in matches:
    mid = str(uuid.uuid4())
    sql.append(f"insert into matches (id, kind, score) values ('{mid}', '{m['kind']}', {round(m['score'], 3)});")
    sql += [f"insert into match_members (user_id, match_id) values ('{people[i]['id']}', '{mid}');" for i in m["members"]]
sql.append("commit;")
psql("\n".join(sql))

kinds = {}
for m in matches:
    k = f"{m['kind']} {'trio' if len(m['members']) == 3 else 'pair'}"
    kinds[k] = kinds.get(k, 0) + 1
scores = sorted(m["score"] for m in matches)
in_matches = sum(len(m["members"]) for m in matches)
print(f"INFO|matching|{len(people)} sealed packets became {len(matches)} matches "
      f"({', '.join(f'{v} {k}s' for k, v in sorted(kinds.items()))}); {len(unmatched)} left unmatched. "
      f"Scores ranged {scores[0]:.2f} to {scores[-1]:.2f}, median {scores[len(scores) // 2]:.2f}")
print(f"CHECK|matching|{'PASS' if secs < 60 else 'FAIL'}|Matching finishes quickly|{secs:.1f} seconds for {len(people)} people")
dupes = in_matches - len({people[i]['id'] for m in matches for i in m["members"]})
print(f"CHECK|matching|{'PASS' if dupes == 0 else 'FAIL'}|Nobody is matched twice|{dupes} duplicates")
low = [m for m in matches if m["score"] < 0.40]
print(f"CHECK|matching|{'PASS' if not low else 'FAIL'}|No match below the 0.40 minimum score|{len(low)} below")
