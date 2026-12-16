-- Monitoring of employees: periodic evaluations with a score and a follow-up date.
create table employee_evaluation (
  id             bigserial primary key,
  person_id      bigint not null references person(id),
  period         varchar(60) not null,
  evaluated_on   date not null,
  score          int not null check (score between 1 and 5),
  strengths      text,
  concerns       text,
  plan           text,
  follow_up_on   date,
  follow_up_done boolean not null default false,
  evaluator      varchar(80) not null,
  created_at     timestamptz not null default now()
);
create index employee_evaluation_person on employee_evaluation(person_id, evaluated_on desc);
