-- How many people each position needs. The template applies to every church; a church can override a position (0 = not needed there).
create table position_template (
  position varchar(120) primary key,
  seats    int not null check (seats >= 0),
  sort_no  int not null default 0
);
create table church_seat (
  church_id bigint not null references church(id) on delete cascade,
  position  varchar(120) not null,
  seats     int not null check (seats >= 0),
  primary key (church_id, position)
);
