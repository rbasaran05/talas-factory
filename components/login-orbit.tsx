'use client';
import {useEffect,useRef,useState,useSyncExternalStore,type ReactNode} from 'react';
import {Moon,Pause,Play,Sun} from 'lucide-react';
import {useSiteTheme} from './use-site-theme';
import {APP_VERSION} from '../lib/app-version';

const motionQuery='(prefers-reduced-motion: reduce)';
function allowMotion(){return !window.matchMedia(motionQuery).matches;}
function subscribeMotion(callback:()=>void){
 const media=window.matchMedia(motionQuery);
 media.addEventListener('change',callback);
 return()=>media.removeEventListener('change',callback);
}

export function LoginOrbit({children}:{children:ReactNode}){
 const {dark,setDark}=useSiteTheme();
 const motion=useSyncExternalStore(subscribeMotion,allowMotion,()=>false);
 const [paused,setPaused]=useState(false);
 const day=useRef<HTMLVideoElement>(null),night=useRef<HTMLVideoElement>(null);
 useEffect(()=>{
  if(!motion)return;
  const active=dark?night.current:day.current,inactive=dark?day.current:night.current;
  inactive?.pause();
  const sync=()=>{
   if(!active)return;
   if(paused||document.hidden){active.pause();return;}
   active.muted=true;
   void active.play().catch(()=>{});
  };
  sync();
  document.addEventListener('visibilitychange',sync);
  return()=>{document.removeEventListener('visibilitychange',sync);active?.pause();};
 },[dark,motion,paused]);
 return <main className="tlogin tlogin-scene" data-scene={dark?'night':'day'}>
  <div className="tlogin-scenes" aria-hidden="true">
   <div className="tlogin-scene-layer tlogin-scene-day">
    {motion&&<video ref={day} muted playsInline loop preload="none" poster="/media/login/day-pixabay-hd.webp" src="/media/login/day-pixabay-hd.mp4"/>}
   </div>
   <div className="tlogin-scene-layer tlogin-scene-night">
    {motion&&<video ref={night} muted playsInline loop preload="none" poster="/media/login/night-pixabay-hd.webp" src="/media/login/night-pixabay-hd.mp4"/>}
   </div>
  </div>
  <header className="tlogin-head">
   <div className="tlogin-wordmark"><span className="tlogin-mark" aria-hidden="true"/><strong>TALAŞ</strong><span className="tlogin-product">CNC üretim yazılımı</span></div>
   <button type="button" className="tlogin-theme-slider" role="switch" aria-label="Karanlık mod" aria-checked={dark} onClick={()=>setDark(!dark)}>
    <span className="tlogin-slider-thumb" aria-hidden="true"/>
    <span className="tlogin-slider-option"><Sun size={16} aria-hidden="true"/><span>Aydınlık</span></span>
    <span className="tlogin-slider-option"><Moon size={15} aria-hidden="true"/><span>Karanlık</span></span>
   </button>
  </header>
  <div className="tlogin-form-slot">{children}</div>
  <footer className="tlogin-foot">
   <span className="tlogin-origin">© TALAŞ · Türkiye’de geliştirildi <span className="tlogin-version">{APP_VERSION}</span></span>
   {motion&&<button type="button" className="tlogin-motion-control" aria-label={paused?'Arka plan videosunu oynat':'Arka plan videosunu durdur'} onClick={()=>setPaused(value=>!value)}>{paused?<Play size={17} aria-hidden="true"/>:<Pause size={17} aria-hidden="true"/>}</button>}
  </footer>
 </main>;
}
