-- Dear Someone: database schema and security rules
-- Run this once in the Supabase SQL editor (Dashboard → SQL → New query → paste → Run).
--
-- The big idea: the DATABASE enforces the rules, not the website.
--   * Only Rutgers emails can create accounts.
--   * You can only ever read your own packet.
--   * Your packet can't be changed once it's sealed, or after the deadline.
--   * Nobody can read anyone else's packet until reveal time, and then only their match's,
--     through get_my_match().
--   * Quiz answers are never shown to anyone else.

create extension if not exists pgcrypto;

-- ─────────────────────────────────────────────────────────────
-- Event settings (one row). Change the dates here, nowhere else.
-- Times are UTC. 2027-02-13 04:59 UTC = Feb 12, 11:59 PM Eastern.
--                2027-02-14 05:00 UTC = Feb 14, 12:00 AM Eastern.
-- ─────────────────────────────────────────────────────────────
create table public.event (
  id boolean primary key default true check (id),
  seal_deadline timestamptz not null,
  reveal_at timestamptz not null,
  allowed_domains text[] not null default array['rutgers.edu', 'scarletmail.rutgers.edu'],
  check (reveal_at > seal_deadline)
);
insert into public.event (seal_deadline, reveal_at)
values ('2027-02-13 04:59:00+00', '2027-02-14 05:00:00+00');

create or replace function public.is_revealed() returns boolean
language sql stable security definer set search_path = public as
$$ select now() >= reveal_at from event $$;

create or replace function public.before_deadline() returns boolean
language sql stable security definer set search_path = public as
$$ select now() < seal_deadline from event $$;

-- ─────────────────────────────────────────────────────────────
-- Rutgers-only signups: blocks any other email at the database level.
-- ─────────────────────────────────────────────────────────────
create or replace function public.enforce_email_domain() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email is null or not exists (
    select 1 from event, unnest(allowed_domains) d
    where lower(split_part(new.email, '@', 2)) = d
  ) then
    raise exception 'Only Rutgers email addresses can sign up';
  end if;
  return new;
end $$;

create trigger enforce_email_domain
before insert or update of email on auth.users
for each row execute function public.enforce_email_domain();

-- ─────────────────────────────────────────────────────────────
-- Tables
-- ─────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text check (char_length(first_name) between 1 and 24),
  track text not null check (track in ('friend', 'partner', 'either')),
  gender text check (gender in ('woman', 'man', 'nonbinary')),
  interested_in text[] check (interested_in <@ array['woman', 'man', 'nonbinary']),
  quiz jsonb not null default '{}'::jsonb,   -- private: used only by the matching script
  agreed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check (track = 'friend' or (gender is not null and cardinality(interested_in) > 0))
);

create table public.packets (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  letter text not null default '' check (char_length(letter) <= 5000),
  sign_off text check (char_length(sign_off) <= 24),
  prompts jsonb not null default '[]'::jsonb
    check (jsonb_typeof(prompts) = 'array' and jsonb_array_length(prompts) <= 3),
  status text not null default 'draft' check (status in ('draft', 'sealed', 'removed')),
  sealed_at timestamptz,
  updated_at timestamptz not null default now()
);

-- Photo files live in the private "photos" storage bucket; this table points to them.
create table public.photos (
  user_id uuid not null references public.profiles(id) on delete cascade,
  slot smallint not null check (slot between 0 and 2),
  path text not null,
  primary key (user_id, slot)
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('friend', 'partner')),
  score real,
  created_at timestamptz not null default now()
);

-- user_id is the primary key, so each person can be in at most one match.
create table public.match_members (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade
);

create table public.hearts (
  from_user uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  to_user uuid not null references public.profiles(id) on delete cascade,
  target text not null check (target ~ '^(letter|photo:[0-2]|prompt:[0-2])$'),
  created_at timestamptz not null default now(),
  primary key (from_user, to_user, target)
);

-- "Keep talking": when both people tap it, they see each other's Rutgers email.
create table public.connects (
  from_user uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  to_user uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_user, to_user)
);

create table public.reports (
  id bigserial primary key,
  reporter uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  reported uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 500),
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.blocks (
  blocker uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  blocked uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked)
);

