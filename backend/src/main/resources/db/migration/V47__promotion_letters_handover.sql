-- Letters made by a decision (transfer, promotion, leaving) point back to the request, and record who received the paper.
alter table hr_letter add column request_id bigint;
alter table hr_letter add column handed_over_at timestamptz;
alter table hr_letter add column handed_over_by varchar(80);
alter table hr_letter add column handed_over_to varchar(200);
create index hr_letter_request on hr_letter(request_id);
