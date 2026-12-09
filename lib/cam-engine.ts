export type Axis = '+X' | '-X' | '+Y' | '-Y' | '+Z' | '-Z'
type Point = [number, number, number]
export type Stock = {kind:'box'; width:number; depth:number; height:number} | {kind:'cylinder'; diameter:number; height:number}
export interface CamOptions {
  axis?: Axis; bottomAllowance?:number; stock:Stock; toolDiameter:number; toolReach:number; stepDown:number
  stepOver:number; feed:number; plungeFeed:number; rapidFeed:number; tolerance?:number
}
export interface CamMesh {positions:ArrayLike<number>; indices?:ArrayLike<number>}
export interface CamMove {from:Point; to:Point; kind:'rapid'|'rough'|'finish'; minutes:number}
interface Grid {nx:number; ny:number; x0:number; y0:number; pitch:number; target:Float32Array; initial:Float32Array; final:Float32Array}
export interface CamResult {
  complete:boolean; warnings:string[]; moves:CamMove[]; grid:Grid; cuttingMinutes:number
  rapidMinutes:number; totalMinutes:number; removedVolumeMm3:number; residualMaxMm:number; toolRadius:number
}

function orient(x:number,y:number,z:number,axis:Axis):Point {
  switch(axis){
    case '+Z': return [x,y,z]
    case '-Z': return [x,-y,-z]
    case '+X': return [y,z,x]
    case '-X': return [y,-z,-x]
    case '+Y': return [z,x,y]
    case '-Y': return [z,-x,-y]
    default: throw Error('Desteklenmeyen bağlama ekseni.')
  }
}

// Apply a vertical flat end mill to the height field along an axis-aligned move.
// Every lateral cutting move is constant Z. Vertical moves only affect one footprint.
function sweep(grid:Grid, heights:Float32Array, move:CamMove,r:number,fraction=1){
  if(move.kind==='rapid' || fraction<=0) return
  const [ax,ay,az]=move.from
  const bx=ax+(move.to[0]-ax)*fraction, by=ay+(move.to[1]-ay)*fraction
  const bz=az+(move.to[2]-az)*fraction, z=Math.min(az,bz)
  const {pitch,x0,y0,nx,ny}=grid
  const i0=Math.max(0,Math.ceil((Math.min(ax,bx)-r-x0)/pitch-1e-8))
  const i1=Math.min(nx-1,Math.floor((Math.max(ax,bx)+r-x0)/pitch+1e-8))
  const j0=Math.max(0,Math.ceil((Math.min(ay,by)-r-y0)/pitch-1e-8))
  const j1=Math.min(ny-1,Math.floor((Math.max(ay,by)+r-y0)/pitch+1e-8))
  for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++){
    const x=x0+i*pitch,y=y0+j*pitch
    const dx=Math.max(Math.min(ax,bx)-x,0,x-Math.max(ax,bx))
    const dy=Math.max(Math.min(ay,by)-y,0,y-Math.max(ay,by))
    const k=j*nx+i
    if(dx*dx+dy*dy<=r*r+1e-8 && heights[k]>z) heights[k]=z
  }
}

export function stockAtProgress(result:CamResult,fraction:number):Float32Array {
  if(fraction>=1)return result.grid.final.slice()
  const heights=result.grid.initial.slice()
  let remaining=result.totalMinutes*Math.max(0,fraction)
  for(const move of result.moves){
    if(remaining<=0) break
    sweep(result.grid,heights,move,result.toolRadius,Math.min(1,remaining/move.minutes))
    remaining-=move.minutes
  }
  return heights
}

