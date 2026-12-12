-- Step 6: after the reveal. Hearts, "keep talking", blocks, reports, attacks and account deletes,
-- all done AS the student (row-level security on), except the delete, which the server does.
\set QUIET on
\pset tuples_only on
\pset format unaligned

create function pg_temp.check(ok boolean, name text, detail text) returns void language plpgsql as $$
begin raise notice 'CHECK|after reveal|%|%|%', case when ok then 'PASS' else 'FAIL' end, name, detail; end $$;

create table sim_pairs as   -- each matched pair, numbered
  select a.user_id a, b.user_id b, row_number() over (order by a.match_id, a.user_id) pn
  from match_members a join match_members b on a.match_id = b.match_id and a.user_id < b.user_id;
create table sim_strangers as   -- two people in DIFFERENT matches
  select a.user_id a, b.user_id b, b.match_id b_match   -- b_match: what an attacker would have to guess
  from match_members a join match_members b on a.match_id <> b.match_id
  order by md5(a.user_id::text || b.user_id::text) limit 40;

-- Hearts and "keep talking": 25 pairs both tap it, 25 pairs only one person does
do $$ declare r record; ok int := 0; hearts_ok int := 0; m jsonb; begin
  for r in select * from sim_pairs where pn <= 50 loop
    perform set_config('request.jwt.sub', r.a::text, true); set local role authenticated;
    insert into hearts (from_user, to_user, target) values (r.a, r.b, 'letter'), (r.a, r.b, 'photo:0');
    insert into connects (from_user, to_user) values (r.a, r.b);
    reset role;
    if r.pn <= 25 then
      perform set_config('request.jwt.sub', r.b::text, true); set local role authenticated;
      insert into connects (from_user, to_user) values (r.b, r.a);
      reset role;
    end if;
  end loop;
  for r in select * from sim_pairs where pn <= 50 loop
    perform set_config('request.jwt.sub', r.a::text, true); set local role authenticated;
    m := get_my_match(); reset role;
    if (r.pn <= 25) = ((m->'people'->0->>'email') is not null) then ok := ok + 1; end if;
    if jsonb_array_length(m->'people'->0->'my_hearts') = 2 then hearts_ok := hearts_ok + 1; end if;
  end loop;
  perform pg_temp.check(hearts_ok = 50, 'Hearts on your match''s letter and photos save', hearts_ok || ' of 50 students');
  perform pg_temp.check(ok = 50, 'Emails appear only when BOTH people tap "keep talking"',
    ok || ' of 50 pairs right (25 mutual: email shown; 25 one-sided: still hidden)');
end $$;

-- Attacks: 40 students each try 7 things against someone who isn't their match
create temp table tally (attack text primary key, blocked int default 0);
insert into tally (attack) values ('heart'), ('connect'), ('report'), ('read'), ('edit_other'), ('edit_sealed'), ('fake_match');
grant all on tally to authenticated;
do $$ declare r record; n int;
begin
  for r in select * from sim_strangers loop
    perform set_config('request.jwt.sub', r.a::text, true); set local role authenticated;
    begin insert into hearts (from_user, to_user, target) values (r.a, r.b, 'letter');
    exception when others then update tally set blocked = blocked + 1 where attack = 'heart'; end;
    begin insert into connects (from_user, to_user) values (r.a, r.b);
    exception when others then update tally set blocked = blocked + 1 where attack = 'connect'; end;
    begin insert into reports (reporter, reported, reason) values (r.a, r.b, 'x');
    exception when others then update tally set blocked = blocked + 1 where attack = 'report'; end;
    select count(*) into n from packets where user_id = r.b;
    if n = 0 then update tally set blocked = blocked + 1 where attack = 'read'; end if;
    begin update packets set letter = 'hacked' where user_id = r.b; get diagnostics n = row_count;
      if n = 0 then update tally set blocked = blocked + 1 where attack = 'edit_other'; end if;
    exception when others then update tally set blocked = blocked + 1 where attack = 'edit_other'; end;
    begin update packets set letter = 'changed my mind after sealing' where user_id = r.a; get diagnostics n = row_count;
      if n = 0 then update tally set blocked = blocked + 1 where attack = 'edit_sealed'; end if;
    exception when others then update tally set blocked = blocked + 1 where attack = 'edit_sealed'; end;
    -- switch your own membership over to their match (using the real match id, as if guessed)
    begin update match_members set match_id = r.b_match where user_id = r.a; get diagnostics n = row_count;
      if n = 0 then update tally set blocked = blocked + 1 where attack = 'fake_match'; end if;
    exception when others then update tally set blocked = blocked + 1 where attack = 'fake_match'; end;
    reset role;
  end loop;
