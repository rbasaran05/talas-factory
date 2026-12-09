import {CheckCircle2,Clock3,Play,Square} from 'lucide-react';
import type {Quote,QuoteLine} from '../lib/quote-domain';
import {simpleProductionStatus,SIMPLE_PRODUCTION_LABELS} from '../lib/simple-mode';

export type SimpleProductionAction='production-start'|'production-finish';
export function SimpleProductionControl({quote,line,busy,onAction}:{quote:Quote;line:QuoteLine;busy:boolean;onAction?:(action:SimpleProductionAction)=>void}){
 const state=simpleProductionStatus(quote,line);
 const Icon=state==='done'?CheckCircle2:Clock3;
 const running=state==='running';
 return <div className="production-control" data-production={state}>
  <span className="production-indicator"><Icon size={16} aria-hidden="true"/>{SIMPLE_PRODUCTION_LABELS[state]}</span>
  {onAction&&state!=='done'&&<button type="button" className="button production-action" disabled={busy} onClick={()=>onAction(running?'production-finish':'production-start')}>{running?<Square size={16} aria-hidden="true"/>:<Play size={17} aria-hidden="true"/>}{running?'Üretimi bitir':'Üretimi başlat'}</button>}
 </div>;
}
