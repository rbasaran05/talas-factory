import type {Quote} from './quote-domain.ts';
import type {ProductionJob} from './erp-domain.ts';
import {restoredStage} from './quote-workflow.ts';

export const reversalLabels={
 sent:'Müşteriye iletildi aşamasını geri al',quote:'Teklifi iptal et',restore:'Teklif iptalini kaldır',order:'Sipariş adetlerini geri al',
 job:'Kullanılmamış iş emrini iptal et',production:'Son operasyon kapanışını geri al',
 quality:'Kalite kapanışını geri al',shipment:'Sevkiyatı geri al',invoice:'Faturayı geri al',payment:'Tahsilatı geri al'
} as const;
export type ReversalKind=keyof typeof reversalLabels;
export const isJobKind=(k:ReversalKind)=>k==='job'||k==='quality'||k==='production';
export type Candidate={id:string;item:string;revision:number;label:string};

export function reverseQuote(original:Quote,kind:ReversalKind,item:string):Quote {
 const q=structuredClone(original);
 if(kind==='restore'){
  if(q.stage!=='cancelled')throw Error('Teklif iptal durumunda değil.');
  q.stage=restoredStage(q);delete q.stageBeforeCancel;return q;
 }
 if(q.stage==='cancelled')throw Error('Önce teklif iptalinin kaldırılmasını talep edin.');
 if(kind==='sent'){if(q.stage!=='sent'||q.lines.some(l=>l.orderedQuantity>0)||q.invoices.length)throw Error('Yalnız siparişsiz, iletilmiş teklif geri alınabilir.');q.stage='quoted';return q;}
 if(kind==='payment'||kind==='invoice'){
  const invoice=q.invoices.find(i=>i.id===item);
  if(!invoice)throw Error('Fatura kaydı bulunamadı.');
  if(kind==='payment'){
   if(!invoice.paidDate&&!invoice.receipts?.length)throw Error('Bu faturanın tahsilatı yok.');
   invoice.receipts?.pop();invoice.paidDate=null;
  }else{
   if(invoice.paidDate||invoice.receipts?.length)throw Error('Önce bu faturanın tahsilatını geri alın.');
   q.invoices=q.invoices.filter(i=>i.id!==item);
  }
  q.stage=q.invoices.length?'invoiced':'ordered';return q;
 }
 if((kind==='order'||kind==='quote')&&q.lines.some(l=>l.simpleDispatches?.some(d=>d.quantity>0)))throw Error('Atölye üzerinden kaydedilmiş bağlı sevk var; sipariş adetleri geri alınamaz.');
 if(kind==='order'&&q.lines.some(l=>l.simpleProduction?.active||(l.simpleProduction?.completedQuantity??0)>0))throw Error('Atölye üzerinden girilmiş bağlı üretim kaydı var; sipariş adetleri geri alınamaz.');
 if(q.invoices.length)throw Error('Önce bağlı tahsilatları ve faturaları geri alın.');
 if(kind==='order'){
  if(!q.lines.some(l=>l.orderedQuantity>0))throw Error('Kayıtlı sipariş adedi yok.');
  for(const l of q.lines){l.orderedQuantity=0;delete l.requestedDeliveryDate;}
  delete q.workOrder;q.stage=q.stageBeforeOrder??'quoted';delete q.stageBeforeOrder;return q;
 }
 if(kind==='quote'){
  if(q.lines.some(l=>l.orderedQuantity>0))throw Error('Önce sipariş adetlerini geri alın.');
  q.stageBeforeCancel=q.stage;q.stage='cancelled';return q;
 }
 throw Error('Teklif için işlem geçersiz.');
}

export function reverseJob(original:ProductionJob,kind:ReversalKind,now:string):ProductionJob{
 const job=structuredClone(original);
 if(kind==='quality'){
  if(job.stage!=='completed')throw Error('Geri alınabilecek kalite kapanışı yok.');
  job.stage='quality';job.accepted=0;job.rejected=0;job.qualityNote='';
 }else if(kind==='production'){
  if(!['quality','in_progress'].includes(job.stage))throw Error('Önce kalite kapanışını veya bekletmeyi kaldırın.');
  const index=job.operations.map(o=>o.done).lastIndexOf(true);
  if(index<0)throw Error('Tamamlanmış operasyon yok.');
  if(job.operations.slice(index+1).some(o=>o.updatedAt||o.startedAt||o.done||o.good||o.scrap||o.actualMinutes))throw Error('Sonraki operasyonda gerçekleşme var. Önce bağlı operasyonu inceleyin.');
  const op=job.operations[index];if(op.beforeClose){Object.assign(op,op.beforeClose);delete op.beforeClose;}else op.updatedAt=now;
  op.done=false;job.stage='in_progress';
 }else if(kind==='job'){
  if(job.stage==='cancelled'||job.operations.some(o=>o.startedAt||o.done||o.actualMinutes||o.good||o.scrap))throw Error('Gerçekleşmesi bulunan iş emri iptal edilemez. Üretim geçmişini inceleyin.');
  job.stage='cancelled';
 }else throw Error('İş emri için işlem geçersiz.');
 return job;
}
