import {EVENTS,viewEvent} from './engagement-events.mjs?v=engagement-1';
const ENDPOINT='https://type-effectively-feedback.zcheilcz.workers.dev/event';
const KEY='type-effectively:analytics-opt-out';
const seen=new Set();
let optedOut=false;
function browserOptOut(){return navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||window.doNotTrack==='1';}
function disabled(){
  if(optedOut||browserOptOut())return true;
  try{return localStorage.getItem(KEY)==='1';}catch{return false;}
}
export function trackEvent(event){
  // Count each milestone at most once per loaded page, not once per person.
  // Never send referrer, hash, build, user-agent or persistent identifier.
  if(location.hostname!=='aetherayel.github.io'||disabled()||!EVENTS.includes(event)||seen.has(event))return;
  seen.add(event);
  try{void fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event}),credentials:'omit',referrerPolicy:'no-referrer',keepalive:true}).catch(()=>{});}catch{}
}
export function initEngagement(){
  const checkbox=document.getElementById('analytics-opt-out');
  if(checkbox){
    checkbox.checked=disabled();
    checkbox.disabled=browserOptOut();
    checkbox.addEventListener('change',()=>{optedOut=checkbox.checked;try{localStorage.setItem(KEY,optedOut?'1':'0');}catch{}});
  }
  trackEvent(viewEvent(document.referrer,location.hash.startsWith('#build=')));
}
