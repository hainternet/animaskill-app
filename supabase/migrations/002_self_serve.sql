-- Self-serve: AI output goes straight to the customer.
-- Turn review_required on for a brand to check its drafts before the customer sees them.
alter table brands add column if not exists review_required boolean not null default false;
