-- Optional: an ID card is issued after its fee is billed, paid (cash, mobile banking or bank transfer) and the payment reference is confirmed.
create table id_card_bill (
  id            bigserial primary key,
  code          varchar(20) not null unique,
  person_id     bigint not null references person(id),
  kind          varchar(12) not null,                 -- FIRST, RENEWAL, REPLACEMENT
  amount        numeric(12,2) not null,
  status        varchar(10) not null default 'PENDING', -- PENDING, CHECKING, PAID, CANCELLED
  method        varchar(16),                          -- CASH, MOBILE_BANKING, BANK_TRANSFER
  reference     varchar(80),
  payer_name    varchar(120),
  paid_on       date,
  note          varchar(300),
  reject_reason varchar(300),
  requested_by  varchar(80) not null,
  requested_at  timestamptz not null default now(),
  submitted_by  varchar(80),
  submitted_at  timestamptz,
  confirmed_by  varchar(80),
  confirmed_at  timestamptz,
  issued_at     timestamptz
);
create index id_card_bill_person on id_card_bill(person_id);
create index id_card_bill_status on id_card_bill(status);
