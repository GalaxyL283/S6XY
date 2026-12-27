-- SEXYSIX private social club — Supabase setup
-- Run this in Supabase SQL Editor after creating a project.
-- IMPORTANT: disable public sign-ups in Authentication settings and create exactly six accounts manually.

create extension if not exists pgcrypto;

create table if not exists public.member_allowlist (
  email text primary key,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.is_sexysix_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.member_allowlist a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      and a.active = true
  );
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null,
  side text not null check (side in ('boys','girls')),
  bio varchar(167) not null default '',
  avatar_path text,
  avatar_colour text default '#4b3450',
  active_seconds bigint not null default 0 check (active_seconds >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '',
  photo_path text,
  created_at timestamptz not null default now(),
  constraint posts_need_content check (length(trim(body)) > 0 or photo_path is not null)
);

create table if not exists public.likes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(post_id,user_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body varchar(400) not null,
  created_at timestamptz not null default now()
);

create table if not exists public.reposts (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(post_id,user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid references public.profiles(id) on delete cascade,
  is_group boolean not null default false,
  body text,
  gif_url text,
  created_at timestamptz not null default now(),
  constraint messages_valid_destination check (
    (is_group = true and recipient_id is null) or
    (is_group = false and recipient_id is not null and recipient_id <> sender_id)
  ),
  constraint messages_have_content check (
    (body is not null and length(trim(body)) > 0) or gif_url is not null
  )
);

create table if not exists public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  uploaded_by uuid not null references public.profiles(id) on delete cascade,
  photo_path text not null,
  caption varchar(100) not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.wall_rounds (
  id uuid primary key default gen_random_uuid(),
  selected_member_id uuid not null references public.profiles(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
create unique index if not exists one_active_sexysix_wall_round
  on public.wall_rounds (is_active) where is_active = true;

create table if not exists public.wall_submissions (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.wall_rounds(id) on delete cascade,
  uploader_id uuid not null references public.profiles(id) on delete cascade,
  photo_path text not null,
  caption varchar(140) not null default '',
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists posts_created_at_idx on public.posts(created_at desc);
create index if not exists messages_created_at_idx on public.messages(created_at desc);
create index if not exists wall_submissions_round_idx on public.wall_submissions(round_id, created_at desc);

-- RLS: only authenticated users whose email is on the six-person allowlist can access app data.
alter table public.member_allowlist enable row level security;
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;
alter table public.comments enable row level security;
alter table public.reposts enable row level security;
alter table public.messages enable row level security;
alter table public.gallery_photos enable row level security;
alter table public.wall_rounds enable row level security;
alter table public.wall_submissions enable row level security;

-- The allowlist is managed only from SQL Editor / service role; users cannot add themselves.
drop policy if exists "member can read own allowlist row" on public.member_allowlist;
create policy "member can read own allowlist row" on public.member_allowlist
for select to authenticated using (lower(email) = lower(coalesce(auth.jwt() ->> 'email','')));

-- Profiles
drop policy if exists "six members can view profiles" on public.profiles;
create policy "six members can view profiles" on public.profiles
for select to authenticated using (public.is_sexysix_member());
drop policy if exists "member can create own profile" on public.profiles;
create policy "member can create own profile" on public.profiles
for insert to authenticated with check (id = auth.uid() and public.is_sexysix_member());
drop policy if exists "member can update own profile" on public.profiles;
create policy "member can update own profile" on public.profiles
for update to authenticated using (id = auth.uid() and public.is_sexysix_member())
with check (id = auth.uid() and public.is_sexysix_member());

-- Posts
drop policy if exists "members can read posts" on public.posts;
create policy "members can read posts" on public.posts for select to authenticated using (public.is_sexysix_member());
drop policy if exists "members can create own posts" on public.posts;
create policy "members can create own posts" on public.posts for insert to authenticated with check (author_id = auth.uid() and public.is_sexysix_member());
drop policy if exists "authors can update own posts" on public.posts;
create policy "authors can update own posts" on public.posts for update to authenticated using (author_id = auth.uid() and public.is_sexysix_member()) with check (author_id = auth.uid() and public.is_sexysix_member());
drop policy if exists "authors can delete own posts" on public.posts;
create policy "authors can delete own posts" on public.posts for delete to authenticated using (author_id = auth.uid() and public.is_sexysix_member());

-- Likes / comments / reposts
drop policy if exists "members can read likes" on public.likes;
create policy "members can read likes" on public.likes for select to authenticated using (public.is_sexysix_member());
drop policy if exists "members can like as themselves" on public.likes;
create policy "members can like as themselves" on public.likes for insert to authenticated with check (user_id = auth.uid() and public.is_sexysix_member());
drop policy if exists "members can remove own likes" on public.likes;
create policy "members can remove own likes" on public.likes for delete to authenticated using (user_id = auth.uid() and public.is_sexysix_member());

drop policy if exists "members can read comments" on public.comments;
create policy "members can read comments" on public.comments for select to authenticated using (public.is_sexysix_member());
drop policy if exists "members can comment as themselves" on public.comments;
create policy "members can comment as themselves" on public.comments for insert to authenticated with check (user_id = auth.uid() and public.is_sexysix_member());
drop policy if exists "authors can delete own comments" on public.comments;
create policy "authors can delete own comments" on public.comments for delete to authenticated using (user_id = auth.uid() and public.is_sexysix_member());

drop policy if exists "members can read reposts" on public.reposts;
create policy "members can read reposts" on public.reposts for select to authenticated using (public.is_sexysix_member());
drop policy if exists "members can repost as themselves" on public.reposts;
create policy "members can repost as themselves" on public.reposts for insert to authenticated with check (user_id = auth.uid() and public.is_sexysix_member());
drop policy if exists "members can remove own reposts" on public.reposts;
create policy "members can remove own reposts" on public.reposts for delete to authenticated using (user_id = auth.uid() and public.is_sexysix_member());

-- Messages: group messages are visible to all six; DMs only to their two participants.
drop policy if exists "members can read their messages" on public.messages;
create policy "members can read their messages" on public.messages for select to authenticated
using (public.is_sexysix_member() and (is_group = true or sender_id = auth.uid() or recipient_id = auth.uid()));
drop policy if exists "members can send messages" on public.messages;
create policy "members can send messages" on public.messages for insert to authenticated
with check (sender_id = auth.uid() and public.is_sexysix_member() and (is_group = true or exists (select 1 from public.profiles p where p.id = recipient_id)));
drop policy if exists "senders can delete own messages" on public.messages;
create policy "senders can delete own messages" on public.messages for delete to authenticated
using (sender_id = auth.uid() and public.is_sexysix_member());

-- Shared photo archive
drop policy if exists "members can read gallery" on public.gallery_photos;
create policy "members can read gallery" on public.gallery_photos for select to authenticated using (public.is_sexysix_member());
drop policy if exists "members can upload gallery photos" on public.gallery_photos;
create policy "members can upload gallery photos" on public.gallery_photos for insert to authenticated with check (uploaded_by = auth.uid() and public.is_sexysix_member());
drop policy if exists "uploaders can remove gallery photos" on public.gallery_photos;
create policy "uploaders can remove gallery photos" on public.gallery_photos for delete to authenticated using (uploaded_by = auth.uid() and public.is_sexysix_member());

-- Wall of Shame: anyone can add a submission for the selected member; only that member can approve it.
drop policy if exists "members can read permitted wall submissions" on public.wall_submissions;
create policy "members can read permitted wall submissions" on public.wall_submissions for select to authenticated
using (public.is_sexysix_member() and (approved = true or uploader_id = auth.uid() or exists (select 1 from public.wall_rounds r where r.id = round_id and r.selected_member_id = auth.uid())));
drop policy if exists "members can submit to someone else's wall" on public.wall_submissions;
create policy "members can submit to someone else's wall" on public.wall_submissions for insert to authenticated
with check (uploader_id = auth.uid() and public.is_sexysix_member() and exists (select 1 from public.wall_rounds r where r.id = round_id and r.is_active = true and r.selected_member_id <> auth.uid()));
drop policy if exists "featured member can approve submissions" on public.wall_submissions;
create policy "featured member can approve submissions" on public.wall_submissions for update to authenticated
using (exists (select 1 from public.wall_rounds r where r.id = round_id and r.selected_member_id = auth.uid()))
with check (exists (select 1 from public.wall_rounds r where r.id = round_id and r.selected_member_id = auth.uid()));
drop policy if exists "uploader or featured member can remove submission" on public.wall_submissions;
create policy "uploader or featured member can remove submission" on public.wall_submissions for delete to authenticated
using (uploader_id = auth.uid() or exists (select 1 from public.wall_rounds r where r.id = round_id and r.selected_member_id = auth.uid()));

-- Wall rounds can be viewed by members. Any member can rotate the light-hearted spotlight.
drop policy if exists "members can read wall rounds" on public.wall_rounds;
create policy "members can read wall rounds" on public.wall_rounds for select to authenticated using (public.is_sexysix_member());
drop policy if exists "members can create wall rounds" on public.wall_rounds;
create policy "members can create wall rounds" on public.wall_rounds for insert to authenticated with check (created_by = auth.uid() and public.is_sexysix_member());
drop policy if exists "members can update wall rounds" on public.wall_rounds;
create policy "members can update wall rounds" on public.wall_rounds for update to authenticated using (public.is_sexysix_member()) with check (public.is_sexysix_member());

-- Private storage bucket for group photos, avatars, post images and Wall of Shame submissions.
insert into storage.buckets (id, name, public)
values ('sexysix-private','sexysix-private',false)
on conflict (id) do update set public=false;

drop policy if exists "six members can view private club images" on storage.objects;
create policy "six members can view private club images" on storage.objects for select to authenticated
using (bucket_id = 'sexysix-private' and public.is_sexysix_member());
drop policy if exists "members can upload to own folder" on storage.objects;
create policy "members can upload to own folder" on storage.objects for insert to authenticated
with check (bucket_id = 'sexysix-private' and public.is_sexysix_member() and (storage.foldername(name))[2] = auth.uid()::text);
drop policy if exists "members can update own uploaded images" on storage.objects;
create policy "members can update own uploaded images" on storage.objects for update to authenticated
using (bucket_id = 'sexysix-private' and owner_id = auth.uid()::text and public.is_sexysix_member())
with check (bucket_id = 'sexysix-private' and owner_id = auth.uid()::text and public.is_sexysix_member());
drop policy if exists "members can delete own uploaded images" on storage.objects;
create policy "members can delete own uploaded images" on storage.objects for delete to authenticated
using (bucket_id = 'sexysix-private' and owner_id = auth.uid()::text and public.is_sexysix_member());

-- Realtime is used for the chat. If this reports that a table is already added, ignore that one line.
-- alter publication supabase_realtime add table public.messages;
-- alter publication supabase_realtime add table public.posts;

-- After creating the six Auth users, add exactly their six email addresses here.
-- Do not add a seventh email. Replace each placeholder before running these inserts.
-- insert into public.member_allowlist(email) values
-- ('friend1@example.com'),('friend2@example.com'),('friend3@example.com'),
-- ('friend4@example.com'),('friend5@example.com'),('friend6@example.com');

-- Then create one profile per Auth user. Use the real UUID from Authentication > Users.
-- insert into public.profiles(id,username,display_name,side,bio,avatar_colour) values
-- ('AUTH-USER-UUID-1','anirudh','Anirudh','boys','', '#5a3b59'),
-- ('AUTH-USER-UUID-2','rishit','Rishit','boys','', '#384967'),
-- ('AUTH-USER-UUID-3','adhita','Adhita','boys','', '#57402f'),
-- ('AUTH-USER-UUID-4','anisha','Anisha','girls','', '#633c58'),
-- ('AUTH-USER-UUID-5','maya','Maya','girls','', '#384e4a'),
-- ('AUTH-USER-UUID-6','dhivi','Dhivi','girls','', '#51436b');