-- ─────────────────────────────────────────────────────────────
-- Row-level security: turn it on everywhere, then allow only what's needed.
-- Tables with RLS on and no policy for a role are completely closed to that role.
-- ─────────────────────────────────────────────────────────────
alter table public.event enable row level security;
alter table public.profiles enable row level security;
alter table public.packets enable row level security;
alter table public.photos enable row level security;
alter table public.matches enable row level security;
alter table public.match_members enable row level security;
alter table public.hearts enable row level security;
alter table public.connects enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;

create policy "event dates are public" on public.event for select to anon, authenticated using (true);

-- Profiles: only your own, and only editable before the deadline.
create policy "read own profile" on public.profiles for select to authenticated
  using (id = auth.uid());
create policy "create own profile" on public.profiles for insert to authenticated
  with check (id = auth.uid() and public.before_deadline());
create policy "edit own profile before deadline" on public.profiles for update to authenticated
  using (id = auth.uid() and public.before_deadline()
         and not exists (select 1 from public.packets p where p.user_id = auth.uid() and p.status <> 'draft'))
  with check (id = auth.uid());

-- Packets: read your own; write only while it's a draft and before the deadline.
create policy "read own packet" on public.packets for select to authenticated
  using (user_id = auth.uid());
create policy "create own packet" on public.packets for insert to authenticated
  with check (user_id = auth.uid() and status = 'draft' and public.before_deadline());
create policy "edit own draft" on public.packets for update to authenticated
  using (user_id = auth.uid() and status = 'draft' and public.before_deadline())
  with check (user_id = auth.uid() and status = 'draft');
-- Column-level limits: users can never set status or sealed_at directly. Sealing goes through seal_packet().
revoke insert, update on public.packets from anon, authenticated;
grant insert (user_id, letter, sign_off, prompts, updated_at) on public.packets to authenticated;
grant update (letter, sign_off, prompts, updated_at) on public.packets to authenticated;

-- Photos: read your own rows. Writes happen only on the server (it strips location data first).
create policy "read own photos" on public.photos for select to authenticated
  using (user_id = auth.uid());

