/** Stable IDs are kept in storage; only the customer-facing names change. */
export const WORKSPACE_LABELS={simple:'Atölye',professional:'Kurumsal'} as const;
export type WorkspaceModeName=keyof typeof WORKSPACE_LABELS;
export function workspaceModeActivityLabel(mode:WorkspaceModeName){return WORKSPACE_LABELS[mode]+' çalışma alanı seçildi';}
export function publicWorkspaceActivityLabel(action:string,label:string){
 if(action!=='settings.mode')return label;
 if(label==='Basit kurgu seçildi')return workspaceModeActivityLabel('simple');
 if(label==='Profesyonel çalışma alanı seçildi'||label==='Profesyonel kurgu seçildi')return workspaceModeActivityLabel('professional');
 return label;
}
