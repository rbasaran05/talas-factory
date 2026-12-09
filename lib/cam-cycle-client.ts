import {camBasis,camCycleSchema} from './cam-cycle';
import {shopAPI} from './workshop-client';
import type {ShopRecord} from './workshop-domain';
export {camCycleCurrent,camCoveredSteps} from './cam-cycle';
type CycleResult={complete:boolean;cuttingMinutes:number;rapidMinutes:number;totalMinutes:number;warnings:string[]};
export function saveCamCycle(part:ShopRecord,config:unknown,result:CycleResult,stepIds:string[]):Promise<ShopRecord>{
  const {complete,cuttingMinutes,rapidMinutes,totalMinutes,warnings}=result;
  const camCycle=camCycleSchema.parse({version:1,partId:part.value.id,partRevision:part.revision,geometryAssetId:part.value.geometryAssetId,basis:camBasis(part.value),config,complete,cuttingMinutes,rapidMinutes,totalMinutes,warnings,stepIds,savedAt:new Date().toISOString(),savedBy:''});
  return shopAPI.save({...part.value,camCycle},part.revision);
}
