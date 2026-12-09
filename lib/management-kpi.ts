export function kpiTotals(lines:{onTime:number}[],scheduled:number,available:number){
 return {delivery:lines.length?lines.reduce((s,r)=>s+r.onTime,0)*100/lines.length:null,utilization:available>0?scheduled*100/available:null};
}
