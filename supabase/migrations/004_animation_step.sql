-- The animation becomes its own approval step, with its own change rounds.
alter table items drop constraint if exists items_kind_check;
alter table items add constraint items_kind_check
  check (kind in ('message','script','voiceover','frames','animation','delivery','system'));
