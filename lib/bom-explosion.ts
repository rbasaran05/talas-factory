import {z} from 'zod';
const code=z.string().trim().min(1).max(140);
export const bomRows=z.array(z.object({parent:code,item:code,unit:z.enum(['kg','m','adet']),per:z.number().positive().max(1e6)})).min(1).max(150);
export type BomRow=z.infer<typeof bomRows>[number];
export function explodeBom(root:string,quantity:number,input:BomRow[]){
 const rows=bomRows.parse(input),tree=new Map<string,BomRow[]>(),used=new Set<string>(),visiting=new Set<string>();
 for(const row of rows){const list=tree.get(row.parent)??[];if(list.some(r=>r.item===row.item))throw Error('Aynı üst kalemde alt kalem yineleniyor.');list.push(row);tree.set(row.parent,list);}
 const memo=new Map<string,Map<string,{material:string;unit:string;per:number}>>();
 function expand(parent:string){
  if(visiting.has(parent))throw Error('Ürün ağacında çevrim var: '+parent);
  if(memo.has(parent))return memo.get(parent)!;
  visiting.add(parent);used.add(parent);const totals=new Map<string,{material:string;unit:string;per:number}>();
  for(const row of tree.get(parent)??[]){
   if(tree.has(row.item)&&row.unit!=='adet')throw Error('Alt montaj birimi adet olmalıdır.');
   const items=tree.has(row.item)?[...expand(row.item).values()]:[{material:row.item,unit:row.unit,per:1}];
   for(const item of items){const k=JSON.stringify([item.material,item.unit]),per=(totals.get(k)?.per??0)+row.per*item.per;if(!Number.isFinite(per)||per*quantity>1e9)throw Error('Ürün ağacı miktar sınırını aştı.');totals.set(k,{...item,per});}
  }
  visiting.delete(parent);memo.set(parent,totals);return totals;
 }
 const result=[...expand(root).values()];if(!result.length||tree.size!==used.size)throw Error('Tüm satırlar iş emrindeki parça koduna bağlanmalıdır.');
 return result.map(x=>({material:x.material,unit:x.unit,required:Math.ceil((x.per*quantity)*(x.unit==='adet'?1:1000)-1e-9)*(x.unit==='adet'?1000:1)}));
}
