import type {Quote} from './quote-domain.ts';
import {isPendingQuoteStage} from './quote-list-filters.ts';
import {recordTerm} from './record-filters.ts';
import {simpleOpenQuantity,simpleOrderStatus,simpleQuoteStatus,SIMPLE_QUOTE_STATUS_LABELS} from './simple-mode.ts';

export function atelierOverview(quotes:Quote[],machineIds:string[],part=''){
 const machines=new Set(machineIds),term=recordTerm(part);
 let openOrders=0,plannedPending=0,plannedPendingPieces=0;
 for(const q of quotes){
  const status=simpleOrderStatus(q);
  if(!status||status==='cancelled'||status==='closed')continue;
  const lines=q.lines.filter(l=>l.orderedQuantity>0&&(!term||recordTerm(l.partNo).includes(term)));
  if(!lines.length)continue;
  openOrders++;
  for(const line of lines){
   const remaining=simpleOpenQuantity(q,line);
   if(remaining>0&&!machines.has(line.plannedMachineId??'')){plannedPending++;plannedPendingPieces+=remaining;}
  }
 }
 return {openOrders,plannedPending,plannedPendingPieces,activeMachines:machines.size};
}
export function countPendingAtelierQuotes(quotes:Quote[]){return quotes.filter(q=>isPendingQuoteStage(simpleQuoteStatus(q))).length;}
export function offerBars(quotes:Quote[]){
 const count={quoted:0,sent:0,ordered:0,cancelled:0};
 for(const q of quotes)count[simpleQuoteStatus(q)]++;
 return (['quoted','sent','ordered','cancelled'] as const).map(key=>({key,label:SIMPLE_QUOTE_STATUS_LABELS[key],count:count[key]}));
}
