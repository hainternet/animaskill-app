-- The brand's website: product photos, names and prices are pulled from it.
alter table brands add column if not exists site_url text;
