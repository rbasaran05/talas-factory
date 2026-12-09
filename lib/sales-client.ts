import {shopRequest} from './workshop-client';import type {OrderPage,SalesSummary} from './sales-store';
import type {RecordFilters} from "./record-filters";
export const salesAPI={orders:(q='',filter='active',cursor?:string,f:RecordFilters={})=>shopRequest<OrderPage>('/api/workspace/sales?'+new URLSearchParams({q,filter,from:f.from??'',to:f.to??'',part:f.part??'',customer:f.customer??'',...(cursor?{cursor}:{})})),summary:()=>shopRequest<SalesSummary>('/api/workspace/sales?kind=summary')};export type SalesAPI=typeof salesAPI;
