-- One-time codes that let a person see the status of their case on the public page.
create table status_otp (
  id          bigserial primary key,
  case_id     bigint not null references church_case(id) on delete cascade,
  contact     varchar(160) not null,
  code_hash   varchar(100) not null,
  expires_at  timestamptz not null,
  attempts    int not null default 0,
  used        boolean not null default false,
  created_at  timestamptz not null default now()
);
create index ix_status_otp_case on status_otp (case_id, created_at desc);
