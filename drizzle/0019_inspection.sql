CREATE TABLE inspection_plan(owner TEXT NOT NULL,id TEXT NOT NULL,job TEXT NOT NULL,characteristic TEXT NOT NULL,low REAL NOT NULL,high REAL NOT NULL,unit TEXT NOT NULL,actor TEXT NOT NULL,PRIMARY KEY(owner,id),CHECK(low<=high));
--> statement-breakpoint
CREATE INDEX inspection_plan_job ON inspection_plan(owner,job);
--> statement-breakpoint
CREATE TABLE inspection_gauge(owner TEXT NOT NULL,id TEXT NOT NULL,name TEXT NOT NULL,expiry TEXT NOT NULL,certificate TEXT NOT NULL,PRIMARY KEY(owner,id),UNIQUE(owner,name,certificate));
--> statement-breakpoint
CREATE TABLE inspection_reading(owner TEXT NOT NULL,id TEXT NOT NULL,plan TEXT NOT NULL,gauge TEXT NOT NULL,value REAL NOT NULL,note TEXT NOT NULL,actor TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(owner,id),FOREIGN KEY(owner,plan) REFERENCES inspection_plan(owner,id),FOREIGN KEY(owner,gauge) REFERENCES inspection_gauge(owner,id));
--> statement-breakpoint
CREATE INDEX inspection_reading_plan ON inspection_reading(owner,plan);
--> statement-breakpoint
CREATE TRIGGER reading_calibration BEFORE INSERT ON inspection_reading WHEN NOT EXISTS(SELECT 1 FROM inspection_gauge WHERE owner=NEW.owner AND id=NEW.gauge AND expiry>=date('now','+3 hours')) BEGIN SELECT RAISE(ABORT,'CALIBRATION_EXPIRED'); END;
--> statement-breakpoint
CREATE VIEW inspection_status AS SELECT p.*,r.value,r.note,r.created_at,r.gauge,r.value BETWEEN p.low AND p.high AS ok FROM inspection_plan p LEFT JOIN inspection_reading r ON r.rowid=(SELECT max(x.rowid) FROM inspection_reading x WHERE x.owner=p.owner AND x.plan=p.id);
--> statement-breakpoint
CREATE TRIGGER inspection_release BEFORE UPDATE OF stage ON erp_work_orders WHEN NEW.stage='completed' AND coalesce(json_extract(NEW.data,'$.accepted'),0)>0 AND EXISTS(SELECT 1 FROM inspection_status WHERE owner=NEW.owner AND job=NEW.id AND ok IS NOT 1) BEGIN SELECT RAISE(ABORT,'INSPECTION_HOLD'); END;
