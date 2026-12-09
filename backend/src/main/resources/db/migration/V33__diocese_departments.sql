-- The diocese's real list of main offices. The four first-run departments are renamed so their users and cases stay linked.
update department set name = 'ሰው ሀብት አስተዳደር ዋና ክፍል' where lower(name) = 'human resources';
update department set name = 'ሒሳብና በጀት ዋና ክፍል'       where lower(name) = 'finance';
update department set name = 'ዋና ሥራ አስኪያጅ'            where lower(name) = 'management';
update department set name = 'ሕግ አገልግሎት ዋና ክፍል'      where lower(name) = 'legal';

insert into department (name)
select v.name from (values
  ('ዋና ሥራ አስኪያጅ'),
  ('ም/ሥራ አስኪያጅ'),
  ('ዋና ጸሐፊ'),
  ('ሰው ሀብት አስተዳደር ዋና ክፍል'),
  ('ካህናት አስተዳደር ዋና ክፍል'),
  ('ስብከተ ወንጌል ዋና ክፍል'),
  ('ሰበካ ጉባኤ ማደራጃ ዋና ክፍል'),
  ('ትምህርትና ማሰልጠኛ ዋና ክፍል'),
  ('ሒሳብና በጀት ዋና ክፍል'),
  ('ቁጥጥር አገልግሎት ዋና ክፍል'),
  ('ልማትና ዕቅድ ዋና ክፍል'),
  ('ሕግ አገልግሎት ዋና ክፍል'),
  ('መንፈሳዊ ፍርድ ቤት ዋና ክፍል'),
  ('ሊቃውንት ጉባኤ ዋና ክፍል'),
  ('ምግባረ ሠናይ ዋና ክፍል'),
  ('ቅርስና ቱሪዝም ዋና ክፍል'),
  ('ገዳማት ዋና ክፍል'),
  ('ማኅበራት ማደራጃ ዋና ክፍል'),
  ('ሰንበት ት/ቤት ዋና ክፍል'),
  ('ሕዝብ ግንኙነት ዋና ክፍል'),
  ('ሚዲያ ዋና ክፍል'),
  ('መሪ ዕቅድ ትግበራ ዋና ክፍል'),
  ('ጠቅላላ አገልግሎት ዋና ክፍል'),
  ('ኢንፎርሜሽን ኮሙኒኬሽን ቴክኖሎጂ ዋና ክፍል')
) as v(name)
where not exists (select 1 from department d where lower(d.name) = lower(v.name));
