'use client';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {ChartNoAxesCombined,Menu,LockKeyhole} from 'lucide-react';
import {allowed,type Access} from '../lib/access';import {NAV_ITEMS,visibleGroups,opensModuleTab,workspaceHref,exclusiveNavigationExpansion,toggleMenuGroup,toggleAllMenuGroups,type AppView} from '../lib/navigation';
import {WORKSPACE_LABELS} from '../lib/workspace-labels';
import type {Preferences} from '../lib/quote-domain';import CompanyLogo from './company-logo';
import {SectionIdentity} from "./section-identity";
import GlassSidebar from './glass-sidebar';
import PageReport from './page-report';
import {simpleGroups} from "../lib/simple-mode";
export default function WorkspaceFrame({simple=false,access,preferences,view,onNavigate,onSources,onPassword,onLogout,children}:{simple?:boolean;access:Access|null;preferences:Preferences;view:AppView;onNavigate:(id:AppView)=>Promise<boolean>;onSources:()=>void;onPassword:()=>void;onLogout:()=>void;children:ReactNode}){
 const nativeFilters=['quotes','orders','reports','performance','capacity','machines','machine-rates'].includes(view)||(simple&&(['order-flow','part-search','sales-summary'].includes(view)||(view==='dashboard'&&!!access&&allowed(access,'quotes'))));
 const contentRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;const animation=contentRef.current?.animate?.([{opacity:.56,transform:"translateY(7px)"},{opacity:1,transform:"translateY(0)"}],{duration:280,easing:"cubic-bezier(.2,.7,.2,1)"});return()=>animation?.cancel();},[view,simple]);
 const [collapsed,setCollapsed]=useState(false),[mobileOpen,setMobileOpen]=useState(false),[isMobile,setIsMobile]=useState(false),[expanded,setExpanded]=useState<Record<string,boolean>>({}),[searchRequest,requestSearch]=useState(0),navRef=useRef<HTMLElement>(null),toggleRef=useRef<HTMLButtonElement>(null),issuer=preferences.issuer,groups=simple?simpleGroups(access):visibleGroups(access);
 useEffect(()=>{try{setCollapsed(localStorage.getItem('talas-sidebar-collapsed-v16')==='1');}catch{}const media=matchMedia('(max-width: 1000px)'),change=()=>{setIsMobile(media.matches);if(!media.matches)setMobileOpen(false);};change();media.addEventListener('change',change);return()=>media.removeEventListener('change',change);},[]);
 const currentGroup=groups.find(g=>g.items.some(i=>i.id===view));
 useEffect(()=>{if(currentGroup)setExpanded(p=>Object.keys(p).length>1?{...p,[currentGroup.id]:true}:{[currentGroup.id]:true});},[view,currentGroup?.id]);
 useEffect(()=>{
  if(!mobileOpen)return;
  const prior=document.body.style.overflow;document.body.style.overflow='hidden';
  const first=window.requestAnimationFrame(()=>{if(!navRef.current?.contains(document.activeElement))navRef.current?.querySelector<HTMLElement>('.glass-collapse')?.focus();});
  function keyboard(e:KeyboardEvent){
   if(e.key==='Escape'){closeMobile();return;}
   if(e.key!=='Tab'||!navRef.current)return;
   const actions=Array.from(navRef.current.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input')).filter(el=>!el.closest('[inert]')&&el.getClientRects().length);
   if(!actions.length)return;
   if(e.shiftKey&&document.activeElement===actions[0]){e.preventDefault();actions.at(-1)?.focus();}
   else if(!e.shiftKey&&document.activeElement===actions.at(-1)){e.preventDefault();actions[0].focus();}
  }
  document.addEventListener('keydown',keyboard);
  return()=>{window.cancelAnimationFrame(first);document.body.style.overflow=prior;document.removeEventListener('keydown',keyboard);};
 },[mobileOpen]);
 useEffect(()=>{
  if(!access)return;
  function shortcut(e:KeyboardEvent){
   if(e.defaultPrevented||!(e.metaKey||e.ctrlKey)||e.altKey||e.key.toLowerCase()!=='k'||document.querySelector('dialog[open]'))return;
   e.preventDefault();focusSearch();
  }
  document.addEventListener('keydown',shortcut);return()=>document.removeEventListener('keydown',shortcut);
 },[access,isMobile]);
 useEffect(()=>{
  if(!isMobile||!access)return;
  let start:Touch|null=null;
  function begin(e:TouchEvent){const t=e.touches[0];start=e.touches.length===1&&t.clientX<=32&&!mobileOpen&&!document.querySelector('dialog[open]')?t:null;}
  function finish(e:TouchEvent){const t=e.changedTouches[0];if(start&&t.identifier===start.identifier&&t.clientX-start.clientX>60&&Math.abs(t.clientY-start.clientY)<35)setMobileOpen(true);start=null;}
  function cancel(){start=null;}
  document.addEventListener('touchstart',begin,{passive:true});document.addEventListener('touchend',finish);document.addEventListener('touchcancel',cancel);
  return()=>{document.removeEventListener('touchstart',begin);document.removeEventListener('touchend',finish);document.removeEventListener('touchcancel',cancel);};
 },[access,isMobile,mobileOpen]);
 const section=view==='dashboard'?'dashboard':view==='sales-summary'?'finance':currentGroup?.id??'management';
 const title=currentGroup?.items.find(i=>i.id===view)?.label??NAV_ITEMS.find(i=>i.id===view)?.label??'Ana sayfa';
 function collapse(next:boolean){setCollapsed(next);try{localStorage.setItem('talas-sidebar-collapsed-v16',next?'1':'0');}catch{}}
 function focusSearch(){if(isMobile)setMobileOpen(true);else collapse(false);requestSearch(n=>n+1);}
 function closeMobile(){setMobileOpen(false);window.requestAnimationFrame(()=>toggleRef.current?.focus());}
 function toggle(){if(isMobile){if(mobileOpen)closeMobile();else setMobileOpen(true);}else collapse(!collapsed);}
 function useAccount(fn:()=>void){if(isMobile)closeMobile();fn();}
 async function navigate(id:AppView){const ok=await onNavigate(id);if(ok&&mobileOpen)closeMobile();return ok;}
 const compact=isMobile?!mobileOpen:collapsed;
 function expandGroup(id:string){setExpanded(p=>compact||Object.keys(p).length>1?toggleMenuGroup(p,id):exclusiveNavigationExpansion(p,id));}
 function expandAll(){setExpanded(p=>toggleAllMenuGroups(p,groups.map(g=>g.id)));}
 return <div className={`app-shell workspace-frame ${collapsed?'menu-collapsed':''}`} data-section={section}><GlassSidebar simple={simple} access={access} issuer={issuer} groups={groups} view={view} mobile={isMobile} open={mobileOpen} compact={compact} expanded={expanded} searchRequest={searchRequest} navRef={navRef} onToggleMenu={toggle} onCollapse={isMobile?closeMobile:()=>{collapse(!collapsed);if(!collapsed)window.requestAnimationFrame(()=>toggleRef.current?.focus());}} onSearch={focusSearch} onToggleAll={expandAll} onExpandGroup={expandGroup} onNavigate={navigate} onSources={()=>useAccount(onSources)} onPassword={()=>useAccount(onPassword)} onLogout={()=>useAccount(onLogout)}/>
 {mobileOpen&&<button className="sidebar-scrim" tabIndex={-1} aria-label="Menüyü kapat" onClick={closeMobile}/>}
 <main className="main-content" inert={isMobile&&mobileOpen}><header className="topbar"><div className="workspace-breadcrumb"><button ref={toggleRef} className="icon-button workspace-menu-toggle" aria-label={(isMobile?mobileOpen:!collapsed)?(isMobile?'Menüyü kapat':'Menüyü daralt'):'Menüyü aç'} aria-controls="workspace-navigation" aria-expanded={isMobile?mobileOpen:!collapsed} onClick={toggle}><Menu size={21}/></button><span>Çalışma alanı</span><span className="breadcrumb-slash">/</span><strong key={view} className="crumb-current">{title}</strong></div><div className="topbar-company">{groups.some(g=>g.items.some(i=>i.id==='reports'))&&(opensModuleTab(groups,view,'reports')?<a className="button secondary report-shortcut" href={workspaceHref('reports')} target="_blank" rel="noopener"><ChartNoAxesCombined size={17}/>Raporlar</a>:<button className="button secondary report-shortcut" onClick={()=>navigate('reports')}><ChartNoAxesCombined size={17}/>Raporlar</button>)}{issuer.logo&&<CompanyLogo logo={issuer.logo} name={issuer.name}/>}<span className="private-badge"><LockKeyhole size={12}/> {access?.member.role??'Hesap'}</span></div></header>{access&&view!=='dashboard'&&view!=='performance'&&<div className="atelier-identity-wrap"><SectionIdentity key={section+view} section={section} label={section==='finance'?'Finans':currentGroup?.label??'Çalışma alanı'} title={title} mode={WORKSPACE_LABELS[simple?'simple':'professional']}/></div>}{access&&!nativeFilters&&<PageReport key={view+String(simple)+access.member.id} root={contentRef} title={title}/>}<div ref={contentRef} className="atelier-content">{children}</div></main></div>;
}
