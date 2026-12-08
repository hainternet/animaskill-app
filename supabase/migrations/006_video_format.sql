-- The video size is now chosen per video ("9:16", "4:5", "1:1", "16:9").
alter table videos alter column format set default '9:16';
update videos set format = '9:16' where format = '1080x1920';
