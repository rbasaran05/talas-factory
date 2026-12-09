import {balance} from './receipts.ts';
import type {Invoice} from './quote-domain.ts';
export function dueProfile(invoices:Invoice[],today:string){
 const buckets=[0,0,0,0];
 for(const invoice of invoices){
  const days=Math.round((Date.parse(invoice.dueDate)-Date.parse(today))/86400000);
  buckets[days<0?0:days<=7?1:days<=30?2:3]+=balance(invoice);
 }
 return buckets;
}
