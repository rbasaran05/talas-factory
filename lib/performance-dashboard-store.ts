import {allowed,type Access} from './access.ts';
import {RecordError} from './crm-store.ts';
import {validISODate} from './quote-domain.ts';
import {searchSQL,searchText} from './workspace-lists.ts';
import type {PerformanceDashboardData,ProductionMonth,SalesMonth} from './performance-dashboard.ts';

/** Only monthly aggregates leave the server. Dates define a quote cohort, not event dates. */
export async function performanceDashboard(db:D1Database,access:Access,mode:PerformanceDashboardData['mode'],params:URLSearchParams):Promise<PerformanceDashboardData>{
 const canSales=allowed(access,'quotes'),canProduction=mode==='simple'?canSales:allowed(access,'erp');
 if(!canSales&&!canProduction)throw new RecordError(403,'Bu gösterge paneli için teklif veya üretim yetkisi gerekli.');
 const from=params.get('from')??'',to=params.get('to')??'';
 if(!validISODate(from)||!validISODate(to)||from>to||(Date.parse(to)-Date.parse(from))/86400000>365)throw new RecordError(422,'En fazla 366 günlük geçerli bir teklif dönemi seçin.');
 const part=searchText(params.get('part')??''),customer=searchText(params.get('customer')??'');
 const scope=`SELECT q.id,q.owner,q.stage,q.data,substr(json_extract(q.data,'$.date'),1,7) month
 FROM crm_quotes q WHERE q.owner=? AND q.deleted_at IS NULL AND q.stage<>'cancelled'
 AND json_extract(q.data,'$.date') BETWEEN ? AND ?
 AND (?='' OR instr(${searchSQL("json_extract(q.data,'$.customer.name')")},?)>0)`;
 const args=[access.ownerId,from,to,customer,customer,part,part];
 const lineMatch=`(?='' OR instr(${searchSQL("json_extract(l.value,'$.partNo')")},?)>0)`;
 const ordered="CASE WHEN q.stage IN ('ordered','completed','invoiced','awaiting_payment','paid') THEN MAX(0,COALESCE(json_extract(l.value,'$.orderedQuantity'),0)) ELSE 0 END";
 const sales=canSales?db.prepare(`WITH scope AS (${scope}), lines AS (
  SELECT q.id,q.month,MAX(0,COALESCE(json_extract(l.value,'$.quantity'),0)) offered,${ordered} ordered
  FROM scope q,json_each(q.data,'$.lines') l WHERE ${lineMatch}
 ) SELECT month,COUNT(DISTINCT id) quotes,SUM(offered) offeredPieces,
 COUNT(DISTINCT CASE WHEN ordered>0 THEN id END) orders,SUM(ordered) orderedPieces FROM lines GROUP BY month ORDER BY month`)
 .bind(...args).all<SalesMonth>().then(r=>r.results):Promise.resolve(null);
 const simpleProduction=`WITH scope AS (${scope}), lines AS (
  SELECT q.month,${ordered} ordered,
   json_extract(l.value,'$.plannedMachineId') machine,
   COALESCE(json_extract(l.value,'$.plannedMinutes'),0) planned,
   COALESCE(json_extract(l.value,'$.actualMinutes'),0) actual,
   MIN(${ordered},MAX(0,COALESCE(json_extract(l.value,'$.simpleProduction.completedQuantity'),0))) done
  FROM scope q,json_each(q.data,'$.lines') l WHERE ${lineMatch}
 ), work AS (
  SELECT *,CASE WHEN done>0 AND planned>0 AND actual>0 AND done=ordered THEN 1 ELSE 0 END measured FROM lines WHERE ordered>0
 ) SELECT month,SUM(CASE WHEN machine IS NOT NULL AND machine<>'' THEN ordered ELSE 0 END) plannedPieces,
 SUM(done) producedPieces,SUM(done>0) finished,SUM(measured) compared,
 ROUND(SUM(CASE WHEN measured=1 THEN planned*done ELSE 0 END),2) planMinutes,
 ROUND(SUM(CASE WHEN measured=1 THEN actual ELSE 0 END),2) actualMinutes FROM work GROUP BY month ORDER BY month`;
 const professionalProduction=`WITH scope AS (${scope}), jobs AS (
  SELECT q.month,j.id,j.quantity,j.data FROM scope q
  JOIN erp_work_orders j ON j.owner=q.owner AND j.quote_id=q.id
  WHERE j.deleted_at IS NULL AND j.stage<>'cancelled' AND json_extract(j.data,'$.rework.sourceJobId') IS NULL
  AND (?='' OR instr(${searchSQL("json_extract(j.data,'$.partNo')")},?)>0)
 ), ops AS (
  SELECT j.id,
   MIN(COALESCE(json_extract(o.value,'$.done'),0)) done,
   MIN(COALESCE(json_extract(o.value,'$.actualMinutes'),0)>0 AND
       COALESCE(json_extract(o.value,'$.plannedMinutes'),0)+COALESCE(json_extract(o.value,'$.setupMinutes'),0)>0) measured,
   SUM(COALESCE(json_extract(o.value,'$.actualMinutes'),0)) actual,
   SUM(COALESCE(json_extract(o.value,'$.plannedMinutes'),0)*(MAX(0,COALESCE(json_extract(o.value,'$.good'),0))+MAX(0,COALESCE(json_extract(o.value,'$.scrap'),0)))
       +COALESCE(json_extract(o.value,'$.setupMinutes'),0)) planned
  FROM jobs j,json_each(j.data,'$.operations') o GROUP BY j.id
 ), work AS (
  SELECT j.month,j.quantity,COALESCE(o.done,0) done,(o.done=1 AND o.measured=1 AND o.planned>0) measured,o.actual,o.planned,
   MIN(j.quantity,MAX(0,COALESCE(json_extract(j.data,'$.operations[#-1].good'),0))) produced
  FROM jobs j LEFT JOIN ops o ON o.id=j.id
 )
 SELECT month,SUM(quantity) plannedPieces,SUM(CASE WHEN done=1 THEN produced ELSE 0 END) producedPieces,
 SUM(done) finished,SUM(CASE WHEN measured THEN 1 ELSE 0 END) compared,
 ROUND(SUM(CASE WHEN measured THEN planned ELSE 0 END),2) planMinutes,
 ROUND(SUM(CASE WHEN measured THEN actual ELSE 0 END),2) actualMinutes FROM work GROUP BY month ORDER BY month`;
 const production=canProduction?db.prepare(mode==='simple'?simpleProduction:professionalProduction).bind(...args).all<ProductionMonth>().then(r=>r.results):Promise.resolve(null);
 const [s,p]=await Promise.all([sales,production]);return {mode,sales:s,production:p};
}
