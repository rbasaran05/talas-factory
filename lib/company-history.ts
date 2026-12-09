import {validISODate,todayISO,type Invoice,type Quote,type Currency} from './quote-domain.ts';
import {balance} from './receipts.ts';

export type ShipmentFact={quoteId:string;lineId:string;quantity:number;date:string};
export type CompanyCounts={quotes:number;orders:number};
type Timing={onTime:number;late:number;open:number;unmeasured:number;openLate:number};
type CurrencyTotals={currency:Currency;billed:number;paid:number;open:number};
export type CompanyHistory=CompanyCounts&{delivery:Timing;finance?:{invoices:number;payment:Timing;totals:CurrencyTotals[]}};
const blankTiming=():Timing=>({onTime:0,late:0,open:0,unmeasured:0,openLate:0});
export function shipmentRecordDate(createdAt:string){
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(createdAt)||!validISODate(createdAt.slice(0,10)))return '';
 const d=new Date(createdAt);return !Number.isFinite(+d)?'':todayISO(d);
}
function dateAtQuantity(events:{date:string;quantity:number}[],threshold:number){
 if(!events.length||events.some(e=>!validISODate(e.date)))return '';
 let qty=0;
 for(const event of [...events].sort((a,b)=>a.date.localeCompare(b.date))){
  qty+=event.quantity;if(qty>=threshold)return event.date;
 }
 return '';
}
function paymentRecordDate(i:Invoice){
 if(!i.receipts?.length)return validISODate(i.paidDate??'')?i.paidDate!:'';
 return dateAtQuantity(i.receipts.filter(r=>r.amountCents>0).map(r=>({date:r.date,quantity:r.amountCents})),i.amountCents);
}
export function companyHistory(quotes:Pick<Quote,'id'|'stage'|'currency'|'lines'|'invoices'>[],erp:ShipmentFact[],allowFinance:boolean,today=todayISO()):CompanyHistory{
 const orders=quotes.filter(q=>!['quoted','sent','cancelled'].includes(q.stage)&&q.lines.some(l=>l.orderedQuantity>0));
 const delivery=blankTiming(), result:CompanyHistory={quotes:quotes.length,orders:orders.length,delivery};
 const byLine=new Map<string,ShipmentFact[]>();
 for(const row of erp){const key=row.quoteId+'/'+row.lineId;const list=byLine.get(key)??[];list.push(row);byLine.set(key,list);}
 for(const q of orders){
  const lines=q.lines.filter(l=>l.orderedQuantity>0);
  const allScoped=lines.every(l=>validISODate(l.requestedDeliveryDate??''));
  const states=lines.map(l=>{
   const events=[...(l.simpleDispatches??[]),...(byLine.get(q.id+'/'+l.id)??[])].filter(x=>Number.isInteger(x.quantity)&&x.quantity>0);
   const complete=events.reduce((sum,e)=>sum+e.quantity,0)>=l.orderedQuantity;
   return {complete,when:complete?dateAtQuantity(events,l.orderedQuantity):'',deadline:l.requestedDeliveryDate??''};
  });
  if(states.some(s=>!s.complete)){
   delivery.open++;
   if(states.some(s=>!s.complete&&validISODate(s.deadline)&&s.deadline<today))delivery.openLate++;
  }else if(!allScoped||states.some(s=>!s.when)){delivery.unmeasured++;}
  else if(states.some(s=>s.when>s.deadline)){delivery.late++;}
  else{delivery.onTime++;}
 }
 if(allowFinance){
  const payment=blankTiming(),totals=new Map<Currency,CurrencyTotals>();let invoices=0;
  for(const q of quotes)for(const invoice of q.invoices){
   invoices++;
   const total=totals.get(q.currency)??{currency:q.currency,billed:0,paid:0,open:0};
   const open=Math.max(0,balance(invoice));
   total.billed+=invoice.amountCents;total.paid+=invoice.amountCents-open;total.open+=open;totals.set(q.currency,total);
   const hasDue=validISODate(invoice.dueDate??'');
   if(open){payment.open++;if(hasDue&&invoice.dueDate<today)payment.openLate++;continue;}
   const when=paymentRecordDate(invoice);
   if(!hasDue||!when){payment.unmeasured++;continue;}
   if(when>invoice.dueDate)payment.late++;else payment.onTime++;
  }
  result.finance={invoices,payment,totals:[...totals.values()].sort((a,b)=>a.currency.localeCompare(b.currency))};
 }
 return result;
}
