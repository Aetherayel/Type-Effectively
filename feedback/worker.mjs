import {validSubmission} from '../src/result-submission.mjs';
import {verifyTurnstile,validToken} from './turnstile.mjs';
import {recordEvent} from './engagement.mjs';
const ORIGIN='https://aetherayel.github.io';
const LIMIT=12288;
export const DAILY_LIMIT=1000;
const cors={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin','Cache-Control':'no-store','Content-Type':'application/json'};
const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers:cors});
export function createFeedbackWorker(verify=verifyTurnstile){return {async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path!=='/submit'&&path!=='/event')return reply(404,{error:'Not found'});
  const limit=path==='/event'?128:LIMIT;
  if(request.headers.get('Origin')!==ORIGIN)return reply(403,{error:'Origin not allowed'});
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(request.method!=='POST')return reply(405,{error:'Method not allowed'});
  if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return reply(415,{error:'JSON required'});
  try{
    if(Number(request.headers.get('Content-Length'))>limit)return reply(413,{error:'Too large'});
    const reader=request.body?.getReader();if(!reader)return reply(400,{error:'Missing body'});
    let length=0;const decoder=new TextDecoder();let raw='';
    for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>limit){await reader.cancel();return reply(413,{error:'Too large'});}raw+=decoder.decode(value,{stream:true});}
    raw+=decoder.decode();
    let p;try{p=JSON.parse(raw);}catch{return reply(400,{error:'Invalid JSON'});}
    if(path==='/event')return await recordEvent(env.DB,p)?reply(202,{accepted:true}):reply(400,{error:'Invalid event'});
    if(!p||typeof p!=='object'||Array.isArray(p))return reply(400,{error:'Invalid card or feedback'});
    const {turnstileToken,...submission}=p;
    if(!validSubmission(submission))return reply(400,{error:'Invalid card or feedback'});
    if(!validToken(turnstileToken))return reply(403,{error:'Verification required. Refresh the page and try again.'});
    if(typeof env.TURNSTILE_SECRET!=='string'||!env.TURNSTILE_SECRET)return reply(503,{error:'Verification unavailable. Try again later.'});
    if(!await verify(turnstileToken,env.TURNSTILE_SECRET))return reply(403,{error:'Verification failed or expired. Try again.'});
    p=submission;
    // Idempotent retry; bounded daily write volume; no IP, user-agent or cookies persisted.
    const insert=await env.DB.prepare("INSERT OR IGNORE INTO submissions(id,card_json,fit,feedback) SELECT ?,?,?,? WHERE (SELECT count(*) FROM submissions WHERE submitted_at >= strftime('%Y-%m-%d','now')) < ?").bind(p.id,JSON.stringify(p.card),p.fit,p.feedback,DAILY_LIMIT).run();
    if(insert.meta.changes===1)return reply(201,{accepted:true});
    const existing=await env.DB.prepare('SELECT id FROM submissions WHERE id=?').bind(p.id).first();
    return existing?reply(200,{accepted:true}):reply(429,{error:'Daily submission limit reached. Try again tomorrow (UTC).'});
  }catch{return reply(503,{error:'Temporarily unavailable'});}
}};}
export default createFeedbackWorker();
