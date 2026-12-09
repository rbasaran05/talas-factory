CREATE TABLE erp_capacity_slots (
 owner text NOT NULL,
 id text NOT NULL,
 job_id text NOT NULL,
 operation_id text NOT NULL,
 machine text NOT NULL,
 machine_key text NOT NULL,
 start_at integer NOT NULL,
 end_at integer NOT NULL CHECK(end_at > start_at),
 revision integer NOT NULL,
 invalidated integer NOT NULL DEFAULT 0 CHECK(invalidated IN (0,1)),
 PRIMARY KEY(owner,id)
);
--> statement-breakpoint
CREATE UNIQUE INDEX erp_capacity_job_operation ON erp_capacity_slots(owner,job_id,operation_id);
--> statement-breakpoint
CREATE INDEX erp_capacity_machine_time ON erp_capacity_slots(owner,machine_key,start_at,end_at);
--> statement-breakpoint
CREATE TRIGGER erp_capacity_insert_guard BEFORE INSERT ON erp_capacity_slots
WHEN NEW.invalidated=0 AND EXISTS(SELECT 1 FROM erp_capacity_slots s JOIN erp_work_orders j ON j.owner=s.owner AND j.id=s.job_id
 WHERE s.owner=NEW.owner AND s.invalidated=0 AND s.machine_key=NEW.machine_key AND s.start_at<NEW.end_at AND s.end_at>NEW.start_at
 AND j.deleted_at IS NULL AND j.stage<>'cancelled'
 AND EXISTS(SELECT 1 FROM json_each(j.data,'$.operations') o WHERE json_extract(o.value,'$.id')=s.operation_id))
BEGIN
 SELECT RAISE(ABORT,'CAPACITY_OVERLAP');
END;
--> statement-breakpoint
CREATE TRIGGER erp_capacity_update_guard BEFORE UPDATE ON erp_capacity_slots
WHEN NEW.invalidated=0 AND EXISTS(SELECT 1 FROM erp_capacity_slots s JOIN erp_work_orders j ON j.owner=s.owner AND j.id=s.job_id
 WHERE s.owner=NEW.owner AND s.invalidated=0 AND s.id<>NEW.id AND s.machine_key=NEW.machine_key AND s.start_at<NEW.end_at AND s.end_at>NEW.start_at
 AND j.deleted_at IS NULL AND j.stage<>'cancelled'
 AND EXISTS(SELECT 1 FROM json_each(j.data,'$.operations') o WHERE json_extract(o.value,'$.id')=s.operation_id))
BEGIN
 SELECT RAISE(ABORT,'CAPACITY_OVERLAP');
END;
--> statement-breakpoint
CREATE TRIGGER erp_capacity_invalidate_removed_operation AFTER UPDATE OF data ON erp_work_orders
WHEN OLD.data<>NEW.data
BEGIN
 UPDATE erp_capacity_slots SET invalidated=1,revision=revision+1
 WHERE owner=NEW.owner AND job_id=NEW.id AND invalidated=0
 AND NOT EXISTS(SELECT 1 FROM json_each(NEW.data,'$.operations') o
  WHERE json_extract(o.value,'$.id')=operation_id);
END;
