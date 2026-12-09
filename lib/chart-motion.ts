/** Length for chart ink, independent of any measured label or display unit. */
export function chartPercent(value:number,max:number){
 if(!Number.isFinite(value)||!Number.isFinite(max)||max<=0)return 0;
 return Math.min(1,Math.max(0,value/max))*100;
}
