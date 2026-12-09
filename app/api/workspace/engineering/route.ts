import {context,json,failure,boundedJSON} from '../../../../lib/crm-server';
import {EngineeringStore} from '../../../../lib/engineering-store';
import {idSchema} from '../../../../lib/quote-validation';
import {z} from 'zod';
import {RecordError} from '../../../../lib/crm-store';
export const dynamic='force-dynamic';
export async function GET(request:Request){try{const {db,access}=await context(request),s=new EngineeringStore(db,access),u=new URL(request.url);if(u.searchParams.has('parts'))return json(await s.parts());if(u.searchParams.has('part'))return json({part:await s.part(idSchema.parse(u.searchParams.get('part')))});if(u.searchParams.has('cams'))return json({cams:await s.cams()});return json(await s.tools());}catch(e){return failure(e);}}
export async function POST(request:Request){try{const {db,access,activity}=await context(request,true),body=await boundedJSON(request),s=new EngineeringStore(db,access);if(!['tool.save','tool.delete','cam.save'].includes(body.operation))throw new RecordError(400,'Geçersiz mühendislik işlemi.');return json(await activity.run({module:'production',action:body.operation,label:body.operation==='cam.save'?'CAM hazırlığı kaydedildi':'Takım kütüphanesi güncellendi'},()=>body.operation==='tool.save'?s.saveTool(body.data):body.operation==='cam.save'?s.saveCam(body.data):s.deleteTool(idSchema.parse(body.data?.id),z.number().int().positive().parse(body.data?.revision))));}catch(e){return failure(e);}}
