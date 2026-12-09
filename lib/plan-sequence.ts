import type {Quote,QuoteLine} from './quote-domain.ts';
export type PlanPart={q:Quote;l:QuoteLine};
export const partKey=(p:PlanPart)=>p.q.id+'/'+p.l.id;
export function planRank(p:PlanPart){
 return p.l.planRank??'m'+(9999999999999-Date.parse(p.q.createdAt)).toString(36).padStart(9,'0')+p.q.id.replaceAll('-','')+p.q.lines.findIndex(l=>l.id===p.l.id).toString(36).padStart(4,'0')+'h';
}
export function betweenRanks(low:string,high:string){
 const alphabet='0123456789abcdefghijklmnopqrstuvwxyz';let prefix='';
 if(high&&low>=high)throw Error('Tezgâh planını yenileyip tekrar deneyin.');
 for(let i=0;i<900;i++){
  const a=low[i]?alphabet.indexOf(low[i]):0,b=high[i]?alphabet.indexOf(high[i]):36;
  if(b-a>1)return prefix+alphabet[Math.floor((a+b)/2)];
  prefix+=alphabet[a];if(a<b)high='';
 }
 throw Error('Sıra kaydedilemedi.');
}
export type PlanLane={id:string;name:string;parts:PlanPart[]};
