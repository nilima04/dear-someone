# 500-student simulation

Before launch I wanted to know if Dear Someone would actually hold up on Feb 14, so I ran the whole event on a local database with 500 fake Rutgers students. They sign up, write and seal letters, get matched, open the site on reveal day, heart things, connect, block, report, try to break things, and delete their accounts.

**→ [See every test case and its result](RESULTS.md)**

## How it works

The simulation runs the real `supabase/schema.sql` and the real matching code in `matching/match.py`. There are no copies or mocks of either. The only stand-ins are in `stubs.sql`, which fakes the few Supabase pieces plain Postgres doesn't have: the `auth.users` table, `auth.uid()` and the `authenticated` and `anon` roles.

The important part is that every action is done **as that student**. The script sets the logged-in user, switches to the same database role the website uses, and then runs the action. That means row-level security, the column permissions and checks like `seal_packet()` all apply exactly as they do on the live site. When a student tries to read a stranger's letter, the database itself stops them, not the test.

| Step | File | What happens |
|---|---|---|
| 1 | `01_signup.py` | Builds 500 students from `matching/fake_people.py`. 8 hide contact info in their letter, 22 never finish. |
| 2 | `02_before_reveal.sql` | Signup and pre–Feb 14 checks: Rutgers-only emails, contact-info filter, nobody can peek |
| 3 | `03_match.py` | Matching night: reads sealed packets, runs `run_matching()`, writes the matches |
| 4 | `04_reveal.sql` | Moves the clock past Feb 14 and opens the site as every single student |
| 5 | `05_verify.py` | Checks what each person saw against the real matches |
| 6 | `06_after_reveal.sql` | Hearts, "keep talking", blocks, reports, 7 kinds of attacks, account deletion |
| | `report.py` | Turns the results into `RESULTS.md` |

## Run it yourself

You need Postgres 14 or newer and the Python packages in `matching/requirements.txt`.

```bash
cd simulation
./run.sh          # 500 students
./run.sh 2000     # or any number
```

It creates (and later overwrites) a local database called `ds_test`. It never touches the real Supabase project. If psql needs extra flags, pass them in with `PSQL`, for example `PSQL="psql -U postgres" ./run.sh`.

## What it doesn't cover

- **Fake data is too balanced.** It's evenly split between friend and partner tracks, which is why everyone got matched. Real signups will be lopsided, and an earlier lopsided test left 112 of 500 people without a match.
- **The outside services aren't tested.** That includes real email delivery, the photo upload route, the Turnstile bot check and Supabase's rate limits. Those get tested in a dry run on the live site with friends.

## A bug in the tests, not the site

The first version of the "add yourself to someone else's match" attack reported a failure. It turned out the attacker couldn't even see the other match's ID, so the insert quietly added zero rows and the test counted that as a success for the attacker. The fixed test hands the attacker the real match ID, as if they'd guessed it, and the database blocks all 40 attempts.
