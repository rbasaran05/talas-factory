import {context,json,failure,boundedJSON} from '../../../../lib/crm-server';
import {teamCommand,taskPage,teamSetup,directory} from '../../../../lib/team-tasks';
import {allowed} from '../../../../lib/access';
import {RecordError} from '../../../../lib/crm-store';
export const dynamic='force-dynamic';
export async function GET(r:Request){try{
 const {db,access}=await context(r),mode=new URL(r.url).searchParams.get('mode');
 if(mode==='setup')return json(await teamSetup(db,access));
 if(mode==='directory'){if(!allowed(access,'assignTasks'))throw new RecordError(403,'Görev atama yetkisi gerekli.');return json(await directory(db,access));}
 return json(await taskPage(db,access));
}catch(e){return failure(e);}}
export async function POST(r:Request){try{
 const {db,access,activity,store}=await context(r,true),body=await boundedJSON(r,10000);
 if(['create','claim','finish'].includes(body.action)&&(await store.preferences()).value.workspaceMode==='simple')throw new RecordError(409,'Görev işlemleri Kurumsal çalışma alanında kullanılabilir.');
 const labels:Record<string,string>={create:'Görev atama',claim:'Görevi üstlenme',finish:'Görevi tamamlama',unit:'Birim tanımı',group:'Yetki grubu düzenleme',membership:'Personel birimi ve grubu'};
 await activity.run({module:'users',action:'team.'+String(body.action).slice(0,24),label:labels[body.action]??'Görev işlemi',targetId:String(body.id).slice(0,80)},()=>teamCommand(db,access,body));return json({ok:true});
}catch(e){return failure(e);}}
