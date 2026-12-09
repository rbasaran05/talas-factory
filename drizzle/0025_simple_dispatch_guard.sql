CREATE TRIGGER IF NOT EXISTS simple_dispatch_capacity BEFORE INSERT ON erp_shipment_lines
WHEN EXISTS (SELECT 1 FROM crm_quotes q,json_each(q.data,'$.lines') l
 WHERE q.owner=NEW.owner AND q.id=NEW.quote_id AND json_extract(l.value,'$.id')=NEW.line_id
 AND json_array_length(l.value,'$.simpleDispatches')>0
 AND NEW.quantity+COALESCE((SELECT SUM(quantity) FROM erp_shipment_lines WHERE owner=NEW.owner AND quote_id=NEW.quote_id AND line_id=NEW.line_id),0)
 +(SELECT SUM(json_extract(d.value,'$.quantity')) FROM json_each(l.value,'$.simpleDispatches') d)>json_extract(l.value,'$.orderedQuantity'))
BEGIN SELECT RAISE(ABORT,'SHIPMENT_CAPACITY'); END;
