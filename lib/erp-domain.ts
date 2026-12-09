import {physicalMachineNameKey} from './physical-machines.ts';
import {canEditDrawingRevision} from './production-presentation.ts';
import {z} from 'zod';
import type {WorkStep,Author} from './workshop-domain.ts';
import {validISODate} from './quote-domain.ts';
export const JOB_STAGES={planned:'Planlandı',released:'Üretime açıldı',in_progress:'Üretimde',on_hold:'Bekletiliyor',quality:'Kalite kontrolünde',completed:'Kabul / Ret',cancelled:'İptal edildi'} as const;
export type JobStage=keyof typeof JOB_STAGES;
export type JobOperation={beforeClose?:{actualMinutes:number;good:number;scrap:number;updatedAt:string|null};physicalMachineId?:string;physicalMachine?:string;machineKey?:string;startedAt?:string;startedBy?:Author;id:string;name:string;machine:string;plannedMinutes:number;setupMinutes:number;actualMinutes:number;good:number;scrap:number;done:boolean;updatedAt:string|null};
export const DOWNTIME_REASONS={cam:'CAM hazırlığı',setup:'Ayar / bağlama',tool:'Takım değişimi',breakdown:'Arıza',material:'Malzeme bekleme',quality:'Kalite bekleme',break:'Mola',other:'Diğer'} as const;
export type Downtime={id:string;operationId:string;reason:keyof typeof DOWNTIME_REASONS;note:string;startedAt:string;endedAt?:string;minutes?:number;actor:Author};
export type ProductionJob={replacementReserved?:number;rework?:{sourceJobId:string;rootJobId:string;reason:string};downtimes?:Downtime[];preparation?:{routePartId?:string;routePartRevision?:number;confirmedAt:string;confirmedBy:Author;quoteRevision:number;drawingRevision:string;drawingAssetIds:string[]};packageId?:string;id:string;number:string;quoteId:string;quoteNumber:string;lineId:string;partId:string;partNo:string;customerName:string;materialName:string;specialProcesses:string[];quantity:number;drawingRevision:string;dueDate:string;notes:string;stage:JobStage;heldFrom?:JobStage;routeSnapshot:WorkStep[];partRevision:number;routeAuthor:string;routeSavedAt:string;operations:JobOperation[];accepted:number;rejected:number;qualityNote:string;createdBy:Author;updatedBy:Author;createdAt:string;updatedAt:string;revision:number;request:string};
export type JobEvent={id:string;action:string;actor_name:string;created_at:string;summary:string};
export type EligibleOrder={quoteId:string;quoteRevision:number;quoteNumber:string;lineId:string;partNo:string;customerName:string;ordered:number;allocated:number;remaining:number};
export type RouteChoice={id:string;revision:number;partNo:string;title:string;routePreparedBy:string;routeSavedAt:string};
const qty=z.number().int().min(0).max(1000000),str=z.string().trim();
export const jobCreate=z.object({id:z.string().uuid(),quoteId:z.string().uuid(),quoteRevision:z.number().int().positive(),lineId:z.string().uuid(),partId:z.string().uuid(),partRevision:z.number().int().positive(),quantity:qty.positive(),drawingRevision:str.min(1).max(100),dueDate:str.refine(validISODate,'Geçerli termin tarihi girin.'),notes:str.max(2000),requirementsChecked:z.boolean()}).strict();
const base={id:z.string().uuid(),eventId:z.string().uuid(),revision:z.number().int().positive()};
export const jobAction=z.discriminatedUnion('action',[
 z.object({...base,action:z.literal('kiosk'),kind:z.enum(['start','pause','scrap','fault','cam','finish']),operationId:z.string().min(1).max(120),machineId:z.string().uuid(),machine:str.min(1).max(100).transform(v=>v.normalize('NFKC').replace(/\s+/g,' ')),quantity:qty.optional(),good:qty.optional(),note:str.max(500).default('')}),
 z.object({...base,action:z.literal('details'),dueDate:str.refine(validISODate,'Geçerli termin tarihi girin.'),drawingRevision:str.min(1).max(100),notes:str.max(2000)}),
 z.object({...base,action:z.literal('releaseStart'),operationId:z.string().uuid()}),z.object({...base,action:z.literal('prepare'),drawingRevision:str.min(1).max(100),requirementsChecked:z.boolean()}),z.object({...base,action:z.literal('release')}),z.object({...base,action:z.literal('hold'),reason:str.min(3).max(1000)}),z.object({...base,action:z.literal('resume')}),z.object({...base,action:z.literal('cancel'),reason:str.min(3).max(1000)}),
 z.object({...base,action:z.literal('start'),operationId:z.string().uuid()}),z.object({...base,action:z.literal('pause'),operationId:z.string().uuid(),reason:z.enum(['setup','tool','breakdown','material','quality','break','cam','other']).default('other'),note:str.max(1000).default('')}),z.object({...base,action:z.literal('finish'),operationId:z.string().uuid(),good:qty,scrap:qty}),
 z.object({...base,action:z.literal('operation'),operationId:z.string().uuid(),good:qty,scrap:qty,actualMinutes:z.number().finite().min(0).max(1e7),finish:z.boolean()}),
 z.object({...base,action:z.literal('quality'),accepted:qty,rejected:qty,note:str.min(3).max(2000)})
]);
export type JobAction=z.infer<typeof jobAction>;
export function operationInput(job:ProductionJob,index:number){return index===0?job.quantity:job.operations[index-1].good;}
export function operationMinutes(o:JobOperation,now=Date.now()){return o.actualMinutes+(o.startedAt?Math.max(0,now-Date.parse(o.startedAt))/60000:0);}
export function currentOperation(j:ProductionJob){return j.operations.find(o=>!o.done)??null;}
export function productionReadiness(j:ProductionJob){const missing:string[]=[];if(!j.drawingRevision?.trim())missing.push('teknik resim revizyonu');if(!j.operations.length||!j.routeSnapshot.length||j.operations.length!==j.routeSnapshot.length||j.operations.some(o=>!j.routeSnapshot.some(s=>s.id===o.id)||![o.plannedMinutes,o.setupMinutes].every(n=>Number.isFinite(n)&&n>=0)))missing.push('doğrulanmış operasyon rotası');return {ready:missing.length===0,missing};}
export function applyJobAction(before:ProductionJob,a:JobAction,actor:Author,now:string):ProductionJob{const j=structuredClone(before);if(a.action==='prepare')throw Error('Hazırlık sunucuda kaydedilmiş rotayla doğrulanmalı.');if(['completed','cancelled'].includes(j.stage))throw Error('Kapanmış iş emri değiştirilemez.');
 if(a.action==='kiosk'){
   const o=currentOperation(j);
   if(!o||o.id!==a.operationId)throw Error('Sıradaki operasyon değişti. İş emrini yenileyin.');
   const key=physicalMachineNameKey(a.machine);
   if(o.startedAt&&(o.physicalMachineId?o.physicalMachineId!==a.machineId:o.machineKey&&o.machineKey!==key))throw Error('Çalışan operasyon için kayıtlı tezgâhı seçin.');
   o.physicalMachineId=a.machineId;o.physicalMachine=a.machine;o.machineKey=key;
   const link={id:a.id,revision:a.revision,eventId:a.eventId,operationId:o.id};
   if(a.kind==='start')return applyJobAction(j,{...link,action:j.stage==='planned'?'releaseStart':'start'},actor,now);
   if(!o.startedAt||j.stage!=='in_progress')throw Error('Önce üretimi başlatın veya devam ettirin.');
   if(a.kind==='finish'){
     if(a.good===undefined)throw Error('Toplam sağlam çıkışı girin.');
     return applyJobAction(j,{...link,action:'finish',good:a.good,scrap:o.scrap},actor,now);
   }
   if(a.kind==='scrap'){
     const input=operationInput(j,j.operations.indexOf(o));
     if(!a.note||!a.quantity||o.good+o.scrap+a.quantity>input)throw Error('Hurda nedeni ve kalan adedi aşmayan pozitif miktar girin.');
     o.scrap+=a.quantity;o.updatedAt=now;
   }else{
     if(a.kind==='fault'&&!a.note)throw Error('Arıza açıklamasını girin.');
     const reason=a.kind==='cam'?'cam':a.kind==='fault'?'breakdown':'other';
     return applyJobAction(j,{...link,action:'pause',reason,note:a.note},actor,now);
   }
 }
 if(a.action==='details'){if(!canEditDrawingRevision(j)&&a.drawingRevision!==j.drawingRevision)throw Error('Üretimi başlamış kalemin resim revizyonu değiştirilemez. Yeni revizyon için yeni üretim kalemi açın.');j.dueDate=a.dueDate;j.drawingRevision=a.drawingRevision;j.notes=a.notes;if(j.preparation)j.preparation={...j.preparation,drawingRevision:a.drawingRevision};}
 if(a.action==='release'){if(j.stage!=='planned')throw Error('Yalnız planlanan iş emri üretime açılır.');if(!productionReadiness(j).ready)throw Error('İş emri oluşturma kontrolünde '+productionReadiness(j).missing.join(' ve ')+' eksik. İş emri bilgilerini tamamlayın.');j.stage='released';}
 if(a.action==='releaseStart'){if(j.stage!=='planned')throw Error('Yalnız planlanan iş emri üretime açılıp başlatılabilir.');const check=productionReadiness(j);if(!check.ready)throw Error('İş emri bilgilerini tamamlayın: '+check.missing.join(' ve '));const o=currentOperation(j);if(!o||o.id!==a.operationId||o.startedAt)throw Error('Yalnız sıradaki hazır operasyon başlatılabilir.');for(const stop of j.downtimes??[])if(!stop.endedAt){stop.endedAt=now;stop.minutes=Math.max(0,Date.parse(now)-Date.parse(stop.startedAt))/60000;}o.startedAt=now;o.startedBy=actor;o.updatedAt=now;j.stage='in_progress';}
 if(a.action==='hold'){if(!['released','in_progress','quality'].includes(j.stage))throw Error('Bu aşamada bekletme yapılamaz.');for(const o of j.operations)if(o.startedAt){j.downtimes=[...(j.downtimes??[]),{id:a.eventId,operationId:o.id,reason:'other',note:a.reason,startedAt:now,actor}];o.actualMinutes=operationMinutes(o,Date.parse(now));delete o.startedAt;delete o.startedBy;o.updatedAt=now;}j.heldFrom=j.stage;j.stage='on_hold';}
 if(a.action==='resume'){if(j.stage!=='on_hold'||!j.heldFrom)throw Error('İş emri bekletilmiyor.');j.stage=j.heldFrom;delete j.heldFrom;}
 if(a.action==='cancel'){if(j.operations.some(o=>o.startedAt||o.actualMinutes>0||o.good>0||o.scrap>0||o.done))throw Error('Gerçekleşmesi bulunan iş emri iptal edilemez; bekletin ve düzeltme sürecini planlayın.');for(const stop of j.downtimes??[])if(!stop.endedAt){stop.endedAt=now;stop.minutes=Math.max(0,Date.parse(now)-Date.parse(stop.startedAt))/60000;}j.stage='cancelled';}
 if(['start','pause','finish'].includes(a.action)&&'operationId' in a){if(!['released','in_progress'].includes(j.stage))throw Error('Önce hazırlığı doğrulayın ve iş emrini üretime açın.');const o=currentOperation(j);if(!o||o.id!==a.operationId)throw Error('Yalnız sıradaki tamamlanmamış operasyon işlenebilir.');if(a.action==='start'){if(o.startedAt)throw Error('Bu operasyon zaten çalışıyor.');for(const stop of j.downtimes??[])if(!stop.endedAt){stop.endedAt=now;stop.minutes=Math.max(0,Date.parse(now)-Date.parse(stop.startedAt))/60000;}o.startedAt=now;o.startedBy=actor;o.updatedAt=now;j.stage='in_progress';}else{if(!o.startedAt)throw Error('Önce Başlat düğmesine basın.');const minutes=operationMinutes(o,Date.parse(now));delete o.startedAt;delete o.startedBy;o.updatedAt=now;if(a.action==='pause'){o.actualMinutes=minutes;j.downtimes=[...(j.downtimes??[]),{id:a.eventId,operationId:o.id,reason:a.reason,note:a.note,startedAt:now,actor}];}if(a.action==='finish')return applyJobAction(j,{id:a.id,eventId:a.eventId,revision:a.revision,action:'operation',operationId:o.id,good:a.good,scrap:a.scrap,actualMinutes:minutes,finish:true},actor,now);}}
 if(a.action==='operation'){if(!['released','in_progress'].includes(j.stage))throw Error('Önce iş emrini üretime açın.');const i=j.operations.findIndex(o=>o.id===a.operationId);if(i<0)throw Error('Operasyon bulunamadı.');if(i>0&&!j.operations[i-1].done)throw Error('Önce bir önceki operasyonu tamamlayın.');const o=j.operations[i],input=operationInput(j,i);if(o.done)throw Error('Tamamlanan operasyon değiştirilemez.');if(o.startedAt)throw Error('Bu operasyonun süre takibi açık. Parça başlat / bitir ekranından bitirin veya önce duraklatın.');if(a.good<o.good||a.scrap<o.scrap||a.actualMinutes<o.actualMinutes)throw Error('Kümülatif gerçekleşmeler azaltılamaz.');if(a.good+a.scrap>input)throw Error('Sağlam + hurda, operasyona giren adedi aşamaz.');if(a.finish&&input>0&&a.actualMinutes<=0)throw Error('Üretilen operasyonun fiili süresini girin.');if(a.finish)for(const stop of j.downtimes??[])if(stop.operationId===o.id&&!stop.endedAt){stop.endedAt=now;stop.minutes=Math.max(0,Date.parse(now)-Date.parse(stop.startedAt))/60000;}if(a.finish&&a.good+a.scrap!==input)throw Error('Operasyonu bitirmek için giriş adedinin tamamı sağlam/hurda olarak açıklanmalı.');Object.assign(o,{good:a.good,scrap:a.scrap,actualMinutes:a.actualMinutes,done:a.finish,updatedAt:now});j.stage=j.operations.every(o=>o.done)?'quality':'in_progress';}
 if(a.action==='quality'){if(j.stage!=='quality'||!j.operations.every(o=>o.done))throw Error('Önce tüm operasyonları tamamlayın.');const produced=j.operations.at(-1)!.good;if(a.accepted+a.rejected!==produced)throw Error('Kabul + ret, son operasyonun sağlam çıkışına eşit olmalı.');j.accepted=a.accepted;j.rejected=a.rejected;j.qualityNote=a.note;j.stage='completed';}
 return {...j,updatedAt:now,updatedBy:actor,revision:before.revision+1};}
