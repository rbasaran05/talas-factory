import {context,json,failure} from '../../../../lib/crm-server';
import {performanceDashboard} from '../../../../lib/performance-dashboard-store';
export const dynamic='force-dynamic';
export async function GET(request:Request){try{
 const {db,access,store}=await context(request);
 const mode=(await store.preferences()).value.workspaceMode??'professional';
 return json(await performanceDashboard(db,access,mode,new URL(request.url).searchParams));
}catch(error){return failure(error);}}
