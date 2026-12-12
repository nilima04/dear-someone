-- Step 4: reveal day. Move the clock past Feb 14, then open the site as EVERY student and save
-- what each one saw, so 05_verify.py can check it.  Run with: psql -v out=/tmp/ds-sim -f 04_reveal.sql
\set QUIET on
update event set seal_deadline = now() - interval '2 days', reveal_at = now() - interval '1 minute';

create table sim_seen (uid uuid primary key, result jsonb, own_rows int);
do $$ declare u uuid; r jsonb; n int; begin
  for u in select id from profiles loop
    perform set_config('request.jwt.sub', u::text, true);
    set local role authenticated;
    r := get_my_match();
    select count(*) into n from packets;
    reset role;
    insert into sim_seen values (u, r, n);
  end loop;
end $$;
\pset tuples_only on
\pset format unaligned
\set seen_file :out '/seen.json'
\set members_file :out '/members.json'
\o :seen_file
select json_agg(json_build_object('uid', uid, 'result', result, 'own_rows', own_rows)) from sim_seen;
\o :members_file
select json_agg(json_build_object('uid', user_id, 'match_id', match_id, 'kind', m.kind))
  from match_members mm join matches m on m.id = mm.match_id;
\o
