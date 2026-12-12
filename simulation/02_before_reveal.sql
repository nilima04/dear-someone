-- Step 2: checks after signups and before Feb 14.
-- Each check prints one line: CHECK|phase|PASS or FAIL|what was tested|what happened
\set QUIET on
\pset tuples_only on
\pset format unaligned

create function pg_temp.check(phase text, ok boolean, name text, detail text) returns void language plpgsql as $$
begin raise notice 'CHECK|%|%|%|%', phase, case when ok then 'PASS' else 'FAIL' end, name, detail; end $$;

-- Only Rutgers emails can create an account
do $$ declare e text; refused int := 0; begin
  foreach e in array array['someone@gmail.com', 'x@rutgers.edu.evil.com', 'y@princeton.edu',
                           'z@rutgers.org', 'rutgers.edu@yahoo.com'] loop
    begin insert into auth.users (email) values (e); exception when others then refused := refused + 1; end;
  end loop;
  perform pg_temp.check('signup', refused = 5, 'Non-Rutgers emails can''t sign up',
    refused || ' of 5 refused (gmail, a fake rutgers.edu.evil.com, princeton, rutgers.org, rutgers.edu@yahoo)');
end $$;

do $$ declare n int; m int; begin
  -- Letters with phone numbers / handles / emails can't be sealed
  select count(*) into n from sim_people s join packets p on p.user_id = s.uid where s.role = 'contact' and p.status = 'sealed';
  select count(*) into m from sim_people where role = 'contact';
  perform pg_temp.check('signup', n = 0, 'Letters with contact info can''t be sealed',
    (m - n) || ' of ' || m || ' refused (phone numbers, @handles, emails, links, "add me on snapchat")');

  -- Everyone who sealed normally is sealed; people who stopped halfway stay drafts
  select count(*) into n from sim_people s join packets p on p.user_id = s.uid where s.role = 'seal' and p.status = 'sealed';
  select count(*) into m from sim_people where role = 'seal';
  perform pg_temp.check('signup', n = m, 'Normal packets seal', n || ' of ' || m || ' sealed');
  select count(*) into n from sim_people s join packets p on p.user_id = s.uid where s.role = 'draft' and p.status = 'draft';
  select count(*) into m from sim_people where role = 'draft';
  perform pg_temp.check('signup', n = m, 'Unfinished packets stay drafts', n || ' of ' || m || ' still drafts');
  select sealed_count() into n;
  perform pg_temp.check('signup', n = (select count(*) from packets where status = 'sealed'),
    'Homepage "letters sealed" counter is right', 'shows ' || n);
end $$;

-- A student can't mark their own packet sealed, or skip the contact-info check, by editing the row
do $$ declare u uuid; blocked int := 0; begin
  for u in select uid from sim_people where role in ('draft', 'contact') limit 20 loop
    perform set_config('request.jwt.sub', u::text, true);
    set local role authenticated;
    begin update packets set status = 'sealed' where user_id = u; exception when others then blocked := blocked + 1; end;
    reset role;
  end loop;
  perform pg_temp.check('signup', blocked = 20, 'Can''t seal by editing the status directly', blocked || ' of 20 attempts blocked');
end $$;

-- Before Feb 14 nobody sees anyone else
do $$ declare u uuid; n int; m jsonb; leaks int := 0; begin
  for u in select id from profiles order by id limit 50 loop
    perform set_config('request.jwt.sub', u::text, true);
    set local role authenticated;
    select count(*) into n from packets;
    m := get_my_match();
    reset role;
    if n <> 1 or m is not null then leaks := leaks + 1; end if;
  end loop;
  perform pg_temp.check('before reveal', leaks = 0, 'Students see only their own packet',
    '50 students checked, ' || leaks || ' saw anything else');
end $$;
do $$ declare n int; begin
  set local role anon;
  select (select count(*) from packets) + (select count(*) from profiles) + (select count(*) from photos) into n;
  reset role;
  perform pg_temp.check('before reveal', n = 0, 'Logged-out visitors see nothing', n || ' rows visible');
end $$;
