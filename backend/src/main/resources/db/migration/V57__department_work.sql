-- Extra work a whole department does in the app (set by the administrator on the Departments page)
alter table department add column hr_work boolean not null default false;
alter table department add column notice_work boolean not null default false;
