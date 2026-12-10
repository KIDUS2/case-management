-- 1) A person who left the service keeps their record but is no longer counted as staff.
insert into option_item (list_key, code, label, label_am, system, sort_no)
select 'WORKING_STATUS', 'LEFT', 'Left the service', 'አገልግሎት የለቀቀ', true, 8
where not exists (select 1 from option_item where list_key = 'WORKING_STATUS' and code = 'LEFT');

-- 2) The same approval flow now also covers leaving the service (with who takes over the place).
alter table transfer_request alter column to_church_id drop not null;
alter table transfer_request add column kind varchar(10) not null default 'TRANSFER';
alter table transfer_request add column exit_kind varchar(20);
alter table transfer_request add column replacement_id bigint references person(id);

-- 3) Authenticated letters: anyone holding the code can check later that the letter is real and still valid.
create table hr_letter (
  id             bigserial primary key,
  code           varchar(14) not null unique,
  person_id      bigint not null references person(id),
  kind           varchar(20) not null,
  addressee      varchar(200),
  body           text not null,
  person_name    varchar(300) not null,
  employee_id    varchar(20),
  church_name    varchar(200),
  position       varchar(120),
  valid_until    date,
  status         varchar(10) not null default 'ACTIVE',
  issued_by      varchar(80) not null,
  issued_at      timestamptz not null default now(),
  revoked_by     varchar(80),
  revoked_at     timestamptz,
  revoke_reason  varchar(300),
  checks         int not null default 0,
  last_checked   timestamptz
);
create index hr_letter_person on hr_letter(person_id);
