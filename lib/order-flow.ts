import {allowed,type Access} from './access.ts';
import {formatMoney,invoiceableQuantity,invoicedQuantity,outstandingCents,type Quote} from './quote-domain.ts';
import type {ProductionJob} from './erp-domain.ts';

export const FLOW_STAGES=['Teklif','Sipariş','İş emri','Üretim','Kalite','Sevkiyat','Fatura','Tahsilat'] as const;
type State='done'|'partial'|'open'|'waiting'|'closed'|'restricted';
export type FlowStep={state:State;text:string};
export type FlowLink={view:'quotes'|'erp'|'kiosk'|'quality'|'shipment'|'finance'|'work-order';id:string;label:string};
export type FlowRecord={id:string;number:string;customer:string;steps:FlowStep[];next:FlowLink|null;cancelled:boolean};
export type FlowJob=Pick<ProductionJob,'id'|'lineId'|'stage'|'quantity'|'accepted'|'rejected'|'rework'|'operations'>;
export type ShippedLine={lineId:string;quantity:number};
const total=(values:number[])=>values.reduce((n,v)=>n+v,0);
const measure=(n:number,target:number,text:string):FlowStep=>({state:target>0&&n>=target?'done':n>0?'partial':'waiting',text});
const restricted:FlowStep={state:'restricted',text:'Erişim yok'};
export function orderFlow(q:Quote,allJobs:FlowJob[],shipments:ShippedLine[],access:Access):FlowRecord{
 const sales=allowed(access,'quotes'),erp=allowed(access,'erp'),produce=erp&&allowed(access,'editProduction'),quality=erp&&allowed(access,'editQuality');
 const jobs=allJobs.filter(j=>j.stage!=='cancelled'),ordered=total(q.lines.map(l=>l.orderedQuantity)),offered=total(q.lines.map(l=>l.quantity));
 const assigned=total(jobs.filter(j=>!j.rework).map(j=>j.quantity));
 const ops=jobs.flatMap(j=>j.operations),finished=ops.filter(o=>o.done).length;
 const accepted=total(jobs.map(j=>j.accepted)),rejected=total(jobs.map(j=>j.rejected)),reviewed=jobs.filter(j=>j.stage==='completed').length;
 const shipped=total(shipments.map(s=>s.quantity)),invoiced=total(q.lines.map(l=>invoicedQuantity(q,l.id)));
 const fullyInvoiced=ordered>0&&q.lines.every(l=>invoicedQuantity(q,l.id)>=l.orderedQuantity);
 const partiallyPaid=q.invoices.some(i=>!!i.receipts?.length&&!i.paidDate);const paid=q.invoices.filter(i=>!!i.paidDate).length,paidAll=q.invoices.length>0&&paid===q.invoices.length;
 const cancelled=q.stage==='cancelled',qualityJob=jobs.find(j=>j.stage==='quality'),productionJob=jobs.find(j=>['released','in_progress','planned','on_hold'].includes(j.stage));
 const shippable=q.lines.some(line=>{
  const n=total(shipments.filter(s=>s.lineId===line.id).map(s=>s.quantity));
  return Math.min(line.orderedQuantity,total(jobs.filter(j=>j.lineId===line.id&&j.stage==='completed').map(j=>j.accepted)))>n;
 });
 const withShipments={...q,shippedQuantities:Object.fromEntries(shipments.map(s=>[s.lineId,s.quantity]))};
 const invoiceReady=q.lines.some(l=>invoiceableQuantity(withShipments,l)>0);
 const steps:FlowStep[]=[
  sales?{state:cancelled?'closed':'done',text:cancelled?'İptal edildi':q.stage==='quoted'?'Teklif hazır':q.stage==='sent'?'Gönderildi':'Teklif kayıtlı'}:restricted,
  sales?measure(ordered,offered,ordered?ordered+' / '+offered+' adet siparişte':'Sipariş bekliyor'):restricted,
  erp?measure(assigned,ordered,assigned?assigned+' / '+ordered+' adet iş emrinde':'İş emri bekliyor'):restricted,
  erp?{...measure(finished,ops.length,ops.length?finished+' / '+ops.length+' operasyon bitti':'Rota bekliyor'),...(finished===0&&ops.some(o=>o.startedAt||o.actualMinutes>0)?{state:'open' as const}:finished>0&&assigned<ordered?{state:'partial' as const}:{})}:restricted,
  erp?{...measure(reviewed,jobs.length,accepted+' kabul · '+rejected+' ret'+(qualityJob?' · kontrol bekliyor':'')),...(qualityJob&&!reviewed?{state:'open' as const}:reviewed>0&&assigned<ordered?{state:'partial' as const}:{})}:restricted,
  erp&&sales?measure(shipped,ordered,shipped+' / '+ordered+' adet sevk edildi'):restricted,
  sales?{state:fullyInvoiced?'done':invoiced?'partial':'waiting',text:invoiced+' / '+ordered+' adet faturalandı'}:restricted,
  sales?{state:paidAll&&fullyInvoiced?'done':paid>0||partiallyPaid?'partial':q.invoices.length?'open':'waiting',text:q.invoices.length?paid+' / '+q.invoices.length+' fatura tahsil edildi · Açık '+formatMoney(outstandingCents(q),q.currency):'Fatura bekliyor'}:restricted
 ];
 let next:FlowLink|null=null;
 const link=(view:FlowLink['view'],id:string,label:string)=>({view,id,label});
 if(!cancelled){
  if(!ordered&&sales&&allowed(access,'editSales'))next=link('quotes',q.id,q.stage==='quoted'?'Teklifi aç':'Siparişe alınacak kalemleri seç');
  else if(ordered>assigned&&sales&&erp&&allowed(access,'editPlanning'))next=link('work-order',q.id,'İş emri oluştur');
  else if(quality&&qualityJob)next=link('quality',qualityJob.id,'Kalite sonucunu gir');
  else if(erp&&sales&&allowed(access,'editShipment')&&shippable)next=link('shipment',q.id,'Sevkiyat kaydet');
  else if(erp&&allowed(access,'editPlanning')&&productionJob?.stage==='planned')next=link('erp',productionJob.id,'İş emrini hazırla');
  else if(produce&&productionJob)next=link(['planned','on_hold'].includes(productionJob.stage)?'erp':'kiosk',productionJob.id,productionJob.stage==='planned'?'İş emrini hazırla':productionJob.stage==='on_hold'?'Bekletilen iş emrini aç':'Üretim kaydını aç');
  else if(sales&&allowed(access,'editAccounting')&&invoiceReady)next=link('finance',q.id,'Fatura kaydet');
  else if(sales&&allowed(access,'editAccounting')&&q.invoices.some(i=>!i.paidDate))next=link('finance',q.id,'Tahsilat kaydet');
  else if(erp&&jobs.some(j=>j.stage==='completed'&&(j.rejected>0||j.operations.some(o=>o.scrap>0)))&&accepted<ordered&&produce){const loss=jobs.find(j=>j.stage==='completed'&&(j.rejected>0||j.operations.some(o=>o.scrap>0)))!;next=link('erp',loss.id,'Eksik üretimi incele');}
 }
 const stop=q.stageBeforeCancel==='paid'||q.stageBeforeCancel==='awaiting_payment'?7:q.stageBeforeCancel==='invoiced'?6:q.stageBeforeCancel==='completed'?3:q.stageBeforeCancel==='ordered'?1:0;
 return {id:q.id,number:q.number,customer:q.customer.name,steps:cancelled?steps.map((s,i)=>i>=stop?{state:'closed',text:i===stop?'İptal edildi':''}:i===0&&sales?{state:'done',text:'Teklif kayıtlı'}:s):steps,next,cancelled};
}
