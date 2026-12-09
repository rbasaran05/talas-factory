'use client';
import {ReversalPanel} from '../components/reversal-panel';
import StepInspection from '../components/step-inspection';
import Sheet from '../components/sheet';
import OrderFlow from '../components/order-flow';
import type {FlowLink} from '../lib/order-flow';
import PlanningReview from '../components/planning-review';
import ShiftPanel from '../components/shift-panel';
import TeamInbox from '../components/team-inbox';
import ExceptionPanel from '../components/exception-panel';
import SupplyWorkspace from '../components/supply-workspace';
import StockWorkspace from '../components/stock-workspace';
import {labelJob} from '../lib/kiosk-label';
import ProductionKiosk from '../components/production-kiosk';
import CapacityWorkspace from '../components/capacity-workspace';
import PartSearch from '../components/part-search';
import ToolLibrary from '../components/tool-library';
import CamPreparation from '../components/cam-preparation';
import QmsWorkspace from '../components/qms-workspace';
import QualityWorkspace from '../components/quality-workspace';
import WorkshopReports from '../components/workshop-reports';
import MachineHourlyRates from '../components/machine-hourly-rates';
import ScrapWorkspace from '../components/scrap-workspace';
import {useCallback,useEffect,useRef,useState} from 'react';
import {RefreshCw,ArrowRight} from 'lucide-react';
import WorkspaceFrame from '../components/workspace-frame';
import RecycleWorkspace from '../components/recycle-workspace';
import {canManageData} from '../lib/data-center-policy';
import ActivityWorkspace from '../components/activity-workspace';
import ModuleGuide from '../components/module-guide';
import OrientationGuide from '../components/orientation-guide';
import OrdersWorkspace from '../components/orders-workspace';
import SalesSummary from '../components/sales-summary';
import ProductionFloor from '../components/production-floor';
import KnowledgeHub from '../components/knowledge-hub';
import ERPRoadmap from '../components/erp-roadmap';
import {canVisit,visibleGroups,opensModuleTab,readWorkspaceDestination,workspaceHref,type WorkspaceTarget,type AppView} from '../lib/navigation';
import AutomationWorkspace,{type AutomationView} from '../components/automation-workspace';import SingleWorkshop from '../components/single-workshop';import UsersManager from '../components/users-manager';import WorkModal from '../components/work-modal';import PriceSources from '../components/price-sources';
import PerformanceDashboard from '../components/performance-dashboard';
import NotificationDashboard from '../components/notification-dashboard';
import type {NoticeKind,Notice} from '../lib/notification-store';
import ERPWorkspace from '../components/erp-workspace';
import AppLogin from '../components/app-login';
import {LoginOrbit} from '../components/login-orbit';
import {APP_VERSION} from '../lib/app-version';
import {authAPI,type AuthState} from '../lib/app-auth-client';
import {allowed,type Access} from '../lib/access';import {DEFAULT_PREFERENCES,type Preferences} from '../lib/quote-domain';import {WORKSHOP_DEFAULTS} from '../lib/workshop-defaults';import type {PricingDefaults} from '../lib/batch-pricing';
import WorkspaceBanner from '../components/workspace-banner';
import WorkspaceMode,{type Mode} from '../components/workspace-mode';
import SimpleWorkspace from '../components/simple-workspace';
import {simpleGroups} from '../lib/simple-mode';
type View=AppView;
const AUTOMATION_VIEWS=['batch','companies','quotes','materials','settings','processes'];
export default function Home(){const [signInUrl,setSignInUrl]=useState<string|null>(null);const [mode,setMode]=useState<Mode|null>(null),[retryMode,setRetryMode]=useState(0);const [flowTarget,setFlowTarget]=useState<{view:string;id:string}|null>(null);const [targetPart,setTargetPart]=useState<{id:string;nonce:number}|null>(null);const [recordEpoch,setRecordEpoch]=useState(0);const [orientationEpoch,setOrientationEpoch]=useState(0);const [targetOrder,setTargetOrder]=useState<{id:string;nonce:number}|null>(null);const [workshopVisited,setWorkshopVisited]=useState(false),[targetQuote,setTargetQuote]=useState<{id:string;nonce:number;openWorkOrder?:boolean}|null>(null),[targetJob,setTargetJob]=useState<{id:string;nonce:number;kind?:'package'}|null>(null);const [view,setView]=useState<View>('dashboard'),[auth,setAuth]=useState<AuthState|null>(null),[managerLogin,setManagerLogin]=useState(false),[policyBusy,setPolicyBusy]=useState(false),[changePassword,setChangePassword]=useState(false),[access,setAccess]=useState<Access|null>(null),[error,setError]=useState(''),[preferences,setPreferences]=useState<Preferences>(DEFAULT_PREFERENCES),[pricing,setPricing]=useState<PricingDefaults>(WORKSHOP_DEFAULTS),[sources,setSources]=useState(false);const workGuard=useRef<(()=>Promise<void>)|null>(null),draftGuard=useRef<(()=>Promise<void>)|null>(null),navigating=useRef(false),capacityGuard=useRef<(()=>Promise<void>)|null>(null);
 const [entering,setEntering]=useState(false);
 useEffect(()=>{if(!entering)return;const timer=window.setTimeout(()=>setEntering(false),720);return()=>window.clearTimeout(timer);},[entering]);
 function afterLogin(s:AuthState){authenticated(s);if(s.access&&!s.mustChange&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)setEntering(true);}
 const registerCapacity=useCallback((guard:(()=>Promise<void>)|null)=>{capacityGuard.current=guard;},[]);
 const registerWork=useCallback((g:(()=>Promise<void>)|null)=>{workGuard.current=g;},[]),registerDraft=useCallback((g:(()=>Promise<void>)|null)=>{draftGuard.current=g;},[]),onPreferences=useCallback((p:Preferences)=>{setPreferences(p);if(p.machinePricing)setPricing(p.machinePricing);},[]);
 function setRecord(v:View,target?:WorkspaceTarget){
  if(!target)return;
  const {id,kind}=target,nonce=Date.now();
  if(v==='quotes')setTargetQuote({id,nonce,openWorkOrder:kind==='work-order'});
  if(v==='orders')setTargetOrder({id,nonce});
  if(v==='erp')setTargetJob({id,nonce,...(kind==='package'?{kind}:{})});
  if(v==='quality'||v==='kiosk')setFlowTarget({view:v,id});
  if(v==='calculator')setTargetPart({id,nonce});
 }
 function authenticated(s:AuthState){
  setSignInUrl(null);setMode(null);setAuth(s);setAccess(s.access);setError('');setChangePassword(false);setManagerLogin(false);
  const job=labelJob(location.hash),destination=readWorkspaceDestination(location.search,location.hash);
  setFlowTarget(null);setTargetQuote(null);setTargetOrder(null);setTargetJob(null);setTargetPart(null);
  if(s.access&&job&&canVisit(s.access,'kiosk')){setView('kiosk');setRecord('kiosk',{id:job});return;}
  const next=s.access&&canVisit(s.access,destination.view)?destination.view:'dashboard';
  setView(next);setWorkshopVisited(next==='calculator');
  if(next===destination.view)setRecord(next,destination.target);
 }
 useEffect(()=>{authAPI.state().then(authenticated).catch(e=>{setError(e instanceof Error?e.message:String(e));setSignInUrl(typeof e?.signInUrl==='string'&&e.signInUrl.startsWith('/signin-with-chatgpt?')?e.signInUrl:null);});try{const raw=localStorage.getItem('talas-machine-defaults-v9');if(raw){const p=JSON.parse(raw);if(p.machines&&['turn','mill','five'].every(k=>['hourly','removal','setup','auxiliary'].every(f=>typeof p.machines[k]?.[f]==='string')))setPricing(p);}}catch{}},[]);
 useEffect(()=>{if(!access)return;let active=true;async function refresh(){try{const response=await fetch('/api/workspace/mode',{cache:'no-store'}),body=await response.json() as {mode:Mode;error?:string};if(!response.ok)throw Error(body.error);if(active){setMode(body.mode);if(body.mode==='simple')setView(v=>v==='dashboard'||simpleGroups(access).some(g=>g.items.some(i=>i.id===v))?v:'dashboard');}}catch(e){if(active)setError(String(e));}}refresh();window.addEventListener('focus',refresh);return()=>{active=false;window.removeEventListener('focus',refresh);};},[access,retryMode]);
 function permitted(v:View){return !!access&&canVisit(access,v)&&(mode!=='simple'||v==='dashboard'||simpleGroups(access).some(g=>g.items.some(i=>i.id===v)));}
 async function navigate(v:View){
  if(navigating.current||!permitted(v)||v==='ciro')return false;
  if(v===view)return true;
  navigating.current=true;
  try{
   await workGuard.current?.();await draftGuard.current?.();await capacityGuard.current?.();
   if(v==='calculator')setWorkshopVisited(true);
   setFlowTarget(null);setView(v);setError('');window.history.replaceState(window.history.state,'',workspaceHref(v));
   window.scrollTo({top:0,behavior:'instant'});return true;
  }catch(e){setError(e instanceof Error?e.message:String(e));return false;}finally{navigating.current=false;}
 }
 async function navigateModule(v:View,target?:WorkspaceTarget){
  if(!permitted(v))return false;
  const groups=mode==='simple'?simpleGroups(access):visibleGroups(access);
  if(v==='ciro'||opensModuleTab(groups,view,v)){
   window.open(workspaceHref(v,target),'_blank','noopener');
   return true;
  }
  const ok=await navigate(v);
  if(ok&&target){setRecord(v,target);window.history.replaceState(window.history.state,'',workspaceHref(v,target));}
  return ok;
 }
 useEffect(()=>{function scan(){const id=labelJob(location.hash);if(access&&id&&canVisit(access,'kiosk'))navigate('kiosk').then(ok=>{if(ok)setFlowTarget({view:'kiosk',id});});}window.addEventListener('hashchange',scan);return ()=>window.removeEventListener('hashchange',scan);},[access,view,mode]);
 function openFlow(t:FlowLink){
  if(t.view==='shipment')return;
  const v=t.view==='finance'?'ciro':t.view==='work-order'?'quotes':t.view;
  return navigateModule(v,{id:t.id,...(t.view==='work-order'?{kind:'work-order' as const}:{})}).then(()=>{});
 }
 async function logout(){try{await workGuard.current?.();await draftGuard.current?.();await capacityGuard.current?.();await authAPI.logout();authenticated(await authAPI.state());}catch(e){setError(String(e));}}
 if(!access&&signInUrl?.startsWith('/signin-with-chatgpt?'))return <LoginOrbit><section className="app-login" aria-labelledby="talas-connect-title"><h1 id="talas-connect-title">TALAŞ’a hoş geldiniz</h1><p>Özel çalışma alanını açmak için önce ChatGPT hesabınızla giriş yapın. Ardından TALAŞ kullanıcı adınızı ve parolanızı girin.</p><a className="button primary" href={signInUrl} target="_top">ChatGPT ile giriş yap <ArrowRight size={15}/></a></section></LoginOrbit>;
 if(auth&&(!access||auth.mustChange||changePassword||managerLogin))return <AppLogin onAuthenticated={afterLogin} change={!!access&&(auth.mustChange||changePassword)&&!managerLogin} onCancel={access?()=>{if(auth.mustChange)logout();else {setChangePassword(false);setManagerLogin(false);}}:undefined}/>;
 return <>{entering&&<div className="talas-entry-wipe" aria-hidden="true"/>}<WorkspaceFrame simple={mode==='simple'} access={access} preferences={preferences} view={view} onNavigate={navigateModule} onSources={()=>setSources(true)} onPassword={async()=>{try{await workGuard.current?.();await draftGuard.current?.();await capacityGuard.current?.();setChangePassword(true);}catch(e){setError(String(e));}}} onLogout={logout}>
 {error&&<div className="crm-error app-error" role="alert"><strong>{error}</strong>{!access&&signInUrl&&<a className="button primary" href={signInUrl} target="_top">Giriş yap <ArrowRight size={15}/></a>}</div>}
 {!access&&!error?<div className="crm-loading"><RefreshCw size={26} className="spin"/><p>Özel çalışma alanı açılıyor…</p></div>:access&&!mode?<div className="crm-loading">{error?<button className="button" onClick={()=>{setError('');setRetryMode(n=>n+1);}}>Yeniden dene</button>:'Kurgu yükleniyor…'}</div>:access&&<>
 {view==='performance'&&mode&&canVisit(access,'performance')&&<PerformanceDashboard key={access.member.id+mode} mode={mode} profile={access.member.id} canSales={allowed(access,'quotes')} canProduction={mode==='simple'?allowed(access,'quotes'):allowed(access,'erp')}/>}
 {view==='dashboard'&&<span className="talas-home-version" aria-label={'TALAŞ sürümü '+APP_VERSION}>{APP_VERSION}</span>}
 {view==='dashboard'&&<WorkspaceBanner simple={mode==='simple'} canQuote={canVisit(access,'batch')&&allowed(access,'editSales')} canPlan={permitted('capacity')} canPerformance={canVisit(access,'performance')&&(mode!=='simple'||allowed(access,'quotes'))} navigate={navigateModule}/>}
 {access.authMode==='temporary'&&<div className="engineering-warning" role="status">Geçici test erişimi açık. Bu erişimde uygulama parolası istenmez. <button className="text-button" onClick={async()=>{try{await workGuard.current?.();await draftGuard.current?.();await capacityGuard.current?.();setManagerLogin(true);}catch(e){setError(e instanceof Error?e.message:String(e));}}}>Yönetici girişi</button></div>}
 {view==='users'&&access.isOwner&&<div className="engineering-warning"><strong>Uygulama girişi: {auth?.loginRequired?'zorunlu':'geçici test erişimi açık'}</strong><p>Bu ayarı yalnız ana yönetici değiştirebilir. Zorunlu giriş açılınca ziyaretçilerin sonraki istekleri engellenir.</p><button className="button" disabled={policyBusy} onClick={async()=>{setPolicyBusy(true);try{await workGuard.current?.();await draftGuard.current?.();await capacityGuard.current?.();await authAPI.policy(!auth?.loginRequired);setAuth(await authAPI.state());}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setPolicyBusy(false);}}}>{policyBusy?'Kaydediliyor…':auth?.loginRequired?'Test erişimini aç':'Kullanıcı adı / parolayı zorunlu yap'}</button></div>}
{view==='settings'&&allowed(access,'settings')&&mode&&<WorkspaceMode key={mode} mode={mode} onSaved={m=>{setMode(m);setView('dashboard');window.history.replaceState(window.history.state,'','/');setWorkshopVisited(false);setSources(false);}}/>}
 {view==='dashboard'&&allowed(access,'editAccounting')&&access.authMode!=='temporary'&&<section className="panel dash-shortcut"><div><small>FİNANS</small><h2>Ciro</h2><p>Açık alacaklar, fatura vadeleri ve kasa hareketleri</p></div><a className="button primary" href="/ciro" target="_blank" rel="noopener">Ön muhasebeyi aç</a></section>}
 {mode==='simple'?<>
 {['batch','quotes','orders','capacity','reports','dashboard','order-flow','sales-summary','part-search','companies','materials','settings'].includes(view)&&<SimpleWorkspace view={view} access={access} navigate={navigate} navigateModule={navigateModule} targetId={view==='quotes'?targetQuote:view==='orders'?targetOrder:null} onPreferences={onPreferences}/>}
 {view==='step-inspection'&&<StepInspection/>}
 {view==='tools'&&<ToolLibrary access={access}/>}
 {view==='machines'&&<MachineHourlyRates simple canEdit={allowed(access,'editCosts')} onSaved={onPreferences}/>}
 {view==='users'&&<UsersManager access={access}/>}
 {view==='activity'&&<ActivityWorkspace access={access}/>}
 {view==='reversal-requests'&&<ReversalPanel/>}
 {view==='recycle'&&canManageData(access)&&<RecycleWorkspace access={access} onChanged={()=>setRecordEpoch(e=>e+1)}/>}
 </>:<> <div className="guide-container"><ModuleGuide key={view} view={view}/></div>{access.authMode==='password'&&<OrientationGuide key={access.member.id} access={access} view={view} onNavigate={navigate} revisionKey={orientationEpoch}/>}
 {view==='sheet'&&<Sheet onQuote={()=>navigate('batch')}/>}
 {view==='order-flow'&&<OrderFlow access={access} onOpen={openFlow}/>}
 {view==='reversal-requests'&&<ReversalPanel/>}
 {view==='dashboard'&&access.authMode!=='temporary'&&<TeamInbox key={access.member.id} access={access}/>}
 {view==='dashboard'&&canVisit(access,'order-flow')&&<section className="panel dash-shortcut"><div><small>ATÖLYE</small><h2>İş akışı</h2><p>Tekliften tahsilata kadar kayıtları ve sıradaki işlemi görün.</p></div><a className="button primary" target="_blank" rel="noopener" href="/#is-akisi">İş akışını aç</a></section>}
 {view==='dashboard'&&<NotificationDashboard onOpen={async(kind:NoticeKind,item:Notice)=>{if(kind==='jobs'&&item.stage==='quality'){await navigate('quality');}else if(kind==='jobs'&&(item.jobId||item.packageId)){if(await navigate('erp'))setTargetJob({id:item.packageId??item.jobId!,nonce:Date.now(),...(item.packageId?{kind:'package' as const}:{})});}else if(item.quoteId){if(kind==='invoiceDue'||kind==='overdue'){await navigateModule('ciro',{id:item.quoteId});}else await navigateModule('orders',{id:item.quoteId});}}}/>}
 <div hidden={view!=='calculator'}>{workshopVisited&&allowed(access,'workshop')&&<SingleWorkshop key={recordEpoch} targetPart={targetPart} access={access} pricing={pricing} preferences={preferences} registerGuard={registerWork}/>}</div>
 <div hidden={!AUTOMATION_VIEWS.includes(view)}><AutomationWorkspace key={recordEpoch} onOrders={async id=>{await navigateModule('orders',{id});}} onProduction={allowed(access,'erp')?()=>navigate('erp'):undefined} onOpenPackage={async id=>{if(await navigate('erp'))setTargetJob({id,nonce:Date.now(),kind:'package'});}} targetQuote={targetQuote} access={access} view={AUTOMATION_VIEWS.includes(view)?view as AutomationView:'calculator'} onNavigate={navigate} pricing={pricing} onPreferences={onPreferences} registerNavigationGuard={registerDraft}/></div>
 {view==='scrap'&&allowed(access,'machines')&&<div className="automation-workspace"><ScrapWorkspace canEdit={allowed(access,'editCosts')} onSaved={onPreferences}/></div>}
 {(view==='machine-rates'||view==='machines')&&allowed(access,'machines')&&<MachineHourlyRates canEdit={allowed(access,'editCosts')} onSaved={onPreferences}/>}
 {view==='recycle'&&canManageData(access)&&<RecycleWorkspace access={access} onChanged={()=>setRecordEpoch(e=>e+1)}/>}
 {view==='activity'&&<ActivityWorkspace access={access}/>}
 {view==='orders'&&allowed(access,'quotes')&&<OrdersWorkspace targetOrder={targetOrder} onQuote={async id=>{await navigateModule('quotes',{id});}} onQuotes={()=>navigate('quotes')} onPackage={allowed(access,'erp')?async id=>{if(await navigate('erp'))setTargetJob({id,nonce:Date.now(),kind:'package'});}:undefined} onProduction={allowed(access,'erp')?()=>navigate('production'):undefined}/>}
 {view==='sales-summary'&&allowed(access,'quotes')&&<SalesSummary onNavigate={navigateModule}/>}
 {view==='part-search'&&<PartSearch onOpen={async(kind,id)=>{await navigateModule(kind,{id});}}/>}
 {view==='tools'&&<ToolLibrary access={access}/>}
 {view==='cam-preparation'&&allowed(access,'workshop')&&<CamPreparation access={access}/>}
 {view==='qms'&&canVisit(access,'qms')&&<QmsWorkspace access={access}/>}
 {view==='quality'&&allowed(access,'erp')&&<QualityWorkspace targetId={flowTarget?.view==='quality'?flowTarget.id:undefined} access={access}/>}
 {view==='dashboard'&&allowed(access,'users')&&<ExceptionPanel reversals={()=>navigate('reversal-requests')} quality={id=>openFlow({view:'quality',id,label:'Kalite'})}/>}
 {view==='reports'&&<WorkshopReports access={access}/>}
 {view==='kiosk'&&allowed(access,'erp')&&<ProductionKiosk targetId={flowTarget?.view==='kiosk'?flowTarget.id:undefined} access={access}/>}
 {view==='review'&&<PlanningReview edit={allowed(access,'editPlanning')}/>}
 {view==='supply'&&allowed(access,'editPlanning')&&<SupplyWorkspace/>}
 {view==='stock'&&allowed(access,'erp')&&<StockWorkspace editable={access.authMode!=='temporary'&&allowed(access,'editMaterial')}/>}
 {view==='capacity'&&allowed(access,'editPlanning')&&<ShiftPanel/>}
 {view==='capacity'&&<CapacityWorkspace access={access} registerGuard={registerCapacity}/>}
 {view==='production'&&allowed(access,'erp')&&<ProductionFloor onKiosk={()=>navigate('kiosk')} preferences={preferences} onQuality={()=>navigate('quality')} access={access} onManage={async id=>{if(await navigate('erp'))setTargetJob({id,nonce:Date.now()});}}/>}
 {view==='step-inspection'&&<StepInspection/>}
 {view==='knowledge'&&<KnowledgeHub access={access} onNavigate={navigate}/>}
 {view==='erp-roadmap'&&allowed(access,'erp')&&<div className="automation-workspace"><ERPRoadmap/></div>}
 {view==='erp'&&allowed(access,'erp')&&<ERPWorkspace onQuality={()=>navigate('quality')} onQuote={async id=>{await navigateModule('quotes',{id});}} preferences={preferences} onProduction={()=>navigate('production')} onQuotes={()=>navigate('quotes')} access={access} targetJob={targetJob}/>}{view==='users'&&allowed(access,'users')&&<UsersManager access={access} onOrientationChanged={()=>setOrientationEpoch(n=>n+1)}/>}
 </>}
 </>}
 </WorkspaceFrame>{sources&&<WorkModal title="Ham malzeme & proses fiyat kaynakları" onClose={()=>setSources(false)}><PriceSources/></WorkModal>}</>;
}
