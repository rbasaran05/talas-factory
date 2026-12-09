type MovementRow = {
 id:string; kind:'receipt'|'reserve'|'consume'|'release'|'gain'|'loss';
 qty:number; note:string; created_at:string; material:string;
 heat:string; unit:string; rack:string; job:string|null; shipmentNumbers:string;
};

// The ledger's grain is one row per movement. A shipment is a link to the
// work order, not a new consumption nor a per-shipment allocation of that lot.
export async function readStockMovements(db:D1Database,owner:string,q:string) {
 const {results}=await db.prepare(`WITH recent AS (
  SELECT m.id,m.owner,m.kind,m.qty,m.note,m.created_at,m.job jobId,m.rowid movementOrder,
   l.material,l.heat,l.unit,l.rack,j.number job
  FROM stock_moves m JOIN stock_lots l ON l.owner=m.owner AND l.id=m.lot
  LEFT JOIN erp_work_orders j ON j.owner=m.owner AND j.id=m.job
  WHERE m.owner=? AND (
   instr(lower(l.heat||' '||l.material||' '||l.rack||' '||l.certificate||' '||coalesce(j.number,'')),lower(?))>0
   OR (m.kind='consume' AND EXISTS (
    SELECT 1 FROM erp_shipment_lines sl JOIN erp_shipments s ON s.owner=sl.owner AND s.id=sl.shipment_id
    WHERE sl.owner=m.owner AND sl.job_id=m.job AND json_extract(s.data,'$.reversedAt') IS NULL
     AND instr(lower(json_extract(s.data,'$.number')),lower(?))>0
   ))
  )
  ORDER BY m.created_at DESC,m.rowid DESC LIMIT 200
 )
 SELECT r.id,r.kind,r.qty,r.note,r.created_at,r.material,r.heat,r.unit,r.rack,r.job,
  CASE WHEN r.kind='consume' THEN (
   SELECT json_group_array(number) FROM (
    SELECT json_extract(s.data,'$.number') number
    FROM erp_shipment_lines sl JOIN erp_shipments s ON s.owner=sl.owner AND s.id=sl.shipment_id
    WHERE sl.owner=r.owner AND sl.job_id=r.jobId AND json_extract(s.data,'$.reversedAt') IS NULL
     AND json_type(s.data,'$.number')='text'
    ORDER BY s.created_at DESC,s.id DESC
   )
  ) ELSE '[]' END shipmentNumbers
 FROM recent r ORDER BY r.created_at DESC,r.movementOrder DESC`).bind(owner,q,q).all<MovementRow>();
 return results.map(({shipmentNumbers,...row})=>({...row,shipments:JSON.parse(shipmentNumbers) as string[]}));
}
