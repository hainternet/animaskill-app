-- A brand's name in Hebrew (shown in the Hebrew interface) and the example shown on its new-video page.
alter table brands add column if not exists name_he text;
alter table brands add column if not exists example_brief text;
