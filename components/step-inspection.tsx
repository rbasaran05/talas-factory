'use client';
import {useEffect,useRef,useState} from 'react';
import {ScanFace,Rotate3D,Ruler,Paintbrush} from 'lucide-react';
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {importCad} from '../lib/cad-import';
import type {ModelData} from '../lib/manufacturing';

import {assetFile} from '../lib/crm-client';
import {circle,contours} from '../lib/sheet-geometry';
import {cylinderDiameter} from '../lib/face-diameter';
import {authAPI} from '../lib/app-auth-client';
import {recentFiles,rememberFile} from '../lib/inspection-history';
type Query={label:string;points?:number[][];face?:[number,number,number];axis:Axis;offset:number;camera:number[];target:number[]};
const fmt=(n:number)=>n.toLocaleString('tr-TR',{maximumFractionDigits:3});
type Mode='Yüzey / çap'|'Görünüm'|'Ölçüm'|'Yüzey boya';
type Axis='Kapalı'|'X'|'Y'|'Z';
export default function StepInspection({source}:{source?:Parameters<typeof assetFile>[0]}={}){
 const [models,setModels]=useState<{m:ModelData;key:string}[]>([]),[overlay,setOverlay]=useState<ModelData|null>(null),[opacity,setOpacity]=useState(.45);
 const batchLock=useRef(false),paintBody=useRef<((index:number,color:string)=>void)|null>(null),[body,setBody]=useState(0);
 const colors=useRef(new WeakMap<ModelData,Map<number,string>>());
 function activate(m:ModelData,key:string){setModel(m);setFileKey(key);setOverlay(null);setReport('');setBody(0);}
 async function batch(list:File[]){if(batchLock.current||busy)return;batchLock.current=true;setBusy(true);const failures:string[]=[];
 try{for(const f of list){try{await open(f);}catch(e){failures.push(f.name+' · '+(e as Error).message);}}setError(failures.join(' / '));}finally{batchLock.current=false;setBusy(false);}}
 const blend=useRef<((n:number)=>void)|null>(null);useEffect(()=>{blend.current?.(opacity);},[opacity]);
 const [model,setModel]=useState<ModelData|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [mode,setMode]=useState<Mode>('Yüzey / çap'),[snap,setSnap]=useState(true),[color,setColor]=useState('#e97724');
 const [axis,setAxis]=useState<Axis>('Kapalı'),[offset,setOffset]=useState(50),[report,setReport]=useState('');
 const host=useRef<HTMLDivElement>(null),update=useRef<(()=>void)|null>(null),reset=useRef<(()=>void)|null>(null);
 const [scope,setScope]=useState(''),[fileKey,setFileKey]=useState(''),[files,setFiles]=useState<Awaited<ReturnType<typeof recentFiles>>>([]);
 const [queries,setQueries]=useState<Query[]>([]),restore=useRef<((q:Query)=>void)|null>(null);
 useEffect(()=>{let live=true;authAPI.state().then(s=>{if(live&&s.access&&!s.access.member.id.startsWith('guest')&&s.access.authMode!=='temporary')setScope(s.access.ownerId+'/'+s.access.member.id);}).catch(()=>{});return()=>{live=false;};},[]);
 useEffect(()=>{if(!scope||source)return;let live=true;recentFiles(scope).then(list=>{if(live)setFiles(list);}).catch(()=>{});return()=>{live=false;};},[scope,source]);
 const historyKey=scope&&(fileKey||source?.id)?'talas-query/'+scope+'/'+(fileKey||source?.id):'';
 useEffect(()=>{try{setQueries(historyKey?JSON.parse(localStorage.getItem(historyKey)||'[]'):[]);}catch{setQueries([]);}},[historyKey]);
 const keyRef=useRef(historyKey);keyRef.current=historyKey;
 const config=useRef({mode,snap,color,axis,offset});config.current={mode,snap,color,axis,offset};
 useEffect(()=>{update.current?.();},[axis,offset]);
 useEffect(()=>{if(!source)return;let active=true;setBusy(true);assetFile(source).then(file=>importCad(file)).then(m=>{if(active){activate(m,source.id);setModels([{m,key:source.id}]);}}).catch(e=>{if(active)setError(String(e.message||e));}).finally(()=>{if(active)setBusy(false);});return()=>{active=false;};},[source]);
 async function open(file:File){setError('');if(!/\.(step|stp)$/i.test(file.name)){throw Error('STEP veya STP dosyası seçin.');}
 const next=await importCad(file);const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer()),key=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');setFileKey(key);
 if(scope){try{await rememberFile(scope,key,file);setFiles(await recentFiles(scope));}catch{setError('Dosya açıldı ancak bu cihazda geçmişe kaydedilemedi.');}}setReport('');setAxis('Kapalı');setOffset(50);setMode('Yüzey / çap');setModels(list=>[...list.filter(v=>v.key!==key),{m:next,key}]);activate(next,key);}
 useEffect(()=>{
 const mount=host.current;if(!mount||!model)return;
 let renderer:T.WebGLRenderer;try{renderer=new T.WebGLRenderer({antialias:true});}catch{setError('3B görüntüleme başlatılamadı. Tarayıcıda donanım hızlandırmasını açıp sayfayı yenileyin.');return;}
 const scene=new T.Scene();scene.background=new T.Color('#e8eff5');
 const span=Math.max(...model.dimensions,...(overlay?.dimensions||[])),camera=new T.PerspectiveCamera(35,1,span/10000,span*100);
 camera.up.set(0,0,1);camera.position.set(span*1.55,-span*1.9,span*1.35);
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.localClippingEnabled=true;
 const canvas=renderer.domElement;mount.appendChild(canvas);const controls=new OrbitControls(camera,canvas);
 const plane=new T.Plane(),base=new T.Color('#a9b9cb');
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.64});
 const outline=new T.LineBasicMaterial({color:0x263c52,transparent:true,opacity:.85});
 const edgeGeos:T.BufferGeometry[]=[];
 let selection:T.Mesh|null=null;
 const selectedMat=new T.MeshBasicMaterial({color:0x179cca,transparent:true,opacity:.5,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,depthWrite:false});
 function surface(geo:T.BufferGeometry,first:number,last:number){const face=new T.BufferGeometry();face.setAttribute('position',new T.BufferAttribute(geo.attributes.position.array.subarray(first*9,(last+1)*9),3));return face;}
 const parts=model.meshes.map(m=>{const src=new T.BufferGeometry();src.setAttribute('position',new T.BufferAttribute(m.positions,3));if(m.indices)src.setIndex(new T.BufferAttribute(m.indices,1));src.computeVertexNormals();
 const geo=src.index?src.toNonIndexed():src;if(src!==geo)src.dispose();
 const colors=new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*3),3);
 for(let i=0;i<colors.count;i++)colors.setXYZ(i,base.r,base.g,base.b);geo.setAttribute('color',colors);
 const part=new T.Mesh(geo,mat);part.userData.faces=m.faces||[];scene.add(part);
 const ranges=m.faces?.length?m.faces:[{first:0,last:geo.attributes.position.count/3-1}];
 const segments:number[]=[];for(const range of ranges){const face=surface(geo,range.first,range.last),edges=new T.EdgesGeometry(face,35);for(const v of edges.attributes.position.array)segments.push(v);edges.dispose();face.dispose();}
 const edges=new T.BufferGeometry();edges.setAttribute('position',new T.Float32BufferAttribute(segments,3));edgeGeos.push(edges);scene.add(new T.LineSegments(edges,outline));return part;});
 scene.add(new T.HemisphereLight(0xffffff,0xa3b1c2,2));const light=new T.DirectionalLight(0xffffff,2);light.position.set(1,-2,4);scene.add(light);
 const draw=()=>renderer.render(scene,camera);
 function paint(index:number,hex:string){const attr=parts[index]?.geometry.attributes.color;if(!attr)return;const c=new T.Color(hex);for(let i=0;i<attr.count;i++)attr.setXYZ(i,c.r,c.g,c.b);attr.needsUpdate=true;draw();}
 paintBody.current=(i,hex)=>{let entries=colors.current.get(model);if(!entries){entries=new Map();colors.current.set(model,entries);}entries.set(i,hex);paint(i,hex);};
 colors.current.get(model)?.forEach((hex,i)=>paint(i,hex));
 const overlayMat=new T.MeshBasicMaterial({color:0xeb5828,transparent:true,opacity,depthWrite:false,depthTest:false,side:T.DoubleSide,wireframe:true});
 const ghosts=(overlay?.meshes||[]).map(m=>{const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(m.positions,3));if(m.indices)geo.setIndex(new T.BufferAttribute(m.indices,1));const ghost=new T.Mesh(geo,overlayMat);ghost.renderOrder=1;scene.add(ghost);return geo;});
 blend.current=n=>{overlayMat.opacity=n;draw();};
 const resize=()=>{const w=Math.max(1,mount.clientWidth),h=Math.max(1,mount.clientHeight);renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();draw();};
 const observer=new ResizeObserver(resize);observer.observe(mount);controls.addEventListener('change',draw);controls.update();
 update.current=()=>{const {axis,offset}=config.current;const i=['X','Y','Z'].indexOf(axis);if(i>=0){plane.normal.set(0,0,0).setComponent(i,-1);plane.constant=(offset/100-.5)*model.dimensions[i];}mat.clippingPlanes=i>=0?[plane]:[];overlayMat.clippingPlanes=outline.clippingPlanes=selectedMat.clippingPlanes=mat.clippingPlanes;outline.needsUpdate=selectedMat.needsUpdate=mat.needsUpdate=true;draw();};
 const marks=new T.Group();scene.add(marks);const dot=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([0,0,0],3)),ink=new T.PointsMaterial({color:0xa83218,depthTest:false,size:7,sizeAttenuation:false});ink.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(distance(gl_PointCoord,vec2(0.5))>0.5)discard;');};const lineMat=new T.LineBasicMaterial({color:0xa83218,depthTest:false});
 let start:T.Vector3|null=null;function clear(){for(const child of marks.children){if(child instanceof T.Line)child.geometry.dispose();}marks.clear();start=null;}
 reset.current=()=>{clear();setReport('');draw();};
 function markerAt(p:T.Vector3){const marker=new T.Points(dot,ink);marker.position.copy(p);marker.renderOrder=2;marks.add(marker);}
 function remember(label:string,detail:Pick<Query,'points'|'face'>){setReport(label);const q:Query={label,...detail,axis:config.current.axis,offset:config.current.offset,camera:camera.position.toArray(),target:controls.target.toArray()};
 setQueries(prev=>{const next=[q,...prev].slice(0,100);try{if(keyRef.current)localStorage.setItem(keyRef.current,JSON.stringify(next));}catch{}return next;});}
 restore.current=q=>{clear();if(selection){scene.remove(selection);selection.geometry.dispose();selection=null;}setAxis(q.axis);setOffset(q.offset);camera.position.fromArray(q.camera);controls.target.fromArray(q.target);controls.update();
 if(q.face){const [i,a,b]=q.face;if(parts[i]){selection=new T.Mesh(surface(parts[i].geometry,a,b),selectedMat);scene.add(selection);}}
 if(q.points){const ps=q.points.map(p=>new T.Vector3().fromArray(p));ps.forEach(markerAt);marks.add(new T.Line(new T.BufferGeometry().setFromPoints(ps),lineMat));}setReport(q.label);draw();};
 const ray=new T.Raycaster();let down=[0,0],gesture=false;
 function press(e:PointerEvent){if(!e.isPrimary){gesture=true;return;}gesture=false;down=[e.clientX,e.clientY];}
 function snapped(hit:T.Intersection<T.Mesh>,e:PointerEvent){
 const pos=hit.object.geometry.attributes.position,rect=canvas.getBoundingClientRect();let best:T.Vector3|null=null,min=14;
 for(let j=0;j<3;j++){const v=new T.Vector3().fromBufferAttribute(pos,3*hit.faceIndex!+j);if(config.current.axis!=='Kapalı'&&plane.distanceToPoint(v)<0)continue;
 const ndc=v.clone().project(camera),dx=(ndc.x+1)*rect.width/2+rect.left-e.clientX,dy=(1-ndc.y)*rect.height/2+rect.top-e.clientY;const dist=Math.hypot(dx,dy);if(dist<min){best=v;min=dist;}}
 return best;}
 const hover=new T.Points(dot,new T.PointsMaterial({size:9,sizeAttenuation:false,color:0x01965d,depthTest:false}));hover.visible=false;hover.renderOrder=4;scene.add(hover);
 function move(e:PointerEvent){hover.visible=false;if(config.current.mode==='Ölçüm'&&config.current.snap&&!e.buttons){const r=canvas.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);const h=ray.intersectObjects<T.Mesh>(parts,false).find(v=>config.current.axis==='Kapalı'||plane.distanceToPoint(v.point)>=0);const v=h&&snapped(h,e);if(v){hover.position.copy(v);hover.visible=true;}}draw();}
 canvas.addEventListener('pointermove',move);
 function pick(e:PointerEvent){const {mode,snap,color,axis}=config.current;if(gesture||e.button!==0||mode==='Görünüm'||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
 const rect=canvas.getBoundingClientRect();ray.setFromCamera(new T.Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),camera);
 const hit=ray.intersectObjects<T.Mesh>(parts,false).find(h=>axis==='Kapalı'||plane.distanceToPoint(h.point)>=-span*1e-9);if(!hit||hit.faceIndex==null)return;
 const geo=hit.object.geometry,tri=hit.faceIndex;
 if(selection){scene.remove(selection);selection.geometry.dispose();selection=null;}
 if(mode==='Yüzey / çap'){const faces=hit.object.userData.faces as {first:number;last:number}[],index=faces.findIndex(f=>tri>=f.first&&tri<=f.last);
 if(index<0){setReport('Bu bölgede STEP yüzey sınırı bulunamadı.');draw();return;}
 const {first,last}=faces[index];selection=new T.Mesh(surface(geo,first,last),selectedMat);scene.add(selection);
 const edges=contours(i=>new T.Vector3().fromBufferAttribute(geo.attributes.position,i),first,last);
 let edgeDiameter:number|null=null,nearest=12;
 for(const loop of edges){const d=circle(loop);if(!d)continue;const screen=loop.map(p=>{const v=p.clone().project(camera);return new T.Vector2((1+v.x)*rect.width/2,(1-v.y)*rect.height/2);}),mouse=new T.Vector2(e.clientX-rect.left,e.clientY-rect.top);
 for(let j=0;j<screen.length;j++){const a=screen[j],v=screen[(j+1)%screen.length].clone().sub(a),u=Math.max(0,Math.min(1,mouse.clone().sub(a).dot(v)/(v.lengthSq()||1))),dist=a.clone().addScaledVector(v,u).distanceTo(mouse);if(dist<nearest){nearest=dist;edgeDiameter=d;}}}
 const diameter=edgeDiameter??cylinderDiameter(geo.getAttribute('position'),first,last);
 remember((edgeDiameter?'Dairesel kenar ':'Yüzey ')+(index+1)+(diameter===null?' seçildi · Silindirik çap doğrulanamadı.':' · Yaklaşık çap Ø '+fmt(diameter)+' mm'),{face:[parts.indexOf(hit.object as typeof parts[number]),first,last]});draw();return;}
 if(mode==='Yüzey boya'){const range=(hit.object.userData.faces as {first:number;last:number}[]).find(f=>tri>=f.first&&tri<=f.last);const c=new T.Color(color),attr=geo.attributes.color;
 for(let i=3*(range?.first??tri);i<3*((range?.last??tri)+1);i++)attr.setXYZ(i,c.r,c.g,c.b);attr.needsUpdate=true;setReport(range?'Yüzey renklendirildi.':'Yüzey sınırı bulunamadı. Seçilen üçgen renklendirildi.');draw();return;}
 const point=(snap?snapped(hit,e):null)??hit.point.clone();
 if(!start)clear();markerAt(point);
 if(start){const delta=point.clone().sub(start);const line=new T.Line(new T.BufferGeometry().setFromPoints([start,point]),lineMat);line.renderOrder=1;marks.add(line);remember('Mesafe '+fmt(delta.length())+' mm · ΔX '+fmt(delta.x)+' · ΔY '+fmt(delta.y)+' · ΔZ '+fmt(delta.z)+' mm',{points:[start.toArray(),point.toArray()]});start=null;}
 else{start=point;setReport('İlk nokta seçildi. İkinci noktayı seçin.');}draw();}
 canvas.addEventListener('pointerdown',press);canvas.addEventListener('pointerup',pick);resize();update.current();
 return()=>{canvas.removeEventListener('pointermove',move);hover.material.dispose();ghosts.forEach(g=>g.dispose());overlayMat.dispose();blend.current=null;paintBody.current=null;restore.current=null;update.current=null;reset.current=null;observer.disconnect();canvas.removeEventListener('pointerdown',press);canvas.removeEventListener('pointerup',pick);controls.dispose();edgeGeos.forEach(g=>g.dispose());outline.dispose();selection?.geometry.dispose();selectedMat.dispose();clear();dot.dispose();ink.dispose();lineMat.dispose();parts.forEach(p=>p.geometry.dispose());mat.dispose();renderer.dispose();canvas.remove();};
 },[model,overlay]);
 return <div className="automation-workspace"><header className="page-heading"><div><small>BilgiHane</small><h1>STEP inceleme</h1></div></header><section className="panel"><label className="step-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void batch(Array.from(e.dataTransfer.files));}}>STEP dosyalarını buraya bırakın veya seçin<input type="file" multiple accept=".step,.stp" disabled={busy} onChange={e=>{const list=Array.from(e.target.files||[]);e.target.value='';void batch(list);}}/></label>{busy&&<p role="status">Parça okunuyor…</p>}{error&&<p role="alert">{error}</p>}
 <div className="step-layout">{model&&<aside className="step-tree"><h3>Model ağacı</h3>{models.map(({m,key})=><details key={key} open={m===model}><summary onClick={e=>{if(m!==model){e.preventDefault();activate(m,key);}}}>{m.name}</summary>{m.meshes.map((_,i)=><button key={i} aria-pressed={m===model&&i===body} onClick={()=>{if(m!==model)activate(m,key);setBody(i);}}>Gövde {i+1}</button>)}</details>)}<label>Seçili gövdenin rengi<input type="color" value={color} onChange={e=>{setColor(e.target.value);paintBody.current?.(body,e.target.value);}}/></label>{models.length>1&&<><label>Üst üste karşılaştır<select value={models.find(v=>v.m===overlay)?.key||''} onChange={e=>setOverlay(models.find(v=>v.key===e.target.value)?.m??null)}><option value="">İkinci modeli seçin</option>{models.filter(v=>v.m!==model).map(v=><option key={v.key} value={v.key}>{v.m.name}</option>)}</select></label>{overlay&&<><label>Turuncu model görünürlüğü<input type="range" min="0" max="1" step=".05" value={opacity} onChange={e=>setOpacity(+e.target.value)}/></label><small>Merkezler çakışık · dış ölçü farkı (ikinci − ilk), X/Y/Z: {overlay.dimensions.map((n,i)=>fmt(n-model.dimensions[i])).join(' / ')} mm</small></>}</>}</aside>}<div className="step-main">{model&&<><h2>{model.name}</h2><p>Dış ölçüler (X × Y × Z) · {model.dimensions.map(fmt).join(' × ')} mm</p><div className="inspection-tools">{(['Yüzey / çap','Görünüm','Ölçüm','Yüzey boya'] as Mode[]).map(m=><button key={m} className={'button '+(mode===m?'primary':'secondary')} title={m} aria-label={m} aria-pressed={mode===m} onClick={()=>setMode(m)}>{m==='Ölçüm'?<Ruler/>:m==='Görünüm'?<Rotate3D/>:m==='Yüzey boya'?<Paintbrush/>:<ScanFace/>}</button>)}
 {mode==='Ölçüm'&&<><label><input type="checkbox" checked={snap} onChange={e=>setSnap(e.target.checked)}/> Ağ köşesine yakala</label><button className="button secondary" onClick={()=>reset.current?.()}>Ölçüyü temizle</button></>}
 {mode==='Yüzey boya'&&<label>Yüzey rengi <input type="color" value={color} onChange={e=>setColor(e.target.value)}/></label>}
 <label>Kesit <select value={axis} onChange={e=>setAxis(e.target.value as Axis)}>{['Kapalı','X','Y','Z'].map(a=><option key={a}>{a}</option>)}</select></label>{axis!=='Kapalı'&&<label>Kesit konumu · %{offset}<input type="range" min="0" max="100" step=".1" value={offset} onChange={e=>setOffset(Number(e.target.value))}/></label>}</div>
 <p>{mode==='Yüzey / çap'?'Delik veya milin silindirik yan yüzüne dokunun. Seçilen yüz vurgulanır.':mode==='Ölçüm'?'İki nokta seçin. Karşı yüzü görmek için arada parçayı döndürebilirsiniz.':mode==='Yüzey boya'?'Renklendirmek istediğiniz yüzeye dokunun.':'Sürükleyerek döndürün. Yakınlaşmak için tekerleği veya iki parmağınızı kullanın.'}</p></>}
 <div ref={host} className={model?'inspection-canvas':''}/></div></div><p role="status">{report}</p>{model&&<small>Ölçüler STEP görüntüleme ağı üzerinden hesaplanır. Renkler ve ölçüler bu oturuma aittir.</small>}{!!queries.length&&<section><h3>Sorgu geçmişi</h3><div className="inspection-history">{queries.map((q,i)=><button type="button" key={i} onClick={()=>restore.current?.(q)}>{q.label}</button>)}</div></section>}{!source&&!!files.length&&<section><h3>Son incelenen STEP dosyaları</h3><div className="inspection-history">{files.map(f=><button type="button" disabled={busy} key={f.key} onClick={()=>batch([f.file])}>{f.name}</button>)}</div></section>}</section></div>;
}
