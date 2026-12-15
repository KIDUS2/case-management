-- Optional feature (off by default): churches record their income and send a share (default 20%) up to the diocese.
create table church_income (
  id          bigserial primary key,
  church_id   bigint not null references church(id),
  period      varchar(7) not null,            -- YYYY-MM
  amount      numeric(14,2) not null check (amount >= 0),
  source      varchar(120),
  note        varchar(300),
  recorded_by varchar(80) not null,
  recorded_at timestamptz not null default now()
);
create index church_income_church_period on church_income(church_id, period);

create table church_contribution (
  id           bigserial primary key,
  church_id    bigint not null references church(id),
  period       varchar(7) not null,
  amount       numeric(14,2) not null check (amount > 0),
  paid_to      varchar(10) not null,          -- DIOCESE or SUBCITY
  reference    varchar(120),
  note         varchar(300),
  status       varchar(12) not null default 'SENT',   -- SENT, AT_SUBCITY, CONFIRMED
  recorded_by  varchar(80) not null,
  recorded_at  timestamptz not null default now(),
  subcity_by   varchar(80),
  subcity_at   timestamptz,
  confirmed_by varchar(80),
  confirmed_at timestamptz
);
create index church_contribution_church_period on church_contribution(church_id, period);
