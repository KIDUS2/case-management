-- How many people a department can see per half-day. Empty means no limit. Going over only warns the administrator.
alter table department add column morning_spots   int;
alter table department add column afternoon_spots int;
