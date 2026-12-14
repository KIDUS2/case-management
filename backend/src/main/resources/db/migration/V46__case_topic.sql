-- The title/type of a case, chosen from a list the administrator edits in Settings (option_item, CASE_TOPIC).
ALTER TABLE church_case ADD COLUMN topic VARCHAR(40);

INSERT INTO option_item (list_key, code, label, label_am, icon, system, sort_no) VALUES
 ('CASE_TOPIC', 'JOB_TRANSFER',        'Job transfer',                        'የሥራ ዝውውር',                null, false, 1),
 ('CASE_TOPIC', 'NEW_HIRE',            'New employment',                      'አዲስ የሥራ ቅጥር',             null, false, 2),
 ('CASE_TOPIC', 'PROMOTION',           'Promotion',                           'የሥራ ዕድገት',                null, false, 3),
 ('CASE_TOPIC', 'JOB_SALARY_SUSPEND',  'Job and salary suspension',           'ሥራና ደመወዝ እግድ',            null, false, 4),
 ('CASE_TOPIC', 'SALARY_REQUEST',      'Salary request',                      'ደመወዝ ጥያቄ',               null, false, 5),
 ('CASE_TOPIC', 'PARISH_DEVELOPMENT',  'Parish development request',          'የአጥቢያ ልማት ጥያቄ',           null, false, 6),
 ('CASE_TOPIC', 'SEBEKA_ELECTION',     'Sebeka Gubaye election',              'ሰበካ ጉባኤ ምርጫ',             null, false, 7),
 ('CASE_TOPIC', 'BUILDING_COMMITTEE',  'Building committee',                  'ሕንፃ አሰሪ ኮሚቴ',             null, false, 8),
 ('CASE_TOPIC', 'SACRED_ITEMS_TENDER', 'Sacred items tender',                 'ንዋያተ ቅዳሳት ጨረታ',           null, false, 9),
 ('CASE_TOPIC', 'COMPLAINT',           'Complaint',                           'ቅሬታ ማቅረብ',               null, false, 10),
 ('CASE_TOPIC', 'REPORT_INFO',         'Report or information',               'ሪፖርት/መረጃ ማቅረብ',           null, false, 11),
 ('CASE_TOPIC', 'COURT_CASE',          'Court case',                          'የፍርድ ቤት ጉዳይ',             null, false, 12),
 ('CASE_TOPIC', 'BUILDING_LAND_RENT',  'Building and land rent',              'ሕንፃ እና መሬት ኪራይ',           null, false, 13),
 ('CASE_TOPIC', 'RESIGNATION',         'Resignation',                         'የሥራ መልቀቂያ',               null, false, 14),
 ('CASE_TOPIC', 'RETIREMENT',          'Retirement',                          'የጡረታ ጥያቄ',                null, false, 15),
 ('CASE_TOPIC', 'DISCIPLINARY',        'Disciplinary action',                 'የዲሲፕሊን እርምጃ',             null, false, 16),
 ('CASE_TOPIC', 'PROPERTY_OWNERSHIP',  'Property or land ownership',          'የንብረት ወይም የይዞታ ጉዳይ',      null, false, 17),
 ('CASE_TOPIC', 'LETTER_REQUEST',      'Letter or certificate request',       'የደብዳቤ ወይም የምስክር ወረቀት ጥያቄ', null, false, 18),
 ('CASE_TOPIC', 'OTHER',               'Other',                               'ሌላ',                      null, false, 19);
