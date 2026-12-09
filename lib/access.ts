import {z} from 'zod';
export const RIGHTS={assignTasks:"Personele ve birime görev atama",editDrafts:'Teklif taslağı düzenleme',editSales:'Teklif ve sipariş düzenleme',editCompanies:'Firma kartı düzenleme',editAccounting:'Fatura ve tahsilat kaydı',editShipment:'Sevkiyat oluşturma',editPlanning:'İş emri ve kapasite planlama',deleteRecords:'Kayıt silme / geri yükleme',workshop:'Tek parça atölyesi',erp:'Üretim · iş emirleri',editProduction:'İş emri / üretim gerçekleşmesi',editQuality:'Üretim kalite kapanışı',batch:'Teklif ver',companies:'Firmalar',quotes:'Teklifler',materials:'BilgiHane · malzemeler',processes:'BilgiHane · özel prosesler',machines:'Makine parkuru',settings:'Firma ayarları',users:'Kullanıcı yönetimi',editFiles:'Dosya yükleme',editMaterial:'Malzeme / stok düzenleme',editRoute:'Rota düzenleme',editProcesses:'Özel proses düzenleme',editCosts:'Makine parametresi / ücret düzenleme'} as const;
export type Right = keyof typeof RIGHTS;
export type Rights = Record<Right, boolean>;
export const ROLE_NAMES = {
 production:'Üretim', planning:'PLANLAMA', quality:'Kalite', sales:'Satış', shipment:'Sevkiyat',
 accounting:'MUHASEBE', management:'YÖNETİCİ', readonly:'Salt okunur',
 admin:'ADMİN', planner:'Planlama (eski profil)', operator:'OPERATÖR', viewer:'İzleyici (eski profil)',
} as const;
export type Role = keyof typeof ROLE_NAMES;
const keys = Object.keys(RIGHTS) as Right[];
export const ALL_RIGHTS = Object.fromEntries(keys.map(key=>[key,true])) as Rights;
const workshop:Right[] = ['workshop','materials','processes','machines'];
const engineering:Right[] = ['editFiles','editMaterial','editRoute','editProcesses'];
const operational:Right[] = keys.filter(key=>!['users','settings','deleteRecords'].includes(key));
const presets:Record<Role, Right[]> = {
 production:[...workshop,'erp','editProduction'],
 planning:[...workshop,...engineering,'quotes','erp','editPlanning'],
 quality:['erp','editQuality','editFiles'],
 sales:['workshop','batch','companies','quotes','editCompanies','editSales','editDrafts','editFiles'],
 shipment:['erp','quotes','editShipment'],
 accounting:['companies','quotes','editAccounting'],
 management:operational,
 readonly:[...workshop,'erp','quotes','companies'],
 admin:keys, planner:operational, operator:[...workshop,...engineering,'erp','editProduction','editPlanning'], viewer:['workshop','materials','processes','erp'],
};
export const roleRights = (role:Role):Rights => Object.fromEntries(keys.map(key=>[key,(key==='assignTasks'?!['readonly','viewer'].includes(role):presets[role].includes(key))])) as Rights;
export type Member={id:string;subject:string|null;name:string;role:Role;enabled:boolean;rights:Rights;revision:number};
export type Access={permissionGroup?:string;member:Member;ownerId:string;isOwner:boolean;nativeSubject?:string;authMode?:'password'|'temporary'};

export const READY_ROLES=['admin','management','operator','planning','accounting'] as const;
export function readyRoleRights(role:Role):Rights{
 const rights=roleRights(role);
 if(role==='management')rights.users=true;
 if(role==='operator')for(const r of ['assignTasks','editFiles','editMaterial','editRoute','editProcesses','editPlanning'] as const)rights[r]=false;
 return rights;
}
export function canManageUserProfiles(a:Access){return a.authMode!=='temporary'&&(a.isOwner||['admin','management'].includes(a.member.role)&&allowed(a,'users'));}
export function canAscribeUserRole(a:Access,role:Role){return canManageUserProfiles(a)&&(a.isOwner||role!=='admin'&&(role!=='management'||a.member.role==='admin'));}
export function canEditUserProfile(a:Access,target:Pick<Member,'id'|'role'|'subject'|'rights'>){
 if(!canManageUserProfiles(a)||target.subject===a.ownerId||target.id===a.member.id)return false;
 if(a.isOwner)return true;
 if(target.role==='admin')return false;
 if(a.member.role==='admin')return true;
 return target.role!=='management'&&!target.rights.users&&!Object.entries(target.rights).some(([r,v])=>v&&!allowed(a,r as Right));
}

const legacyImplications = {editDrafts:'batch',editSales:'quotes',editCompanies:'companies',editAccounting:'quotes',editPlanning:'editProduction',editShipment:'editProduction'} as const;
export function memberRights(role:Role, stored:Partial<Rights>):Rights {
 const legacy = ['admin','planner','operator','viewer'].includes(role);
 return Object.fromEntries(keys.map(key=>{
  const prior = legacyImplications[key as keyof typeof legacyImplications];
  return [key,stored[key] ?? (key==='assignTasks'?roleRights(role).assignTasks:Boolean(legacy && prior && stored[prior]))];
 })) as Rights;
}
export const memberInput=z.object({id:z.string().uuid(),subject:z.string().trim().min(8).max(200).nullable(),name:z.string().trim().min(1).max(120),role:z.enum(Object.keys(ROLE_NAMES) as [Role,...Role[]]),enabled:z.boolean(),rights:z.object(Object.fromEntries(keys.map(k=>[k,z.boolean().optional()])) as Record<Right,z.ZodOptional<z.ZodBoolean>>).strict(),revision:z.number().int().min(0)}).strict().transform(input=>({...input,rights:memberRights(input.role,input.rights)}));
export function allowed(access:Access,right:Right){
 if(right==='assignTasks'&&access.authMode==='temporary')return false;
 if(access.isOwner || (right==='deleteRecords' && !access.permissionGroup && access.member.role==='admin'))return true;
 const stored=access.member.rights[right];
 if(typeof stored==='boolean')return stored;
 if(right==='assignTasks')return access.authMode!=='temporary'&&roleRights(access.member.role).assignTasks;
 const prior=legacyImplications[right as keyof typeof legacyImplications];
 return Boolean(prior && ['admin','planner','operator','viewer'].includes(access.member.role) && access.member.rights[prior]);
}
export function canApproveReversal(access:Access){
 return access.authMode!=='temporary' && (access.isOwner || access.member.role==='management');
}
