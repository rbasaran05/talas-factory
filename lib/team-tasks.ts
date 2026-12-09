import {z} from 'zod';
import {RIGHTS,allowed,type Access,type Right,type Rights} from './access.ts';
import {RecordError} from './crm-store.ts';
import {validISODate} from './quote-domain.ts';

const id=z.string().uuid(),revision=z.number().int().nonnegative(),name=z.string().trim().min(1).max(100);
const rights=z.object(Object.fromEntries(Object.keys(RIGHTS).map(key=>[key,z.boolean()])) as Record<Right,z.ZodBoolean>).strict();
const command=z.discriminatedUnion('action',[
 z.object({action:z.literal('unit'),id,name,revision}),
 z.object({action:z.literal('group'),id,name,rights,revision}),
 z.object({action:z.literal('membership'),id,unit:id.nullable(),group:id.nullable(),revision}),
 z.object({action:z.literal('create'),id,title:z.string().trim().min(1).max(160),note:z.string().trim().max(3000),due:z.string().refine(d=>!d||validISODate(d)),target:z.enum(['unit','person']),recipient:id}),
 z.object({action:z.enum(['claim','finish']),id,revision:revision.positive()})
]);
export type Task={id:string;title:string;note:string;due:string;sender:string;sender_name:string;unit_name:string|null;recipient_name:string;target:'person'|'unit';state:'open'|'working'|'done';assignee:string|null;assignee_name:string|null;revision:number};
export type Directory={people:{id:string;name:string}[];units:{id:string;name:string;revision:number}[]};
export type TeamSetup=Directory&{groups:{id:string;name:string;rights:Rights;revision:number}[];memberships:{member:string;unit:string|null;permission_group:string|null;revision:number}[]};
function personal(a:Access){if(a.authMode==='temporary')throw new RecordError(403,'Görevler için kişisel hesabınızla giriş yapın.');}
function ownerOnly(a:Access){personal(a);if(!a.isOwner)throw new RecordError(403,'Birimleri ve yetki gruplarını ana yönetici düzenler.');}
export async function directory(db:D1Database,a:Access):Promise<Directory>{
 personal(a);
 const [people,units]=await Promise.all([
  db.prepare("SELECT id,json_extract(data,'$.name') name FROM workshop_members WHERE owner=? AND json_extract(data,'$.enabled')=1 ORDER BY name").bind(a.ownerId).all<Directory['people'][number]>(),
  db.prepare('SELECT id,name,revision FROM team_units WHERE owner=? ORDER BY name_key').bind(a.ownerId).all<Directory['units'][number]>()
 ]);
 return {people:people.results,units:units.results};
}
export async function teamSetup(db:D1Database,a:Access):Promise<TeamSetup>{
 ownerOnly(a);const d=await directory(db,a);
 const groups=await db.prepare('SELECT id,name,rights,revision FROM permission_groups WHERE owner=? ORDER BY name_key').bind(a.ownerId).all<{id:string;name:string;rights:string;revision:number}>();
 const memberships=await db.prepare('SELECT member,unit,permission_group,revision FROM team_membership WHERE owner=?').bind(a.ownerId).all<TeamSetup['memberships'][number]>();
 return {...d,groups:groups.results.map(g=>({...g,rights:JSON.parse(g.rights)})),memberships:memberships.results};
}
export async function taskPage(db:D1Database,a:Access){
 personal(a);const who=a.member.id,owner=a.ownerId;
 const base=`SELECT t.id,t.title,t.note,t.due,t.sender,t.target,t.state,t.assignee,t.revision,json_extract(s.data,'$.name') sender_name,u.name unit_name,
 CASE WHEN t.target='unit' THEN dest.name ELSE json_extract(p.data,'$.name') END recipient_name,json_extract(h.data,'$.name') assignee_name
 FROM team_tasks t JOIN workshop_members s ON s.owner=t.owner AND s.id=t.sender
 LEFT JOIN team_units u ON u.owner=t.owner AND u.id=t.sender_unit
 LEFT JOIN team_units dest ON dest.owner=t.owner AND t.target='unit' AND dest.id=t.recipient
 LEFT JOIN workshop_members p ON p.owner=t.owner AND p.id=t.recipient
 LEFT JOIN workshop_members h ON h.owner=t.owner AND h.id=t.assignee WHERE t.owner=? AND `;
 const mine="(t.assignee=? OR (t.target='unit' AND t.assignee IS NULL AND t.recipient=(SELECT unit FROM team_membership WHERE owner=t.owner AND member=?)))";
 const [inbox,sent,done]=await Promise.all([
 db.prepare(base+mine+" AND t.state<>'done' ORDER BY (t.due=''),t.due,t.created_at DESC").bind(owner,who,who).all<Task>(),
 db.prepare(base+'t.sender=? ORDER BY t.created_at DESC,t.rowid DESC LIMIT 150').bind(owner,who).all<Task>(),
 db.prepare(base+"t.assignee=? AND t.state='done' ORDER BY t.finished_at DESC LIMIT 150").bind(owner,who).all<Task>()]);
 return {inbox:inbox.results,sent:sent.results,done:done.results};
}
export async function teamCommand(db:D1Database,a:Access,raw:unknown){
 personal(a);const v=command.parse(raw),owner=a.ownerId,who=a.member.id;
 if(v.action==='create'){
  if(!allowed(a,'assignTasks'))throw new RecordError(403,'Görev atama yetkiniz yok.');
  const recipient=v.target==='unit'?
  "EXISTS(SELECT 1 FROM team_membership m JOIN workshop_members p ON p.owner=m.owner AND p.id=m.member WHERE m.owner=? AND m.unit=? AND json_extract(p.data,'$.enabled')=1)":
  "EXISTS(SELECT 1 FROM workshop_members WHERE owner=? AND id=? AND json_extract(data,'$.enabled')=1)";
  const saved=await db.prepare(`INSERT INTO team_tasks(owner,id,title,note,due,sender,sender_unit,recipient,target,assignee,state,revision)
   SELECT ?,?,?,?,?,?,(SELECT unit FROM team_membership WHERE owner=? AND member=?),?,?,?,'open',1 WHERE `+recipient+' ON CONFLICT(owner,id) DO NOTHING')
   .bind(owner,v.id,v.title,v.note,v.due,who,owner,who,v.recipient,v.target,v.target==='person'?v.recipient:null,owner,v.recipient).run();
  if(!saved.meta.changes){
   const prior=await db.prepare('SELECT 1 FROM team_tasks WHERE owner=? AND id=? AND sender=? AND title=? AND note=? AND due=? AND recipient=? AND target=?').bind(owner,v.id,who,v.title,v.note,v.due,v.recipient,v.target).first();
   if(!prior)throw new RecordError(409,'Etkin bir personel veya üyesi bulunan bir birim seçin.');}
  return;
 }
 if(v.action==='claim'||v.action==='finish'){
  const claim=v.action==='claim';
  const sql=claim?"UPDATE team_tasks SET assignee=?,state='working',revision=revision+1 WHERE owner=? AND id=? AND revision=? AND state='open' AND (assignee=? OR (assignee IS NULL AND target='unit' AND recipient=(SELECT unit FROM team_membership WHERE owner=? AND member=?)))":
  "UPDATE team_tasks SET state='done',finished_at=CURRENT_TIMESTAMP,revision=revision+1 WHERE owner=? AND id=? AND revision=? AND assignee=? AND state<>'done'";
  const r=await db.prepare(sql).bind(...(claim?[who,owner,v.id,v.revision,who,owner,who]:[owner,v.id,v.revision,who])).run();
  if(!r.meta.changes)throw new RecordError(409,'Görev değişti veya işlem bu hesaba ait değil.');return;
 }
 ownerOnly(a);
 try{
  if(v.action==='membership'){
   const person=await db.prepare('SELECT subject FROM workshop_members WHERE owner=? AND id=?').bind(owner,v.id).first<{subject:string|null}>();
   if(!person||person.subject===owner&&v.group)throw new RecordError(422,'Ana yöneticinin yetki grubu değiştirilemez.');
   const r=v.revision===0?await db.prepare('INSERT INTO team_membership(owner,member,unit,permission_group,revision) VALUES(?,?,?,?,1)').bind(owner,v.id,v.unit,v.group).run():
   await db.prepare('UPDATE team_membership SET unit=?,permission_group=?,revision=revision+1 WHERE owner=? AND member=? AND revision=?').bind(v.unit,v.group,owner,v.id,v.revision).run();
   if(!r.meta.changes)throw new RecordError(409,'Personel bağlantısı güncellendi. Listeyi yenileyin.');return;
  }
  if(v.action!=='unit'&&v.action!=='group')throw new RecordError(422,'İşlem geçersiz.');
  const group=v.action==='group',table=group?'permission_groups':'team_units',key=v.name.normalize('NFKC').toLocaleLowerCase('tr-TR'),fields=group?[JSON.stringify(v.rights)]:[];
  const r=v.revision===0?await db.prepare(`INSERT INTO ${table}(owner,id,name,name_key,revision${group?',rights':''}) VALUES(?,?,?,?,1${group?',?':''})`).bind(owner,v.id,v.name,key,...fields).run():
  await db.prepare(`UPDATE ${table} SET name=?,name_key=?,revision=revision+1${group?',rights=?':''} WHERE owner=? AND id=? AND revision=?`).bind(v.name,key,...fields,owner,v.id,v.revision).run();
  if(!r.meta.changes)throw new RecordError(409,'Tanım güncellendi. Listeyi yenileyin.');
 }catch(e){if(/constraint/i.test(String(e)))throw new RecordError(409,'Ad kullanılıyor veya seçilen kayıt değişti.');throw e;}
}
