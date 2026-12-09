-- Kinds of issue now mirror the diocese's main offices, so an issue's kind matches the department that handles it.
update option_item set label = 'Human Resources',  label_am = 'ሰው ሀብት አስተዳደር' where list_key = 'ISSUE_TYPE' and code = 'HR';
update option_item set label = 'Finance and Budget', label_am = 'ሒሳብና በጀት'       where list_key = 'ISSUE_TYPE' and code = 'FINANCE';
update option_item set label = 'Chief Executive',  label_am = 'ዋና ሥራ አስኪያጅ'        where list_key = 'ISSUE_TYPE' and code = 'MANAGEMENT';

insert into option_item (list_key, code, label, label_am, icon, system, sort_no)
select 'ISSUE_TYPE', v.code, v.en, v.am, v.icon, false, 20 + v.n
from (values
  (1,'DEPUTY','Deputy Chief Executive','ም/ሥራ አስኪያጅ','🏛️'),
  (2,'SECRETARY','General Secretary','ዋና ጸሐፊ','📝'),
  (3,'PRIESTS','Priests Administration','ካህናት አስተዳደር','⛪'),
  (4,'EVANGELISM','Evangelism','ስብከተ ወንጌል','📖'),
  (5,'PARISH_COUNCIL','Parish Council Organizing','ሰበካ ጉባኤ ማደራጃ','👥'),
  (6,'EDUCATION','Education and Training','ትምህርትና ማሰልጠኛ','🎓'),
  (7,'INSPECTION','Inspection Services','ቁጥጥር አገልግሎት','🔍'),
  (8,'PLANNING','Development and Planning','ልማትና ዕቅድ','📐'),
  (9,'SPIRITUAL_COURT','Spiritual Court','መንፈሳዊ ፍርድ ቤት','⚖️'),
  (10,'SCHOLARS','Scholars Council','ሊቃውንት ጉባኤ','📜'),
  (11,'GOOD_WORKS','Charitable Works','ምግባረ ሠናይ','🤲'),
  (12,'HERITAGE','Heritage and Tourism','ቅርስና ቱሪዝም','🏺'),
  (13,'MONASTERIES','Monasteries','ገዳማት','🕍'),
  (14,'ASSOCIATIONS','Associations Organizing','ማኅበራት ማደራጃ','🤝'),
  (15,'SUNDAY_SCHOOL','Sunday School','ሰንበት ት/ቤት','🧒'),
  (16,'PUBLIC_RELATIONS','Public Relations','ሕዝብ ግንኙነት','📣'),
  (17,'MEDIA','Media','ሚዲያ','🎙️'),
  (18,'MASTER_PLAN','Master Plan Implementation','መሪ ዕቅድ ትግበራ','🗺️'),
  (19,'GENERAL_SERVICES','General Services','ጠቅላላ አገልግሎት','🧰'),
  (20,'ICT','Information and Communication Technology','ኢንፎርሜሽን ኮሙኒኬሽን ቴክኖሎጂ','💻')
) as v(n, code, en, am, icon)
where not exists (select 1 from option_item o where o.list_key = 'ISSUE_TYPE' and o.code = v.code);

-- each main office normally handles the matching kind of issue
update department d set handles_category = m.code from (values
  ('ዋና ሥራ አስኪያጅ','MANAGEMENT'),('ም/ሥራ አስኪያጅ','DEPUTY'),('ዋና ጸሐፊ','SECRETARY'),
  ('ሰው ሀብት አስተዳደር ዋና ክፍል','HR'),('ካህናት አስተዳደር ዋና ክፍል','PRIESTS'),('ስብከተ ወንጌል ዋና ክፍል','EVANGELISM'),
  ('ሰበካ ጉባኤ ማደራጃ ዋና ክፍል','PARISH_COUNCIL'),('ትምህርትና ማሰልጠኛ ዋና ክፍል','EDUCATION'),('ሒሳብና በጀት ዋና ክፍል','FINANCE'),
  ('ቁጥጥር አገልግሎት ዋና ክፍል','INSPECTION'),('ልማትና ዕቅድ ዋና ክፍል','PLANNING'),('ሕግ አገልግሎት ዋና ክፍል','COURT'),
  ('መንፈሳዊ ፍርድ ቤት ዋና ክፍል','SPIRITUAL_COURT'),('ሊቃውንት ጉባኤ ዋና ክፍል','SCHOLARS'),('ምግባረ ሠናይ ዋና ክፍል','GOOD_WORKS'),
  ('ቅርስና ቱሪዝም ዋና ክፍል','HERITAGE'),('ገዳማት ዋና ክፍል','MONASTERIES'),('ማኅበራት ማደራጃ ዋና ክፍል','ASSOCIATIONS'),
  ('ሰንበት ት/ቤት ዋና ክፍል','SUNDAY_SCHOOL'),('ሕዝብ ግንኙነት ዋና ክፍል','PUBLIC_RELATIONS'),('ሚዲያ ዋና ክፍል','MEDIA'),
  ('መሪ ዕቅድ ትግበራ ዋና ክፍል','MASTER_PLAN'),('ጠቅላላ አገልግሎት ዋና ክፍል','GENERAL_SERVICES'),
  ('ኢንፎርሜሽን ኮሙኒኬሽን ቴክኖሎጂ ዋና ክፍል','ICT')
) as m(name, code) where d.name = m.name;
