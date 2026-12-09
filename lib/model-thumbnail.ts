import type {ModelData} from './manufacturing.ts';

/** Orthographic isometric snapshot of the actual imported mesh; no generated part geometry. */
export function modelThumbnailPixels(model:ModelData,width=320,height=240){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<16||height<16||width>1024||height>1024)throw Error('Önizleme boyutu geçersiz.');
 const pixels=new Uint8ClampedArray(width*height*4),depth=new Float64Array(width*height);depth.fill(-Infinity);
 for(let i=0;i<pixels.length;i+=4){pixels[i]=246;pixels[i+1]=248;pixels[i+2]=253;pixels[i+3]=255;}
 const project=(x:number,y:number,z:number)=>({x:(x+y)*Math.SQRT1_2,y:z*.81649658+(y-x)*.40824829,d:(x-y+z)/Math.sqrt(3)});
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 const projected=model.meshes.map(mesh=>{const p=[];for(let i=0;i<mesh.positions.length;i+=3){const v=project(mesh.positions[i],mesh.positions[i+1],mesh.positions[i+2]);if(!Number.isFinite(v.x+v.y+v.d))throw Error('Model koordinatları geçersiz.');minX=Math.min(minX,v.x);maxX=Math.max(maxX,v.x);minY=Math.min(minY,v.y);maxY=Math.max(maxY,v.y);p.push(v);}return p;});
 const span=Math.max(maxX-minX,maxY-minY);if(!Number.isFinite(span)||span<=0)throw Error('Model önizlemesi oluşturulamadı.');
 const scale=Math.min((width-30)/(maxX-minX||span),(height-28)/(maxY-minY||span)),cx=(minX+maxX)/2,cy=(minY+maxY)/2;
 for(let mi=0;mi<model.meshes.length;mi++){const mesh=model.meshes[mi],points=projected[mi].map(p=>({x:width/2+(p.x-cx)*scale,y:height/2-(p.y-cy)*scale,d:p.d}));const count=mesh.indices?.length??points.length;
  for(let i=0;i+2<count;i+=3){const a=points[mesh.indices?.[i]??i],b=points[mesh.indices?.[i+1]??i+1],c=points[mesh.indices?.[i+2]??i+2];if(!a||!b||!c)continue;
   const area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);if(Math.abs(area)<1e-9)continue;
   const ux=b.x-a.x,uy=b.y-a.y,uz=(b.d-a.d)*scale,vx=c.x-a.x,vy=c.y-a.y,vz=(c.d-a.d)*scale;
   const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,len=Math.hypot(nx,ny,nz);const lighting=.35+.65*Math.abs((-.35*nx-.5*ny+.79*nz)/(len||1));
   const color=[Math.round(94+lighting*79),Math.round(119+lighting*73),Math.round(159+lighting*61)];
   for(let y=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y)));y<=Math.min(height-1,Math.ceil(Math.max(a.y,b.y,c.y)));y++)for(let x=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x)));x<=Math.min(width-1,Math.ceil(Math.max(a.x,b.x,c.x)));x++){
    const px=x+.5,py=y+.5,w1=((b.x-px)*(c.y-py)-(b.y-py)*(c.x-px))/area,w2=((c.x-px)*(a.y-py)-(c.y-py)*(a.x-px))/area,w3=1-w1-w2;
    if(w1<-.00001||w2<-.00001||w3<-.00001)continue;const z=w1*a.d+w2*b.d+w3*c.d,at=y*width+x;if(z<depth[at])continue;depth[at]=z;const k=at*4;pixels[k]=color[0];pixels[k+1]=color[1];pixels[k+2]=color[2];
   }
  }
 }
 return {pixels,width,height};
}
export async function modelThumbnailFile(model:ModelData,targetWidth=320,targetHeight=240){const {pixels,width,height}=modelThumbnailPixels(model,targetWidth,targetHeight);const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d');if(!ctx)throw Error('3B önizleme için çizim alanı açılamadı.');ctx.putImageData(new ImageData(pixels as Uint8ClampedArray<ArrayBuffer>,width,height),0,0);const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Önizleme kaydedilemedi.')),'image/png'));return new File([blob],model.name.replace(/\.[^.]+$/,'')+'.preview.png',{type:'image/png'});}
