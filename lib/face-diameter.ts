import {Vector3} from 'three';

// Constrain a cylinder by triangle normals, then validate the radius of every vertex.
export function cylinderDiameter(position:{getX(i:number):number;getY(i:number):number;getZ(i:number):number},first:number,last:number){
 const points:Vector3[]=[],normals:Vector3[]=[];
 for(let f=first;f<=last;f++){
  const tri=[0,1,2].map(j=>{const i=3*f+j;return new Vector3(position.getX(i),position.getY(i),position.getZ(i));});
  const n=tri[1].clone().sub(tri[0]).cross(tri[2].clone().sub(tri[0]));
  if(n.lengthSq()>0){normals.push(n.normalize());points.push(...tri);}
 }
 if(normals.length<6)return null;
 const base=normals[0],axis=new Vector3();
 for(const n of normals){const cross=base.clone().cross(n);if(cross.lengthSq()>axis.lengthSq())axis.copy(cross);}
 if(axis.length()<.1)return null;
 axis.normalize();if(normals.some(n=>Math.abs(n.dot(axis))>.003))return null;
 const origin=points[0],horizontal=base,vertical=axis.clone().cross(horizontal).normalize();
 const plane=points.map(p=>{const d=p.clone().sub(origin);return [d.dot(horizontal),d.dot(vertical)];});
 const b=plane.reduce((a,p)=>Math.hypot(...p)>Math.hypot(...a)?p:a);
 const det=(p:number[])=>b[0]*p[1]-b[1]*p[0];
 const c=plane.reduce((a,p)=>Math.abs(det(p))>Math.abs(det(a))?p:a);
 const d=2*det(c),bb=b[0]**2+b[1]**2,cc=c[0]**2+c[1]**2;
 if(Math.abs(d)<bb*.03||!bb)return null;
 const x=(bb*c[1]-cc*b[1])/d,y=(b[0]*cc-c[0]*bb)/d,r=Math.hypot(x,y);
 if(!r||plane.some(p=>Math.abs(Math.hypot(p[0]-x,p[1]-y)-r)>Math.max(.00001,r*.0003)))return null;
 return 2*r;
}
