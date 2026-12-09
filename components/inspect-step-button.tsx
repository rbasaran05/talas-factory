'use client';
import {useState} from 'react';
import StepInspection from './step-inspection';
import WorkModal from './work-modal';
import {assetFile} from '../lib/crm-client';
type Asset=Parameters<typeof assetFile>[0];
export default function InspectStepButton({asset}:{asset?:Asset}){
 const [open,setOpen]=useState(false);
 if(!asset||!/[.](step|stp)$/i.test(asset.name))return null;
 return <><button type="button" className="button secondary" onClick={()=>setOpen(true)}>STEP incele</button>{open&&<WorkModal wide title={asset.name} onClose={()=>setOpen(false)}><StepInspection source={asset}/></WorkModal>}</>;
}
