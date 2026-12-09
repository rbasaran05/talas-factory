CREATE TABLE inspection_lot(owner TEXT NOT NULL,plan TEXT NOT NULL,lot TEXT NOT NULL,PRIMARY KEY(owner,plan),FOREIGN KEY(owner,plan) REFERENCES inspection_plan(owner,id),FOREIGN KEY(owner,lot) REFERENCES stock_lots(owner,id));
--> statement-breakpoint
CREATE VIEW held_lots AS SELECT DISTINCT l.owner,l.lot FROM inspection_lot l JOIN inspection_status s ON s.owner=l.owner AND s.id=l.plan WHERE s.ok=0;
--> statement-breakpoint
CREATE TRIGGER stock_quarantine BEFORE INSERT ON stock_moves WHEN NEW.kind IN ('reserve','consume') AND EXISTS(SELECT 1 FROM held_lots WHERE owner=NEW.owner AND lot=NEW.lot) BEGIN SELECT RAISE(ABORT,'LOT_HOLD'); END;
--> statement-breakpoint
CREATE TRIGGER shipment_quarantine BEFORE INSERT ON erp_shipment_lines WHEN EXISTS(SELECT 1 FROM stock_moves m JOIN held_lots h ON h.owner=m.owner AND h.lot=m.lot WHERE m.owner=NEW.owner AND m.job=NEW.job_id AND m.kind='consume') BEGIN SELECT RAISE(ABORT,'LOT_HOLD'); END;
