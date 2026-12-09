'use client';
import {useEffect,useRef,useState} from 'react';
import type {simulateCam} from '../lib/cam-engine';

export type SimulationView=Pick<ReturnType<typeof simulateCam>,'complete'|'warnings'|'cuttingMinutes'|'rapidMinutes'|'totalMinutes'|'removedVolumeMm3'|'residualMaxMm'|'grid'|'moves'>;
const number=(n:number)=>n.toLocaleString('tr-TR',{maximumFractionDigits:2});

export default function CamMap({result,heights,progress,onSeek}:{result:SimulationView;heights:Float32Array;progress:number;onSeek:(fraction:number)=>void}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const [mode,setMode]=useState('residual'),[paths,setPaths]=useState(false),[cell,setCell]=useState<number|null>(null),[playing,setPlaying]=useState(false);
  const {grid}=result;
  useEffect(()=>{
    if(!playing)return;
    if(progress>=1){setPlaying(false);return;}
    const timer=setTimeout(()=>onSeek(Math.min(1,progress+.025)),120);
    return ()=>clearTimeout(timer);
  },[playing,progress,onSeek]);
  useEffect(()=>{
    const c=canvas.current,ctx=c?.getContext('2d');if(!c||!ctx)return;
    const {nx,ny,pitch,x0,y0,target}=grid;
    let max=0;for(const h of grid.initial)if(Number.isFinite(h))max=Math.max(max,h);
    const raster=document.createElement('canvas');raster.width=nx;raster.height=ny;
    const rc=raster.getContext('2d');if(!rc)return;const img=rc.createImageData(nx,ny);
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const k=j*nx+i,idx=((ny-1-j)*nx+i)*4,h=heights[k];
      let rgb=[21,35,45];
      if(Number.isFinite(h)){
        const f=Math.max(0,Math.min(1,(mode==='residual'?h-target[k]:mode==='target'?target[k]:h)/(max||1)));
        rgb=mode==='residual'?[48+193*f,156-62*f,149-105*f]:[35+100*f,92+125*f,123+112*f];
      }
      img.data.set([...rgb,255],idx);
    }
    rc.putImageData(img,0,0);ctx.imageSmoothingEnabled=false;ctx.drawImage(raster,0,0,c.width,c.height);
    if(paths){
      const x=(v:number)=>((v-x0)/pitch+.5)/nx*c.width,y=(v:number)=>c.height-((v-y0)/pitch+.5)/ny*c.height;
      ctx.lineWidth=.8;
      for(const kind of ['rough','finish'] as const){
        ctx.strokeStyle=kind==='rough'?'#fff2c2ab':'#471fb8aa';ctx.beginPath();
        for(const m of result.moves)if(m.kind===kind){ctx.moveTo(x(m.from[0]),y(m.from[1]));ctx.lineTo(x(m.to[0]),y(m.to[1]));}
        ctx.stroke();
      }
    }
  },[grid,result.moves,heights,mode,paths]);
  return <div className="cam-map"><div className="cam-map-toolbar"><label>Üst görünüş<select value={mode} onChange={e=>setMode(e.target.value)}><option value="residual">Hedef üzerinde kalan stok</option><option value="stock">İşlenmiş stok yüksekliği</option><option value="target">STEP hedef yüzeyi</option></select></label><label><input type="checkbox" checked={paths} onChange={e=>setPaths(e.target.checked)}/> Kaba ve finiş yollarını göster</label></div>
    <canvas ref={canvas} width={Math.max(32,Math.round(640*grid.nx/Math.max(grid.nx,grid.ny)))} height={Math.max(32,Math.round(640*grid.ny/Math.max(grid.nx,grid.ny)))} aria-label="Seçilen bağlama yönünden CAM yüzey haritası" onClick={e=>{const r=e.currentTarget.getBoundingClientRect();const i=Math.min(grid.nx-1,Math.floor((e.clientX-r.left)/r.width*grid.nx)),j=grid.ny-1-Math.min(grid.ny-1,Math.floor((e.clientY-r.top)/r.height*grid.ny));setCell(j*grid.nx+i);}}/>
    <small>{mode==='residual'?'Yeşil: hedefe yakın · Turuncu: kalan stok':'Koyu: alçak · Açık: yüksek'}{paths?' · Açık sarı: kaba · Mor: finiş':''} · Izgara {number(grid.pitch)} mm</small>
    {cell!==null&&Number.isFinite(heights[cell])&&<p>Seçili noktada stok {number(heights[cell])} mm · Hedef {number(grid.target[cell])} mm · Fark {number(heights[cell]-grid.target[cell])} mm</p>}
    <div className="cam-transport"><button className="button secondary" type="button" onClick={()=>{if(playing){setPlaying(false);return;}if(progress>=1)onSeek(0);setPlaying(true);}}>{playing?'Duraklat':'Oynat'}</button><label>Simülasyon %{Math.round(progress*100)}<input type="range" min="0" max="100" step=".5" value={progress*100} onChange={e=>{setPlaying(false);onSeek(Number(e.target.value)/100);}}/></label></div>
  </div>;
}
