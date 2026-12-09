export type PartSearchKind='all'|'orders'|'quotes'|'erp';
export function partSearchFilter(value:string|null):PartSearchKind{return value==='orders'||value==='quotes'||value==='erp'?value:'all';}
/** SQL filters precede LIMIT: a quote can contain ordered and unordered lines. */
export function quoteKindSQL(kind:PartSearchKind){return kind==='orders'?"AND COALESCE(json_extract(l.value,'$.orderedQuantity'),0)>0":kind==='quotes'?"AND COALESCE(json_extract(l.value,'$.orderedQuantity'),0)<=0":'';}
