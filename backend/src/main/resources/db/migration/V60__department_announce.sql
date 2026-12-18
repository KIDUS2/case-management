-- Staff of this department read the Announcements page (set by the administrator)
alter table department add column announce_work boolean not null default false;
