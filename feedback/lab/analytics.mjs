// All user-controlled filter values are bound SQL parameters, never interpolated.
export const PAGE_SIZE=25, EXPORT_LIMIT=5000;
export const STAT_NAMES=['HP','Attack','Defense','Sp. Atk','Sp. Def','Speed'];
export const VERSION="coalesce(json_extract(card_json,'$.renderVersion'),'Unknown')";
export function filters(url){
  const p=url.searchParams, allowed=(key,values,fallback)=>values.includes(p.get(key))?p.get(key):fallback;
  const version=(p.get('version')||'').slice(0,32);
  return {days:allowed('days',['7','14','30','90','all'],'all'),version,
    fit:allowed('fit',['all','1','2','3','4','5','low','unrated'],'all'),
    comments:p.get('comments')==='1',sort:allowed('sort',['recent','low','high'],'recent'),
    page:Math.max(1,Math.min(10000,parseInt(p.get('page'),10)||1))};
}
export function scope(f,{ignoreVersion=false}={}){
  const clauses=[],params=[];
  if(f.days!=='all'){clauses.push("submitted_at >= strftime('%Y-%m-%dT%H:%M:%fZ','now',?)");params.push('-'+f.days+' days');}
  if(f.version&&!ignoreVersion){clauses.push(VERSION+' = ?');params.push(f.version);}
  if(f.fit==='unrated')clauses.push('fit IS NULL');
  else if(f.fit==='low')clauses.push('fit <= 2');
  else if(f.fit!=='all'){clauses.push('fit = ?');params.push(Number(f.fit));}
  if(f.comments)clauses.push("length(trim(feedback)) > 0");
  return {where:clauses.length?' WHERE '+clauses.join(' AND '):'',params};
}
const order=f=>f.sort==='low'?'fit IS NULL, fit ASC, submitted_at DESC, id DESC':f.sort==='high'?'fit IS NULL, fit DESC, submitted_at DESC, id DESC':'submitted_at DESC, id DESC';
const prep=(db,sql,params)=>params.length?db.prepare(sql).bind(...params):db.prepare(sql);
const rows=result=>result.results||[];
export async function queryLab(db,f){
  const s=scope(f),v=scope(f,{ignoreVersion:true}),p=s.params,w=s.where;
  const group=(expr,from='submissions',limit=30)=>prep(db,'SELECT '+expr+' AS label,count(*) AS n,count(fit) AS rated,avg(fit) AS mean_fit FROM '+from+w+' GROUP BY 1 ORDER BY n DESC,label LIMIT '+limit,p);
  const statCols=STAT_NAMES.map((_,i)=>"avg(json_extract(card_json,'$.base["+i+"]')) AS avg"+i+",min(json_extract(card_json,'$.base["+i+"]')) AS min"+i+",max(json_extract(card_json,'$.base["+i+"]')) AS max"+i).join(',');
  const statements=[
    prep(db,"SELECT count(*) AS n,count(fit) AS rated,avg(fit) AS mean_fit,coalesce(sum(CASE WHEN length(trim(feedback))>0 THEN 1 ELSE 0 END),0) AS comments,coalesce(sum(CASE WHEN fit>=4 THEN 1 ELSE 0 END),0) AS positive,coalesce(sum(CASE WHEN fit<=2 THEN 1 ELSE 0 END),0) AS low FROM submissions"+w,p),
    prep(db,"SELECT substr(submitted_at,1,10) AS label,count(*) AS n,count(fit) AS rated,avg(fit) AS mean_fit FROM submissions"+w+" GROUP BY 1 ORDER BY label DESC LIMIT 90",p),
    group("coalesce(cast(fit AS text),'Unrated')"),
    prep(db,"SELECT "+VERSION+" AS label,count(*) AS n,count(fit) AS rated,avg(fit) AS mean_fit FROM submissions"+v.where+" GROUP BY 1 ORDER BY n DESC,label",v.params),
    group("json_extract(card_json,'$.title')"),group("json_extract(card_json,'$.identity')"),group("json_extract(card_json,'$.tritype')"),
    group("json_extract(card_json,'$.types[0]')"),group("j.value","submissions, json_each(card_json,'$.types') AS j"),
    group("json_extract(card_json,'$.role[0]')"),group("json_extract(card_json,'$.nature')"),group("json_extract(card_json,'$.ability')"),
    group("json_extract(card_json,'$.hiddenAbility')"),group("json_extract(card_json,'$.item.name')"),group("json_extract(j.value,'$.name')","submissions, json_each(card_json,'$.moves') AS j"),
    prep(db,'SELECT '+statCols+' FROM submissions'+w,p),
    prep(db,'SELECT id,submitted_at,fit,feedback,card_json FROM submissions'+w+' ORDER BY '+order(f)+' LIMIT ? OFFSET ?',[...p,PAGE_SIZE,(f.page-1)*PAGE_SIZE])
  ];
  const result=await db.batch(statements);
  if(result.some(r=>r.success===false))throw new Error('Query failed');
  const [summary,days,ratings,versions,archetypes,identities,tritypes,primaryTypes,types,roles,natures,abilities,hiddenAbilities,items,moves,stats,records]=result.map(rows);
  return {summary:summary[0],days:days.reverse(),ratings,versions,archetypes,identities,tritypes,primaryTypes,types,roles,natures,abilities,hiddenAbilities,items,moves,stats:stats[0],records};
}
export async function exportRows(db,f){
  const s=scope(f);
  const r=await prep(db,'SELECT id,submitted_at,fit,feedback,card_json FROM submissions'+s.where+' ORDER BY '+order(f)+' LIMIT ?',[...s.params,EXPORT_LIMIT+1]).all();
  if(r.success===false)throw new Error('Query failed');
  return rows(r);
}
const cell=value=>{
  let s=value==null?'':String(value);
  // Neutralize spreadsheet formulas even when preceded by whitespace/control chars.
  if(/^[\s\u0000-\u001f]*[=+@-]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
};
export function toCsv(records){
  const header=['id','submitted_at_utc','render_version','created_version','identity','tritype','ocean','archetype','types','role','nature','nature_boost','nature_drop','ability','hidden_ability','held_item','item_quip',...STAT_NAMES.map(s=>'base_'+s),...STAT_NAMES.map(s=>'effective_'+s),'moves','fit','feedback'];
  const lines=records.map(r=>{const c=JSON.parse(r.card_json);return [r.id,r.submitted_at,c.renderVersion,c.createdVersion,c.identity,c.tritype,c.ocean?.join('')??'',c.title,c.types.join('/'),c.role.join('/'),c.nature,c.boost,c.drop,c.ability,c.hiddenAbility,c.item.name,c.item.quip,...c.base,...c.effective,c.moves.map(m=>m.name+' ('+m.category+')').join('; '),r.fit,r.feedback];});
  return [header,...lines].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
