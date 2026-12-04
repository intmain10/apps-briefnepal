-- Rollback for 003_cardly_billing.sql. Deletes all plan and payment records.
DROP TABLE IF EXISTS cardly_settings;
DROP TABLE IF EXISTS cardly_payment_requests;
DROP TABLE IF EXISTS cardly_subscriptions;
