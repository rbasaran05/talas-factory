CREATE TABLE `record_recycle` (
	`purged_at` text,
	`owner` text NOT NULL,
	`kind` text NOT NULL,
	`id` text NOT NULL,
	`label` text NOT NULL,
	`deleted_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`actor` text NOT NULL,
	PRIMARY KEY(`owner`, `kind`, `id`)
);
--> statement-breakpoint
CREATE TABLE `recycle_settings` (
	`owner` text PRIMARY KEY NOT NULL,
	`days` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `crm_companies` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `erp_work_orders` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `crm_quote_drafts` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `crm_quotes` ADD `deleted_at` text;--> statement-breakpoint
ALTER TABLE `workshop_parts` ADD `deleted_at` text;
--> statement-breakpoint
CREATE TRIGGER crm_companies_trash_locked BEFORE UPDATE OF data ON crm_companies WHEN OLD.deleted_at IS NOT NULL BEGIN SELECT RAISE(ABORT,'RECYCLE_LOCKED'); END;
--> statement-breakpoint
CREATE TRIGGER crm_quotes_trash_locked BEFORE UPDATE OF data ON crm_quotes WHEN OLD.deleted_at IS NOT NULL BEGIN SELECT RAISE(ABORT,'RECYCLE_LOCKED'); END;
--> statement-breakpoint
CREATE TRIGGER crm_quote_drafts_trash_locked BEFORE UPDATE OF data ON crm_quote_drafts WHEN OLD.deleted_at IS NOT NULL BEGIN SELECT RAISE(ABORT,'RECYCLE_LOCKED'); END;
--> statement-breakpoint
CREATE TRIGGER workshop_parts_trash_locked BEFORE UPDATE OF data ON workshop_parts WHEN OLD.deleted_at IS NOT NULL BEGIN SELECT RAISE(ABORT,'RECYCLE_LOCKED'); END;
--> statement-breakpoint
CREATE TRIGGER erp_work_orders_trash_locked BEFORE UPDATE OF data ON erp_work_orders WHEN OLD.deleted_at IS NOT NULL BEGIN SELECT RAISE(ABORT,'RECYCLE_LOCKED'); END;
--> statement-breakpoint
CREATE TRIGGER quote_trash_guard BEFORE UPDATE OF deleted_at ON crm_quotes WHEN NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL AND (COALESCE(json_array_length(OLD.data,'$.invoices'),0)>0 OR EXISTS(SELECT 1 FROM erp_work_orders w WHERE w.owner=OLD.owner AND w.quote_id=OLD.id)) BEGIN SELECT RAISE(ABORT,'RECYCLE_REFERENCED'); END;
--> statement-breakpoint
CREATE TRIGGER company_trash_guard BEFORE UPDATE OF deleted_at ON crm_companies WHEN NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL AND (EXISTS(SELECT 1 FROM crm_quotes q WHERE q.owner=OLD.owner AND q.customer_id=OLD.id) OR EXISTS(SELECT 1 FROM crm_quote_drafts d WHERE d.owner=OLD.owner AND json_extract(d.data,'$.customerId')=OLD.id)) BEGIN SELECT RAISE(ABORT,'RECYCLE_REFERENCED'); END;
--> statement-breakpoint
CREATE TRIGGER part_trash_guard BEFORE UPDATE OF deleted_at ON workshop_parts WHEN NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL AND EXISTS(SELECT 1 FROM erp_work_orders w WHERE w.owner=OLD.owner AND w.part_id=OLD.id) BEGIN SELECT RAISE(ABORT,'RECYCLE_REFERENCED'); END;
--> statement-breakpoint
CREATE TRIGGER job_trash_guard BEFORE UPDATE OF deleted_at ON erp_work_orders WHEN NEW.deleted_at IS NOT NULL AND OLD.deleted_at IS NULL AND (OLD.stage<>'cancelled' OR COALESCE(json_extract(OLD.data,'$.accepted'),0)>0 OR COALESCE(json_extract(OLD.data,'$.rejected'),0)>0 OR EXISTS(SELECT 1 FROM json_each(OLD.data,'$.operations') o WHERE COALESCE(json_extract(o.value,'$.actualMinutes'),0)>0 OR COALESCE(json_extract(o.value,'$.good'),0)>0 OR COALESCE(json_extract(o.value,'$.scrap'),0)>0 OR COALESCE(json_extract(o.value,'$.done'),0)>0 OR json_extract(o.value,'$.startedAt') IS NOT NULL)) BEGIN SELECT RAISE(ABORT,'RECYCLE_REFERENCED'); END;
--> statement-breakpoint
CREATE TRIGGER quote_company_live BEFORE INSERT ON crm_quotes WHEN EXISTS(SELECT 1 FROM crm_companies c WHERE c.owner=NEW.owner AND c.id=NEW.customer_id AND c.deleted_at IS NOT NULL) BEGIN SELECT RAISE(ABORT,'RECYCLE_REFERENCED'); END;
--> statement-breakpoint
CREATE TRIGGER job_sources_live BEFORE INSERT ON erp_work_orders WHEN EXISTS(SELECT 1 FROM crm_quotes q WHERE q.owner=NEW.owner AND q.id=NEW.quote_id AND q.deleted_at IS NOT NULL) OR EXISTS(SELECT 1 FROM workshop_parts p WHERE p.owner=NEW.owner AND p.id=NEW.part_id AND p.deleted_at IS NOT NULL) BEGIN SELECT RAISE(ABORT,'RECYCLE_REFERENCED'); END;
--> statement-breakpoint
CREATE TRIGGER crm_companies_trash_identity BEFORE INSERT ON crm_companies WHEN EXISTS(SELECT 1 FROM record_recycle r WHERE r.owner=NEW.owner AND r.kind='company' AND r.id=NEW.id) BEGIN SELECT RAISE(ABORT,'RECYCLE_LOCKED'); END;
--> statement-breakpoint
CREATE TRIGGER crm_quotes_trash_identity BEFORE INSERT ON crm_quotes WHEN EXISTS(SELECT 1 FROM record_recycle r WHERE r.owner=NEW.owner AND r.kind='quote' AND r.id=NEW.id) BEGIN SELECT RAISE(ABORT,'RECYCLE_LOCKED'); END;
--> statement-breakpoint
CREATE TRIGGER crm_quote_drafts_trash_identity BEFORE INSERT ON crm_quote_drafts WHEN EXISTS(SELECT 1 FROM record_recycle r WHERE r.owner=NEW.owner AND r.kind='draft' AND r.id=NEW.id) BEGIN SELECT RAISE(ABORT,'RECYCLE_LOCKED'); END;
--> statement-breakpoint
CREATE TRIGGER workshop_parts_trash_identity BEFORE INSERT ON workshop_parts WHEN EXISTS(SELECT 1 FROM record_recycle r WHERE r.owner=NEW.owner AND r.kind='part' AND r.id=NEW.id) BEGIN SELECT RAISE(ABORT,'RECYCLE_LOCKED'); END;
--> statement-breakpoint
CREATE TRIGGER erp_work_orders_trash_identity BEFORE INSERT ON erp_work_orders WHEN EXISTS(SELECT 1 FROM record_recycle r WHERE r.owner=NEW.owner AND r.kind='job' AND r.id=NEW.id) BEGIN SELECT RAISE(ABORT,'RECYCLE_LOCKED'); END;
--> statement-breakpoint
CREATE TRIGGER draft_company_live_insert BEFORE INSERT ON crm_quote_drafts WHEN EXISTS(SELECT 1 FROM crm_companies c WHERE c.owner=NEW.owner AND c.id=json_extract(NEW.data,'$.customerId') AND c.deleted_at IS NOT NULL) BEGIN SELECT RAISE(ABORT,'RECYCLE_REFERENCED'); END;
--> statement-breakpoint
CREATE TRIGGER draft_company_live_update BEFORE UPDATE OF data ON crm_quote_drafts WHEN EXISTS(SELECT 1 FROM crm_companies c WHERE c.owner=NEW.owner AND c.id=json_extract(NEW.data,'$.customerId') AND c.deleted_at IS NOT NULL) BEGIN SELECT RAISE(ABORT,'RECYCLE_REFERENCED'); END;
