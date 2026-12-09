-- New accounts and accounts whose password the administrator set must choose their own password at the first sign-in.
alter table app_user add column must_change_password boolean not null default false;
