import {z} from 'zod';import type {ProductionJob} from './erp-domain.ts';import {validISODate} from './quote-domain.ts';
export const reworkCreate=z.object({sourceId:z.string().uuid(),sourceRevision:z.number().int().positive(),id:z.string().uuid(),eventId:z.string().uuid(),quantity:z.number().int().positive().max(1e6),dueDate:z.string().refine(validISODate),reason:z.string().trim().min(3).max(1000),confirmed:z.literal(true)}).strict();
/** Each operation scrap removes pieces from the next operation input, so it is not counted again downstream. */
export function replacementLoss(job:ProductionJob){return Math.min(job.quantity,Math.max(0,job.operations.reduce((n,o)=>n+o.scrap,0)+job.rejected));}
export function replacementRemaining(job:ProductionJob,reserved:number){return Math.max(0,replacementLoss(job)-reserved);}
