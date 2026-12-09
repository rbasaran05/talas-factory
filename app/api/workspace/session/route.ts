import {context,json,failure} from '../../../../lib/crm-server';
export const dynamic='force-dynamic';export async function GET(request:Request){try{const {access}=await context(request);return json({access});}catch(e){return failure(e);}}
