import type {ProductionJob} from './erp-domain.ts';
export const FLOOR_FILTERS={active:'Devam eden işler',running:'Şu an çalışan',ready:'Başlamaya hazır',planned:'Hazırlık bekleyen',quality:'Kalite bekleyen',completed:'Tamamlanan',all:'Tüm kayıtlar'} as const;
export type FloorPage={jobs:ProductionJob[];total:number;cursor:string|null;serverTime:string;progress?:Record<string,{done:number;total:number;percent:number;accepted:number;rejected:number;qualityReviewed:boolean}>};
