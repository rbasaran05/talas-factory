import {Vector3 as V} from 'three';
import type {ModelData} from './manufacturing';
export function contours(vertices:(i:number)=>V,first:number,last:number){
 const points=new Map<string,V>(),edges=new Map<string,[string,string]>();
 for(let t=first;t<=last;t++){const keys=[0,1,2].map(j=>{const p=vertices(t*3+j),k=p.toArray().join(',');points.set(k,p);return k;});for(let i=0;i<3;i++){const a=keys[i],b=keys[(i+1)%3],key=[a,b].sort().join('|');if(!edges.delete(key))edges.set(key,[a,b]);}}
 const map=new Map<string,Set<string>>();for(const [a,b] of edges.values()){for(const [i,j] of [[a,b],[b,a]]){if(!map.has(i))map.set(i,new Set());map.get(i)!.add(j);}}
 if([...map.values()].some(s=>s.size!==2))return [];
 const loops:V[][]=[];while(map.size){const start=map.keys().next().value!,loop:V[]=[];let k=start;while(map.has(k)){const next=[...map.get(k)!].find(n=>map.has(n))!;loop.push(points.get(k)!);map.delete(k);k=next;}if(loop.length>=3)loops.push(loop);}return loops;
}
export function circle(loop:V[]){if(loop.length<8)return null;const a=loop[0],u=loop[Math.floor(loop.length/3)].clone().sub(a),v=loop[Math.floor(2*loop.length/3)].clone().sub(a),n=u.clone().cross(v),nn=n.lengthSq();if(nn<1e-15)return null;const c=v.clone().cross(n).multiplyScalar(u.lengthSq()).add(n.clone().cross(u).multiplyScalar(v.lengthSq())).divideScalar(2*nn).add(a),r=c.distanceTo(a);n.normalize();return loop.every(p=>Math.abs(p.distanceTo(c)-r)<r*.0005&&Math.abs(p.clone().sub(c).dot(n))<r*.0005)?2*r:null;}
export function flatProfile(model:ModelData){if(model.meshes.length!==1||!model.closed)throw Error('Tek kapalı düz sac gövdesi gerekli.');const m=model.meshes[0],axis=model.dimensions.indexOf(Math.min(...model.dimensions)),t=model.dimensions[axis],axes=[0,1,2].filter(i=>i!==axis),top:V[]=[];
 const get=(i:number)=>new V().fromArray(m.positions,3*(m.indices?.[i]??i));for(let i=0;i<(m.indices?.length??m.positions.length/3);i+=3){const tri=[get(i),get(i+1),get(i+2)],z=tri.map(p=>p.getComponent(axis));if(z.some(h=>Math.abs(Math.abs(h)-t/2)>Math.max(1e-5,t*1e-5)))throw Error('Bükümlü veya kademeli geometri: otomatik düz kontur üretilemedi.');if(z.every(h=>h>0))top.push(...tri);else if(!z.every(h=>h<0)){const normal=tri[1].clone().sub(tri[0]).cross(tri[2].clone().sub(tri[0])).normalize();if(Math.abs(normal.getComponent(axis))>.0001)throw Error('Eğimli kenar: sabit kesit doğrulanamadı.');}}
 const loops=contours(i=>top[i],0,top.length/3-1).map(l=>l.map(p=>axes.map(i=>p.getComponent(i))));if(!loops.length)throw Error('Kapalı kontur bulunamadı.');return {loops,t};}
export function dxf(loops:number[][][]){return ['0','SECTION','2','HEADER','9','$INSUNITS','70','4','0','ENDSEC','0','SECTION','2','ENTITIES',...loops.flatMap(l=>l.flatMap((p,i)=>['0','LINE','8','CUT','10',p[0],'20',p[1],'11',l[(i+1)%l.length][0],'21',l[(i+1)%l.length][1]])),'0','ENDSEC','0','EOF'].join('\r\n');}

// Constant-width single bend: the section area equals thickness times mid-surface length.
export function bentStrip(model:ModelData,k:number){
 if(!(k>=0&&k<=1)||!model.closed||model.meshes.length!==1)throw Error('Kapalı tek gövde ve doğrulanmış K faktörü gerekli.');
 const m=model.meshes[0],get=(i:number)=>new V().fromArray(m.positions,3*(m.indices?.[i]??i));
 const arcs:{radius:number;angle:number;width:number;axis:number;cx:number;cy:number}[]=[];
 for(const f of m.faces||[]){const v=[] as V[];for(let i=f.first*3;i<(f.last+1)*3;i++)v.push(get(i));
 for(let ax=0;ax<3;ax++){const w=model.dimensions[ax],uv=[0,1,2].filter(i=>i!==ax);
 if(!v.every(p=>Math.abs(Math.abs(p.getComponent(ax))-w/2)<1e-4))continue;
 const map=new Map<string,number[]>();for(const p of v){const q=uv.map(i=>p.getComponent(i));map.set(q.join(','),q);}const pts=[...map.values()];if(pts.length<6)continue;
 const [a,b]=pts,c=pts.reduce((best,q)=>Math.abs(det(q))>Math.abs(det(best))?q:best);function det(q:number[]){return (b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]);}
 const d=2*det(c);if(Math.abs(d)<1e-8)continue;const x=b[0]-a[0],y=b[1]-a[1],u=c[0]-a[0],z=c[1]-a[1],bb=x*x+y*y,cc=u*u+z*z,cx=a[0]+(z*bb-y*cc)/d,cy=a[1]+(x*cc-u*bb)/d,r=Math.hypot(cx-a[0],cy-a[1]);if(!pts.every(p=>Math.abs(Math.hypot(p[0]-cx,p[1]-cy)-r)<.001))continue;
 const ang=pts.map(p=>Math.atan2(p[1]-cy,p[0]-cx)).sort((x,y)=>x-y);let gap=ang[0]+2*Math.PI-ang.at(-1)!;for(let j=1;j<ang.length;j++)gap=Math.max(gap,ang[j]-ang[j-1]);arcs.push({radius:r,angle:2*Math.PI-gap,width:w,axis:ax,cx,cy});
 }}
 if(arcs.length!==2)throw Error('Tek sabit genişlikli büküm doğrulanamadı. CAD açınımı gerekli.');const [a,b]=arcs,t=Math.abs(a.radius-b.radius);
 if(t<.001||a.axis!==b.axis||Math.hypot(a.cx-b.cx,a.cy-b.cy)>.002||Math.abs(a.angle-b.angle)>.002||a.angle>Math.PI+.001)throw Error('Eş merkezli tek büküm doğrulanamadı.');
 for(let i=0;i<m.positions.length;i+=3)if(Math.abs(Math.abs(m.positions[i+a.axis])-a.width/2)>.001)throw Error('Değişken genişlik veya iç özellik: CAD açınımı gerekli.');
 const ends:V[][]=[[],[]];for(let tri=0;tri<(m.indices?.length??m.positions.length/3)/3;tri++){const vs=[get(3*tri),get(3*tri+1),get(3*tri+2)];for(let j=0;j<2;j++)if(vs.every(p=>Math.abs(p.getComponent(a.axis)-(j-.5)*a.width)<.001))ends[j].push(...vs);}
 for(const end of ends)if(contours(i=>end[i],0,end.length/3-1).length!==1)throw Error('Kesit konturu doğrulanamadı.');
 const length=model.volume*1000/(a.width*t)+(k-.5)*t*a.angle;
 if(!(length>0))throw Error('Açınım uzunluğu hesaplanamadı.');return {t,loops:[[[0,0],[length,0],[length,a.width],[0,a.width]]]};
}
