'use client';
import {useState} from 'react';
import {shopRequest} from '../lib/workshop-client';
import type {reconcileOrder} from '../lib/financial-bridge';
type Order=ReturnType<typeof reconcileOrder>;
export default function CiroReconciliation(){
 const [rows,setRows]=useState<Order[]>(),[err,setErr]=useState('');
 return <details className="ci-panel" onToggle={async e=>{if(!e.currentTarget.open||rows)return;try{setRows((await shopRequest<{orders:Order[]}>('/api/ciro/v1/documents')).orders);}catch(e){setErr(String(e));}}}><summary>Sevk, fatura ve bakiye mutabakatı</summary>{err&&<p role="alert">{err}</p>}{rows?.map(o=><details key={o.id}><summary>{o.number} · {o.buyer.name}</summary>{o.lines.map(l=><div key={l.id}><p>{l.part} · Sipariş {l.ordered} · Sevk {l.shipped} · Fatura {l.invoiced} · Faturalanabilir {l.invoiceable} · Açık sevk {l.unshipped}</p>{!!l.simpleDispatches?.length&&<ul>{l.simpleDispatches.map((d,i)=><li key={d.number+'-'+i}>İrsaliye {d.number} · {d.date.split('-').reverse().join('.')} · {d.quantity} adet</li>)}</ul>}</div>)}{o.invoices.map(i=><p key={i.id}>{i.number} · Tahsil {(i.collectedCents/100).toLocaleString('tr-TR')} · Açık {(i.openCents/100).toLocaleString('tr-TR')} {o.currency} · Vade {i.dueDate.split('-').reverse().join('.')}</p>)}</details>)}</details>;
}
