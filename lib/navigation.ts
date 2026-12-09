import {allowed,type Access,type Right} from './access.ts';
import {canManageData} from './data-center-policy.ts';
export type AppView='ciro'|'review'|'supply'|'stock'|'sheet'|'step-inspection'|'order-flow'|'reversal-requests'|'kiosk'|'qms'|'capacity'|'part-search'|'tools'|'cam-preparation'|'quality'|'reports'|'scrap'|'machine-rates'|'recycle'|'dashboard'|'performance'|'calculator'|'batch'|'companies'|'quotes'|'orders'|'sales-summary'|'production'|'erp'|'knowledge'|'materials'|'processes'|'machines'|'users'|'settings'|'erp-roadmap'|'activity';
export type NavigationItem={id:AppView;label:string;right:Right|readonly Right[]|null};
export const NAV_ITEMS:readonly NavigationItem[]=[
 {id:'ciro',label:'CİRO ön muhasebe',right:'editAccounting'},
 {id:'order-flow',label:'İş akışı',right:['quotes','erp']},{id:'reversal-requests',label:'İptal ve iade talepleri',right:null},
 {id:'review',label:'İhtiyaç ve maliyet takibi',right:['editPlanning','editCosts']},
 {id:'supply',label:'Satın alma ve fason',right:'editPlanning'},
 {id:'stock',label:'Stok ve izlenebilirlik',right:'erp'},
 {id:'sheet',label:'Sac kesim ve büküm',right:['workshop','batch']},
 {id:'step-inspection',label:'STEP inceleme',right:['workshop','materials','erp']},
 {id:'part-search',label:'Parça numarası ara',right:['workshop','quotes','erp']},{id:'tools',label:'Takım kütüphanesi',right:['workshop','materials','machines']},{id:'cam-preparation',label:'CAM simülasyonu',right:'workshop'},
 {id:'quality',label:'Kalite kontrolü',right:'erp'},{id:'qms',label:'Kalite Yönetim Sistemi',right:'erp'},{id:'reports',label:'Raporlar',right:null},
 {id:'scrap',label:'Talaş & hurda gelirleri',right:'machines'},{id:'machine-rates',label:'Makine saat maliyetleri',right:'machines'},
 {id:'recycle',label:'Veri yönetimi',right:'deleteRecords'},
 {id:'dashboard',label:'Ana sayfa',right:null},
 {id:'performance',label:'Gösterge paneli',right:['quotes','erp']},
 {id:'batch',label:'Teklif ver',right:'batch'},{id:'quotes',label:'Tekliflerim',right:'quotes'},
 {id:'orders',label:'Siparişlerim',right:'quotes'},{id:'sales-summary',label:'Özet',right:'quotes'},
 {id:'kiosk',label:'Operatör kiosku',right:'erp'},
 {id:'capacity',label:'Tezgâh kapasite planı',right:'erp'},
 {id:'production',label:'Üretim · Başlat / Bitir',right:'erp'},{id:'erp',label:'İş emirleri',right:'erp'},{id:'calculator',label:'3B maliyet atölyesi',right:'workshop'},
 {id:'knowledge',label:'Kütüphane ana sayfası',right:['materials','processes','workshop','machines']},{id:'materials',label:'Malzemeler',right:'materials'},{id:'processes',label:'Kaplama, boya & ısıl işlem',right:'processes'},
 {id:'companies',label:'Firmalar',right:'companies'},{id:'machines',label:'Makine parkı ve saat maliyetleri',right:'machines'},{id:'settings',label:'Çalışma alanı ayarları',right:'settings'},{id:'users',label:'Kullanıcılar & yetkiler',right:'users'},{id:'erp-roadmap',label:'ERP gelişim planı',right:'erp'},{id:'activity',label:'Hareketler',right:null}
];
export const NAV_GROUPS=[
 {id:'sales',label:'Teklif & Sipariş',items:['batch','quotes','orders','calculator']},
 {id:'manufacturing',label:'Talaşlı Üretim',items:['production','kiosk','erp','cam-preparation']},{id:'forming',label:'Talaşsız Üretim',items:['sheet']},{id:'planning',label:'Planlama',items:['capacity','machines','scrap','stock','supply','review']},
 {id:'quality',label:'Kalite',items:['quality','qms']},
 {id:'finance',label:'Finans',items:['ciro']},
 {id:'reports',label:'Raporlar',items:['performance','order-flow','reports','sales-summary','activity']},
 {id:'knowledge',label:'BilgiHane',items:['knowledge','step-inspection','part-search','tools','materials','processes']},
 {id:'management',label:'Yönetim',items:['reversal-requests','companies','settings','users','erp-roadmap','recycle']}
] as const;
export function canVisit(access:Access|null,id:string){const item=NAV_ITEMS.find(v=>v.id===id);if(!access||!item)return false;if(id==='ciro'&&access.authMode==='temporary')return false;if(id==='recycle')return canManageData(access);if((id==='supply'||id==='review')&&!allowed(access,'erp'))return false;if(id==='qms'&&!allowed(access,'editQuality'))return false;return item.right===null|| (Array.isArray(item.right)?item.right.some(r=>allowed(access,r)):allowed(access,item.right as Right));}
export function visibleGroups(access:Access|null){return NAV_GROUPS.map(g=>({...g,items:g.items.map(id=>NAV_ITEMS.find(n=>n.id===id)!).filter(i=>canVisit(access,i.id))})).filter(g=>g.items.length);}
/** Accordion expansion always contains at most the selected group. */
export function exclusiveNavigationExpansion(current:Record<string,boolean>,id:string):Record<string,boolean>{return current[id]?{}:{[id]:true};}

