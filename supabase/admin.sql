-- Handy queries for running the event. Paste one at a time into the Supabase SQL editor.

-- How many people are in, by track?
select p.track, pk.status, count(*)
from profiles p left join packets pk on pk.user_id = p.id
group by 1, 2 order by 1, 2;

-- Open reports (newest first)
select r.id, r.created_at, r.reason, rp.first_name as reporter, rd.first_name as reported, r.reported as reported_id
from reports r join profiles rp on rp.id = r.reporter join profiles rd on rd.id = r.reported
where not r.resolved order by r.created_at desc;

-- Read a reported packet before deciding
-- select letter, prompts from packets where user_id = 'PASTE-ID';

-- Remove a packet that breaks the rules (it disappears from their match's reveal page and from matching)
-- update packets set status = 'removed' where user_id = 'PASTE-ID';
-- update reports set resolved = true where reported = 'PASTE-ID';

-- Skim sealed packets for anything that slipped through (do this before running matching)
select user_id, sealed_at, left(letter, 200) as letter_start, prompts
from packets where status = 'sealed' order by sealed_at desc;

-- ── Testing only ──────────────────────────────────────────────
-- Make the deadline and reveal happen soon so friends can test the whole flow:
-- update event set seal_deadline = now() + interval '30 minutes', reveal_at = now() + interval '45 minutes';
-- Put the real dates back (Feb 12 11:59 PM ET deadline, Feb 14 12:00 AM ET reveal):
-- update event set seal_deadline = '2027-02-13 04:59:00+00', reveal_at = '2027-02-14 05:00:00+00';
-- Clear matches to rerun the matching script:
-- delete from matches;
