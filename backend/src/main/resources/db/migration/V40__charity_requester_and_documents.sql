-- A charity request can come from a church, another diocese, an organisation or a person. The help can be money, goods or both. Documents can be attached.
alter table charity_request alter column church_id drop not null;
alter table charity_request add column requester_type varchar(14) not null default 'CHURCH';
alter table charity_request add column requester_name varchar(160);
alter table charity_request add column requester_phone varchar(40);
alter table charity_request add column requester_email varchar(160);
alter table charity_request add column help_form varchar(8) not null default 'MONEY';
alter table charity_request add column items text;
update charity_request r set requester_name = c.name from church c where c.id = r.church_id;
update charity_request set help_form = 'MONEY' where amount is not null;

create table charity_file (
  id            bigserial primary key,
  request_id    bigint not null references charity_request(id) on delete cascade,
  original_name varchar(255) not null,
  stored_name   varchar(255) not null unique,
  content_type  varchar(120),
  size_bytes    bigint not null,
  uploaded_by   varchar(80) not null,
  uploaded_at   timestamptz not null default now()
);
create index charity_file_request on charity_file(request_id);
