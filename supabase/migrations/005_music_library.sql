-- Each brand keeps a music library; each video picks its own track at the animation step.
alter table brands add column if not exists music jsonb not null default '[]';
update brands set music = jsonb_build_array(jsonb_build_object('id', 'default', 'name', 'Music', 'url', music_url))
  where music_url is not null and music = '[]';
