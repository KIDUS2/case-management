-- Notices and open positions shown on the public home page, posted by Public Relations.
create table public_notice (
    id          bigserial primary key,
    kind        varchar(12)  not null default 'NOTICE',
    title       varchar(200) not null,
    body        text         not null,
    closes_on   date,
    created_by  varchar(80),
    created_at  timestamptz  not null default now()
);
create index idx_public_notice_created on public_notice (created_at desc);
-- A department or officer account that may post public notices.
alter table app_user add column can_notice boolean not null default false;
