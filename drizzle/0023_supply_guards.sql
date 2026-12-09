CREATE TRIGGER pending_material_request BEFORE INSERT ON supply_events WHEN json_extract(NEW.event,'$.action')='request' AND json_extract(NEW.event,'$.sourceJob') IS NOT NULL BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM supply_events origin JOIN supply_events latest ON latest.owner=origin.owner AND latest.record=origin.record
 WHERE origin.owner=NEW.owner AND origin.revision=1 AND json_extract(origin.event,'$.sourceJob')=json_extract(NEW.event,'$.sourceJob') AND json_extract(origin.event,'$.name')=json_extract(NEW.event,'$.name') AND json_extract(origin.event,'$.unit')=json_extract(NEW.event,'$.unit')
 AND latest.revision=(SELECT MAX(revision) FROM supply_events x WHERE x.owner=origin.owner AND x.record=origin.record) AND json_extract(latest.state,'$.stage')='requested') THEN RAISE(ABORT,'PENDING_REQUEST') END;
END;
--> statement-breakpoint
CREATE TRIGGER outside_capacity BEFORE INSERT ON supply_events WHEN json_extract(NEW.event,'$.action')='send' BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM erp_work_orders j WHERE j.owner=NEW.owner AND j.id=json_extract(NEW.event,'$.job') AND j.deleted_at IS NULL AND j.stage<>'cancelled'
 AND EXISTS(SELECT 1 FROM stock_moves m WHERE m.owner=j.owner AND m.job=j.id AND m.kind='consume' AND m.lot=json_extract(NEW.event,'$.lot'))
 AND NOT EXISTS(SELECT 1 FROM held_lots h WHERE h.owner=j.owner AND h.lot=json_extract(NEW.event,'$.lot'))
 AND j.quantity>=json_extract(NEW.event,'$.quantity')+COALESCE((SELECT SUM(json_extract(e.state,'$.open')) FROM supply_events e WHERE e.owner=j.owner AND json_extract(e.state,'$.job')=j.id AND e.revision=(SELECT MAX(revision) FROM supply_events x WHERE x.owner=e.owner AND x.record=e.record)),0)) THEN RAISE(ABORT,'OUTSIDE_CAPACITY') END;
END;
