import {context,failure,json,privateHeaders} from '../../../../lib/crm-server';
import {RecordError} from '../../../../lib/crm-store';
import {allowed} from '../../../../lib/access';
import {folders} from '../../../../lib/qms-catalog';
import {cleanQmsName,isQmsId,maxQmsBytes,qmsPrefix} from '../../../../lib/qms-storage';
export const dynamic='force-dynamic';
async function scope(request:Request,write=false){
 const {access,bucket,ownerId}=await context(request,write,'erp');
 if(!allowed(access,'editQuality'))throw new RecordError(403,'Kalite belgelerine erişim yetkiniz yok.');
 if(access.authMode==='temporary')throw new RecordError(403,'Kuruluş belgeleri için uygulama hesabınızla giriş yapın.');
 if(write&&!allowed(access,'editFiles'))throw new RecordError(403,'Dosya yükleme yetkiniz yok.');
 const params=new URL(request.url).searchParams,folder=params.get('folder')??'';
 if(!folders.some(f=>f.id===folder))throw new RecordError(404,'Klasör bulunamadı.');
 const id=params.get('id');
 if(id!==null&&!isQmsId(id))throw new RecordError(400,'Dosya kimliği geçersiz.');
 return {bucket,params,prefix:qmsPrefix(ownerId,folder),id};
}
export async function GET(request:Request){
 try{
  const {bucket,params,prefix,id}=await scope(request);
  if(id){
   const file=await bucket.get(prefix+id);
   if(!file)throw new RecordError(404,'Dosya bulunamadı.');
   return new Response(file.body,{headers:{...privateHeaders,'Content-Type':'application/octet-stream','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(file.customMetadata?.name??'belge').replace(/'/g,'%27')}});
  }
  const options={prefix,limit:100,cursor:params.get('cursor')||undefined,include:['customMetadata']};
  const result=await bucket.list(options);
  return json({files:result.objects.map(o=>({id:o.key.slice(prefix.length),name:o.customMetadata?.name??'Belge',size:o.size,uploaded:o.uploaded})),cursor:result.truncated?result.cursor:null});
 }catch(e){return failure(e);}
}
export async function PUT(request:Request){
 try{
  const {bucket,params,prefix,id}=await scope(request,true),name=cleanQmsName(params.get('name')??'');
  if(!id||!name)throw new RecordError(422,'Dosya adı veya türü geçersiz.');
  const declared=Number(request.headers.get('content-length'));
  if(!request.body||declared>maxQmsBytes)throw new RecordError(413,'1 bayt ile 20 MB arasında bir dosya seçin.');
  const reader=request.body.getReader(),parts:ArrayBuffer[]=[];
  let length=0;
  while(true){
   const {value,done}=await reader.read();if(done)break;
   length+=value.byteLength;
   if(length>maxQmsBytes){await reader.cancel();throw new RecordError(413,'Dosya 20 MB sınırını aşıyor.');}
   parts.push(value.slice().buffer);
  }
  if(!length)throw new RecordError(422,'Dosya boş.');
  const bytes=await new Blob(parts).arrayBuffer();
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  const hash=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
  const file=await bucket.put(prefix+id,bytes,{onlyIf:{etagDoesNotMatch:'*'},customMetadata:{name,hash},httpMetadata:{contentType:'application/octet-stream'}});
  if(!file){
   const existing=await bucket.head(prefix+id);
   if(existing?.customMetadata?.name!==name||existing.size!==length||existing.customMetadata.hash!==hash)throw new RecordError(409,'Bu dosya kimliği kullanılmış.');
  }
  return json({id},file?201:200);
 }catch(e){return failure(e);}
}
