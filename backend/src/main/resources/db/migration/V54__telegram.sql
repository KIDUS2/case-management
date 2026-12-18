-- Telegram: a person follows their case in Telegram after pressing Start on a private link that only that case has.
alter table church_case add column telegram_token varchar(32);
create unique index ux_church_case_telegram_token on church_case (telegram_token) where telegram_token is not null;
create table case_telegram (
  id        bigserial primary key,
  case_id   bigint not null references church_case(id) on delete cascade,
  chat_id   bigint not null,
  linked_at timestamptz not null default now(),
  constraint ux_case_telegram unique (case_id, chat_id)
);
create index ix_case_telegram_chat on case_telegram (chat_id);
