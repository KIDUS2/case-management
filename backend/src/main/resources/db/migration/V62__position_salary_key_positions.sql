-- The salary of a position (diocese-wide in the template, or for one church), so a transfer can be checked: the new place must pay at least as much.
alter table position_template add column salary numeric(12,2);
alter table church_seat add column salary numeric(12,2);
-- The four positions every church needs, when no positions were set up yet: parish administrator, secretary, inspector, accountant.
insert into position_template (position, seats, sort_no)
select v.position, 1, v.sort_no from (values ('ደብር አስተዳዳሪ', 0), ('ጸሐፊ', 1), ('ቁጥጥር', 2), ('ሂሳብ ሹም', 3)) as v(position, sort_no)
where not exists (select 1 from position_template);
