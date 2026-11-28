-- Preserve all pre-release spaces and outstanding invitations as FAMILY for older clients.
alter table household add column household_type varchar(20) not null default 'FAMILY';
alter table household add constraint ck_household_type check (household_type in ('SINGLE','FAMILY'));
