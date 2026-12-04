import {validSubmission} from '../src/result-submission.mjs';
const ORIGIN='https://aetherayel.github.io';
const LIMIT=8192;
const cors={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin','Cache-Control':'no-store','Content-Type':'application/json'};
const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers:cors});
export default {async fetch(request,env){
  if(new URL(request.url).pathname!=='/submit')return reply(404,{error:'Not found'});
  if(request.headers.get('Origin')!==ORIGIN)return reply(403,{error:'Origin not allowed'});
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(request.method!=='POST')return reply(405,{error:'Method not allowed'});
  if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return reply(415,{error:'JSON required'});
  try{
    if(Number(request.headers.get('Content-Length'))>LIMIT)return reply(413,{error:'Too large'});
    const reader=request.body?.getReader();if(!reader)return reply(400,{error:'Missing body'});
    let length=0;const decoder=new TextDecoder();let raw='';
    for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>LIMIT){await reader.cancel();return reply(413,{error:'Too large'});}raw+=decoder.decode(value,{stream:true});}
    raw+=decoder.decode();
    let p;try{p=JSON.parse(raw);}catch{return reply(400,{error:'Invalid JSON'});}
    if(!validSubmission(p))return reply(400,{error:'Invalid card or feedback'});
    // Idempotent retry; bounded daily write volume; no IP, user-agent or cookies persisted.
    const insert=await env.DB.prepare("INSERT OR IGNORE INTO submissions(id,card_json,fit,feedback) SELECT ?,?,?,? WHERE (SELECT count(*) FROM submissions WHERE submitted_at >= strftime('%Y-%m-%d','now')) < 100").bind(p.id,JSON.stringify(p.card),p.fit,p.feedback).run();
    if(insert.meta.changes===1)return reply(201,{accepted:true});
    const existing=await env.DB.prepare('SELECT id FROM submissions WHERE id=?').bind(p.id).first();
    return existing?reply(200,{accepted:true}):reply(429,{error:'Daily submission limit reached'});
  }catch{return reply(503,{error:'Temporarily unavailable'});}
}};
