CREATE TABLE `erp_events` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`job_id` text NOT NULL,
	`action` text NOT NULL,
	`payload` text NOT NULL,
	`actor_id` text NOT NULL,
	`actor_name` text NOT NULL,
	`created_at` text NOT NULL,
	`summary` text NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
--> statement-breakpoint
CREATE INDEX `erp_events_job` ON `erp_events` (`owner`,`job_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `erp_work_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`number` text NOT NULL,
	`quote_id` text NOT NULL,
	`line_id` text NOT NULL,
	`part_id` text NOT NULL,
	`quantity` integer NOT NULL,
	`stage` text NOT NULL,
	`data` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`updated_at` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `erp_work_number` ON `erp_work_orders` (`owner`,`number`);--> statement-breakpoint
CREATE INDEX `erp_work_source` ON `erp_work_orders` (`owner`,`quote_id`,`line_id`,`stage`);--> statement-breakpoint
CREATE INDEX `erp_work_updated` ON `erp_work_orders` (`owner`,`updated_at`,`id`);--> statement-breakpoint
CREATE TRIGGER erp_job_source_guard BEFORE INSERT ON erp_work_orders BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM crm_quotes q,json_each(q.data,'$.lines') l WHERE q.owner=NEW.owner AND q.id=NEW.quote_id AND q.stage<>'cancelled' AND json_extract(l.value,'$.id')=NEW.line_id) THEN RAISE(ABORT,'ERP_SOURCE_MISSING') END;
 SELECT CASE WHEN NEW.quantity<=0 OR NEW.quantity+COALESCE((SELECT SUM(quantity) FROM erp_work_orders WHERE owner=NEW.owner AND quote_id=NEW.quote_id AND line_id=NEW.line_id AND stage<>'cancelled'),0) > COALESCE((SELECT json_extract(l.value,'$.orderedQuantity') FROM crm_quotes q,json_each(q.data,'$.lines') l WHERE q.owner=NEW.owner AND q.id=NEW.quote_id AND json_extract(l.value,'$.id')=NEW.line_id),0) THEN RAISE(ABORT,'ERP_ORDER_ALLOCATION') END;
END;
--> statement-breakpoint
CREATE TRIGGER erp_quote_quantity_guard BEFORE UPDATE OF data,stage ON crm_quotes BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM erp_work_orders w WHERE w.owner=OLD.owner AND w.quote_id=OLD.id AND w.stage<>'cancelled' GROUP BY w.line_id HAVING SUM(w.quantity)>COALESCE((SELECT json_extract(l.value,'$.orderedQuantity') FROM json_each(NEW.data,'$.lines') l WHERE json_extract(l.value,'$.id')=w.line_id),0)) THEN RAISE(ABORT,'ERP_ORDER_LINKED') END;
 SELECT CASE WHEN NEW.stage='cancelled' AND EXISTS(SELECT 1 FROM erp_work_orders WHERE owner=OLD.owner AND quote_id=OLD.id AND stage NOT IN ('completed','cancelled')) THEN RAISE(ABORT,'ERP_ACTIVE_JOB') END;
END;