export function simulateCam(mesh:CamMesh,o:CamOptions):CamResult {
  const stock=o.stock, w=stock.kind==='box'?stock.width:stock.diameter,d=stock.kind==='box'?stock.depth:stock.diameter,h=stock.height
  const r=o.toolDiameter/2, tolerance=o.tolerance??0.1
  for(const value of [w,d,h,r,tolerance,o.feed,o.plungeFeed,o.rapidFeed,o.toolReach,o.stepDown,o.stepOver])
    if(!Number.isFinite(value)||value<=0)throw Error('Stok, takım, tolerans ve ilerleme değerleri pozitif ve sonlu olmalıdır.')
  if(o.stepOver>2*r) throw Error('Yanal paso takım çapını aşıyor.')
  const bottom=o.bottomAllowance??0
  if(!Number.isFinite(bottom)||bottom<0)throw Error('Alt stok payı sıfır veya pozitif olmalıdır.')
  const p=mesh.positions, idx=mesh.indices, count=idx?idx.length:p.length/3
  if(!count||p.length%3||count%3||count>3000000)throw Error('Üçgen ağ geçersiz veya boyut sınırını aşıyor.')
  const points:Point[]=[], lo:Point=[Infinity,Infinity,Infinity],hi:Point=[-Infinity,-Infinity,-Infinity]
  for(let k=0;k<p.length;k+=3){
    const v=orient(p[k],p[k+1],p[k+2],o.axis??'+Z')
    for(let a=0;a<3;a++)if(!Number.isFinite(v[a]))throw Error('Ağ geçersiz koordinatlar içeriyor.')
    points.push(v)
  }
  for(let i=0;i<count;i++){
    const v=points[idx?idx[i]:i]
    if(!v)throw Error('Ağ geçersiz üçgen indisleri içeriyor.')
    for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],v[a]);hi[a]=Math.max(hi[a],v[a])}
  }
  const cx=(lo[0]+hi[0])/2,cy=(lo[1]+hi[1])/2
  for(const v of points){v[0]-=cx;v[1]-=cy;v[2]+=bottom-lo[2]}
  const warnings:string[]=[]
  if(bottom>1e-7)warnings.push('Parçanın altında stok payı var. Alt yüz için ikinci bağlama gerekir.')
  const pitch=Math.max(Math.max(w,d)/240,Math.min(r/6,o.stepOver/2,Math.max(w,d)/36))
  const nx=Math.ceil(w/pitch),ny=Math.ceil(d/pitch),x0=-(nx-1)*pitch/2,y0=-(ny-1)*pitch/2
  const target=new Float32Array(nx*ny), initial=new Float32Array(nx*ny).fill(h)
  const grid:Grid={nx,ny,pitch,x0,y0,target,initial,final:initial.slice()}
  const result:CamResult={grid,warnings,moves:[],complete:false,cuttingMinutes:0,rapidMinutes:0,totalMinutes:0,removedVolumeMm3:0,residualMaxMm:0,toolRadius:r}
  let oversized=false
  for(let i=0;i<count;i++){
    const [x,y,z]=points[idx?idx[i]:i]
    if(z>h+1e-6 || (stock.kind==='box'?Math.abs(x)>w/2+1e-6||Math.abs(y)>d/2+1e-6:Math.hypot(x,y)>w/2+1e-6)){oversized=true;break}
  }
  if(oversized){warnings.push('Parça, seçilen bağlamada onaylı stok sınırlarını aşıyor.');return result}
  if(pitch>r/1.5){warnings.push('Takım, simülasyon ızgarasının çözünürlüğü için çok küçük.');return result}
  const hits:number[][]=Array.from({length:nx*ny},()=>[])
  const eps=Math.max(1e-7,Math.max(w,d,h)*1e-8)
  const keys=points.map(v=>v.map(q=>Math.round(q/eps)).join(','))
  const edges=new Map<string,number>()
  let visits=0, signedVolume6=0
  const faces:Array<{det:number; x:number; y:number; z:number}> = []
  for(let t=0;t<count;t+=3){
    const ids=idx?[idx[t],idx[t+1],idx[t+2]]:[t,t+1,t+2]
    for(let a=0;a<3;a++){
      const k=keys[ids[a]],l=keys[ids[(a+1)%3]],key=k<l?k+';'+l:l+';'+k
      edges.set(key,(edges.get(key)??0)+1)
    }
    const [a,b,c]=ids.map(i=>points[i])
    const det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
    signedVolume6+=a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0])
    if(Math.abs(det)<eps*eps)continue
    faces.push({det,x:(a[0]+b[0]+c[0])/3,y:(a[1]+b[1]+c[1])/3,z:(a[2]+b[2]+c[2])/3})
    const imin=Math.max(0,Math.ceil((Math.min(a[0],b[0],c[0])-x0-eps)/pitch))
    const imax=Math.min(nx-1,Math.floor((Math.max(a[0],b[0],c[0])-x0+eps)/pitch))
    const jmin=Math.max(0,Math.ceil((Math.min(a[1],b[1],c[1])-y0-eps)/pitch))
    const jmax=Math.min(ny-1,Math.floor((Math.max(a[1],b[1],c[1])-y0+eps)/pitch))
    visits+=Math.max(0,imax-imin+1)*Math.max(0,jmax-jmin+1)
    if(visits>2e7){warnings.push('Üçgen ağ simülasyonun hesaplama sınırını aşıyor.');return result}
    for(let j=jmin;j<=jmax;j++)for(let i=imin;i<=imax;i++){
      const x=x0+i*pitch-c[0],y=y0+j*pitch-c[1]
      const u=((b[1]-c[1])*x+(c[0]-b[0])*y)/det,v=((c[1]-a[1])*x+(a[0]-c[0])*y)/det
      if(u>=-1e-9&&v>=-1e-9&&u+v<=1+1e-9)hits[j*nx+i].push(u*a[2]+v*b[2]+(1-u-v)*c[2])
    }
  }
  if([...edges.values()].some(n=>n!==2))warnings.push('Açık veya manifold olmayan ağ nedeniyle katı geometri doğrulanamadı.')
  const hidden=faces.some(f=>f.det*Math.sign(signedVolume6)<0 && f.z>bottom+eps)
  let observed=false
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const k=j*nx+i
    if(stock.kind==='cylinder'&&Math.hypot(x0+i*pitch,y0+j*pitch)>w/2){initial[k]=target[k]=NaN;continue}
    const heights=hits[k].sort((a,b)=>a-b).filter((v,l,arr)=>l===0||v-arr[l-1]>eps)
    if(heights.length){
      observed=true
      target[k]=heights[heights.length-1]
    }
  }
  // A small boss or narrow recess can land between rays. Check triangle
  // interiors independently against the locally represented height range.
  const unresolved=faces.some(f=>{
    if(f.det*Math.sign(signedVolume6)<=0)return false
    const gx=(f.x-x0)/pitch,gy=(f.y-y0)/pitch
    let min=Infinity,max=-Infinity
    for(const j of [Math.floor(gy),Math.ceil(gy)])for(const i of [Math.floor(gx),Math.ceil(gx)]){
      if(i<0||i>=nx||j<0||j>=ny)continue
      const z=target[j*nx+i]
      if(Number.isFinite(z)){min=Math.min(min,z);max=Math.max(max,z)}
    }
    return f.z>max+tolerance+eps||f.z<min-tolerance-eps
  })
  if(unresolved)warnings.push('Yüzey ayrıntısı örnekleme ızgarasında çözümlenemedi.')
  if(!observed)warnings.push('Parça simülasyonun örnekleme çözünürlüğünün altında.')
  if(hidden)warnings.push('Ters açı veya gizli alt yüz için ikinci bağlama gerekiyor.')
  grid.final=initial.slice()
  // Raster segments run between adjacent X samples. Compute the safe height for
  // the whole swept capsule, including geometry between adjacent centre positions.
  const lane=Math.max(1,Math.floor(o.stepOver/pitch)), span=Math.ceil(r/pitch)
  const rows:number[]=[]
  for(let j=0;j<ny;j+=lane)rows.push(j)
  if(rows[rows.length-1]!==ny-1)rows.push(ny-1)
  if(rows.length*nx*(2*span+3)**2>3e7||Math.ceil(h/o.stepDown)*rows.length*nx>4e6){
    warnings.push('Takım veya stok ayarları simülasyonun hesaplama sınırını aşıyor.');return result
  }
  const safe=rows.map(j=>Array.from({length:nx},(_,i)=>{
    let z=-Infinity
    for(let b=Math.max(0,j-span);b<=Math.min(ny-1,j+span);b++)
      for(let a=Math.max(0,i-span);a<=Math.min(nx-1,i+1+span);a++){
        const dx=Math.max(i-a,0,a-i-1)*pitch, dy=(j-b)*pitch,k=b*nx+a
        if(dx*dx+dy*dy<=r*r+1e-8&&Number.isFinite(target[k]))z=Math.max(z,target[k])
      }
    return z
  }))
  const clear=h+Math.max(2,r/2)
  let pos:Point=[x0,y0,clear],limit=false
  function move(to:Point,kind:CamMove['kind'],rate:number){
    const distance=Math.hypot(to[0]-pos[0],to[1]-pos[1],to[2]-pos[2])
    if(distance<1e-9)return
    const minutes=distance/rate,m={from:pos,to,kind,minutes}
    result.moves.push(m);pos=to
    if(kind==='rapid')result.rapidMinutes+=minutes
    else{result.cuttingMinutes+=minutes;sweep(grid,grid.final,m,r)}
  }
  const allowance=Math.min(o.stepDown/3,Math.max(tolerance,0.1))
  const floor=Math.max(0,h-o.toolReach)
  const levels=Math.ceil(h/o.stepDown)
  for(let pass=1;pass<=levels+1&&!limit;pass++){
    const finish=pass>levels,kind=finish?'finish':'rough'
    const level=Math.max(floor,h-pass*o.stepDown), previous=Math.max(floor,h-(pass-1)*o.stepDown)
    if(!finish && level>=previous)continue
    for(let row=0;row<rows.length&&!limit;row++){
      const y=y0+rows[row]*pitch
      let segmentStart=-1,segmentZ=Infinity
      function flush(end:number){
        if(segmentStart<0)return
        const startX=x0+segmentStart*pitch,endX=x0+Math.min(end,nx-1)*pitch
        move([pos[0],pos[1],clear],'rapid',o.rapidFeed)
        move([startX,y,clear],'rapid',o.rapidFeed)
        move([startX,y,segmentZ],kind,o.plungeFeed)
        move([endX,y,segmentZ],kind,o.feed)
        segmentStart=-1
      }
      for(let i=0;i<Math.max(1,nx-1);i++){
        const top=safe[row][i],z=Math.max(floor,finish?top:Math.max(level,top+allowance))
        const valid=Number.isFinite(top)&&z<h-1e-7&&(finish||z<previous-1e-8)
        if(segmentStart>=0 && (!valid||z!==segmentZ))flush(i)
        if(valid&&segmentStart<0){segmentStart=i;segmentZ=z}
        if(result.moves.length>100000){limit=true;break}
      }
      if(!limit)flush(nx-1)
    }
  }
  // Clear residual edge samples with indexed finishing plunges. The offset
  // centre lets the cutter reach stock boundaries and pass alongside a wall.
  // Recheck the full footprint before accepting each plunge.
  let probes=0
  const offsets:Array<[number,number]>=[[0,0]]
  for(const factor of [1,0.5])for(let n=0;n<16;n++){
    const angle=n*Math.PI/8
    offsets.push([r*factor*Math.cos(angle),r*factor*Math.sin(angle)])
  }
  for(let k=0;k<target.length&&!limit;k++){
    if(!(grid.final[k]-target[k]>tolerance) || target[k]<floor-eps)continue
    const x=x0+(k%nx)*pitch,y=y0+Math.floor(k/nx)*pitch,z=target[k]
    for(const [dx,dy] of offsets){
      const tx=x+dx,ty=y+dy
      let clearFootprint=true
      const imin=Math.max(0,Math.ceil((tx-r-x0)/pitch-1e-8)),imax=Math.min(nx-1,Math.floor((tx+r-x0)/pitch+1e-8))
      const jmin=Math.max(0,Math.ceil((ty-r-y0)/pitch-1e-8)),jmax=Math.min(ny-1,Math.floor((ty+r-y0)/pitch+1e-8))
      probes+=(imax-imin+1)*(jmax-jmin+1)
      if(probes>3e7||result.moves.length>100000){limit=true;break}
      for(let j=jmin;j<=jmax&&clearFootprint;j++)for(let i=imin;i<=imax;i++){
        const ux=x0+i*pitch-tx,uy=y0+j*pitch-ty
        if(ux*ux+uy*uy<=r*r+1e-8 && target[j*nx+i]>z+eps){
          clearFootprint=false;break
        }
      }
      if(clearFootprint){
        move([pos[0],pos[1],clear],'rapid',o.rapidFeed)
        move([tx,ty,clear],'rapid',o.rapidFeed)
        move([tx,ty,z],'finish',o.plungeFeed)
        break
      }
    }
  }
  move([pos[0],pos[1],clear],'rapid',o.rapidFeed)
  if(limit)warnings.push('Takım yolu, simülasyonun hareket sınırını aşıyor.')
  let outOfReach=false
  for(let k=0;k<target.length;k++)if(Number.isFinite(target[k])){
    result.residualMaxMm=Math.max(result.residualMaxMm,grid.final[k]-target[k])
    const x=x0+(k%nx)*pitch,y=y0+Math.floor(k/nx)*pitch
    const cellWidth=Math.min(w/2,x+pitch/2)-Math.max(-w/2,x-pitch/2)
    const cellDepth=Math.min(d/2,y+pitch/2)-Math.max(-d/2,y-pitch/2)
    result.removedVolumeMm3+=(initial[k]-grid.final[k])*cellWidth*cellDepth
    if(target[k]<floor-tolerance)outOfReach=true
  }
  if(outOfReach)warnings.push('Gerekli derinlik takımın erişim boyunu aşıyor.')
  if(result.residualMaxMm>tolerance+eps)warnings.push('Kalan stok, seçilen artık malzeme toleransını aşıyor.')
  result.totalMinutes=result.cuttingMinutes+result.rapidMinutes
  result.complete=!warnings.length
  return result
}
