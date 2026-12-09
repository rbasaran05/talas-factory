type Need={job:string;material:string;unit:string;required:number;assigned:number};
type Pool={material:string;unit:string;free:number;inbound:number};
const group=(m:string,u:string)=>JSON.stringify([m.trim().toLocaleUpperCase('tr-TR'),u]);
export function allocateRequirements(needs:Need[],pools:Pool[]){
 const available=new Map<string,number>();
 for(const p of pools){const key=group(p.material,p.unit);available.set(key,(available.get(key)??0)+p.free+p.inbound);}
 return needs.map(n=>{
  const key=group(n.material,n.unit),free=available.get(key)??0,unmet=Math.max(0,n.required-n.assigned),used=Math.min(free,unmet);
  available.set(key,free-used);return {...n,shortage:unmet-used};
 });
}
type CostJob={quantity:number;operations:{id:string;plannedMinutes:number;setupMinutes:number;actualMinutes:number;scrap:number}[];routeSnapshot:{id:string;hourly:string}[]};
export function jobVariance(job:CostJob){
 let planned=0,actual=0,cost=0,scrap=0,complete=job.operations.length>0;
 for(const op of job.operations){
  const rate=Number(job.routeSnapshot?.find(s=>s.id===op.id)?.hourly.replace(',','.'));
  if(!(rate>0))complete=false;
  planned+=op.plannedMinutes*job.quantity+op.setupMinutes;actual+=op.actualMinutes;scrap+=op.scrap;
  cost+=op.actualMinutes*rate/60;
 }
 return {planned,actual,scrap,machineCents:complete?Math.round(cost*100):null};
}
