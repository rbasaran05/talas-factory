'use client';
import {useLayoutEffect,useRef,type CSSProperties} from 'react';
import {chartPercent} from '../lib/chart-motion';

const enterCallbacks=new WeakMap<Element,()=>void>();
let observer:IntersectionObserver|undefined;
function onVisible(element:HTMLElement,callback:()=>void){
 if(typeof IntersectionObserver==='undefined'){callback();return;}
 observer??=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
   enterCallbacks.get(entry.target)?.();
   enterCallbacks.delete(entry.target);
   observer?.unobserve(entry.target);
  }
 },{threshold:.15});
 enterCallbacks.set(element,callback);
 observer.observe(element);
 return()=>{observer?.unobserve(element);enterCallbacks.delete(element);};
}
/** Only the ink moves. The value and track keep their exact size and position. */
export default function ChartFill({value,max,delayIndex=0,series}:{value:number;max:number;delayIndex?:number;series?:'plan'|'actual'}){
 const ref=useRef<HTMLElement>(null);
 const percent=chartPercent(value,max);
 useLayoutEffect(()=>{
  const element=ref.current;
  if(!element)return;
  delete element.dataset.chartEnter;
  delete element.dataset.chartWaiting;
  if(!percent||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  element.dataset.chartWaiting="true";
  return onVisible(element,()=>{delete element.dataset.chartWaiting;element.dataset.chartEnter='true';});
 },[percent,value,max]);
 return <i ref={ref} className="talas-chart-fill" data-color={series} aria-hidden="true"
  style={{width:percent+'%','--chart-delay':Math.min(Math.max(0,delayIndex),7)*32+'ms'} as CSSProperties}/>;
}
