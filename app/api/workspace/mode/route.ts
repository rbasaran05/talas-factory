import {context,json,failure} from '../../../../lib/crm-server';
import {workspaceModeActivityLabel} from '../../../../lib/workspace-labels';
export const dynamic='force-dynamic';
export async function GET(request:Request){try{const {store}=await context(request);return json({mode:(await store.preferences()).value.workspaceMode??'professional'});}catch(e){return failure(e);}}
import {boundedJSON} from '../../../../lib/crm-server';
import {RecordError} from '../../../../lib/crm-store';
export async function POST(request:Request){try{
 const {store,activity}=await context(request,true,'settings'),body=await boundedJSON(request,1000);
 if(!['professional','simple'].includes(body.mode))throw new RecordError(422,'Kurgu seçin.');
 const mode=body.mode==='simple'?'simple':'professional';
 const prefs=await store.preferences();
 if((prefs.value.workspaceMode??'professional')!==body.previous)throw new RecordError(409,'Kurgu başka kullanıcı tarafından değişti. Sayfayı yenileyin.');
 await activity.run({module:'settings',action:'settings.mode',label:workspaceModeActivityLabel(mode)},()=>store.savePreferences({...prefs.value,workspaceMode:mode},prefs.revision));
 return json({mode});
}catch(e){return failure(e);}}
