import {matchesRecord,recordTerm,type RecordFilters} from './record-filters.ts';
import {STAGES,quoteTotal,type Quote,type QuoteStage} from './quote-domain.ts';
import type {PageRow} from './page-report.ts';
export type QuoteListStage='pending'|'all'|QuoteStage;
export function isPendingQuoteStage(stage:QuoteStage){return stage==='quoted'||stage==='sent';}
export const QUOTE_PAGE_SIZE=24;
export const quoteFields=(q:Quote,orderedOnly=false)=>({date:q.date,customer:q.customer.name,parts:q.lines.filter(l=>!orderedOnly||l.orderedQuantity>0).map(l=>l.partNo)});
export function filterQuotes(quotes:Quote[],status:QuoteListStage,filters:RecordFilters,query:string,orderedOnly=false,stageOf:(q:Quote)=>QuoteStage=q=>q.stage){
 const term=recordTerm(query);
 return quotes.filter(q=>{
  const stage=stageOf(q);
  if(status==='pending'?!isPendingQuoteStage(stage):status!=='all'&&stage!==status)return false;
  const fields=quoteFields(q,orderedOnly);
  return matchesRecord(fields,filters)&&(!term||[q.number,fields.customer,...fields.parts].some(s=>recordTerm(s).includes(term)));
 });
}
export function quoteReportRow(q:Quote):PageRow{
 const fields=quoteFields(q);
 return {group:STAGES[q.stage],fields,headings:['Teklif no','Tarih','Müşteri','Parça numaraları','Kalem','Toplam (KDV hariç)','Döviz'],
  cells:[q.number,q.date,q.customer.name,fields.parts.join(', '),q.lines.length,quoteTotal(q)/100,q.currency]};
}
export function pageSlice<T>(items:T[],page:number,size=QUOTE_PAGE_SIZE){return items.slice(page*size,(page+1)*size);}
export async function loadQuotePages(first:Quote[],cursor:string|null,more:(cursor:string)=>Promise<{quotes:Quote[];cursor:string|null}>,active=()=>true){
 const rows=new Map(first.map(q=>[q.id,q])),seen=new Set<string>();
 while(cursor&&active()){
  if(seen.has(cursor))throw Error('Sayfalama anahtarı yinelendi; listeyi yenileyin.');
  seen.add(cursor);
  const next=await more(cursor);
  for(const quote of next.quotes)if(!rows.has(quote.id))rows.set(quote.id,quote);
  cursor=next.cursor;
 }
 return [...rows.values()];
}
