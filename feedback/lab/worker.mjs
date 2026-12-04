import {filters,queryLab,exportRows,toCsv,EXPORT_LIMIT} from './analytics.mjs';
import {queryEngagement} from './engagement.mjs';
import {dashboard} from './view.mjs';
const headers={'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"};
const reply=(body,status=200,extra={})=>new Response(body,{status,headers:{...headers,'Content-Type':'text/plain; charset=utf-8',...extra}});
export async function authenticated(request,secret){
 if(typeof secret!=='string'||secret.length<32)return false;
 const auth=request.headers.get('Authorization')||'';
 if(!auth.startsWith('Basic ')||auth.length>4096)return false;
 let decoded;try{decoded=atob(auth.slice(6));}catch{return false;}
 const colon=decoded.indexOf(':');if(colon<0||decoded.slice(0,colon)!=='professor')return false;
 const bytes=new TextEncoder(),digest=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',bytes.encode(s)));
 const [a,b]=await Promise.all([digest(decoded.slice(colon+1)),digest(secret)]);
 let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0;
}
export default {async fetch(request,env){
 // Every route fails closed before touching D1. The separate public collector has no read routes.
 if(typeof env.LAB_PASSWORD!=='string'||env.LAB_PASSWORD.length<32)return reply('Professor’s Lab is not configured. Set LAB_PASSWORD as a Worker secret (32+ random ASCII characters).',503);
 if(!await authenticated(request,env.LAB_PASSWORD))return reply('Authentication required.',401,{'WWW-Authenticate':'Basic realm="Professor Lab", charset="UTF-8"'});
 if(request.method!=='GET')return reply('Method not allowed.',405,{'Allow':'GET'});
 const u=new URL(request.url),f=filters(u);
 try{
 if(u.pathname==='/'){
  // Traffic is independent of feedback-specific filters; preserve Lab access if analytics is unavailable.
  const [data,engagement]=await Promise.all([queryLab(env.DB,f),queryEngagement(env.DB,f.days).catch(()=>null)]);
  return reply(dashboard(data,f,engagement),200,{'Content-Type':'text/html; charset=utf-8'});
 }
 if(u.pathname==='/export.csv'){
  const records=await exportRows(env.DB,f);
  if(records.length>EXPORT_LIMIT)return reply('Too many matching rows. Narrow your filters before exporting.',413);
  return reply(toCsv(records),200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="professors-lab.csv"'});
 }
 return reply('Not found.',404);
 }catch{return reply('Unable to load research data. Try again.',503);}
}};
