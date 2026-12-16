-- An announcement can be written now and sent later (for example written on Monday, sent on Wednesday morning).
create table announcement_scheduled (
  id         bigserial primary key,
  audience   varchar(10) not null,
  for_date   date,
  code       varchar(800),
  subject_am varchar(160),
  subject_en varchar(160),
  body_am    text,
  body_en    text,
  channel    varchar(10),
  send_at    timestamptz not null,
  status     varchar(10) not null default 'PENDING',   -- PENDING, SENT, FAILED, CANCELLED
  result     varchar(300),
  created_by varchar(80) not null,
  created_at timestamptz not null default now()
);
create index announcement_scheduled_due on announcement_scheduled(status, send_at);
