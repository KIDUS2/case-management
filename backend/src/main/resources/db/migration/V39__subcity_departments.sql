-- A sub-city can have its own departments. A department with no sub-city belongs to the diocese (the main office).
ALTER TABLE department ADD COLUMN sub_city VARCHAR(80);
-- the same department name may exist in several sub-cities
DO $$
DECLARE c TEXT;
BEGIN
  FOR c IN SELECT conname FROM pg_constraint WHERE conrelid = 'department'::regclass AND contype = 'u' LOOP
    EXECUTE 'ALTER TABLE department DROP CONSTRAINT ' || quote_ident(c);
  END LOOP;
END $$;
DROP INDEX IF EXISTS ux_department_name;
CREATE UNIQUE INDEX ux_department_name_sub ON department (lower(name), coalesce(sub_city, ''));
