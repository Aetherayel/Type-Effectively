import test from 'node:test';
import assert from 'node:assert/strict';
import {generateCompleteBuild} from '../src/engine.mjs';
import {DEMOS,STAT_KEYS} from '../src/data.mjs';
import {projectCard,validSubmission} from '../src/result-submission.mjs';
import worker from '../feedback/worker.mjs';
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
  const env={DB:{prepare:()=>({bind:(...args)=>({run:async()=>{stored=args;return {meta:{changes:1}};}})})}};
  assert.equal((await worker.fetch(request(p,'https://other.test'),env)).status,403);
  assert.equal((await worker.fetch(request({...p,input:[1]}),env)).status,400);
  const r=await worker.fetch(request(p),env);assert.equal(r.status,201);assert.equal((await r.json()).accepted,true);
  assert.deepEqual(stored,[p.id,JSON.stringify(p.card),p.fit,p.feedback]);
});
