-- A department may register cases on its own (set by the administrator; off until switched on)
alter table department add column can_register boolean not null default false;