-- Hearts, reports, blocks
create or replace function public.same_match(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select other <> auth.uid() and exists (
    select 1 from match_members a join match_members b on a.match_id = b.match_id
    where a.user_id = auth.uid() and b.user_id = other)
$$;

create policy "see hearts you sent or got" on public.hearts for select to authenticated
  using (from_user = auth.uid() or to_user = auth.uid());
create policy "heart your match after reveal" on public.hearts for insert to authenticated
  with check (from_user = auth.uid() and public.is_revealed() and public.same_match(to_user));
create policy "take back a heart" on public.hearts for delete to authenticated
  using (from_user = auth.uid());

create policy "see connects you sent or got" on public.connects for select to authenticated
  using (from_user = auth.uid() or to_user = auth.uid());
create policy "connect with your match after reveal" on public.connects for insert to authenticated
  with check (from_user = auth.uid() and public.is_revealed() and public.same_match(to_user));

create policy "report your match" on public.reports for insert to authenticated
  with check (reporter = auth.uid() and public.same_match(reported));

create policy "see your blocks" on public.blocks for select to authenticated
  using (blocker = auth.uid());
create policy "block someone" on public.blocks for insert to authenticated
  with check (blocker = auth.uid() and blocked <> auth.uid());

-- ─────────────────────────────────────────────────────────────
-- Functions the website calls
-- ─────────────────────────────────────────────────────────────

-- Public letter counter for the landing page.
create or replace function public.sealed_count() returns integer
language sql stable security definer set search_path = public as
$$ select count(*)::int from packets where status = 'sealed' $$;

-- Seal your packet. Checks run here so nobody can skip them by editing the website.
create or replace function public.seal_packet() returns text
language plpgsql security definer set search_path = public as $$
declare
  p packets;
  contact constant text :=
    '[[:alnum:]._%+-]+@[[:alnum:].-]+\.[[:alpha:]]{2,}'      -- email
    || '|([0-9][ ().-]*){10,}'                                -- phone number
    || '|https?://|www\.'                                     -- links
    || '|(^|[[:space:]"])@[[:alnum:]_.]{3,}'                  -- @handles
    || '|\m(insta|instagram|snap|snapchat|whatsapp|telegram|discord)\M';
begin
  if not before_deadline() then raise exception 'Sealing is closed'; end if;
  select * into p from packets where user_id = auth.uid() for update;
  if not found then raise exception 'No packet found'; end if;
  if p.status <> 'draft' then raise exception 'This packet is already sealed'; end if;
  if char_length(trim(p.letter)) < 40 then raise exception 'Your letter needs at least 40 characters'; end if;
  if exists (select 1 from jsonb_array_elements(p.prompts) e
             where char_length(coalesce(e->>'answer', '')) > 140
                or char_length(coalesce(e->>'prompt', '')) > 80) then
    raise exception 'A prompt answer is too long';
  end if;
  if (p.letter || ' ' || coalesce(p.sign_off, '') || ' ' || p.prompts::text) ~* contact then
    raise exception 'Take out contact info or social handles before sealing';
  end if;
  update packets set status = 'sealed', sealed_at = now() where user_id = auth.uid();
  return 'sealed';
end $$;

-- Your match's packet(s). Returns null before reveal. Never includes quiz answers,
-- and never includes an email unless both people chose to keep talking.
create or replace function public.get_my_match() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  mid uuid;
  mkind text;
  people jsonb;
begin
  if not is_revealed() then return null; end if;
  select match_id into mid from match_members where user_id = auth.uid();
  if mid is null then return jsonb_build_object('matched', false); end if;
  select kind into mkind from matches where id = mid;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', pr.id,
           'first_name', pr.first_name,
           'letter', pk.letter,
           'sign_off', pk.sign_off,
           'prompts', pk.prompts,
           'photos', (select coalesce(jsonb_agg(jsonb_build_object('slot', ph.slot, 'path', ph.path) order by ph.slot), '[]'::jsonb)
                      from photos ph where ph.user_id = pr.id),
           'my_hearts', (select coalesce(jsonb_agg(h.target), '[]'::jsonb) from hearts h
                          where h.from_user = auth.uid() and h.to_user = pr.id),
           'their_hearts', (select coalesce(jsonb_agg(h.target), '[]'::jsonb) from hearts h
                             where h.from_user = pr.id and h.to_user = auth.uid()),
           'i_connect', exists (select 1 from connects c where c.from_user = auth.uid() and c.to_user = pr.id),
           -- their email appears ONLY when both people chose to keep talking
           'email', case when exists (select 1 from connects c where c.from_user = auth.uid() and c.to_user = pr.id)
                          and exists (select 1 from connects c where c.from_user = pr.id and c.to_user = auth.uid())
                         then (select u.email from auth.users u where u.id = pr.id) end
         )), '[]'::jsonb)
    into people
    from match_members mm
    join profiles pr on pr.id = mm.user_id
    join packets pk on pk.user_id = pr.id
   where mm.match_id = mid
     and mm.user_id <> auth.uid()
     and pk.status = 'sealed'
     and not exists (select 1 from blocks b
                      where (b.blocker = auth.uid() and b.blocked = pr.id)
                         or (b.blocker = pr.id and b.blocked = auth.uid()));

  return jsonb_build_object('matched', true, 'kind', mkind, 'people', people);
end $$;

-- Lock down who can call what.
revoke execute on function public.seal_packet(), public.get_my_match(), public.same_match(uuid) from public, anon;
grant execute on function public.seal_packet(), public.get_my_match(), public.same_match(uuid) to authenticated;
grant execute on function public.sealed_count(), public.is_revealed(), public.before_deadline() to anon, authenticated;

-- ─────────────────────────────────────────────────────────────
-- Private photo storage
-- Files are saved by the server as photos/<user id>/<slot>.webp
-- ─────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 3145728, array['image/webp'])
on conflict (id) do nothing;

create policy "read own photo files" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
-- No insert/update/delete policies: only the server (service role) writes photos.
-- Matches see each other's photos through short-lived signed links the server creates after reveal.
