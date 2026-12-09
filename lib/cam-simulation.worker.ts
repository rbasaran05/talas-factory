import {simulateCam,stockAtProgress} from './cam-engine';
import type {MeshData} from './manufacturing';

let simulation:ReturnType<typeof simulateCam>;
self.onmessage=({data})=>{
  try {
    if(data.type==='frame'){
      const heights=stockAtProgress(simulation,data.progress);
      self.postMessage({type:'frame',heights,progress:data.progress});
      return;
    }
    const meshes:MeshData[]=data.meshes;
    const positions=new Float32Array(meshes.reduce((sum,m)=>sum+m.positions.length,0));
    const indices=new Uint32Array(meshes.reduce((sum,m)=>sum+(m.indices?.length??m.positions.length/3),0));
    let p=0,i=0;
    for(const mesh of meshes){
      positions.set(mesh.positions,p);
      const count=mesh.indices?.length??mesh.positions.length/3;
      for(let j=0;j<count;j++) indices[i++]=p/3+(mesh.indices?.[j]??j);
      p+=mesh.positions.length;
    }
    simulation=simulateCam({positions,indices},data.options);
    const {complete,warnings,cuttingMinutes,rapidMinutes,totalMinutes,removedVolumeMm3,residualMaxMm,grid,moves}=simulation;
    self.postMessage({type:'result',result:{complete,warnings,cuttingMinutes,rapidMinutes,totalMinutes,removedVolumeMm3,residualMaxMm,grid,moves}});
  }catch(error){self.postMessage({type:'error',message:error instanceof Error?error.message:'Simülasyon tamamlanamadı.'});}
};
