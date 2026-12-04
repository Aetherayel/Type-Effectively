import test from 'node:test';
import assert from 'node:assert/strict';
import {validEvent,viewEvent,EVENT_LIMIT,EVENTS} from '../src/engagement-events.mjs';
import {recordEvent} from '../feedback/engagement.mjs';
import {queryEngagement} from '../feedback/lab/engagement.mjs';
import worker from '../feedback/worker.mjs';
test('only fixed aggregate events accepted; referrers reduced to coarse categories',()=>{
 for(const event of EVENTS)assert.equal(validEvent({event}),true);
 for(const b of [{event:'unknown'},{event:'view_direct',url:'private'},{event:'personal_build',scores:[1]},null,[]])assert.equal(validEvent(b),false);
 assert.equal(viewEvent('https://www.reddit.com/r/test/?private=1'),'view_reddit');
 assert.equal(viewEvent('https://www.reddit.com.evil.test/'),'view_other');
 assert.equal(viewEvent('https://google.co.uk/search?q=private'),'view_search');
 assert.equal(viewEvent(''),'view_direct');
 assert.equal(viewEvent('https://reddit.com/',true),'view_shared');
});
test('collector accepts only same-origin bounded events, atomic cap, no read route',async()=>{
 let args,sql,writes=0;const DB={prepare(s){sql=s;return {bind(...a){args=a;return {run:async()=>{writes++;return {success:true};}};}};}};
 const req=(body,origin='https://aetherayel.github.io',method='POST')=>new Request('https://test.invalid/event',{method,headers:{Origin:origin,'Content-Type':'application/json'},...(method==='POST'?{body:JSON.stringify(body)}:{})});
 assert.equal((await worker.fetch(req({event:'view_direct'},'https://evil.test'),{DB})).status,403);
 assert.equal((await worker.fetch(req({event:'view_direct',id:'private'}),{DB})).status,400);
 assert.equal((await worker.fetch(req({event:'x'.repeat(200)}),{DB})).status,413);
 assert.equal((await worker.fetch(req({},undefined,'GET'),{DB})).status,405);
 assert.equal((await worker.fetch(req({event:'personal_build'}),{DB})).status,202);
 assert.equal(writes,1);assert.deepEqual(args,['personal_build',EVENT_LIMIT]);assert.match(sql,/ON CONFLICT\(day,event\)/);assert.match(sql,/WHERE n < \?/);
});
test('traffic dates and totals independent of feedback filters',async()=>{
 const sql=[];const params=[];const db={prepare(s){sql.push(s);return {bind(...a){params.push(a);return this;}};},batch:async()=>[{results:[{event:'view_reddit',n:15,peak:10},{event:'view_direct',n:2,peak:2},{event:'personal_build',n:4,peak:3}]},{results:[{day:'2026-12-04',views:17,builds:4,feedback:0}]}]};
 const a=await queryEngagement(db,'7');assert.equal(a.views,17);assert.equal(a.counts.personal_build,4);assert.equal(a.counts.prompt_copy,0);assert.deepEqual(params,[['-6 days'],['-6 days']]);assert.ok(sql.every(s=>s.includes('engagement_daily')));
});
