'use client';
import {useState} from 'react';
import {WORKSPACE_LABELS,type WorkspaceModeName} from '../lib/workspace-labels';
export type Mode=WorkspaceModeName;
export default function WorkspaceMode({mode,onSaved}:{mode:Mode;onSaved:(m:Mode)=>void}){
 const [choice,setChoice]=useState(mode),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(){setBusy(true);setError('');try{const r=await fetch('/api/workspace/mode',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:choice,previous:mode})}),body=await r.json() as {mode:Mode;error?:string};if(!r.ok)throw Error(body.error);onSaved(body.mode);}catch(e){setError(String(e));}finally{setBusy(false);}}
 return <section className="panel simple-panel"><h2>Çalışma alanı</h2><p>Bu seçim tüm atölye için geçerlidir. Çalışma alanı değiştiğinde kayıtlarınız korunur.</p><label>Çalışma alanı türü <select value={choice} onChange={e=>setChoice(e.target.value as Mode)}><option value="professional">{WORKSPACE_LABELS.professional}</option><option value="simple">{WORKSPACE_LABELS.simple}</option></select></label><button className="button primary" disabled={busy||mode===choice} onClick={save}>Çalışma alanını kaydet</button>{error&&<p role="alert">{error}</p>}</section>;
}
