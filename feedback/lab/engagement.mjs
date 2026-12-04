import {EVENTS,VIEW_EVENTS,EVENT_LIMIT} from '../../src/engagement-events.mjs';
export async function queryEngagement(db,days){
  const range=days==='all'?'':" WHERE day >= date('now',?)";
  const args=days==='all'?[]:['-'+(Number(days)-1)+' days'];
  const stmt=sql=>args.length?db.prepare(sql).bind(...args):db.prepare(sql);
  const [totals,timeline]=await db.batch([
    stmt("SELECT event,sum(n) AS n,max(n) AS peak FROM engagement_daily"+range+" GROUP BY event"),
    stmt("SELECT day,sum(CASE WHEN event LIKE 'view_%' THEN n ELSE 0 END) AS views,sum(CASE WHEN event='personal_build' THEN n ELSE 0 END) AS builds,sum(CASE WHEN event='feedback_confirmed' THEN n ELSE 0 END) AS feedback FROM engagement_daily"+range+" GROUP BY day ORDER BY day DESC LIMIT 30")
  ]);
  if(totals.success===false||timeline.success===false)throw Error('Analytics unavailable');
  const counts=Object.fromEntries(EVENTS.map(e=>[e,0]));
  let capped=false;
  for(const row of totals.results||[]){if(EVENTS.includes(row.event)){counts[row.event]=Number(row.n);if(Number(row.peak)>=EVENT_LIMIT)capped=true;}}
  return {counts,views:VIEW_EVENTS.reduce((n,e)=>n+counts[e],0),capped,timeline:(timeline.results||[]).slice().reverse()};
}
