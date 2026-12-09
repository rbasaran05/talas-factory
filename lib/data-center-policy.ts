import {allowed,type Access,type Right} from './access.ts';

export const DATA_SCOPES={
 quotes:{label:'Teklifler',right:'quotes'},
 orders:{label:'Siparişler ve sevkler',right:'quotes'},
 ciro:{label:'CİRO: faturalar, tahsilatlar ve kasa/banka',right:'editAccounting'},
 drafts:{label:'Teklif taslakları',right:'batch'},
 companies:{label:'Firmalar',right:'companies'},
 parts:{label:'Kayıtlı parçalar',right:'workshop'},
 jobs:{label:'İş emirleri',right:'erp'},
} as const satisfies Record<string,{label:string;right:Right}>;
export type DataScope=keyof typeof DATA_SCOPES;
export const isDataScope=(value:unknown):value is DataScope=>typeof value==='string'&&Object.hasOwn(DATA_SCOPES,value);
export function canManageData(access:Access|null|undefined){
 return !!access&&access.authMode==='password'&&(access.isOwner||access.member.role==='admin')&&allowed(access,'deleteRecords');
}
export const canBackupScope=(access:Access,scope:DataScope)=>canManageData(access)&&allowed(access,DATA_SCOPES[scope].right);
export const BACKUP_EXCLUSIONS=['Parolalar, oturumlar, erişim anahtarları, kullanıcı yetkileri ve uygulama ayarları','STP, çizim, fotoğraf ve PDF dosyalarının içeriği','Stok, kalite, satın alma ve işlem günlükleri'];
