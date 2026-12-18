-- A department that may write and send announcements (not only read them).
alter table department add column announce_send boolean not null default false;
