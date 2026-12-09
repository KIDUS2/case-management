-- The administrator can replace the logo shown across the app. One row; empty means the built-in emblem.
create table app_brand (
  id         int primary key check (id = 1),
  logo_type  varchar(40)  not null,
  logo_data  bytea        not null,
  updated_at timestamptz  not null default now()
);
