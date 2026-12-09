import {NAV_GROUPS,canVisit,type AppView} from './navigation.ts';
import type {Access} from './access.ts';

export type Orientation = {revision:number; assigned:boolean; completed:AppView[]; skipped:AppView[]};
export const emptyOrientation:Orientation = {revision:0,assigned:false,completed:[],skipped:[]};
export function orientationViews(access:Access) {
 return (['dashboard', ...NAV_GROUPS.flatMap(group=>Array.from(group.items) as AppView[])] as AppView[])
  .filter((view):view is AppView=>canVisit(access,view));
}

async function orientationRequest(data?:unknown):Promise<Orientation> {
 const response=await fetch('/api/workspace/orientation', data===undefined?{cache:'no-store'}:{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
 });
 const result=await response.json() as {orientation:Orientation;error?:string};
 if(!response.ok)throw Error(result.error||'Oryantasyon işlemi tamamlanamadı.');
 return result.orientation;
}

export const orientationAPI={
 own:()=>orientationRequest(),
 member:(memberId:string)=>orientationRequest({action:'member',memberId}),
 assign:(memberId:string,revision:number,assigned:boolean)=>orientationRequest({action:'assign',memberId,revision,assigned}),
 advance:(view:AppView,status:'completed'|'skipped',revision:number)=>orientationRequest({action:'advance',view,status,revision}),
};
