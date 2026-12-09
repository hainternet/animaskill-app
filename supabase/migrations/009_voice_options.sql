-- Up to 3 voices a brand's customers can choose from (the default voice_id is always the first), and the pick per video.
alter table brands add column if not exists voice_options jsonb not null default '[]'::jsonb;
alter table videos add column if not exists voice_id text;
