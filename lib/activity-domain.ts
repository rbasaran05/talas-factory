export const ACTIVITY_MODULES={quotes:'Teklifler',orders:'Sipariş / fatura',production:'Üretim',workshop:'3B atölye',drafts:'Teklif taslakları',files:'Dosyalar / PDF',companies:'Firmalar',settings:'Ayarlar / kütüphane',users:'Kullanıcı yönetimi',auth:'Oturum'} as const;
export type ActivityModule=keyof typeof ACTIVITY_MODULES;
export type Activity={id:string;actorId:string;actorName:string;module:ActivityModule;action:string;label:string;targetId:string|null;targetLabel:string;status:'pending'|'succeeded'|'failed';routine:boolean;startedAt:string;finishedAt:string|null;errorCode:number|null};
export type ActivityMeta={module:ActivityModule;action:string;label:string;targetId?:string|null;targetLabel?:string;routine?:boolean};
export type ActivityPage={items:Activity[];total:number;cursor:string|null;canSeeAll:boolean;users:{id:string;name:string}[]};
