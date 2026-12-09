-- Documents a case still needs: the office writes what is needed, then marks it received after the files are added to the case.
create table case_document_request (
  id           bigserial primary key,
  case_id      bigint not null references church_case(id) on delete cascade,
  what         varchar(500) not null,
  requested_by varchar(80) not null,
  requested_at timestamptz not null default now(),
  received_by  varchar(80),
  received_at  timestamptz
);
create index case_document_request_case on case_document_request(case_id);
