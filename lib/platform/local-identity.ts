export function localIdentity(value:string|undefined){const userId=value?.trim();if(!userId)throw Error('TALAS_OWNER_ID gerekli.');return {userId,displayName:'TALAŞ',email:'',fullName:null};}
