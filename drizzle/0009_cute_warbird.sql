CREATE TABLE `engineering_records` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`kind` text NOT NULL,
	`data` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
--> statement-breakpoint
CREATE INDEX `engineering_kind` ON `engineering_records` (`owner`,`kind`);--> statement-breakpoint
CREATE TABLE `erp_shipment_lines` (
	`owner` text NOT NULL,
	`shipment_id` text NOT NULL,
	`job_id` text NOT NULL,
	`quote_id` text NOT NULL,
	`line_id` text NOT NULL,
	`quantity` integer NOT NULL,
	PRIMARY KEY(`owner`, `shipment_id`, `job_id`)
);
--> statement-breakpoint
CREATE INDEX `erp_shipment_stock` ON `erp_shipment_lines` (`owner`,`job_id`);--> statement-breakpoint
CREATE INDEX `erp_shipment_order` ON `erp_shipment_lines` (`owner`,`quote_id`,`line_id`);--> statement-breakpoint
CREATE TABLE `erp_shipments` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`quote_id` text NOT NULL,
	`data` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
--> statement-breakpoint
CREATE INDEX `erp_shipments_quote` ON `erp_shipments` (`owner`,`quote_id`,`created_at`);--> statement-breakpoint
CREATE TRIGGER shipment_capacity BEFORE INSERT ON erp_shipment_lines BEGIN
 SELECT CASE WHEN NEW.quantity<=0 OR NOT EXISTS(SELECT 1 FROM erp_shipments h WHERE h.owner=NEW.owner AND h.id=NEW.shipment_id AND h.quote_id=NEW.quote_id) OR NOT EXISTS(SELECT 1 FROM erp_work_orders w JOIN crm_quotes q ON q.owner=w.owner AND q.id=w.quote_id WHERE w.owner=NEW.owner AND w.id=NEW.job_id AND w.quote_id=NEW.quote_id AND w.line_id=NEW.line_id AND w.deleted_at IS NULL AND w.stage='completed' AND q.deleted_at IS NULL AND q.stage<>'cancelled' AND COALESCE(json_extract(w.data,'$.accepted'),0)>=NEW.quantity+COALESCE((SELECT SUM(s.quantity) FROM erp_shipment_lines s WHERE s.owner=NEW.owner AND s.job_id=NEW.job_id),0) AND EXISTS(SELECT 1 FROM json_each(q.data,'$.lines') l WHERE json_extract(l.value,'$.id')=NEW.line_id AND json_extract(l.value,'$.orderedQuantity')>=NEW.quantity+COALESCE((SELECT SUM(s.quantity) FROM erp_shipment_lines s WHERE s.owner=NEW.owner AND s.quote_id=NEW.quote_id AND s.line_id=NEW.line_id),0))) THEN RAISE(ABORT,'SHIPMENT_CAPACITY') END;
END;
--> statement-breakpoint
CREATE TRIGGER shipment_lines_immutable BEFORE UPDATE ON erp_shipment_lines BEGIN SELECT RAISE(ABORT,'SHIPMENT_IMMUTABLE'); END;
