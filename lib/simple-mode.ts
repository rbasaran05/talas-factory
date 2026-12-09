import {isOrderFullyShipped,shippedOrderQuantity} from './order-status.ts';
import {allowed,type Access} from './access.ts';
import {NAV_ITEMS,canVisit,type AppView} from './navigation.ts';
import {validISODate,todayISO,type Quote,type QuoteLine,type QuoteStage,invoicedQuantity} from './quote-domain.ts';
const groups:[string,string,AppView[]][]=[
 ['sales','Teklif & Sipariş',['batch','quotes','orders']],['planning','Planlama',['capacity','machines']],
 ['finance','Finans',['ciro']],['reports','Raporlar',['performance','order-flow','reports']],
 ['knowledge','BilgiHane',['step-inspection','part-search','tools','materials']],
 ['management','Yönetim',['companies','settings','users','activity','reversal-requests','recycle']]];
export function simpleGroups(access:Access|null){
 return groups.map(([id,label,views])=>({id,label,items:views.filter(v=>canVisit(access,v)&&((v!=='reports'&&v!=='performance')||!!access&&allowed(access,'quotes'))).map(v=>({...NAV_ITEMS.find(n=>n.id===v)!,label:({batch:'Manuel teklif',machines:'Tezgâh parkuru ve maliyeti',capacity:'Tezgâh planı',settings:'Çalışma alanı ayarları'} as Partial<Record<AppView,string>>)[v]??NAV_ITEMS.find(n=>n.id===v)!.label}))})).filter(g=>g.items.length);
}
export type SimpleProduction={completedQuantity:number;lastStartedAt?:string;lastFinishedAt?:string;active?:{startedAt:string;quantity:number}};
export const SIMPLE_PRODUCTION_LABELS={ready:'Başlamadı',running:'Üretim sürüyor',done:'Üretim tamamlandı'} as const;
export function canRecordSimpleProduction(access:Access){return allowed(access,'quotes')&&(allowed(access,'editProduction')||allowed(access,'editPlanning'));}
export function simpleProductionStatus(q:Quote,l:QuoteLine):keyof typeof SIMPLE_PRODUCTION_LABELS{
 if(l.simpleProduction?.active)return 'running';
 return simpleOpenQuantity(q,l)>0?'ready':'done';
}
export function recordSimpleProduction(q:Quote,line:QuoteLine,action:'production-start'|'production-finish',now:string){
 if(q.stage==='cancelled'||line.orderedQuantity<=0)throw Error('Açık bir sipariş kalemi seçin.');
 const history=line.simpleProduction??{completedQuantity:0};
 if(action==='production-start'){
  if(history.active)throw Error('Bu parçada üretim zaten başladı.');
  if(!simpleOpenQuantity(q,line))throw Error('Bu parçada üretilecek açık adet yok.');
  return {simpleProduction:{...history,active:{startedAt:now,quantity:line.orderedQuantity}}};
 }
 if(!history.active)throw Error('Önce üretimi başlatın.');
 const elapsed=Math.max(0,Date.parse(now)-Date.parse(history.active.startedAt));
 const minutes=Math.round(((line.actualMinutes??0)+elapsed/60000)*100)/100;
 return {simpleProduction:{completedQuantity:Math.max(history.completedQuantity,history.active.quantity),lastStartedAt:history.active.startedAt,lastFinishedAt:now},actualMinutes:minutes};
}
export type Dispatch={number:string;date:string;quantity:number};
export function simpleShipped(line:QuoteLine){return (line.simpleDispatches??[]).reduce((sum,x)=>sum+x.quantity,0);}
const slipKey=(value:unknown)=>typeof value==='string'?value.trim().normalize('NFKC').toLocaleLowerCase('tr-TR').replaceAll('ı','i'):'';
export function simpleShipment(line:QuoteLine,other:number,input:Dispatch){
 if(!input.number.trim()||!validISODate(input.date)||input.date>todayISO())throw Error('Geçerli irsaliye numarası ve sevk tarihi girin.');
 if(!Number.isInteger(input.quantity)||input.quantity<1||input.quantity>line.orderedQuantity-simpleShipped(line)-other)throw Error('Sevk adedi açık sipariş miktarını aşıyor.');
 if(line.simpleDispatches?.some(d=>slipKey(d.number)===slipKey(input.number)))throw Error('Bu irsaliye bu parçaya zaten işlendi. Yeni sevk için farklı bir irsaliye numarası girin.');
 return {...input,number:input.number.trim()};
}
export function simpleShippedFor(q:Quote,l:QuoteLine){return shippedOrderQuantity(q,l);}
export function simpleStage(q:Quote):QuoteStage{
 if(q.stage==='cancelled')return 'cancelled';
 const ordered=q.lines.filter(l=>l.orderedQuantity>0);
 if(q.invoices.length){
  if(ordered.length&&ordered.every(l=>invoicedQuantity(q,l.id)>=l.orderedQuantity)&&q.invoices.every(i=>i.paidDate))return 'paid';
  return q.stage==='awaiting_payment'?'awaiting_payment':'invoiced';
 }
 if(ordered.length){
  if(q.stage==='completed'||ordered.every(l=>simpleShippedFor(q,l)>=l.orderedQuantity))return 'completed';
  return 'ordered';
 }
 return q.stage==='sent'?'sent':'quoted';
}
export function simpleOpenQuantity(q:Quote,l:QuoteLine){
 if(q.stage==='cancelled'||q.stage==='completed')return 0;
 return Math.max(0,l.orderedQuantity-Math.max(simpleShippedFor(q,l),invoicedQuantity(q,l.id),l.simpleProduction?.completedQuantity??0));
}
export const SIMPLE_STAGE_LABELS:Record<QuoteStage,string>={quoted:'Teklif çıkarıldı',sent:'Teklif gönderildi',ordered:'Sipariş alındı',completed:'Üretim tamamlandı',invoiced:'Fatura kaydedildi',awaiting_payment:'Ödeme bekleniyor',paid:'Tahsil edildi',cancelled:'İptal edildi'};
export function simpleFlow(q:Quote){return SIMPLE_STAGE_LABELS[simpleStage(q)];}

