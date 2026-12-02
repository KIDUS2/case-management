-- The language a person wants their messages in: AM (Amharic) or EN (English). Empty means the default set by the administrator.
alter table person add column message_lang varchar(2);
