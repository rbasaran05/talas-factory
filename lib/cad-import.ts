import {analyzeModel,type MeshData,type ModelData} from './manufacturing';
export async function importCad(file:File,unit:'mm'|'cm'|'inch'='mm'):Promise<ModelData>{
  if(file.size>50*1024*1024)throw Error('3B dosya en fazla 50 MB olabilir.');
  const ext=file.name.split('.').pop()?.toLowerCase();const bytes=await file.arrayBuffer();let meshes:MeshData[]=[];
  if(['step','stp','iges','igs'].includes(ext||'')){
    meshes=await new Promise<MeshData[]>((resolve,reject)=>{const worker=new Worker('/workers/cad-worker.js');const timer=setTimeout(()=>{worker.terminate();reject(Error('CAD okuma 90 saniyede tamamlanamadı. Dosyayı sadeleştirip tekrar deneyin.'));},90000);worker.onmessage=e=>{clearTimeout(timer);worker.terminate();if(e.data.error)reject(Error(e.data.error));else resolve(e.data.meshes);};worker.onerror=()=>{clearTimeout(timer);worker.terminate();reject(Error('CAD okuyucu başlatılamadı. Sayfayı yenileyip tekrar deneyin.'));};worker.postMessage({bytes,ext},[bytes]);});
    return analyzeModel(meshes,file.name,ext!.toUpperCase(),'mm');
  }
  const factor=unit==='inch'?25.4:unit==='cm'?10:1;
  if(ext==='stl'){
    const {STLLoader}=await import('three/addons/loaders/STLLoader.js');const geo=new STLLoader().parse(bytes);meshes=[{positions:new Float32Array(geo.getAttribute('position').array),indices:geo.index?new Uint32Array(geo.index.array):undefined}];geo.dispose();
  }else if(ext==='obj'){
    const {OBJLoader}=await import('three/addons/loaders/OBJLoader.js');const {Mesh}=await import('three');const obj=new OBJLoader().parse(new TextDecoder().decode(bytes));obj.updateMatrixWorld(true);obj.traverse(node=>{if(node instanceof Mesh){const geo=node.geometry.clone().applyMatrix4(node.matrixWorld);meshes.push({positions:new Float32Array(geo.getAttribute('position').array),indices:geo.index?new Uint32Array(geo.index.array):undefined});geo.dispose();node.geometry.dispose();}});
  }else throw Error('Bu format desteklenmiyor. STEP/STP, IGES/IGS, STL veya OBJ yükleyin.');
  for(const m of meshes)for(let i=0;i<m.positions.length;i++)m.positions[i]*=factor;
  return analyzeModel(meshes,file.name,ext.toUpperCase(),unit);
}