export const SIMPLE_QUOTE_STATUS_LABELS={quoted:'Teklif çıkarıldı',sent:'Teklif gönderildi',ordered:'Siparişe dönüştü',cancelled:'Teklif iptal edildi'} as const;
export function simpleQuoteStatus(q:Quote):keyof typeof SIMPLE_QUOTE_STATUS_LABELS {
 if(q.stage==='cancelled')return 'cancelled';
 if((q.stage!=='quoted'&&q.stage!=='sent')||simpleOrderStatus(q))return 'ordered';
 return q.stage==='sent'?'sent':'quoted';
}
export const SIMPLE_ORDER_STATUS_LABELS={
 ordered:'Sipariş alındı',in_production:'Üretime alındı',completed:'Üretimi tamamlandı',closed:'Sipariş kapalı',cancelled:'Sipariş iptal edildi'
} as const;
export type SimpleOrderStatus=keyof typeof SIMPLE_ORDER_STATUS_LABELS;
export function simpleOrderStatus(q:Quote):SimpleOrderStatus|null{
 const lines=q.lines.filter(l=>l.orderedQuantity>0);
 if(!lines.length)return null;
 if(q.stage==='cancelled')return 'cancelled';
 if(isOrderFullyShipped(q))return 'closed';
 if(lines.some(l=>l.simpleProduction?.active))return 'in_production';
 if(q.stage==='completed'||lines.every(l=>Math.max(l.simpleProduction?.completedQuantity??0,simpleShippedFor(q,l))>=l.orderedQuantity))return 'completed';
 if(q.workOrder||lines.some(l=>(l.simpleProduction?.completedQuantity??0)>0||simpleShippedFor(q,l)>0))return 'in_production';
 // Older finance records imply an existing order, not production completion.
 // An order reversal can retain quoted quantities on a sent quotation.
 if((q.stage==='quoted'||q.stage==='sent')&&!q.invoices.length)return null;
 return 'ordered';
}
export function canOpenCiroAfterShipment(access:Access,hasShipment:boolean){
 return hasShipment&&access.authMode!=='temporary'&&allowed(access,'editAccounting');
}
