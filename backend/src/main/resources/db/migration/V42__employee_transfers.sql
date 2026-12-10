-- A move to another church is a request first: HR asks, an approver decides, and only then does the person move.
-- A bulk transfer is many rows that share one batch_id.
create table transfer_request (
  id             bigserial primary key,
  batch_id       varchar(36) not null,
  person_id      bigint not null references person(id),
  from_church_id bigint not null references church(id),
  to_church_id   bigint not null references church(id),
  new_position   varchar(120),
  effective_date date,
  reason         varchar(500) not null,
  status         varchar(12) not null default 'PENDING',
  requested_by   varchar(80) not null,
  requested_at   timestamptz not null default now(),
  decided_by     varchar(80),
  decided_at     timestamptz,
  decision_note  varchar(500)
);
create index transfer_request_status on transfer_request(status, requested_at desc);
create index transfer_request_batch on transfer_request(batch_id);
create index transfer_request_person on transfer_request(person_id);
