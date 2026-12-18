-- A department or officer account that also works in the HR office (sees and uses HR management).
alter table app_user add column hr_access boolean not null default false;
