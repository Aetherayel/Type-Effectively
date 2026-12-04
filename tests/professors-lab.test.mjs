import test from 'node:test';
import assert from 'node:assert/strict';
import {filters,scope,toCsv,queryLab} from '../feedback/lab/analytics.mjs';
import {dashboard} from '../feedback/lab/view.mjs';
import worker from '../feedback/lab/worker.mjs';
const secret='a'.repeat(40);
const request=(path='/',password=null,method='GET')=>new Request('https://lab.test'+path,{method,headers:password?{Authorization:'Basic '+btoa('professor:'+password)}:{}});
test('all paths fail closed without secret or authorization, before touching D1',async()=>{
 const env={DB:{prepare(){throw Error('must not query');}}};
 for(const path of ['/','/export.csv','/other']){
  assert.equal((await worker.fetch(request(path),env)).status,503);
  assert.equal((await worker.fetch(request(path),{...env,LAB_PASSWORD:secret})).status,401);
  assert.equal((await worker.fetch(request(path,'wrong'),{...env,LAB_PASSWORD:secret})).status,401);
 }
 assert.equal((await worker.fetch(request('/',secret,'POST'),{...env,LAB_PASSWORD:secret})).status,405);
});
test('filters bound, pagination and ordering clamped',()=>{
 const f=filters(new URL("https://lab.test/?days=14&version=' OR 1=1&fit=low&comments=1&page=-5&sort=oops"));
 const s=scope(f);assert.equal(f.page,1);assert.equal(f.sort,'recent');assert.deepEqual(s.params,['-14 days',"' OR 1=1"]);assert.ok(!s.where.includes('OR 1=1'));assert.match(s.where,/fit <= 2/);
});
const card={title:'<script>alert(1)</script>',identity:'INTJ',tritype:'593',ocean:[1,1,0,0,0],types:['Ice','Steel'],role:['Wall'],base:[100,100,100,100,100,100],effective:[100,100,100,100,100,100],nature:'Calm',boost:'spd',drop:'atk',ability:'Sturdy',hiddenAbility:'Snow Warning',moves:[{name:'Protect',category:'STATUS'}],item:{name:'Leftovers',quip:'A snack'},createdVersion:'v3.0.0',renderVersion:'v3.0.0'};
const row={id:'1',submitted_at:'2026-12-04T00:00:00Z',fit:4,feedback:'=HYPERLINK("https://evil.test")',card_json:JSON.stringify(card)};
test('CSV escapes formula injection and includes card fields',()=>{const csv=toCsv([row]);assert.match(csv,/"base_HP"/);assert.ok(csv.includes("'=HYPERLINK"));assert.ok(csv.includes('593'));});
test('authenticated dashboard and CSV escape user content and prevent caching',async()=>{
 const DB={prepare(sql){return {sql,bind(){return this;},all:async()=>({results:[row]})};},batch:async stmts=>stmts.map((_,i)=>({results:i===0?[{n:1,rated:1,mean_fit:4,comments:1,positive:1,low:0}]:i===15?[{}]:i===16?[row]:[]}))};
 const env={DB,LAB_PASSWORD:secret};const response=await worker.fetch(request('/',secret),env);assert.equal(response.status,200);assert.match(response.headers.get('Cache-Control'),/no-store/);const html=await response.text();assert.match(html,/Professor’s Lab/);assert.match(html,/&lt;script&gt;/);assert.ok(!html.includes('<script>alert'));
 const csv=await worker.fetch(request('/export.csv',secret),env);assert.equal(csv.status,200);assert.match(csv.headers.get('Content-Type'),/text\/csv/);
});
