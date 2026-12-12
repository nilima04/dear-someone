"""Step 1: write the SQL that signs up fake Rutgers students and seals their packets AS EACH USER,
so every row-level security rule and seal_packet() check applies the way it does in production.

    python3 01_signup.py [N]     -> $OUT/signup.sql and $OUT/people.json
"""
import json
import os
import random
import sys
import uuid

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "matching"))
from fake_people import make_people  # noqa: E402

OUT = os.environ.get("OUT", "/tmp/ds-sim")
os.makedirs(OUT, exist_ok=True)
N = int(sys.argv[1]) if len(sys.argv) > 1 else 500
rnd = random.Random(42)
people = make_people(N, seed=42)

FIRST = ["Aisha", "Ben", "Chloe", "Dev", "Emma", "Farhan", "Grace", "Hana", "Isaac", "Jade", "Kai", "Leila",
         "Maya", "Nikhil", "Olivia", "Priya", "Quinn", "Rafi", "Sara", "Theo", "Uma", "Victor", "Wen", "Yusuf", "Zoe"]
PROMPTS = ["The song I’ve had on repeat", "My comfort food", "A hill I will die on",
           "Something I could talk about for hours", "My go-to karaoke song", "A place I want to go someday",
           "My hidden talent", "The last thing that made me laugh out loud", "My favorite study spot on campus",
           "The best thing that happened this week"]
ANSWERS = ["Probably something by SZA", "My mom's dal and rice", "Pineapple belongs on pizza",
           "Old Bollywood movies", "Don't Stop Believin'", "Kyoto in the fall", "I can solve a Rubik's cube",
           "My roommate tripping over nothing", "Alexander Library, third floor", "Finished my last exam"]
CONTACT_TRICKS = ["text me at 732-555-0199", "follow me @ana.thrifts", "my insta is ana_lol",
                  "email me ana@gmail.com", "find me at www.ana.page", "add me on snapchat", "(732) 555 0123 call me",
                  "dm @rutgerskid on there"]

def q(s):
    return "'" + s.replace("'", "''") + "'"

rows = []
for i, p in enumerate(people):
    uid = str(uuid.UUID(int=rnd.getrandbits(128), version=4))
    p["uid"] = uid
    p["first"] = rnd.choice(FIRST)
    p["email"] = f"nr{i:03d}@" + ("scarletmail.rutgers.edu" if i % 3 else "rutgers.edu")
    letter = p["text"] + " I'm writing this at 2am in the library, so forgive the rambling. " * rnd.randint(1, 3)
    p["role"] = "seal"
    if i < 8:          # tries to sneak contact info in: seal must be refused
        letter += " " + CONTACT_TRICKS[i]
        p["role"] = "contact"
    elif i < 30:       # starts a packet but never seals it
        p["role"] = "draft"
    prompts = [{"prompt": pr, "answer": rnd.choice(ANSWERS)} for pr in rnd.sample(PROMPTS, 3)]
    p["letter"], p["prompts"], p["n_photos"] = letter, prompts, rnd.choice([0, 1, 2, 3, 3, 3])
    rows.append(p)

out = []
# answer key for the checks (kept in its own table; the app never reads it)
out.append("create table sim_people (uid uuid primary key, role text, n_photos int);")
out.append("insert into sim_people values " + ",".join(f"({q(p['uid'])},{q(p['role'])},{p['n_photos']})" for p in rows) + ";")
out.append("-- auth signups (what Supabase Auth does on first sign-in)")
out.append("insert into auth.users (id, email) values " + ",".join(f"({q(p['uid'])},{q(p['email'])})" for p in rows) + ";")
for p in rows:
    gender = q(p["gender"]) if p["gender"] else "null"
    into = ("array[" + ",".join(q(x) for x in p["interested_in"]) + "]::text[]") if p["interested_in"] else "null"
    seal = "" if p["role"] == "draft" else (
        "  begin perform seal_packet(); exception when others then null; end;\n")
    out.append(f"""do $sim$ begin
  perform set_config('request.jwt.sub', {q(p['uid'])}, true);
  set local role authenticated;
  insert into profiles (id, first_name, track, gender, interested_in, quiz)
    values ({q(p['uid'])}, {q(p['first'])}, {q(p['track'])}, {gender}, {into}, {q(json.dumps(p['quiz']))}::jsonb);
  insert into packets (user_id, letter, sign_off, prompts)
    values ({q(p['uid'])}, {q(p['letter'])}, {q(p['first'])}, {q(json.dumps(p['prompts']))}::jsonb);
{seal}end $sim$;""")
# photos are written by the server (service role) after scrubbing, so as postgres
ph = [f"({q(p['uid'])},{s},{q(p['uid'] + '/' + str(s) + '.webp')})" for p in rows for s in range(p["n_photos"])]
out.append("insert into photos (user_id, slot, path) values " + ",".join(ph) + ";")

open(os.path.join(OUT, "signup.sql"), "w").write("\n".join(out))
json.dump([{k: p[k] for k in ("uid", "track", "gender", "interested_in", "role", "first", "n_photos")} for p in rows],
          open(os.path.join(OUT, "people.json"), "w"))
n_contact = sum(p["role"] == "contact" for p in rows)
n_draft = sum(p["role"] == "draft" for p in rows)
print(f"INFO|signup|{len(rows)} students sign up: {n_contact} try to hide contact info in their letter, "
      f"{n_draft} never seal, {len(rows) - n_contact - n_draft} seal normally; {len(ph)} photos uploaded")
# numbers the later SQL checks compare against
open(os.path.join(OUT, "expect.env"), "w").write(f"EXPECT_SEALED={len(rows) - n_contact - n_draft}\nEXPECT_REFUSED={n_contact}\n")
