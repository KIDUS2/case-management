-- Every audit line is sealed with a keyed hash that includes the line before it. Editing or removing a line breaks the chain.
alter table audit_log add column prev_hash varchar(64);
alter table audit_log add column hash varchar(64);

-- The database itself refuses to change or delete audit lines. The only allowed update is sealing a line that has no seal yet.
create or replace function audit_log_guard() returns trigger as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'The audit log cannot be deleted';
  end if;
  if old.hash is null and new.hash is not null
     and new.id = old.id and new.at is not distinct from old.at and new.username is not distinct from old.username
     and new.action = old.action and new.entity is not distinct from old.entity and new.entity_id is not distinct from old.entity_id
     and new.detail is not distinct from old.detail and new.ip is not distinct from old.ip then
    return new;
  end if;
  raise exception 'The audit log cannot be changed';
end;
$$ language plpgsql;

create trigger audit_log_no_change before update or delete on audit_log
  for each row execute function audit_log_guard();
