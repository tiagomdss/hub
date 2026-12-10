const listeners=new Set<()=>void>()
export function onSessionRevoked(callback:()=>void){listeners.add(callback);return ()=>listeners.delete(callback)}
export function sessionRevoked(){for(const listener of listeners)try{listener()}catch{/* Session deletion must not be prevented by a notification listener. */}}
