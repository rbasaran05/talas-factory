import {todayISO} from './quote-domain.ts';

export function performancePeriod(days:number,now=new Date()){
 const to=todayISO(now),from=new Date(to+'T00:00:00Z');
 from.setUTCDate(from.getUTCDate()-(days-1));
 return {from:from.toISOString().slice(0,10),to};
}
export function defaultPerformancePeriod(now=new Date()){return performancePeriod(90,now);}
export const PERFORMANCE_UNITS={all:'Genel',sales:'Satış',production:'Üretim',planning:'Planlama'} as const;
export type PerformanceUnit=keyof typeof PERFORMANCE_UNITS;
export type SalesMonth={month:string;quotes:number;offeredPieces:number;orders:number;orderedPieces:number};
export type ProductionMonth={month:string;plannedPieces:number;producedPieces:number;finished:number;compared:number;planMinutes:number;actualMinutes:number};
export type PerformanceDashboardData={mode:'simple'|'professional';sales:SalesMonth[]|null;production:ProductionMonth[]|null};
export function performanceUnits(sales:boolean,production:boolean):PerformanceUnit[]{
 return [...(sales&&production?['all' as const]:[]),...(sales?['sales' as const]:[]),...(production?['production' as const,'planning' as const]:[])];
}
export function totalSales(rows:SalesMonth[]){
 return rows.reduce((t,r)=>({quotes:t.quotes+r.quotes,offeredPieces:t.offeredPieces+r.offeredPieces,orders:t.orders+r.orders,orderedPieces:t.orderedPieces+r.orderedPieces}),{quotes:0,offeredPieces:0,orders:0,orderedPieces:0});
}
export function totalProduction(rows:ProductionMonth[]){
 return rows.reduce((t,r)=>({plannedPieces:t.plannedPieces+r.plannedPieces,producedPieces:t.producedPieces+r.producedPieces,finished:t.finished+r.finished,compared:t.compared+r.compared,planMinutes:t.planMinutes+r.planMinutes,actualMinutes:t.actualMinutes+r.actualMinutes}),{plannedPieces:0,producedPieces:0,finished:0,compared:0,planMinutes:0,actualMinutes:0});
}
