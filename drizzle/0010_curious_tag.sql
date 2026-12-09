ALTER TABLE `erp_shipment_lines` ADD `job_revision` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE TRIGGER shipment_revision BEFORE INSERT ON erp_shipment_lines BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM erp_work_orders WHERE owner=NEW.owner AND id=NEW.job_id AND revision=NEW.job_revision) THEN RAISE(ABORT,'SHIPMENT_REVISION') END;
END;
