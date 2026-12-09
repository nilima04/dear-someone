# Dear Someone

A one-time letter exchange for Rutgers students. You write a letter to someone you haven't met yet, add three photos and three prompt answers, and seal it. On February 14 everyone opens their pen pal's packet at the same moment. If you both tap "keep talking," you get each other's Rutgers email.

```
dear-someone/
├── web/            the website (Next.js), deploys to Vercel
├── supabase/       schema.sql (database + security rules), admin.sql (handy queries)
└── matching/       match.py (the matching algorithm) + a fake-data tester
```

## How it stays safe

Every rule here is enforced by the database itself, not just the website, so nobody can get around one by messing with the page.

- **Rutgers only.** A database trigger rejects any email that isn't @rutgers.edu or @scarletmail.rutgers.edu.
- **Sealed means sealed.** Before reveal, people can only read their own packet. After reveal, they can read only their match's packet, through one function (`get_my_match`). A packet can't be edited once it's sealed.
- **Contact info is checked twice.** The page warns you while you type, and the database refuses to seal a packet that has phone numbers, emails, links or @handles in it.
- **Photos are scrubbed.** The server re-saves every photo, which strips hidden data like GPS location. Photos sit in a private bucket and are shown through links that expire after an hour.
- **Quiz answers stay private.** Matching uses them, but nobody ever sees them, including your match.
- **Emails are shared only if both people agree.** Your email appears to your match only when both of you tap "keep talking."
- **Report and block.** Blocking hides both packets from each other right away.
- **Everything gets deleted.** `npm run purge` wipes every account and photo 30 days after the event.

I tested these rules against a real Postgres database: non-Rutgers signups, reading other people's packets, editing after sealing, sneaking in contact info, hearting or reporting someone who isn't your match, emails before and after both people opt in, and blocking. All of them behaved as expected.

---

## Setup (about an hour)

### 1. Create the Supabase project
1. Go to supabase.com and create a new project. Save the database password somewhere safe.
2. Open **SQL Editor → New query**, paste all of `supabase/schema.sql`, and click **Run**.
3. Under **Authentication → Sign In / Providers**, make sure **Email** is turned on.
4. Under **Authentication → URL Configuration**, set **Site URL** to `http://localhost:3000` and add `http://localhost:3000/auth/callback` under **Redirect URLs**. (When you deploy, add your real address the same way.)
   Sign-in works through the "Sign in" link in the email right away. Once custom SMTP is set up (next step), Supabase lets you edit the email templates. Add the code to the **Magic Link** and **Confirm signup** templates so people can also type it in:
   ```html
   <h2>Your Dear Someone code</h2>
   <p>Enter this code to sign in: <strong>{{ .Token }}</strong></p>
   <p>Or <a href="{{ .ConfirmationURL }}">tap here to sign in</a>.</p>
   ```
5. **Set up your own email sending before launch.** Supabase's built-in email has a very low hourly limit that's only meant for testing. Hundreds of people signing up in one evening will hit it. Under **Authentication → Emails → SMTP Settings**, connect a service like Resend or Postmark. Both have free tiers.
6. **Optional, but recommended for launch: bot protection.** Create a free Cloudflare Turnstile widget. Put the *secret key* in **Authentication → Attack Protection → CAPTCHA** and the *site key* in `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.

### 2. Run it on your laptop
```bash
cd web
cp .env.example .env.local      # then fill in the values from Supabase → Project Settings → API
npm install
npm run dev                     # open http://localhost:3000
```
`SUPABASE_SERVICE_ROLE_KEY` is a master key. Keep it only in `.env.local` and in Vercel's settings. Never commit it to GitHub, and never put it in a variable whose name starts with `NEXT_PUBLIC_`.

### 3. Put it online with Vercel
1. Push the project to a GitHub repo. `.gitignore` already keeps your `.env.local` out.
2. On vercel.com, click **Add New → Project**, import the repo, and set **Root Directory** to `web`.
3. Add the same environment variables from `.env.local` under **Settings → Environment Variables**.
4. Deploy. In Supabase, go to **Authentication → URL Configuration** and set the Site URL to your Vercel link (or a custom domain).
5. On a phone, open the site and choose **Add to Home Screen**. It gets its own app icon.

### 4. Optional: automatic content check
Set `OPENAI_API_KEY` to screen each packet for harassment, hate and similar content when someone seals it. OpenAI's moderation endpoint is free. If you leave it blank, review sealed packets yourself with the queries in `supabase/admin.sql`.

---

## Timeline

The dates are set in the `event` table. They're currently a Feb 12, 11:59 PM ET sealing deadline and a Feb 14, 12:00 AM ET reveal. To change them, edit them there. The website reads them from the database.

**Testing with friends.** `admin.sql` has a line that moves the deadline and reveal to 30 and 45 minutes from now. That lets you run the whole flow (sign up, write, seal, match, reveal) in one sitting. Put the real dates back afterward.

### Matching day (Feb 13)
```bash
cd matching
pip install -r requirements.txt
python match.py --fake 500                      # practice run with fake people
python match.py --db "postgresql://..."         # preview real matches, writes nothing
python match.py --db "postgresql://..." --write # save them
```
Get the connection string from Supabase's **Connect** button, under the "Session pooler" option, and fill in your database password. Before you run the real matching, skim the sealed packets with `admin.sql` and remove any that break the rules.

How the algorithm works:
1. **Rules** decide who can be paired. Friends only match friends. Partner matches need mutual interest. A "yes" and a "no" on kids is a dealbreaker.
2. **A score** combines values, lifestyle, personality and shared interests. Shared interests come from comparing the words in letters and prompt answers, computed on your own computer.
3. **A maximum weight matching** pairs everyone at once, so the last people in line don't get leftovers.
4. **Leftover friend-seekers** join a friend pair as a trio. Anyone without a strong match gets an honest "no match this time" page instead of a bad pairing.

Tune `WEIGHTS` and `MIN_SCORE` at the top of `match.py`.

### After the event (Mar 16)
```bash
cd web
node --env-file=.env.local scripts/purge.mjs        # dry run: counts accounts
node --env-file=.env.local scripts/purge.mjs --yes  # deletes everything
```

---

## Before launch checklist
- [ ] Your own SMTP is connected (step 1.5) and the code email arrives on a Scarletmail address
- [ ] Turnstile is on
- [ ] You did a full test run with 20–30 friends using the short test dates, then put the real dates back
- [ ] There's a contact email on the privacy page (`web/app/privacy/page.tsx`)
- [ ] Someone knowledgeable has read the privacy page and rules. This isn't legal advice, and Rutgers may have resources for student projects, or you could run it through a registered student org.
- [ ] No Rutgers logos anywhere. The site already says it isn't affiliated with Rutgers.
- [ ] You've planned who checks reports on Feb 14–15, and how quickly
