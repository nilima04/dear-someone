# Dear Someone 💌

**A one-time letter exchange for Rutgers students.** You write a letter to someone you haven't met yet, add a few photos and prompt answers, and seal it. On February 14, everyone opens their match's packet at the same moment.

**Live:** [dear-someone-green.vercel.app](https://dear-someone-green.vercel.app)

---

## Why I built it

Dating and friendship apps start with photos and swiping. I wanted to flip that: write first, see later. Dear Someone works like a pen pal program with a personality quiz behind it. You can sign up to find a friend, a partner, or either, and there's one big reveal day instead of an endless feed.

Because it's a one-time event, nobody signs up to an empty app. Every new letter makes the pool bigger for everyone, and the homepage shows a live count of how many have been sealed.

## How it works

1. **Sign in** with a Rutgers email, using a one-time code (no passwords).
2. **Pick a track** (friend, partner or either) and take a short quiz: the BFI-10 Big Five personality inventory, values questions, and track-specific questions like attachment style or friendship style.
3. **Write your packet:** a handwritten-style letter, three photos and three prompt answers, laid out like a dating-app profile.
4. **Seal it.** The envelope closes, a wax seal stamps on, and it can't be edited after that.
5. **February 14:** packets open. You can heart parts of your match's packet, and if you both tap "keep talking," you see each other's email.

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, CSS |
| Backend | Supabase: Postgres, Auth (email one-time code), Storage |
| Security | Postgres row-level security, security-definer functions, column-level grants |
| Matching | Python, NetworkX (maximum weight matching), scikit-learn (TF-IDF) |
| Images | sharp (server-side re-encoding) |
| Hosting | Vercel, installable as a phone app (PWA) |

## Engineering decisions I'm proud of

**The database enforces the rules, not the website.** Every rule lives in Postgres, so nobody can get around one by editing the page in their browser:
- A trigger blocks any email that isn't from Rutgers, at signup.
- Row-level security means you can only read your own packet. Before February 14, *nobody* can read anyone else's, and after it you can only read your match's, through a single function (`get_my_match`).
- Users can't set a packet's status themselves (column-level grants). Sealing goes through `seal_packet()`, which re-checks length, the deadline and contact info on the server.
- You can only heart, report or "keep talking" with someone who's actually your match.

All of this is tested. I ran the full event with 500 fake students, doing every action as the student themselves so the database's own security rules apply: signups, sealing, matching, reveal day, connecting, blocking and seven kinds of attacks. **32 of 32 checks pass. [See the test cases →](simulation/RESULTS.md)**

**Privacy by default.**
- Photos are re-encoded on the server, which strips hidden metadata like GPS location. They're stored privately and shown through links that expire after an hour.
- Quiz answers are never shown to anyone, including your match.
- Rutgers emails are revealed only when *both* people tap "keep talking."
- Everything is deleted 30 days after the event (`scripts/purge.mjs`).

**Matching pairs everyone at once.** A naive "give each person their best option" approach gives the first people great matches and the last people leftovers. Instead, the matching script works in three layers:
1. **Rules:** compatible tracks, mutual interest for partners, and dealbreakers like kids.
2. **Score:** a weighted mix of values, lifestyle, personality, and shared interests from the letters (TF-IDF similarity, computed locally so no letter text leaves the server).
3. **Pairing:** a maximum weight matching over the whole graph using the blossom algorithm, since the "either" track means the graph isn't split cleanly into two sides. Leftover friend-seekers join a pair as a trio, and anyone without a strong match gets an honest "no match this time" instead of a bad pairing.

A fake-data generator lets you stress-test it: `python match.py --fake 500`.

## Project structure

```
web/          Next.js app (pages, API routes, components)
supabase/     schema.sql (tables, security rules, functions) + admin.sql
matching/     match.py (algorithm) + fake_people.py (test data)
simulation/   500-student end-to-end test of the whole event (./run.sh)
docs/         SETUP.md: full setup and launch guide
```

## Running it yourself

See **[docs/SETUP.md](docs/SETUP.md)** for the full guide. The short version:

```bash
# 1. Create a Supabase project and run supabase/schema.sql in its SQL editor
# 2. Then:
cd web
cp .env.example .env.local   # add your Supabase URL and keys
npm install
npm run dev
```

## What's next

- Custom domain and transactional email before the February 14, 2027 launch
- A short post-event survey to tune the matching weights with real data
- Expanding to other campuses with the same playbook

---

Built by [Nilima Rahman](https://linkedin.com/in/connectwnilima), Rutgers '27 (Information Technology & Informatics and Data Science), with help from Claude.
