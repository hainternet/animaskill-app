-- Animaskill POC schema.
-- All reads and writes go through the Cloudflare API with the service role key,
-- so row level security is on with no policies: the browser can't touch tables directly.

create extension if not exists "pgcrypto";

create table brands (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  initial text not null default 'A',           -- letter shown in the brand tile
  color text not null default '#16193E',        -- tile background
  accent text not null default '#F57F20',       -- tile letter colour
  skill_md text not null default '',            -- the brand motion skill, as markdown
  voice_id text,                                -- ElevenLabs voice for this brand
  plan_videos int not null default 4,           -- videos included per month
  included_rounds int not null default 2,       -- free change rounds per stage, per video
  credits int not null default 0,               -- extra change rounds the customer can buy
  created_at timestamptz not null default now()
);

create table members (
  email text primary key,                       -- matched against the Supabase Auth email
  role text not null check (role in ('admin','customer')),
  brand_id uuid references brands(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table videos (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands(id) on delete cascade,
  title text not null,
  format text not null default '1080x1920',
  stage text not null default 'script' check (stage in ('script','voiceover','frames','animation','done')),
  rounds jsonb not null default '{"script":0,"voiceover":0,"frames":0}',
  created_at timestamptz not null default now()
);

-- Everything that appears in a video's chat: customer messages, AI outputs, system notes.
-- AI outputs start as 'pending' and only reach the customer once an admin publishes them.
create table items (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references videos(id) on delete cascade,
  kind text not null check (kind in ('message','script','voiceover','frames','delivery','system')),
  stage text not null,
  author text not null default 'ai' check (author in ('ai','customer','admin','system')),
  status text not null default 'published' check (status in ('pending','published','approved','superseded')),
  payload jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index items_video on items(video_id, created_at);
create index items_pending on items(status) where status = 'pending';
create index videos_brand on videos(brand_id, created_at);

alter table brands enable row level security;
alter table members enable row level security;
alter table videos enable row level security;
alter table items enable row level security;

-- Voiceover takes are stored here; the API hands out public URLs.
insert into storage.buckets (id, name, public) values ('audio', 'audio', true)
on conflict (id) do nothing;
