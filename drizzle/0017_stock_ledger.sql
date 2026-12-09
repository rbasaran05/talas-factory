CREATE TABLE stock_lots(
 owner TEXT NOT NULL,id TEXT NOT NULL,material TEXT NOT NULL,heat TEXT NOT NULL,rack TEXT NOT NULL,certificate TEXT NOT NULL,
 unit TEXT NOT NULL CHECK(unit IN ('kg','adet','m')), PRIMARY KEY(owner,id), UNIQUE(owner,material,heat,rack,unit)
);
--> statement-breakpoint
CREATE TABLE stock_moves(
 owner TEXT NOT NULL,id TEXT NOT NULL,lot TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('receipt','reserve','release','consume','gain','loss')),
 job TEXT NOT NULL,qty INTEGER NOT NULL CHECK(typeof(qty)='integer' AND qty>0 AND qty<=1000000000000),
 actor TEXT NOT NULL,note TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(owner,id), FOREIGN KEY(owner,lot) REFERENCES stock_lots(owner,id)
);
--> statement-breakpoint
CREATE INDEX stock_moves_lot ON stock_moves(owner,lot,job);
--> statement-breakpoint
CREATE VIEW stock_balance AS SELECT l.*,
 COALESCE(SUM(CASE WHEN m.kind IN ('receipt','gain') THEN qty WHEN m.kind IN ('consume','loss') THEN -qty ELSE 0 END),0) physical,
 COALESCE(SUM(CASE WHEN m.kind='reserve' THEN qty WHEN m.kind IN ('release','consume') THEN -qty ELSE 0 END),0) reserved
 FROM stock_lots l LEFT JOIN stock_moves m ON m.owner=l.owner AND m.lot=l.id GROUP BY l.owner,l.id;
--> statement-breakpoint
CREATE TRIGGER stock_move_guard BEFORE INSERT ON stock_moves BEGIN
 SELECT CASE WHEN NEW.kind IN ('reserve','loss') AND NEW.qty>(SELECT physical-reserved FROM stock_balance WHERE owner=NEW.owner AND id=NEW.lot)
 THEN RAISE(ABORT,'STOCK_BALANCE') END;
 SELECT CASE WHEN NEW.kind IN ('consume','release') AND NEW.qty>(SELECT COALESCE(SUM(CASE WHEN kind='reserve' THEN qty WHEN kind IN ('consume','release') THEN -qty ELSE 0 END),0) FROM stock_moves WHERE owner=NEW.owner AND lot=NEW.lot AND job=NEW.job)
 THEN RAISE(ABORT,'STOCK_RESERVATION') END;
END;
