-- Charity requests have their own page (church_charity). Cases registered earlier as the "charity" kind are removed;
-- everything attached to them (issues, events, files, appointments) is removed with them.
DELETE FROM church_case WHERE kind = 'CHARITY';
