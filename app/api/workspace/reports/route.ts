import {context,json,failure} from '../../../../lib/crm-server';
import {workshopReport} from '../../../../lib/workshop-reports';
export const dynamic='force-dynamic';
export async function GET(request:Request){try{const {db,access}=await context(request);return json(await workshopReport(db,access,new URL(request.url).searchParams));}catch(e){return failure(e);}}
