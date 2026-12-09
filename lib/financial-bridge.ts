import {invoicedQuantity,type Quote} from './quote-domain.ts';
import {simpleShipped} from './simple-mode.ts';
import {balance} from './receipts.ts';
export function reconcileOrder(q:Quote,shipments:{lineId:string;quantity:number}[]){
 return {id:q.id,number:q.number,currency:q.currency,seller:q.issuer,buyer:q.customer,
  lines:q.lines.filter(l=>l.orderedQuantity>0).map(l=>{
   const shipped=shipments.filter(s=>s.lineId===l.id).reduce((n,s)=>n+s.quantity,0)+simpleShipped(l),invoiced=invoicedQuantity(q,l.id);
   return {id:l.id,part:l.partNo,ordered:l.orderedQuantity,shipped,invoiced,simpleDispatches:l.simpleDispatches??[],invoiceable:Math.max(0,shipped-invoiced),unshipped:Math.max(0,l.orderedQuantity-shipped)};
  }),
  invoices:q.invoices.map(i=>({...i,openCents:balance(i),collectedCents:i.amountCents-balance(i)}))
 };
}