export type MenuGroup={id:string;label:string;items:readonly {id:AppView;label:string}[]};
const menuKey=(value:string)=>value.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i').replace(/[^a-z0-9]+/g,' ').trim();
/** Search only pages already allowed and visible in the active workspace mode. */
export function searchMenu(groups:readonly MenuGroup[],query:string){
 const terms=menuKey(query).split(' ').filter(Boolean);
 if(!terms.length)return [];
 return [{id:'dashboard' as AppView,label:'Ana sayfa',group:'Ana sayfa',section:'dashboard'},...groups.flatMap(g=>g.items.map(item=>({...item,group:g.label,section:g.id})))].filter(item=>{
  const label=menuKey(item.label+' '+item.group);
  return terms.every(term=>label.includes(term));
 });
}

export function toggleMenuGroup(current:Record<string,boolean>,id:string):Record<string,boolean>{
 const next={...current};
 if(next[id])delete next[id];else next[id]=true;
 return next;
}
export function toggleAllMenuGroups(current:Record<string,boolean>,ids:readonly string[]):Record<string,boolean>{
 return ids.every(id=>current[id])?{}:Object.fromEntries(ids.map(id=>[id,true]));
}

const MODULE_TABS=new Set(['sales','planning','finance','reports','knowledge']);
export type WorkspaceTarget={id:string;kind?:'package'|'work-order'};
export function moduleGroup(groups:readonly MenuGroup[],view:AppView){
 return groups.find(group=>group.items.some(item=>item.id===view))?.id;
}
/** Only explicitly separated modules open new tabs, and never for navigation within the module. */
export function opensModuleTab(groups:readonly MenuGroup[],current:AppView,next:AppView){
 const nextGroup=moduleGroup(groups,next);
 return !!nextGroup&&MODULE_TABS.has(nextGroup)&&nextGroup!==moduleGroup(groups,current);
}
export function workspaceHref(view:AppView,target?:WorkspaceTarget){
 if(view==='ciro')return target?'/ciro?'+new URLSearchParams({order:target.id}):'/ciro';
 if(view==='dashboard')return '/';
 const params=new URLSearchParams({view});
 if(target?.id){params.set('record',target.id);if(target.kind)params.set('kind',target.kind);}
 return '/?'+params;
}
export function readWorkspaceDestination(search:string,hash:string){
 const params=new URLSearchParams(search);
 const alias:Record<string,AppView>={'#gosterge-paneli':'performance','#raporlar':'reports','#is-akisi':'order-flow'};
 const requested=params.get('view');
 const view=NAV_ITEMS.find(item=>item.id===requested&&item.id!=='ciro')?.id??(Object.hasOwn(alias,hash)?alias[hash]:'dashboard');
 const id=params.get('record');
 const kind=params.get('kind');
 const target:WorkspaceTarget|undefined=requested===view&&id&&id.length<=180&&['quotes','orders','erp','quality','kiosk','calculator'].includes(view)?{id,...(kind==='package'&&view==='erp'?{kind}:kind==='work-order'&&view==='quotes'?{kind}:{})}:undefined;
 return {view,target};
}
