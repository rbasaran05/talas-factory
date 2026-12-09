import {context,json,failure} from '../../../../lib/crm-server';
import {DEFAULT_SCRAP_REFERENCE,parseScrapReference,SCRAP_REFERENCE_SOURCE} from '../../../../lib/scrap-reference';
import {RecordError} from '../../../../lib/crm-store';
export const dynamic='force-dynamic';
export async function POST(request:Request){
 try{
  const {store}=await context(request,true,'editCosts');
  const prefs=await store.preferences();
  let reference;
  try{
   const response=await fetch(SCRAP_REFERENCE_SOURCE,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
   if(!response.ok)throw Error();
   reference=parseScrapReference(await response.text());
   if(reference.date<(prefs.value.scrapReference??DEFAULT_SCRAP_REFERENCE).date)throw Error();
  }catch{throw new RecordError(502,'Doğuş Hurda verileri doğrulanamadı. Kayıtlı referans korunuyor.');}
  const preferences=await store.savePreferences({...prefs.value,scrapReference:reference},prefs.revision);
  return json({preferences});
 }catch(e){return failure(e);}
}
