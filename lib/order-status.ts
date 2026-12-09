import type {Quote,QuoteLine} from './quote-domain.ts';
/** A retained historical quantity is not sufficient to classify a current order. */
export const ORDER_STAGES=['ordered','completed','invoiced','awaiting_payment','paid'] as const;
export const ACTIVE_ORDER_STAGES=ORDER_STAGES.filter(stage=>stage!=='paid');
export function isOrderStage(stage:string){return (ORDER_STAGES as readonly string[]).includes(stage);}
// Only trusted column expressions from source code are passed here; values are fixed.
export function orderStageSQL(column:string,active=false){return `${column} IN (${(active?ACTIVE_ORDER_STAGES:ORDER_STAGES).map(s=>`'${s}'`).join(',')})`;}


// Operational closure uses fulfilled quantities, never invoices or payment.
type ShipmentQuote=Pick<Quote,'stage'|'lines'|'shippedQuantities'>;
export function shippedOrderQuantity(q:Pick<Quote,'shippedQuantities'>,line:QuoteLine){
 return Math.max(q.shippedQuantities?.[line.id]??0,(line.simpleDispatches??[]).reduce((n,s)=>n+s.quantity,0));
}
export function isOrderFullyShipped(q:ShipmentQuote){
 const lines=q.lines.filter(l=>l.orderedQuantity>0);
 return q.stage!=='cancelled'&&lines.length>0&&lines.every(l=>shippedOrderQuantity(q,l)>=l.orderedQuantity);
}
