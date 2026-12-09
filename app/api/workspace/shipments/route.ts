import {context,json,failure,boundedJSON} from '../../../../lib/crm-server';
import {idSchema} from '../../../../lib/quote-validation';
import {ShipmentStore} from '../../../../lib/shipment-store';
export const dynamic='force-dynamic';
export async function GET(request:Request){try{const {db,access}=await context(request,false,'erp'),store=new ShipmentStore(db,access),u=new URL(request.url);return json(u.searchParams.has('id')?{shipment:await store.get(idSchema.parse(u.searchParams.get('id')))}:await store.options(idSchema.parse(u.searchParams.get('quoteId'))));}catch(e){return failure(e);}}
export async function POST(request:Request){try{const {db,access,activity}=await context(request,true,'erp'),body=await boundedJSON(request);return json({shipment:await activity.run({module:'production',action:'shipment.create',label:'Kabul edilmiş parçalar sevk edildi'},()=>new ShipmentStore(db,access).create(body))});}catch(e){return failure(e);}}
