'use client';
import {useEffect,type RefObject} from 'react';
import {acquirePageScrollLock,canConsumeScroll} from '../lib/dialog-scroll-lock';

export function useDialogScrollLock(ref: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    let release: (() => void) | undefined;
    const sync = () => {
      if (dialog.open && !release) release = acquirePageScrollLock(dialog);
      else if (!dialog.open && release) { release(); release = undefined; }
    };
    const observer = new MutationObserver(sync);
    observer.observe(dialog,{attributes:true,attributeFilter:['open']});
    dialog.addEventListener('close',sync);
    let touch: {x:number;y:number} | undefined;
    const wheel = (event: WheelEvent) => {
      if (dialog.open && !event.ctrlKey && !canConsumeScroll(event.target instanceof Element ? event.target : null,dialog,event.deltaX,event.deltaY)) event.preventDefault();
    };
    const start = (event: TouchEvent) => { const point = event.touches[0]; touch = event.touches.length === 1 && point ? {x:point.clientX,y:point.clientY} : undefined; };
    const move = (event: TouchEvent) => {
      const point = event.touches[0];
      if (!dialog.open || !touch || !point || event.touches.length !== 1) return;
      const dx = touch.x - point.clientX, dy = touch.y - point.clientY;
      touch = {x:point.clientX,y:point.clientY};
      if (!canConsumeScroll(event.target instanceof Element ? event.target : null,dialog,dx,dy)) event.preventDefault();
    };
    dialog.addEventListener('wheel',wheel,{passive:false});
    dialog.addEventListener('touchstart',start,{passive:true});
    dialog.addEventListener('touchmove',move,{passive:false});
    sync();
    return () => {observer.disconnect();dialog.removeEventListener('close',sync);dialog.removeEventListener('wheel',wheel);dialog.removeEventListener('touchstart',start);dialog.removeEventListener('touchmove',move);release?.();};
  },[ref]);
}
