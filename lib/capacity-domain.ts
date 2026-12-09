import {z} from 'zod';

export const capacityID=z.string().uuid();
export const capacityDate=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value=>{
 const date=new Date(value+'T00:00:00Z');
 return Number.isFinite(date.valueOf())&&date.toISOString().slice(0,10)===value;
},'Geçerli bir tarih girin.');
const timestamp=z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).transform((value,ctx)=>{
 const [day,time]=value.split('T');
 const date=new Date(value+'+03:00');
 if(!capacityDate.safeParse(day).success||Number(time.slice(0,2))>23||Number(time.slice(3))>59||!Number.isFinite(date.valueOf())){
  ctx.addIssue({code:'custom',message:'Geçerli bir tarih ve saat girin.'});return z.NEVER;
 }
 return date.valueOf();
});
export const capacityInput=z.object({
 id:capacityID,jobId:capacityID,operationId:z.string().min(1).max(120),machine:z.string().trim().min(1).max(100),
 start:timestamp,end:timestamp,revision:z.number().int().nonnegative(),
}).strict().refine(value=>value.end>value.start&&value.end-value.start<=31*86400000,'Bitiş başlangıçtan sonra olmalı ve süre 31 günü aşmamalı.');

export type CapacitySlot={
 id:string;job_id:string;operation_id:string;machine:string;start_at:number;end_at:number;revision:number;
 job_number:string;part_no:string;requested_delivery_date?:string|null;customer_name?:string;quantity?:number;machine_class?:string;thumbnail_id?:string|null;model_id?:string|null;drawing_ids?:string|null;stage:string;operation_name:string;stale_operation:0|1;
};
export type CapacityOperation={job_id:string;job_number:string;part_no:string;operation_id:string;operation_name:string;machine:string;planned_minutes?:number;setup_minutes?:number;quantity?:number};
export function capacityOverlap(a:{start_at:number;end_at:number},b:{start_at:number;end_at:number}){
 return a.start_at<b.end_at&&b.start_at<a.end_at;
}
