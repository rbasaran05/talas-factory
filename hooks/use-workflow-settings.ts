'use client';
import {useEffect,useState} from 'react';import {workflowSettings,type WorkflowSettings} from '../lib/workflow-settings';import type {CRMApi} from '../lib/crm-client';
export function useWorkflowSettings(api:CRMApi){const [gates,setGates]=useState<WorkflowSettings>(()=>workflowSettings());useEffect(()=>{let active=true;api.load().then(data=>{if(active)setGates(workflowSettings(data.preferences.value));}).catch(()=>{});return()=>{active=false;};},[api]);return gates;}