end $$;
select format('CHECK|after reveal|%s|%s|%s of 40 attempts blocked', case when blocked = 40 then 'PASS' else 'FAIL' end,
  case attack when 'heart' then 'Can''t heart someone who isn''t your match'
              when 'connect' then 'Can''t "keep talking" with a stranger to get their email'
              when 'report' then 'Can''t report someone you weren''t matched with'
              when 'read' then 'Can''t read a stranger''s letter'
              when 'edit_other' then 'Can''t edit someone else''s letter'
              when 'edit_sealed' then 'Can''t edit your own letter after sealing'
              when 'fake_match' then 'Can''t move yourself into someone else''s match' end, blocked)
  from tally order by attack;

do $$ declare n int; m jsonb; begin
  set local role anon;
  select (select count(*) from packets) + (select count(*) from profiles) + (select count(*) from matches)
       + (select count(*) from hearts) + (select count(*) from connects) into n;
  begin m := get_my_match(); exception when others then m := null; end;
  reset role;
  perform pg_temp.check(n = 0 and (m is null or m = '{"matched": false}'::jsonb), 'Logged-out visitors still see nothing',
    n || ' rows visible');
end $$;

-- Blocking: 10 students block (and report) their match; it disappears for both of them
do $$ declare r record; ok int := 0; m jsonb; begin
  for r in select * from sim_pairs where pn between 51 and 60 loop
    perform set_config('request.jwt.sub', r.a::text, true); set local role authenticated;
    insert into blocks (blocker, blocked) values (r.a, r.b);
    insert into reports (reporter, reported, reason) values (r.a, r.b, 'made me uncomfortable');
    m := get_my_match(); reset role;
    if jsonb_array_length(m->'people') = 0 then ok := ok + 1; end if;
    perform set_config('request.jwt.sub', r.b::text, true); set local role authenticated;
    m := get_my_match(); reset role;
    if jsonb_array_length(m->'people') = 0 then ok := ok + 1; end if;
  end loop;
  perform pg_temp.check(ok = 20, 'Blocking hides the match from both people', ok || ' of 20 sides hidden');
  perform pg_temp.check((select count(*) from reports) = 10, 'Reports reach the admin queue',
    (select count(*) from reports) || ' of 10 reports queued');
end $$;

-- Deleting an account (what /api/account does with the server key) leaves nothing behind
create temp table gone as select a from sim_pairs where pn between 61 and 80;
delete from auth.users where id in (select a from gone);
select format('CHECK|after reveal|%s|Deleting an account erases everything|20 accounts deleted, %s rows left behind',
  case when n = 0 then 'PASS' else 'FAIL' end, n) from (select
  (select count(*) from profiles where id in (select a from gone)) + (select count(*) from packets where user_id in (select a from gone))
  + (select count(*) from photos where user_id in (select a from gone)) + (select count(*) from match_members where user_id in (select a from gone))
  + (select count(*) from hearts where from_user in (select a from gone) or to_user in (select a from gone))
  + (select count(*) from connects where from_user in (select a from gone) or to_user in (select a from gone)) as n) t;
