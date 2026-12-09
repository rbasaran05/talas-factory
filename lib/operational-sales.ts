import {STAGES,invoicedQuantity,type Quote,type QuoteStage} from './quote-domain.ts';
export const OPERATIONAL_SALES_LABELS={quoted:STAGES.quoted,sent:STAGES.sent,ordered:STAGES.ordered,completed:STAGES.completed,cancelled:STAGES.cancelled} as const;
type Stage=keyof typeof OPERATIONAL_SALES_LABELS;
const financial=new Set<QuoteStage>(['invoiced','awaiting_payment','paid']);
export function operationalSalesStage(q:Pick<Quote,'stage'|'lines'|'invoices'|'shippedQuantities'>):Stage{
 if(!financial.has(q.stage))return q.stage as Stage;
 const lines=q.lines.filter(l=>l.orderedQuantity>0);
 return lines.length&&lines.every(l=>Math.max(q.shippedQuantities?.[l.id]??0,(l.simpleDispatches??[]).reduce((n,s)=>n+s.quantity,0),invoicedQuantity(q,l.id))>=l.orderedQuantity)?'completed':'ordered';
}
export function operationalSalesLabel(stage:QuoteStage):string{
 return OPERATIONAL_SALES_LABELS[financial.has(stage)?'ordered':stage as Stage];
}
