import {parseDecimal} from './cost-model.ts';
export function stockAllowance(p:{stockAllowance?:string}){const n=parseDecimal(p.stockAllowance??'10');return Number.isFinite(n)&&n>=0&&n<=1000?n:10;}
