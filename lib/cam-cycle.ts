import {z} from 'zod';
import {parseDecimal} from './cost-model.ts';
import type {ShopData,WorkStep} from './workshop-domain.ts';

const minute=z.number().finite().nonnegative().max(1e7);
const positive=z.number().finite().positive();
const configSchema=z.object({
  placement:z.enum(['center','bottom']).optional(),
  axis:z.enum(['+X','-X','+Y','-Y','+Z','-Z']),toolDiameter:positive,toolReach:positive,stepDown:positive,
  stepOver:positive,feed:positive,plungeFeed:positive,rapidFeed:positive,bottomAllowance:z.number().finite().nonnegative().optional(),tolerance:positive.optional(),
  stock:z.discriminatedUnion('kind',[z.object({kind:z.literal('box'),width:positive,depth:positive,height:positive}),z.object({kind:z.literal('cylinder'),diameter:positive,height:positive})])
}).strict().refine(c=>c.stepOver<=c.toolDiameter);
export const camCycleSchema=z.object({
  version:z.literal(1), partId:z.string().uuid(), partRevision:z.number().int().positive(),
  geometryAssetId:z.string().uuid().nullable(), basis:z.string().max(80000),
  config:configSchema,
  complete:z.boolean(), cuttingMinutes:minute, rapidMinutes:minute, totalMinutes:minute,
  warnings:z.array(z.string().max(600)).max(100), stepIds:z.array(z.string().uuid()).max(50),
  savedAt:z.string().datetime(),savedBy:z.string().max(160)
}).strict().refine(c=>Math.abs(c.totalMinutes-c.cuttingMinutes-c.rapidMinutes)<0.00001);
export type CamCycle=z.infer<typeof camCycleSchema>;
export function camStockMatches(data:ShopData,config:CamCycle['config']){
  const stock=data.line.rawStock?.stock,axis='XYZ'.indexOf(config.axis[1]),actual=config.stock;
  if(!stock)return false;
  if(stock.shape==='round')return actual.kind==='cylinder'&&axis===stock.axis&&actual.diameter===stock.diameter&&actual.height===stock.length;
  const dims=[stock.x,stock.y,stock.z];
  return actual.kind==='box'&&actual.width===dims[(axis+1)%3]&&actual.depth===dims[(axis+2)%3]&&actual.height===dims[axis];
}
function removesStock(s:WorkStep){return (s.lossKind??(s.mode==='volume'?'chip':s.machine==='wire'?'solid':'none'))!=='none'&&parseDecimal(s.share)!==0;}
export function camCoveredSteps(data:ShopData){
  const steps=data.route.filter(removesStock);
  if(!steps.length||steps.some(s=>s.machine!=='mill'||s.separation||s.lossKind==='solid'))return [];
  if(steps.some(s=>parseDecimal(s.hourly)!==parseDecimal(steps[0].hourly)))return [];
  if(Math.abs(steps.reduce((sum,s)=>sum+parseDecimal(s.share),0)-100)>0.001)return [];
  return steps.map(s=>s.id);
}
export function camBasis(data:ShopData){
  const {line,route}=data,s=line.rawStock?.stock;
  return JSON.stringify([data.geometryAssetId,line.modelAssetId,line.drawingRevision??'',line.materialId,line.materialFactor,
    s?[s.shape,s.axis,s.diameter,s.length,s.x,s.y,s.z]:null,line.rawStock?.allowance,line.rawStock?.condition,data.finishedVolume,
    route.map(r=>[r.id,r.name,r.machine,r.mode,r.lossKind,r.share,r.removal,r.minutes,r.separation??null])]);
}
export function camCycleCurrent(data:ShopData){return !!data.camCycle&&data.camCycle.basis===camBasis(data);}
export function usableCamCycle(data:ShopData){
  const c=data.camCycle;
  return c?.complete&&c.totalMinutes>0&&camCycleCurrent(data)&&c.stepIds.length&&JSON.stringify(c.stepIds)===JSON.stringify(camCoveredSteps(data))?c:null;
}
