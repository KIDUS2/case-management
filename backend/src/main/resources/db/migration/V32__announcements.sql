-- Announcements to customers (for example "your appointment is moved"): editable templates and a log of what was sent.
create table announcement_template (
  id         bigserial primary key,
  name       varchar(120) not null,
  subject_am varchar(160),
  subject_en varchar(160),
  body_am    text,
  body_en    text,
  sort_no    int not null default 0
);
create table announcement (
  id          bigserial primary key,
  subject     varchar(160) not null,
  audience    varchar(200) not null,
  cases_count int not null,
  sent_count  int not null,
  sent_by     varchar(80) not null,
  created_at  timestamptz not null default now()
);
INSERT INTO announcement_template (name, subject_am, subject_en, body_am, body_en, sort_no) VALUES
 ('Appointment moved to next week',
  'ቀጠሮዎ ተላልፏል', 'Your appointment has been moved',
  'በአስቸኳይ ጉዳይ ምክንያት የ{date} ቀጠሮዎ ወደ ቀጣዩ ሳምንት ተላልፏል። የጉዳይ ቁጥርዎ {code} ነው። አዲሱን ቀን እናሳውቅዎታለን፤ ለሚፈጠረው አለመመቸት ይቅርታ እንጠይቃለን።',
  'Because of an urgent matter, your appointment on {date} has been moved to next week. Your case number is {code}. We will tell you the new date. We are sorry for the inconvenience.', 1),
 ('Office closed',
  'ቢሮው ዝግ ነው', 'The office is closed',
  'ቢሮው በ{date} ዝግ ይሆናል። የጉዳይ ቁጥርዎ {code} ነው። ጉዳይዎ አይጎዳም፤ እባክዎ በሚቀጥለው የሥራ ቀን ይምጡ።',
  'The office will be closed on {date}. Your case number is {code}. Your case is not affected. Please come on the next working day.', 2),
 ('Please come to the office',
  'እባክዎ ወደ ቢሮ ይምጡ', 'Please come to the office',
  'ስለ ጉዳይዎ (ቁጥር {code}) ለመነጋገር እባክዎ ወደ ሀገረ ስብከቱ ቢሮ ይምጡ።',
  'Please come to the diocese office to talk about your case (number {code}).', 3);
