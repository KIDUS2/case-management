-- A leader must open the request (and every attached document) before approving it.
alter table charity_request add column reviewed_by varchar(80);
alter table charity_request add column reviewed_at timestamptz;
create table charity_file_view (
  file_id   bigint not null,
  username  varchar(80) not null,
  viewed_at timestamptz not null default now(),
  primary key (file_id, username)
);
