'use client';

import {useEffect,useRef,useState,type FormEvent,type RefObject,type SyntheticEvent} from 'react';
import {createPortal} from 'react-dom';
import {ArrowUpRight,Activity,Anvil,Bell,Boxes,Calculator,CalendarDays,ChartNoAxesCombined,ClipboardCheck,ClipboardList,FilePlus2,FileSearch,FileText,GitBranch,Hammer,Layers,LayoutGrid,ListTree,PackageCheck,RotateCcw,ScanLine,SearchCheck,Settings,ShoppingBag,Trash2,Users,Wallet,Wrench,ChevronDown,ChevronLeft,ChevronRight,ChevronsUpDown,Layers3,LibraryBig,LogOut,Moon,Search,Settings2,Sun,X} from 'lucide-react';
import type {Access} from '../lib/access';
import type {Preferences} from '../lib/quote-domain';
import {searchMenu,opensModuleTab,workspaceHref,type AppView,type MenuGroup} from '../lib/navigation';
import {WORKSPACE_LABELS} from '../lib/workspace-labels';
import CompanyLogo from './company-logo';
import {useSiteTheme} from './use-site-theme';
import {SECTION_ICONS} from './section-identity';

const PAGE_ICONS:Partial<Record<AppView,typeof Bell>>={
 'order-flow':GitBranch,'reversal-requests':RotateCcw,review:SearchCheck,supply:ShoppingBag,stock:Boxes,sheet:Anvil,
 'step-inspection':ScanLine,'part-search':FileSearch,tools:Wrench,'cam-preparation':Hammer,quality:ClipboardCheck,qms:PackageCheck,
 performance:ChartNoAxesCombined,reports:ChartNoAxesCombined,scrap:Trash2,'machine-rates':Calculator,recycle:Trash2,batch:FilePlus2,quotes:FileText,
 orders:ClipboardList,ciro:Wallet,'sales-summary':Wallet,kiosk:LayoutGrid,capacity:CalendarDays,production:Hammer,erp:ListTree,calculator:Calculator,
 knowledge:LibraryBig,materials:Layers,processes:Settings2,companies:Users,machines:Settings2,settings:Settings,users:Users,'erp-roadmap':GitBranch,activity:Activity
};
type Props={
 simple:boolean;access:Access|null;issuer:Preferences['issuer'];groups:MenuGroup[];view:AppView;
 mobile:boolean;open:boolean;compact:boolean;expanded:Record<string,boolean>;searchRequest:number;
 navRef:RefObject<HTMLElement|null>;onToggleMenu:()=>void;onCollapse:()=>void;onSearch:()=>void;onToggleAll:()=>void;onExpandGroup:(id:string)=>void;
 onNavigate:(id:AppView)=>Promise<boolean>;onSources:()=>void;onPassword:()=>void;onLogout:()=>void;
};
export default function GlassSidebar({simple,access,issuer,groups,view,mobile,open,compact,expanded,searchRequest,navRef,onToggleMenu,onCollapse,onSearch,onToggleAll,onExpandGroup,onNavigate,onSources,onPassword,onLogout}:Props){
 const [query,setQuery]=useState(''),[account,setAccount]=useState(false);
 const {dark,setDark}=useSiteTheme();
 const seenRequest=useRef(0),input=useRef<HTMLInputElement>(null),list=useRef<HTMLElement>(null),light=useRef<HTMLSpanElement>(null);
 const [tip,setTip]=useState<{text:string;x:number;y:number}|null>(null);
 const results=searchMenu(groups,query);
 const allOpen=groups.length>0&&groups.every(group=>expanded[group.id]);
 const allLabel=allOpen?'Tüm grupları kapat':'Tüm grupları aç';
 function showTip(e:SyntheticEvent){
  if(!compact||!(e.target instanceof Element))return;
  const button=e.target.closest<HTMLElement>('button[aria-label],a[aria-label]');
  if(!button)return;
  const text=button.getAttribute('aria-label');if(!text)return;
  const rect=button.getBoundingClientRect();
  setTip({text,x:rect.right+12,y:Math.max(20,Math.min(window.innerHeight-20,rect.top+rect.height/2))});
 }
 useEffect(()=>{setTip(null);},[compact,view]);
 const searching=!!query.trim();
 useEffect(()=>{if(searchRequest!==seenRequest.current&&!compact&&(!mobile||open)){seenRequest.current=searchRequest;input.current?.focus();}},[searchRequest,compact,mobile,open]);
 useEffect(()=>{setQuery('');setAccount(false);},[view]);
 useEffect(()=>{
  const root=list.current,spot=light.current;
  if(!root||!spot||searching||compact)return;
  function measure(){
   if(!root||!spot)return;
   const current=root.querySelector<HTMLElement>('[data-highlight="true"]');
   if(!current){spot.style.opacity='0';return;}
   const box=current.getBoundingClientRect(),parent=root.getBoundingClientRect();
   spot.style.setProperty('--glass-y',Math.round(box.top-parent.top)+'px');spot.style.setProperty('--glass-h',Math.round(box.height)+'px');spot.style.opacity='1';
  }
  measure();
  const observer=new ResizeObserver(measure);
  observer.observe(root);
  root.querySelectorAll('.nav-group,.nav-item[data-highlight],.nav-group-toggle').forEach(el=>observer.observe(el));
  return()=>observer.disconnect();
 },[view,compact,expanded,searching,open]);
 async function go(id:AppView){if(await onNavigate(id)){setQuery('');setAccount(false);}}
 const newTab=(id:AppView)=>opensModuleTab(groups,view,id);
 function submit(e:FormEvent){e.preventDefault();const hit=results[0];if(hit)void go(hit.id);}
 function tabLabel(label:string){return label+' (yeni sekme)';}
 const home=view==='dashboard';
 const name=issuer.name||'TALAŞ';
 const menuLabel=compact?'Menüyü aç':mobile?'Menüyü kapat':'Yan menüyü daralt';
 return <><aside id="workspace-navigation" ref={navRef} aria-label="Çalışma alanı menüsü"
  onPointerOver={e=>{if(e.pointerType==='mouse')showTip(e);}} onPointerLeave={()=>setTip(null)} onPointerOut={e=>{if(e.pointerType==='mouse'&&e.target instanceof Element&&(!e.relatedTarget||!(e.relatedTarget instanceof Node)||!e.target.closest('button,a')?.contains(e.relatedTarget)))setTip(null);}}
  onFocus={e=>{if(e.target.matches(':focus-visible'))showTip(e);}} onBlur={()=>setTip(null)} onScroll={()=>setTip(null)}
  onKeyDown={e=>{if(e.key==='Escape')setTip(null);}} role={mobile&&open?'dialog':undefined} aria-modal={mobile&&open?true:undefined}
  className={'sidebar glass-rail'+(open?' mobile-open':'')} data-sidebar-theme={dark?'dark':'light'} data-compact={compact}>
  <div className="sidebar-brand-row">
   <button type="button" className="brand" aria-label={menuLabel} aria-controls="workspace-navigation" aria-expanded={!compact} title={compact?undefined:menuLabel} onClick={()=>{setTip(null);onToggleMenu();}}>
    <span className="brand-mark">{issuer.logo?<CompanyLogo logo={issuer.logo} name={name}/>:<Layers3 size={21} aria-hidden="true"/>}</span>
    <span className="brand-title">TALAŞ<span className="brand-dot">.</span><small>{WORKSPACE_LABELS[simple?'simple':'professional']}</small></span>
   </button>
   {!compact&&<button type="button" className="glass-round glass-collapse" onClick={onCollapse} aria-label={mobile?'Menüyü kapat':'Yan menüyü daralt'}>{mobile?<X size={18}/>:<ChevronLeft size={18}/>}</button>}
  </div>

  {access&&<>{compact?<button type="button" className="glass-compact-action glass-round" aria-label="Menüde ara"  onClick={onSearch}><Search size={18}/></button>:<form className="glass-search" role="search" onSubmit={submit}>
   <Search size={16} aria-hidden="true"/>
   <input ref={input} aria-label="Menüde ara" aria-keyshortcuts="Control+k Meta+k" type="text" placeholder="Menüde ara" autoComplete="off" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Escape'&&query){e.stopPropagation();setQuery('');}}}/>
   {query?<button type="button" className="glass-round" aria-label="Menü aramasını temizle" onClick={()=>{setQuery('');input.current?.focus();}}><X size={15}/></button>:<kbd aria-hidden="true">Ctrl K</kbd>}
  </form>}</>}

  <nav ref={list} className="grouped-navigation glass-list" aria-label="Çalışma alanı sayfaları">
   {searching&&!compact?<><span className="glass-kicker" role="status">{results.length?results.length+' sonuç':'Eşleşen menü yok'}</span>{results.map(hit=>{
    const Icon=SECTION_ICONS[hit.section]??Settings2;const caption=<><Icon size={17}/><span>{hit.label}<small>{hit.group}</small></span></>;
    return newTab(hit.id)?<a className="glass-result" data-section={hit.section} key={hit.id} href={workspaceHref(hit.id)} target="_blank" rel="noopener" aria-label={tabLabel(hit.label)}>{caption}<ArrowUpRight size={14} aria-hidden="true"/></a>:<button className="glass-result" data-section={hit.section} key={hit.id} type="button" onClick={()=>go(hit.id)}>{caption}</button>;
   })}</>:<>
    <span className="glass-selection" aria-hidden="true" ref={light}/>
    {!compact&&<span className="glass-kicker">GENEL</span>}
    <button type="button" className={'nav-item glass-home'+(home?' active':'')} data-section="dashboard" data-highlight={home} title={compact?undefined:"Ana sayfa"} aria-label="Ana sayfa" aria-current={home?'page':undefined} onClick={()=>go('dashboard')}><Bell size={18}/><span>Ana sayfa</span></button>
    {groups.length>0&&<div className="glass-group-heading">
     {!compact&&<span className="glass-kicker glass-kicker-work">ÇALIŞMA ALANI</span>}
     <button type="button" className="glass-round glass-all" aria-label={allLabel} aria-pressed={allOpen} title={compact?undefined:allLabel} onClick={()=>{setTip(null);onToggleAll();}}><ListTree size={17} aria-hidden="true"/></button>
    </div>}
    {groups.map(g=>{
     const Icon=SECTION_ICONS[g.id]??Settings2,active=g.items.some(item=>item.id===view),opened=!!expanded[g.id],entry=g.id==='reports'?g.items.find(i=>i.id==='reports')??g.items[0]:g.items[0];
     return <div className={'nav-group'+(active?' contains-active':'')} data-section={g.id} key={g.id}>
      {entry&&newTab(entry.id)?<div className="glass-module-row">
       <a className="nav-group-toggle" href={workspaceHref(entry.id)} target="_blank" rel="noopener" aria-label={tabLabel(g.label)} title={tabLabel(g.label)}><Icon size={19}/><span>{g.label}</span><ArrowUpRight className="module-external" size={14} aria-hidden="true"/></a>
       <button className="glass-round glass-module-expand" type="button" aria-label={g.label+' alt sayfaları'} aria-expanded={opened} aria-controls={'nav-group-'+g.id} onClick={()=>onExpandGroup(g.id)}><ChevronDown size={15} className={opened?'chevron open':'chevron'} aria-hidden="true"/></button>
      </div>:<button type="button" className="nav-group-toggle" data-highlight={active&&!opened} title={compact?undefined:g.label} aria-label={g.label} aria-expanded={opened} aria-controls={'nav-group-'+g.id} onClick={()=>onExpandGroup(g.id)}>
       <Icon size={19}/><span>{g.label}</span><ChevronDown size={15} className={opened?'chevron open':'chevron'} aria-hidden="true"/>
      </button>}
      <div className={'nav-expansion'+(opened?' is-open':'')} inert={!opened}>
       <div className="nav-group-items" id={'nav-group-'+g.id}>{g.items.map(item=>{
        const current=view===item.id,PageIcon=PAGE_ICONS[item.id]??Icon;
        const content=<><PageIcon size={16} className="glass-page-icon" aria-hidden="true"/><span>{item.label}</span>{current&&!compact&&<ChevronRight className="glass-active-chevron" size={15} aria-hidden="true"/>}</>;
        return newTab(item.id)?<a className="nav-item nav-child" href={workspaceHref(item.id)} key={item.id} aria-label={tabLabel(item.label)} target="_blank" rel="noopener">{content}{!compact&&<ArrowUpRight size={13} aria-hidden="true"/>}</a>:<button key={item.id} type="button" className={'nav-item nav-child'+(current?' active':'')} data-highlight={current&&opened} aria-current={current?'page':undefined} aria-label={item.label} onClick={()=>go(item.id)}>{content}</button>;
       })}</div>
      </div>
     </div>;
    })}
   </>}
  </nav>

  <div className="sidebar-bottom glass-bottom">
   {!simple&&access&&<button type="button" className="glass-footer-button" title={compact?undefined:"Fiyat kaynakları"} aria-label="Fiyat kaynakları" onClick={onSources}><LibraryBig size={17}/><span>Fiyat kaynakları</span></button>}
   <button type="button" className="glass-footer-button glass-theme" role="switch" title={compact?undefined:"Gece modu"} aria-label="Gece modu" aria-checked={dark} onClick={()=>setDark(!dark)}>{dark?<Moon size={18}/>:<Sun size={18}/>}<span>Gece modu</span><i aria-hidden="true"/></button>
   {access&&<div className="glass-account">
    <button type="button" className="glass-account-trigger" title={compact?undefined:"Hesap seçenekleri"} aria-label="Hesap seçenekleri" aria-expanded={account&&!compact} aria-controls="glass-account-actions" onClick={()=>{if(compact){onCollapse();setAccount(true);}else setAccount(v=>!v);}}>
     <span className="glass-avatar">{access.member.name.slice(0,1).toLocaleUpperCase('tr-TR')}</span>
     <span className="glass-user"><strong>{access.member.name}</strong><small>{access.isOwner?'Ana yönetici':access.authMode==='temporary'?'Geçici test erişimi':access.member.role}</small></span><ChevronsUpDown size={14} aria-hidden="true"/>
    </button>
    <div className={'nav-expansion'+(account&&!compact?' is-open':'')} inert={!account||compact}><div id="glass-account-actions" className="glass-account-actions">
     {access.authMode!=='temporary'&&<button type="button" onClick={onPassword}><Settings2 size={16}/>Parolam</button>}
     <button type="button" onClick={onLogout}><LogOut size={16}/>Çıkış yap</button>
    </div></div>
   </div>}
  </div>
 </aside>{compact&&tip&&createPortal(<span className="glass-fly-label" role="tooltip" style={{left:tip.x,top:tip.y}}>{tip.text}</span>,document.body)}</>;
}
