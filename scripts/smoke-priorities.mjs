import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {blankLine,newId,todayISO} from '../lib/quote-domain.ts';
import {rawStockFor} from '../lib/raw-stock.ts';
import {snapshotQuoteRoute,suggestedQuoteSteps} from '../lib/quote-route.ts';
import {WORKSHOP_DEFAULTS as pricing} from '../lib/workshop-defaults.ts';
import bcrypt from 'bcryptjs';
function line(partNo){const l={...blankLine(partNo),quantity:10,materialOrigin:'manual',unitPriceCents:10000,priceSource:'manual',rawStock:{...rawStockFor({dimensions:[20,20,20],radius:[15,15,15]},'st37'),geometry:undefined,stock:{shape:'block',axis:2,x:50,y:40,z:40,diameter:50,length:40},pricePerKg:100,priceSource:'QA tedarikçi',priceDate:'2026-11-07',priceKind:'supplier'}};l.manufacturing=snapshotQuoteRoute(l,20,suggestedQuoteSteps(l,pricing),pricing);return l;}

const root=mkdtempSync(path.join(tmpdir(),'talas-smoke-')),password=randomBytes(24).toString('hex'),hash=await bcrypt.hash(password,12);
const initial=['admin','operator-01','planner-01','viewer-01'].map(seed=>({seed,username:seed,hash}));
const port=Number(process.env.TALAS_TEST_PORT||19385),base='http://127.0.0.1:'+port;
const child=spawn(process.execPath,['node_modules/vinext/dist/cli.js','start','-H','127.0.0.1','-p',String(port)],{env:{...process.env,TALAS_RUNTIME:'node',TALAS_OWNER_ID:'isolated-smoke',TALAS_DB_FILE:path.join(root,'smoke.sqlite'),TALAS_FILES_DIR:path.join(root,'files'),TALAS_INITIAL_USERS:JSON.stringify(initial),VINEXT_TRUST_PROXY:'1'},stdio:'ignore'});
const exit=new Promise(r=>child.once('exit',r));
try{
 let state;for(let i=0;i<80;i++){if(child.exitCode!==null)throw Error('Sunucu başlatılamadı');try{state=await (await fetch(base+'/api/workspace/auth')).json();break;}catch{await new Promise(r=>setTimeout(r,150));}}
 assert.equal(state?.access,null);assert.equal((await fetch(base+'/api/workspace/session')).status,401);
 const headers={'content-type':'application/json','x-forwarded-proto':'https',origin:base.replace('http:','https:')};
 const res=await fetch(base+'/api/workspace/auth',{method:'POST',headers,body:JSON.stringify({action:'login',username:'admin',password})});assert.equal(res.status,200,await res.clone().text().then(x=>res.ok?'':x));
 const cookie=res.headers.get('set-cookie');assert.match(cookie,/__Host-/);assert.match(cookie,/; Secure/i);headers.cookie=cookie.split(';')[0];
 const change=await fetch(base+'/api/workspace/auth',{method:'POST',headers,body:JSON.stringify({action:'change',currentPassword:password,newPassword:randomBytes(24).toString('hex')})});assert.equal(change.status,200);
 headers.cookie=change.headers.get('set-cookie').split(';')[0];assert.equal((await fetch(base+'/api/workspace/session',{headers})).status,200);
 async function api(path,body,status=200){
  const r=await fetch(base+'/api/'+path,{headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined});
  const data=await r.json();assert.equal(r.status,status,path+' '+JSON.stringify(data.error));return data;
 }
 const members=(await api('workspace/users')).members,owner=members.find(m=>m.role==='admin'),operator=members.find(m=>m.role==='operator');
 const unitId=newId(),groupId=newId(),taskId=newId(),command=body=>api('workspace/tasks',body);
 await command({action:'unit',id:unitId,name:'Üretim testi',revision:0});
 await command({action:'group',id:groupId,name:'Üretim vardiyası',rights:{...owner.rights,users:false,assignTasks:false},revision:0});
 await command({action:'membership',id:operator.id,unit:unitId,group:groupId,revision:0});
 await command({action:'create',id:taskId,target:'unit',recipient:unitId,title:'Vardiya kontrolü',note:'',due:''});
 const adminCookie=headers.cookie;
 async function operatorAuth(body){const r=await fetch(base+'/api/workspace/auth',{method:'POST',headers,body:JSON.stringify(body)});assert.equal(r.status,200);headers.cookie=r.headers.get('set-cookie').split(';')[0];}
 await operatorAuth({action:'login',username:'operator-01',password});await operatorAuth({action:'change',currentPassword:password,newPassword:randomBytes(24).toString('hex')});
 assert.equal((await api('workspace/tasks')).inbox[0].id,taskId);
 await api('workspace/tasks?mode=setup',undefined,403);
 await api('workspace/tasks',{action:'create',id:newId(),target:'person',recipient:owner.id,title:'Yasak atama',note:'',due:''},403);
 await command({action:'claim',id:taskId,revision:1});await command({action:'finish',id:taskId,revision:2});
 assert.equal((await api('workspace/tasks')).inbox.length,0);headers.cookie=adminCookie;
 assert.equal((await api('workspace/tasks')).sent[0].state,'done');console.log('İki ayrı oturum: birim görevini üstlenme, tamamlama, grup izinleri ve gönderenin takibi geçti.');
 const customerId=newId(),quoteId=newId(),part=line('TEST-MIL'),today=todayISO();
 await api('workspace',{operation:'company.save',id:customerId,revision:0,data:{name:'Deneme cari',address:'',contact:'',email:'',phone:'',taxOffice:'',taxNumber:'',termDays:30,notes:'',archived:false}});
 const result=await api('workspace',{operation:'quote.create',data:{id:quoteId,customerId,currency:'TRY',materialIncluded:true,notes:'',validityDays:30,lines:[part]}},201);
 const quote=result.quote;
 const pkg=await api('workspace/erp',{operation:'package.create',data:{eventId:newId(),quoteId,expectedRevision:quote.revision,quantities:{[part.id]:4},dueDate:today,drawingRevision:'A',notes:'deneme',requirementsChecked:true,releaseToProduction:true}});
 let job=pkg.jobs[0];
 const record=newId();let revision=0;
 async function supply(event){await api('workspace/supply',{id:newId(),record,revision:revision++,event});}
 await supply({action:'request',name:'C45',quantity:10,unit:'kg'});await supply({action:'bid',supplier:'Test A',unitCents:10000});await supply({action:'award',supplier:'Test A'});
 await supply({action:'receive',accepted:4,rejected:1,reference:'MK1',warehouse:{heat:'H1',rack:'RAF1',certificate:'C1'}});
 const inventory=await api('workspace/stock');assert.equal(inventory.lots[0].physical,4000);const lot=inventory.lots[0].id;
 await api('workspace/review',{kind:'demand',job:job.id,revision:0,material:'C45',unit:'kg',required:12000});
 assert.equal((await api('workspace/review')).jobs[0].shortage,3000);
 for(const kind of ['reserve','consume'])await api('workspace/stock',{kind,id:newId(),lot,job:job.id,qty:3000,note:'Test'});
 for(const [i,op] of job.operations.entries()){
  job=(await api('workspace/erp',{operation:'update',data:{action:'operation',eventId:newId(),id:job.id,revision:job.revision,operationId:op.id,good:3,scrap:i===0?1:0,actualMinutes:10,finish:true}})).job;
 }
 const gauge=newId(),plan=newId();
 await api('workspace/inspection',{action:'gauge',id:gauge,job:job.id,name:'M1',expiry:'2099-01-01',certificate:'G1'});
 await api('workspace/inspection',{action:'plan',id:plan,job:job.id,name:'Çap',low:9,high:11,unit:'mm',lot});
 const measure=value=>api('workspace/inspection',{action:'read',id:newId(),job:job.id,plan,gauge,value,note:'Numune kontrol'});
 await measure(12);
 assert.equal((await api('workspace/stock')).lots[0].held,1);
 const decision={operation:'update',data:{action:'quality',id:job.id,eventId:newId(),revision:job.revision,accepted:2,rejected:1,note:'Son kontrol'}};
 await api('workspace/erp',decision,422);
 await measure(10);job=(await api('workspace/erp',decision)).job;
 const shipment={id:newId(),quoteId,note:'Test',lines:[{jobId:job.id,revision:job.revision,quantity:1}]};
 const salesQuery=new URLSearchParams({from:today,to:today,customer:'Deneme cari',part:part.partNo});
 const matching=await api('workspace/sales?'+salesQuery);
 assert.equal(matching.total,1);assert.equal(matching.items[0].id,quoteId);assert.deepEqual(matching.items[0].parts,[part.partNo]);
 salesQuery.set('part','NOT-A-PART');assert.equal((await api('workspace/sales?'+salesQuery)).total,0);
 const reportQuery=new URLSearchParams({kind:'orders',from:today,to:today,customer:'Deneme cari',part:part.partNo});
 assert.equal((await api('workspace/reports?'+reportQuery)).rows[0].part,part.partNo);
 reportQuery.set('customer','NOT-A-CUSTOMER');assert.equal((await api('workspace/reports?'+reportQuery)).rows.length,0);
 const sent=await api('workspace/shipments',shipment);
 const sent2=await api('workspace/shipments',{...shipment,id:newId()});
 const traces=await api('workspace/stock?q=H1');
 const consumed=traces.moves.filter(m=>m.kind==='consume');
 assert.equal(consumed.length,1);assert.equal(consumed[0].qty,3000);
 assert.deepEqual(new Set(consumed[0].shipments),new Set([sent.shipment.number,sent2.shipment.number]));
 assert.deepEqual((await api('workspace/stock?q='+encodeURIComponent(sent.shipment.number))).moves,consumed);
 assert.deepEqual((await api('workspace/stock?q=C1')).moves,traces.moves);
 const current=(await api('workspace?quoteId='+quoteId)).quote,invoice=newId();
 const apply=(data)=>api('workspace',{operation:'quote.update',id:quoteId,data:{...data,confirmed:true}});
 const billed=await apply({action:'invoice',expectedRevision:current.revision,invoice:{id:invoice,number:'F1',date:today,termDays:30,taxRate:0,lines:[{lineId:part.id,quantity:2}]}});
 await apply({action:'payment',expectedRevision:billed.quote.revision,invoiceId:invoice,paidDate:today,amountCents:5000});
 const ciro=await api('ciro/v1');assert.deepEqual(ciro.orders[0].parts,[part.partNo]);assert.equal(ciro.orders[0].date,today);
 const docs=await api('ciro/v1/documents');assert.equal(docs.orders[0].invoices[0].openCents,15000);
 await api('workspace/review',{kind:'cost',job:job.id,revision:0,materialCents:100,outsideCents:0,otherCents:100,reference:'Gider1'});
 assert.equal(typeof (await api('workspace/review')).jobs[0].profit,'number');
 await api('workspace/kpi?from='+today+'&to='+today);await api('workspace/exceptions');await api('workspace/inspection?job='+job.id);
 console.log('Teklif → kısmi sipariş → lot ve tedarik → üretim → muayene ve karantina → sevk → fatura ve kısmi tahsilat geçti.');
 console.log('Vinext Node: anonymous 401, login, secure cookie, password rotation, authorized session OK');
}finally{child.kill();await exit;rmSync(root,{recursive:true,force:true});}
