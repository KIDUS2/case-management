-- Ready-made words for notices and vacancy announcements. {church}, {sub_city} and {positions} are filled in from the church chosen.
create table notice_template (
  id bigserial primary key,
  name varchar(80) not null,
  title varchar(200) not null,
  body text not null,
  created_by varchar(80),
  created_at timestamptz not null default now()
);
insert into notice_template (name, title, body, created_by) values
 ('Open positions (English)', 'Open positions: {church}',
  E'{church} ({sub_city}) has these open positions:\n{positions}\nPlease come to the diocese office for more information.', 'system'),
 ('ክፍት የሥራ ቦታ (አማርኛ)', 'ክፍት የሥራ ቦታዎች፦ {church}',
  E'{church} ቤተ ክርስቲያን ({sub_city}) የሚከተሉት ክፍት የሥራ ቦታዎች አሉት፦\n{positions}\nለበለጠ መረጃ ወደ ሀገረ ስብከቱ ጽሕፈት ቤት ይምጡ።', 'system');
