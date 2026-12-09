import {context,json,failure,boundedJSON} from '../../../../lib/crm-server';
import {allowed} from '../../../../lib/access';
import {RecordError} from '../../../../lib/crm-store';
import {z} from 'zod';
export const dynamic='force-dynamic';
async function auth(req:Request,write=false){const c=await context(req,write,'editAccounting');if(c.access.authMode==='temporary')throw new RecordError(403,'Ciro için kullanıcı girişi gerekir.');return c;}
const input=z.object({id:z.string().uuid(),kind:z.enum(['Gelir','Gider','Ödeme','Tahsilat']),account:z.enum(['Kasa','Banka']),party:z.string().trim().min(1).max(160),note:z.string().trim().max(500),currency:z.enum(['TRY','EUR','USD']),amountCents:z.number().int().positive().max(999999999999),date:z.string().date()}).strict();
export async function GET(req:Request){try{const {db,ownerId,access}=await auth(req);
const orders=await db.prepare("SELECT id,number,data FROM crm_quotes WHERE owner=? AND deleted_at IS NULL AND EXISTS(SELECT 1 FROM json_each(data,'$.lines') WHERE json_extract(value,'$.orderedQuantity')>0)").bind(ownerId).all<{id:string;number:string;data:string}>();
const entries=await db.prepare('SELECT data FROM ciro_entries WHERE owner=? ORDER BY created_at DESC').bind(ownerId).all<{data:string}>();
return json({version:1,orders:orders.results.map(row=>{const q=JSON.parse(row.data);return {id:row.id,number:row.number,party:q.customer.name,date:q.date,parts:allowed(access,'quotes')?(q.lines??[]).filter((l:{orderedQuantity:number})=>l.orderedQuantity>0).map((l:{partNo:string})=>l.partNo):[],currency:q.currency,invoices:q.invoices};}),entries:entries.results.map(r=>JSON.parse(r.data))});}catch(e){return failure(e);}}
export async function POST(req:Request){try{const {db,ownerId,access}=await auth(req,true),entry=input.parse(await boundedJSON(req,5000));const data=JSON.stringify(entry);
await db.prepare('INSERT OR IGNORE INTO ciro_entries VALUES(?,?,?,?,?)').bind(ownerId,entry.id,data,access.member.id,new Date().toISOString()).run();
const row=await db.prepare('SELECT data FROM ciro_entries WHERE owner=? AND id=?').bind(ownerId,entry.id).first<{data:string}>();if(row?.data!==data)throw new RecordError(409,'Bu işlem numarası kullanılmış.');return json({id:entry.id});}catch(e){return failure(e);}}
