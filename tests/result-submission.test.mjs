import test from 'node:test';
import assert from 'node:assert/strict';
import {generateCompleteBuild} from '../src/engine.mjs';
import {DEMOS,STAT_KEYS} from '../src/data.mjs';
import {projectCard,validSubmission} from '../src/result-submission.mjs';
import {createFeedbackWorker,DAILY_LIMIT} from '../feedback/worker.mjs';
import {verifyTurnstile} from '../feedback/turnstile.mjs';
const build=generateCompleteBuild({mbtiScores:DEMOS.architect.mbti,enneagramScores:DEMOS.architect.enneagram,bigFive:DEMOS.architect.bigfive});
const payload=()=>({id:'12345678-1234-4123-8123-123456789abc',card:projectCard({...build,createdVersion:'v3.0.0',renderVersion:'v3.0.0',rawScores:[12345],shareLink:'private'},STAT_KEYS),fit:4,feedback:'A good fit'});
test('projection is valid and contains only exported card fields',()=>{
  const p=payload();assert.ok(validSubmission(p));assert.deepEqual(p.card.base,STAT_KEYS.map(k=>build.baseStats[k]));assert.deepEqual(p.card.effective,STAT_KEYS.map(k=>build.effectiveStats[k]));
  assert.ok(!JSON.stringify(p).includes('private'));assert.ok(!JSON.stringify(p).includes('12345')||p.id.includes('12345'));
  assert.equal(validSubmission({...p,rawScores:[1]}),false);assert.equal(validSubmission({...p,card:{...p.card,rawScores:[1]}}),false);
  assert.equal(validSubmission({...p,feedback:'x'.repeat(1001)}),false);assert.equal(validSubmission({...p,fit:6}),false);
  assert.throws(()=>projectCard({...build,isSample:true},STAT_KEYS),/Synthetic/);
});
test('endpoint refuses invalid or cross-origin requests and writes only allowed payload',async()=>{
  const request=(p,origin='https://aetherayel.github.io')=>new Request('https://example.test/submit',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(p)});
  const p=payload();let stored;
  const worker=createFeedbackWorker(async token=>token==='verified');
  const env={TURNSTILE_SECRET:'mock-secret',DB:{prepare:()=>({bind:(...args)=>({run:async()=>{stored=args;return {meta:{changes:1}};}})})}};
  assert.equal((await worker.fetch(request(p,'https://other.test'),env)).status,403);
  assert.equal((await worker.fetch(request({...p,input:[1]}),env)).status,400);
  assert.equal((await worker.fetch(request(p),env)).status,403);
  assert.equal((await worker.fetch(request({...p,turnstileToken:'invalid'}),env)).status,403);
  assert.equal((await worker.fetch(request({...p,turnstileToken:'verified'}),{DB:env.DB})).status,503);
  assert.equal(stored,undefined);
  const r=await worker.fetch(request({...p,turnstileToken:'verified'}),env);assert.equal(r.status,201);assert.equal((await r.json()).accepted,true);
  assert.deepEqual(stored,[p.id,JSON.stringify(p.card),p.fit,p.feedback,DAILY_LIMIT]);
});

test('siteverify requires success, exact production hostname, exact action, and bounded token',async()=>{
  const result={success:true,hostname:'aetherayel.github.io',action:'submit_feedback'};
  const valid=async (url,options)=>{assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');assert.equal(options.body.get('response'),'token');assert.equal(options.body.get('secret'),'secret');assert.equal(options.body.has('remoteip'),false);return Response.json(result);};
  assert.equal(await verifyTurnstile('token','secret',valid),true);
  for(const bad of [{success:false},{hostname:'localhost'},{hostname:'127.0.0.1'},{action:'other'}]){
    assert.equal(await verifyTurnstile('token','secret',async()=>Response.json({...result,...bad})),false);
  }
  assert.equal(await verifyTurnstile('token','secret',async()=>{throw Error('offline')}),false);
  assert.equal(await verifyTurnstile('token','secret',async()=>new Response('bad',{status:500})),false);
  assert.equal(await verifyTurnstile('x'.repeat(2049),'secret',valid),false);
  assert.equal(await verifyTurnstile('token','',valid),false);
});
test('replayed verification is rejected; fresh verification can acknowledge an idempotent retry',async()=>{
  const p=payload();const redeemed=new Set();let stored=false,writes=0;
  const worker=createFeedbackWorker(async token=>{if(redeemed.has(token))return false;redeemed.add(token);return true;});
  const env={TURNSTILE_SECRET:'mock-secret',DB:{prepare:sql=>({bind:()=>({run:async()=>{writes++;if(stored)return {meta:{changes:0}};stored=true;return {meta:{changes:1}};},first:async()=>stored?{id:p.id}:null})})}};
  const send=token=>worker.fetch(new Request('https://example.test/submit',{method:'POST',headers:{Origin:'https://aetherayel.github.io','Content-Type':'application/json'},body:JSON.stringify({...p,turnstileToken:token})}),env);
  assert.equal((await send('first')).status,201);
  assert.equal((await send('first')).status,403);
  assert.equal((await send('fresh')).status,200);
  assert.equal(writes,2);
});
test('daily cap rejects new verified requests without accepting unrecorded cards',async()=>{
  assert.equal(DAILY_LIMIT,1000);
  const worker=createFeedbackWorker(async()=>true);
  const env={TURNSTILE_SECRET:'mock-secret',DB:{prepare:sql=>({bind:(...args)=>({run:async()=>{assert.equal(args.at(-1),1000);return {meta:{changes:0}};},first:async()=>null})})}};
  const r=await worker.fetch(new Request('https://example.test/submit',{method:'POST',headers:{Origin:'https://aetherayel.github.io','Content-Type':'application/json'},body:JSON.stringify({...payload(),turnstileToken:'new'})}),env);
  assert.equal(r.status,429);
});
