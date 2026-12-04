// Fixed low-cardinality event vocabulary. Never send a URL, score or identifier.
export const EVENTS=Object.freeze(["view_direct","view_reddit","view_search","view_shared","view_other","personal_build","sample_build","shared_build","card_export","trained_export","share_copy","prompt_copy","feedback_confirmed"]);
export const EVENT_LIMIT=10000;
export const VIEW_EVENTS=Object.freeze(EVENTS.filter(e=>e.startsWith('view_')));
export function viewEvent(referrer,shared=false){
  if(shared)return 'view_shared';
  if(!referrer)return 'view_direct';
  try{
    const h=new URL(referrer).hostname.toLowerCase();
    if(h==='reddit.com'||h.endsWith('.reddit.com')||h==='redd.it')return 'view_reddit';
    if(h==='google.com'||h.endsWith('.google.com')||/^(.+\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(h)||['bing.com','duckduckgo.com','search.yahoo.com','search.brave.com'].some(x=>h===x||h.endsWith('.'+x)))return 'view_search';
  }catch{}
  return 'view_other';
}
export function validEvent(body){return !!body&&typeof body==='object'&&!Array.isArray(body)&&Object.keys(body).length===1&&EVENTS.includes(body.event);}
