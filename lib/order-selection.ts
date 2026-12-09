export function openingQuantity(ordered:number, allocated:number, invoiced:number){
  return Math.max(ordered || 0, allocated || 0, invoiced || 0);
}
