import type {QuoteDraft,DraftRecord} from './quote-domain.ts';
/** Serializes explicit saves against one optimistic revision. */
export class DraftSaveQueue {
 revision:number; private tail:Promise<unknown>=Promise.resolve();private last:string;private record:DraftRecord;private persist:(value:QuoteDraft,revision:number)=>Promise<DraftRecord>;
 constructor(initial:DraftRecord,persist:(value:QuoteDraft,revision:number)=>Promise<DraftRecord>){this.revision=initial.revision;this.record=initial;this.last=initial.legacy?'':JSON.stringify(initial.value);this.persist=persist;}
 save(value:QuoteDraft):Promise<DraftRecord>{const encoded=JSON.stringify(value),snapshot=JSON.parse(encoded) as QuoteDraft;const task=this.tail.catch(()=>{}).then(async()=>{if(encoded===this.last)return this.record;const record=await this.persist(snapshot,this.revision);this.revision=record.revision;this.record=record;this.last=encoded;return record;});this.tail=task;return task;}
}
