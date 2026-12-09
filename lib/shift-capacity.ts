type Slot={machine:string;start_at:number;end_at:number};
type Shift={machine:string;day:string;minutes:number};
export function capacityRisks(slots:Slot[],shifts:Shift[]){
 const rows=new Map<string,{machine:string;day:string;available:number|null;planned:number;over:number|null}>();
 function row(machine:string,day:string){
  const k=JSON.stringify([machine.trim().toLocaleLowerCase('tr-TR'),day]);
  if(!rows.has(k))rows.set(k,{machine,day,available:null,planned:0,over:null});return rows.get(k)!;
 }
 for(const s of shifts)row(s.machine,s.day).available=s.minutes;
 for(const s of slots){for(let t=s.start_at;t<s.end_at;){
   const day=new Date(t+10800000).toISOString().slice(0,10),end=Math.min(s.end_at,Date.parse(day+'T00:00:00+03:00')+86400000);
   row(s.machine,day).planned+=(end-t)/60000;t=end;
 }}
 return [...rows.values()].map(r=>({...r,over:r.available===null?null:Math.max(0,r.planned-r.available)})).sort((a,b)=>a.day.localeCompare(b.day)||a.machine.localeCompare(b.machine,'tr'));
}
