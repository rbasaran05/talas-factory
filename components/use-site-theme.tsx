'use client';
import {useEffect,useSyncExternalStore} from 'react';
import {LEGACY_THEME_KEY,SITE_THEME_KEY,SYSTEM_DARK_QUERY,resolveSiteTheme,type SiteTheme} from '../lib/site-theme';

const UPDATE='talas-theme-change';
let inMemoryTheme:SiteTheme|null=null;
function apply(theme:SiteTheme){
 const root=document.documentElement;
 if(root.dataset.siteTheme!==theme){root.dataset.siteTheme=theme;window.dispatchEvent(new Event(UPDATE));}
}
function sync(){
 let saved:string|null=null,legacy:string|null=null;
 try{saved=localStorage.getItem(SITE_THEME_KEY);legacy=localStorage.getItem(LEGACY_THEME_KEY);}catch{}
 apply(resolveSiteTheme(inMemoryTheme??saved,legacy,window.matchMedia(SYSTEM_DARK_QUERY).matches));
}
function fromStorage(e:StorageEvent){if(e.key===SITE_THEME_KEY||e.key===LEGACY_THEME_KEY||e.key===null){inMemoryTheme=null;sync();}}
function subscribe(listener:()=>void){window.addEventListener(UPDATE,listener);return()=>window.removeEventListener(UPDATE,listener);}
function read(){return document.documentElement.dataset.siteTheme==='dark';}
function serverSnapshot(){return false;}
function setDark(dark:boolean){
 const theme=dark?'dark':'light';
 inMemoryTheme=theme;
 try{localStorage.setItem(SITE_THEME_KEY,theme);}catch{}
 apply(theme);
}
export function useSiteTheme(){
 return {dark:useSyncExternalStore(subscribe,read,serverSnapshot),setDark};
}
export function SiteThemeSync(){
 useEffect(()=>{
  const query=window.matchMedia(SYSTEM_DARK_QUERY);
  sync();query.addEventListener('change',sync);window.addEventListener('storage',fromStorage);
  return()=>{query.removeEventListener('change',sync);window.removeEventListener('storage',fromStorage);};
 },[]);
 return null;
}
