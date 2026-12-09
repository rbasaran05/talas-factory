import {context,json,failure} from '../../../../lib/crm-server';
import {parseTCMB} from '../../../../lib/tcmb-rates';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 try{
  const {db}=await context(request);
  const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Istanbul'}).format(new Date());
  const claim=await db.prepare('INSERT OR IGNORE INTO daily_exchange_cache(day) VALUES(?)').bind(day).run();
  if(claim.meta.changes){
   try{
    const response=await fetch('https://www.tcmb.gov.tr/kurlar/today.xml',{signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw Error();
    const rates=parseTCMB(await response.text());
    await db.prepare('UPDATE daily_exchange_cache SET payload=? WHERE day=?').bind(JSON.stringify(rates),day).run();
   }catch{await db.prepare("UPDATE daily_exchange_cache SET payload='' WHERE day=?").bind(day).run();}
  }else{
   for(let i=0;i<18;i++){const row=await db.prepare('SELECT payload FROM daily_exchange_cache WHERE day=?').bind(day).first<{payload:string|null}>();if(row?.payload!=null)break;await new Promise(r=>setTimeout(r,500));}
  }
  const last=await db.prepare("SELECT day,payload FROM daily_exchange_cache WHERE payload<>'' ORDER BY day DESC LIMIT 1").first<{day:string;payload:string}>();
  if(!last)return json({error:'TCMB bülteni alınamadı. Sonraki kontrol yarın.'},503);
  return json({...JSON.parse(last.payload),warning:last.day===day?'':'Günlük sorgu sonuçlanmadı. Son başarılı bülten gösteriliyor.'});
 }catch(e){return failure(e);}
}
