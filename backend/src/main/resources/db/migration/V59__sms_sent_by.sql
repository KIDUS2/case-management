-- who sent a message that was not tied to a case (bulk text messages)
alter table sms_message add column sent_by varchar(80);
