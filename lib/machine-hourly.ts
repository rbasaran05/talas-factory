import type {PricingDefaults} from './batch-pricing.ts';
import {machineParameters,type WorkMachine} from './workshop-domain.ts';

export function setMachineHourly(pricing:PricingDefaults,id:WorkMachine,hourly:string):PricingDefaults{
 if(id==='turn'||id==='mill'||id==='five'){
  return {...pricing,machines:{...pricing.machines,[id]:{...pricing.machines[id],hourly}}};
 }
 return {...pricing,otherMachines:{...pricing.otherMachines,[id]:{...machineParameters(id,pricing),hourly}}};
}
