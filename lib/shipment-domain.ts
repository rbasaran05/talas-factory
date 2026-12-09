import {z} from 'zod';
import type {Author} from './workshop-domain.ts';
export const shipmentCreate=z.object({id:z.string().uuid(),quoteId:z.string().uuid(),note:z.string().trim().max(2000),lines:z.array(z.object({jobId:z.string().uuid(),revision:z.number().int().positive(),quantity:z.number().int().positive().max(1e6)}).strict()).min(1).max(200)}).strict().refine(v=>new Set(v.lines.map(l=>l.jobId)).size===v.lines.length,'Aynı üretim kalemi tekrar seçilemez.');
export type Shipment={reversedAt?:string;id:string;number:string;quoteId:string;quoteNumber:string;customer:{name:string;email:string;contact:string;address:string};issuer:string;createdAt:string;createdBy:Author;note:string;request:string;lines:{jobId:string;jobNumber:string;lineId:string;partNo:string;drawingRevision:string;quantity:number}[]};
export const availableToShip=(accepted:number,shipped:number,orderedRemaining:number)=>Math.max(0,Math.min(accepted-shipped,orderedRemaining));
