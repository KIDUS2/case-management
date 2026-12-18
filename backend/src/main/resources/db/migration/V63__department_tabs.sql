-- Tabs a whole department may open, one by one: Text many people and Messages sent (public notices already have notice_work).
alter table department add column bulk_work boolean not null default false;
alter table department add column log_work boolean not null default false;
