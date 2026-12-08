-- Each brand renders with its own element pack (video/packs/<pack>): its scenes, elements, looks and transitions.
alter table brands add column if not exists pack text not null default 'orens';
