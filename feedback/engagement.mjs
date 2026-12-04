import {EVENT_LIMIT,validEvent} from '../src/engagement-events.mjs';
export async function recordEvent(db,body){
  if(!validEvent(body))return false;
  // A fixed day/event primary key bounds stored rows; the atomic cap bounds increments.
  // No event-level records, identifiers, raw referrers or IP addresses.
  await db.prepare("INSERT INTO engagement_daily(day,event,n) VALUES(strftime('%Y-%m-%d','now'),?,1) ON CONFLICT(day,event) DO UPDATE SET n=n+1 WHERE n < ?").bind(body.event,EVENT_LIMIT).run();
  return true;
}
