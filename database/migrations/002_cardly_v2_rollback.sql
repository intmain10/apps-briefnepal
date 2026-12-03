-- =========================================================================
-- Cardly 2.0 — Rollback Migration
-- File: database/migrations/002_cardly_v2_rollback.sql
--
-- Drops ONLY Cardly 2.0 additive tables while keeping `cardly_cards` and
-- `cardly_users` (Cardly 1.x core data) completely intact.
-- =========================================================================

DROP TABLE IF EXISTS `cardly_analytics_events`;
DROP TABLE IF EXISTS `cardly_google_tokens`;
DROP TABLE IF EXISTS `cardly_exchanges`;
DROP TABLE IF EXISTS `cardly_contact_group_members`;
DROP TABLE IF EXISTS `cardly_contact_groups`;
DROP TABLE IF EXISTS `cardly_contacts`;
DROP TABLE IF EXISTS `cardly_card_layouts`;
