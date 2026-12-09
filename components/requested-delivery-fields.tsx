import {useState} from 'react';
import {validISODate,type QuoteLine} from '../lib/quote-domain';
export type DeliveryDates=Record<string,string>;
export const needsDeliveryDate=(line:QuoteLine,quantity:number)=>quantity>0&&!line.requestedDeliveryDate;
export const confirmedDeliveryDates=(lines:QuoteLine[],quantities:Record<string,number>,dates:DeliveryDates)=>Object.fromEntries(lines.filter(l=>needsDeliveryDate(l,quantities[l.id]??0)&&validISODate(dates[l.id]??'')).map(l=>[l.id,dates[l.id]]));
export const hasMissingDeliveryDates=(lines:QuoteLine[],quantities:Record<string,number>,dates:DeliveryDates)=>lines.some(l=>needsDeliveryDate(l,quantities[l.id]??0)&&!validISODate(dates[l.id]??''));
export function RequestedDeliveryFields({lines,quantities,dates,onChange}:{lines:QuoteLine[];quantities:Record<string,number>;dates:DeliveryDates;onChange:(value:DeliveryDates)=>void}){
 const [shared,setShared]=useState('');
 const selected=lines.filter(l=>(quantities[l.id]??0)>0);
 const missing=selected.filter(l=>needsDeliveryDate(l,quantities[l.id]??0));
 return selected.length>0?<div className="process-rate-fields"><strong>Müşterinin istediği teslim tarihi</strong>{missing.length>1&&<><label>Ortak teslim tarihi<input type="date" value={shared} onChange={e=>setShared(e.target.value)}/></label><button type="button" className="button secondary" disabled={!validISODate(shared)} onClick={()=>onChange({...dates,...Object.fromEntries(missing.map(l=>[l.id,shared]))})}>Ortak tarihi seçili kalemlere uygula</button></>}{selected.map(l=><label key={l.id}>{l.partNo}<input type="date" aria-label={l.partNo+' müşteri teslim tarihi'} value={l.requestedDeliveryDate??dates[l.id]??''} disabled={!!l.requestedDeliveryDate} required={!l.requestedDeliveryDate} onChange={e=>onChange({...dates,[l.id]:e.target.value})}/></label>)}</div>:null;
}
