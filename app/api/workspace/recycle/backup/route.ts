import {context,boundedJSON,failure,privateHeaders} from '../../../../../lib/crm-server';
import {DataBackupStore} from '../../../../../lib/data-backup-store';

export const dynamic='force-dynamic';
export async function POST(request:Request){
 try{
  const {db,access}=await context(request,true,'deleteRecords');
  const input=await boundedJSON(request,3000);
  const data=await new DataBackupStore(db,access).export(input?.scopes);
  return new Response(JSON.stringify(data),{headers:{...privateHeaders,'Content-Type':'application/json;charset=utf-8','Content-Disposition':'attachment; filename="talas-veri-kopyasi.json"'}});
 }catch(error){return failure(error);}
}
