-- Receipts have no FK to households: leaving or dissolving a space must not erase the result.
create table household_change (
    actor_user_id uuid not null,
    request_id uuid not null,
    source_household_id uuid not null,
    kind varchar(20) not null,
    fingerprint varchar(64) not null,
    household_id uuid not null,
    household_name varchar(100) not null,
    household_type varchar(20) not null,
    my_role varchar(20) not null,
    my_nickname varchar(20) not null,
    recipient_nickname varchar(20),
    completed_at timestamp(6) with time zone not null,
    primary key (actor_user_id, request_id)
);

alter table invitation add column invalidation_reason varchar(30);
