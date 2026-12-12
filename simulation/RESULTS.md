# Simulation results

Last run December 11, 2026. **32 of 32 checks passed.**

Every action below was done as the student themselves, with the same database security rules the live site uses. See [README.md](README.md) for how it works and how to run it.

- **Signup:** 500 students sign up: 8 try to hide contact info in their letter, 22 never seal, 470 seal normally; 1002 photos uploaded
- **Matching:** 470 sealed packets became 235 matches (149 friend pairs, 86 partner pairs); 0 left unmatched. Scores ranged 0.54 to 0.99, median 0.87

## Signup

| | Check | Result |
|---|---|---|
| ✅ | Non-Rutgers emails can't sign up | 5 of 5 refused (gmail, a fake rutgers.edu.evil.com, princeton, rutgers.org, rutgers.edu@yahoo) |
| ✅ | Letters with contact info can't be sealed | 8 of 8 refused (phone numbers, @handles, emails, links, "add me on snapchat") |
| ✅ | Normal packets seal | 470 of 470 sealed |
| ✅ | Unfinished packets stay drafts | 22 of 22 still drafts |
| ✅ | Homepage "letters sealed" counter is right | shows 470 |
| ✅ | Can't seal by editing the status directly | 20 of 20 attempts blocked |

## Before reveal

| | Check | Result |
|---|---|---|
| ✅ | Students see only their own packet | 50 students checked, 0 saw anything else |
| ✅ | Logged-out visitors see nothing | 0 rows visible |

## Matching

| | Check | Result |
|---|---|---|
| ✅ | Matching finishes quickly | 3.3 seconds for 470 people |
| ✅ | Nobody is matched twice | 0 duplicates |
| ✅ | No match below the 0.40 minimum score | 0 below |

## Reveal day

| | Check | Result |
|---|---|---|
| ✅ | Everyone sees exactly their match, and it's mutual | opened the site as all 500 students; 470 matched, 0 saw the wrong people |
| ✅ | People who never sealed get 'no match' | 30 unsealed students checked |
| ✅ | Still can't browse other packets after reveal | 0 could |
| ✅ | Quiz answers, gender and track stay private | 0 leaks across 470 reveals |
| ✅ | Emails hidden until both people tap 'keep talking' | 0 emails shown early |
| ✅ | Photos belong to the right person, none missing | 0 problems |
| ✅ | Partner matches are mutually attracted | 0 one-sided |
| ✅ | Friend-only students never land in a partner match | 0 mix-ups |

## After reveal

| | Check | Result |
|---|---|---|
| ✅ | Hearts on your match's letter and photos save | 50 of 50 students |
| ✅ | Emails appear only when BOTH people tap "keep talking" | 50 of 50 pairs right (25 mutual: email shown; 25 one-sided: still hidden) |
| ✅ | Can't "keep talking" with a stranger to get their email | 40 of 40 attempts blocked |
| ✅ | Can't edit someone else's letter | 40 of 40 attempts blocked |
| ✅ | Can't edit your own letter after sealing | 40 of 40 attempts blocked |
| ✅ | Can't move yourself into someone else's match | 40 of 40 attempts blocked |
| ✅ | Can't heart someone who isn't your match | 40 of 40 attempts blocked |
| ✅ | Can't read a stranger's letter | 40 of 40 attempts blocked |
| ✅ | Can't report someone you weren't matched with | 40 of 40 attempts blocked |
| ✅ | Logged-out visitors still see nothing | 0 rows visible |
| ✅ | Blocking hides the match from both people | 20 of 20 sides hidden |
| ✅ | Reports reach the admin queue | 10 of 10 reports queued |
| ✅ | Deleting an account erases everything | 20 accounts deleted, 0 rows left behind |
