import type { MachineId } from './cost-model.ts';
export type MeshData = { faces?: {first:number;last:number}[]; positions: Float32Array; indices?: Uint32Array };
export type ModelData = { id: string; name: string; format: string; meshes: MeshData[]; dimensions: [number,number,number]; volume: number; closed: boolean; triangles: number; radius: [number,number,number]; sourceUnit: string; demo?: boolean };
export type Stock = { shape: 'round'|'block'; axis: 0|1|2; diameter: number; length: number; x: number; y: number; z: number };
export type RouteStep = { key: string; kind: string; name: string; machine: MachineId; share: string; removal: string; setup: string; auxiliary: string };
export type MachineSettings = Record<MachineId,{hourly:string;removal:string;setup:string;auxiliary:string}>;
export const MACHINE_NAMES: Record<MachineId,string> = {turn:'CNC torna',mill:'3 eksen freze',five:'5 eksen CNC'};
export const STAGES: Record<string,{name:string;machine:MachineId;factor:number}> = {
  turn:{name:'Tornalama',machine:'turn',factor:1},turnFinish:{name:'Tornalama finiş',machine:'turn',factor:.3},
  rough:{name:'Frezeleme kaba',machine:'mill',factor:1},finish:{name:'Frezeleme finiş',machine:'mill',factor:.25},
  fiveRough:{name:'5 eksen kaba',machine:'five',factor:1},fiveFinish:{name:'5 eksen finiş',machine:'five',factor:.25},
  drill:{name:'Delik / kılavuz',machine:'mill',factor:.3}
};
export function stockVolume(s: Stock) { return s.shape==='round' ? Math.PI*s.diameter*s.diameter/4*s.length/1000 : s.x*s.y*s.z/1000; }
export function stockBounds(s: Stock): [number,number,number] { const d:[number,number,number]=[s.diameter,s.diameter,s.diameter];d[s.axis]=s.length;return s.shape==='round'?d:[s.x,s.y,s.z]; }
export function suggestedStock(m: ModelData, shape: Stock['shape'], axis: Stock['axis'], allowance: number): Stock {
  const pad = Math.max(0, Number.isFinite(allowance) ? allowance : 10);
  const stockSize = (span: number) => Math.ceil(span + 2 * pad);
  return {
    shape, axis,
    diameter: stockSize(2 * m.radius[axis]),
    length: stockSize(m.dimensions[axis]),
    x: stockSize(m.dimensions[0]),
    y: stockSize(m.dimensions[1]),
    z: stockSize(m.dimensions[2]),
  };
}
export function stockIssues(s:Stock,m:ModelData|null) {
  const dims=s.shape==='round'?[s.diameter,s.length]:[s.x,s.y,s.z];
  if(dims.some(n=>!Number.isFinite(n)||n<=0||n>1e6)) return ['Stok ölçülerini 0 ile 1.000.000 mm arasında girin.'];
  if(!m)return [];
  const tol=1e-4;
  if(s.shape==='round'&&(s.diameter+tol<2*m.radius[s.axis]||s.length+tol<m.dimensions[s.axis]))return ['Ham silindir parçayı tamamen kapsamıyor. Çapı, boyu veya silindir eksenini kontrol edin.'];
  if(s.shape==='block'&&[s.x,s.y,s.z].some((n,i)=>n+tol<m.dimensions[i])) return ['Ham kütük parçayı tamamen kapsamıyor. X, Y ve Z ölçülerini büyütün.'];
  return [];
}
export function makeStep(kind:string,share:number,settings:MachineSettings,setup=true,key?:string):RouteStep {
  const stage=STAGES[kind]||STAGES.rough; const machine=settings[stage.machine];
  return {key:key||`op-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,kind,name:stage.name,machine:stage.machine,share:String(share),removal:String(Number((Number(machine.removal.replace(',','.'))*stage.factor).toFixed(5))),setup:setup?machine.setup:'0',auxiliary:kind.toLowerCase().includes('finish')?'2':machine.auxiliary};
}
export function suggestRoute(shape:Stock['shape'],profile:'rotary'|'mixed'|'prismatic',multiAxis:boolean,settings:MachineSettings) {
  if(shape==='round'&&profile==='rotary')return [makeStep('turn',90,settings,true,'auto-turn'),makeStep('turnFinish',10,settings,false,'auto-turnFinish')];
  const rough=multiAxis?'fiveRough':'rough',finish=multiAxis?'fiveFinish':'finish';
  if(shape==='round'&&profile!=='prismatic')return [makeStep('turn',60,settings,true,'auto-turn'),makeStep(rough,30,settings,true,'auto-rough'),makeStep(finish,10,settings,false,'auto-finish')];
  return [makeStep(rough,90,settings,true,'auto-rough'),makeStep(finish,10,settings,false,'auto-finish')];
}

// Translate to the bounding-box center first to keep signed tetrahedra stable.
export function analyzeModel(meshes:MeshData[],name:string,format:string,sourceUnit='mm',demo=false):ModelData {
  let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],triangles=0;
  for(const m of meshes){if(m.positions.length%3)throw Error('Bozuk geometri dizisi.');for(let i=0;i<m.positions.length;i++){const v=m.positions[i];if(!Number.isFinite(v))throw Error('Modelde geçersiz koordinat var.');const a=i%3;min[a]=Math.min(min[a],v);max[a]=Math.max(max[a],v);}triangles+=(m.indices?.length||m.positions.length/3)/3;}
  if(!triangles||!Number.isInteger(triangles))throw Error('Dosyada üçgen yüzey bulunamadı.');
  if(triangles>300000)throw Error('Model 300.000 üçgen sınırını aşıyor. Daha düşük ağ hassasiyetiyle dışa aktarın.');
  const dimensions=max.map((v,i)=>v-min[i]) as [number,number,number];
  if(dimensions.some(n=>n<=0||n>1e6))throw Error('Model ölçüleri geçersiz. Dosya birimini ve geometriyi kontrol edin.');
  const center=min.map((v,i)=>(v+max[i])/2),radius:[number,number,number]=[0,0,0];
  let volume=0,closed=true;const epsilon=Math.max(...dimensions)*1e-7;
  const normalized=meshes.map(m=>{
    const pos=new Float32Array(m.positions.length);for(let i=0;i<pos.length;i++)pos[i]=m.positions[i]-center[i%3];
    const vertices=new Map<string,number>();const ids:number[]=[];let next=0;
    for(let i=0;i<pos.length;i+=3){const x=pos[i],y=pos[i+1],z=pos[i+2];radius[0]=Math.max(radius[0],Math.hypot(y,z));radius[1]=Math.max(radius[1],Math.hypot(x,z));radius[2]=Math.max(radius[2],Math.hypot(x,y));const k=`${Math.round(x/epsilon)},${Math.round(y/epsilon)},${Math.round(z/epsilon)}`;let id=vertices.get(k);if(id===undefined){id=next++;vertices.set(k,id);}ids.push(id);}
    const count=m.indices?.length||pos.length/3,edges=new Map<string,{n:number,b:number}>();let signed=0;
    for(let i=0;i<count;i+=3){const a=m.indices?m.indices[i]:i,b=m.indices?m.indices[i+1]:i+1,c=m.indices?m.indices[i+2]:i+2;if([a,b,c].some(j=>j<0||j>=pos.length/3))throw Error('Model yüzey indeksleri geçersiz.');const ai=a*3,bi=b*3,ci=c*3;
      signed+=(pos[ai]*(pos[bi+1]*pos[ci+2]-pos[bi+2]*pos[ci+1])-pos[ai+1]*(pos[bi]*pos[ci+2]-pos[bi+2]*pos[ci])+pos[ai+2]*(pos[bi]*pos[ci+1]-pos[bi+1]*pos[ci]))/6;
      const vi=[ids[a],ids[b],ids[c]];if(new Set(vi).size<3)continue;
      for(let j=0;j<3;j++){const u=vi[j],v=vi[(j+1)%3],k=u<v?`${u}:${v}`:`${v}:${u}`,e=edges.get(k)||{n:0,b:0};e.n++;e.b+=u<v?1:-1;edges.set(k,e);}
    }
    if([...edges.values()].some(e=>e.n!==2||e.b!==0))closed=false;
    volume+=Math.abs(signed)/1000;
    return {...m,positions:pos};
  });
  if(volume<=1e-9||!Number.isFinite(volume))closed=false;
  return {id:`model-${Date.now()}`,name,format,meshes:normalized,dimensions,volume,closed,triangles,radius,sourceUnit,demo};
}
export function demoModel():ModelData {
  const profile=[[-35,8],[-35,20],[-15,20],[-15,30],[-5,30],[-5,15],[35,15],[35,8],[-35,8]];
  const points:number[]=[];const idx:number[]=[];const n=96;
  for(const [z,r] of profile)for(let i=0;i<n;i++){const a=i/n*Math.PI*2;points.push(Math.min(r*Math.cos(a),26),r*Math.sin(a),z);}
  for(let j=0;j<profile.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=(j+1)*n+i,d=(j+1)*n+(i+1)%n;idx.push(a,b,c,b,d,c);}
  return analyzeModel([{positions:new Float32Array(points),indices:new Uint32Array(idx)}],'Örnek flanş · düz yüzeyli','DEMO','mm',true);
}
export function drawingFindings(text:string) {
  const unique=(a:string[])=>[...new Set(a)].slice(0,16);
  return {diameters:unique(text.match(/[Ø⌀Φø]\s*\d+(?:[.,]\d+)?/g)||[]),threads:unique(text.match(/\bM\s*\d+(?:[.,]\d+)?(?:\s*[x×X]\s*\d+(?:[.,]\d+)?)?/g)||[]),roughness:unique(text.match(/\bRa\s*\d+(?:[.,]\d+)?/gi)||[]),materials:unique(text.match(/\b(?:AL\s*)?(?:6061|7075|6082|5754|316L?|304L?|42CrMo4|C45|17-4\s*PH|15-5\s*PH)\b/gi)||[])};
}
