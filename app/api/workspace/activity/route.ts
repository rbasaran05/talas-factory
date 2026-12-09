import {context,json,failure} from '../../../../lib/crm-server';
export const dynamic='force-dynamic';
export async function GET(request:Request){try{const {activity}=await context(request),p=new URL(request.url).searchParams;return json(await activity.list({user:p.get('user')??'',module:p.get('module')??'',status:p.get('status')??'',from:p.get('from')??'',to:p.get('to')??'',q:p.get('q')??'',routine:p.get('routine')==='1',cursor:p.get('cursor')??undefined}));}catch(e){return failure(e);}}
