-- Original allocations and replacement capacity are distinct. Existing rows are untouched.
CREATE TRIGGER IF NOT EXISTS erp_job_source_guard_v2 BEFORE INSERT ON erp_work_orders BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM crm_quotes q,json_each(q.data,'$.lines') l WHERE q.owner=NEW.owner AND q.id=NEW.quote_id AND q.deleted_at IS NULL AND q.stage<>'cancelled' AND json_extract(l.value,'$.id')=NEW.line_id) THEN RAISE(ABORT,'ERP_SOURCE_MISSING') END;
 SELECT CASE WHEN NEW.quantity<=0 THEN RAISE(ABORT,'ERP_ORDER_ALLOCATION') END;
 SELECT CASE WHEN json_extract(NEW.data,'$.rework.sourceJobId') IS NULL AND NEW.quantity+COALESCE((SELECT SUM(quantity) FROM erp_work_orders WHERE owner=NEW.owner AND quote_id=NEW.quote_id AND line_id=NEW.line_id AND stage<>'cancelled' AND json_extract(data,'$.rework.sourceJobId') IS NULL),0) > COALESCE((SELECT json_extract(l.value,'$.orderedQuantity') FROM crm_quotes q,json_each(q.data,'$.lines') l WHERE q.owner=NEW.owner AND q.id=NEW.quote_id AND json_extract(l.value,'$.id')=NEW.line_id),0) THEN RAISE(ABORT,'ERP_ORDER_ALLOCATION') END;
 SELECT CASE WHEN json_extract(NEW.data,'$.rework.sourceJobId') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM erp_work_orders s WHERE s.owner=NEW.owner AND s.id=json_extract(NEW.data,'$.rework.sourceJobId') AND s.id<>NEW.id AND s.quote_id=NEW.quote_id AND s.line_id=NEW.line_id AND s.part_id=NEW.part_id AND s.deleted_at IS NULL AND s.stage IN ('quality','completed') AND NEW.quantity+COALESCE((SELECT SUM(c.quantity) FROM erp_work_orders c WHERE c.owner=NEW.owner AND json_extract(c.data,'$.rework.sourceJobId')=s.id AND c.stage<>'cancelled'),0)<=MIN(s.quantity,COALESCE(json_extract(s.data,'$.rejected'),0)+COALESCE((SELECT SUM(json_extract(o.value,'$.scrap')) FROM json_each(s.data,'$.operations') o),0))) THEN RAISE(ABORT,'ERP_REWORK_CAPACITY') END;
END;
--> statement-breakpoint
DROP TRIGGER IF EXISTS erp_job_source_guard;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS erp_quote_quantity_guard_v2 BEFORE UPDATE OF data,stage ON crm_quotes BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM erp_work_orders w WHERE w.owner=OLD.owner AND w.quote_id=OLD.id AND w.stage<>'cancelled' AND json_extract(w.data,'$.rework.sourceJobId') IS NULL GROUP BY w.line_id HAVING SUM(w.quantity)>COALESCE((SELECT json_extract(l.value,'$.orderedQuantity') FROM json_each(NEW.data,'$.lines') l WHERE json_extract(l.value,'$.id')=w.line_id),0)) THEN RAISE(ABORT,'ERP_ORDER_LINKED') END;
 SELECT CASE WHEN NEW.stage='cancelled' AND EXISTS(SELECT 1 FROM erp_work_orders WHERE owner=OLD.owner AND quote_id=OLD.id AND stage NOT IN ('completed','cancelled')) THEN RAISE(ABORT,'ERP_ACTIVE_JOB') END;
END;

--> statement-breakpoint
DROP TRIGGER IF EXISTS erp_quote_quantity_guard;
