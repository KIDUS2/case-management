-- Church charity requests: a church asks the diocese (Hager Sebeket) for help. The kinds of request are an editable list (option_item, REQUEST_TYPE).
create table charity_request (
  id           bigserial primary key,
  code         varchar(12) not null unique,
  church_id    bigint not null references church(id),
  request_type varchar(40) not null,
  details      text not null,
  amount       numeric(14,2),
  status       varchar(12) not null default 'NEW',
  decision_note text,
  requested_by varchar(80) not null,
  created_at   timestamptz not null default now(),
  decided_by   varchar(80),
  decided_at   timestamptz,
  done_by      varchar(80),
  done_at      timestamptz
);
create index charity_request_status on charity_request(status, created_at desc);
create index charity_request_church on charity_request(church_id);

INSERT INTO option_item (list_key, code, label, label_am, icon, system, sort_no) VALUES
 ('REQUEST_TYPE', 'MONEY',    'Money support',        'የገንዘብ እርዳታ',      '💰', false, 1),
 ('REQUEST_TYPE', 'BUILDING', 'Building or repair',   'ግንባታ ወይም ጥገና',    '🏗️', false, 2),
 ('REQUEST_TYPE', 'FOOD',     'Food and supplies',    'ምግብና አቅርቦት',       '🍞', false, 3),
 ('REQUEST_TYPE', 'MEDICAL',  'Medical help',         'የሕክምና እርዳታ',       '🩺', false, 4),
 ('REQUEST_TYPE', 'EDUCATION','School or training',   'ትምህርት ወይም ሥልጠና',  '🎓', false, 5),
 ('REQUEST_TYPE', 'OTHER',    'Other',                'ሌላ',                 '🗂️', false, 6);
