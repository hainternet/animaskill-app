-- Rendering: each brand's design tokens, logo and music, and the render job on each video.
alter table brands add column if not exists tokens jsonb;          -- colours and font for the renderer
alter table brands add column if not exists logo_url text;
alter table brands add column if not exists music_url text;
alter table brands add column if not exists music_volume real not null default 0.14;
alter table videos add column if not exists render jsonb;          -- { id, status, progress, url, error }

insert into storage.buckets (id, name, public) values ('assets', 'assets', true)
on conflict (id) do nothing;
