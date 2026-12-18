-- The head of a unit (the HR office, or one department) can manage the staff accounts of that unit.
alter table app_user add column unit_head boolean not null default false;
