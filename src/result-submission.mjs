// Explicit card-only projection. Never spread the build or serialize inputs/share links.
const STAT_KEYS=['hp','atk','def','spatk','spdef','spd'];
const TYPES='Fire Water Electric Grass Ice Fighting Poison Ground Flying Psychic Bug Rock Ghost Dragon Dark Steel Fairy'.split(' ');
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const str=(s,max)=>typeof s==='string'&&s.length>0&&s.length<=max;
export function projectCard(b,statKeys=STAT_KEYS){
  if(b.isSample===true)throw new Error('Synthetic samples cannot be submitted.');
  const stats=source=>statKeys.map(k=>source[k]);
  return {title:b.title,identity:b.identity,tritype:String(b.tritype),ocean:b.oceanBinary==null?null:[...b.oceanBinary],types:[...b.types],
    role:[b.role.primary.name,...(b.role.secondary?[b.role.secondary.name]:[])],
    base:stats(b.baseStats),effective:stats(b.effectiveStats),nature:b.nature,boost:b.natureBoost,drop:b.natureDrop,
    ability:b.ability.name,hiddenAbility:b.hiddenAbility,moves:b.moves.map(m=>({name:m.name,category:String(m.category||'').toUpperCase()})),
    item:{name:b.heldItem.name,quip:b.heldItem.quip},createdVersion:b.createdVersion??null,renderVersion:b.renderVersion??null};
}
const version=v=>v===null||(typeof v==='string'&&/^v\d+\.\d+\.\d+$/.test(v)&&v.length<=32);
const stats=a=>Array.isArray(a)&&a.length===6&&a.every(n=>Number.isFinite(n)&&n>=0&&n<=250);
const names=(a,min,max)=>Array.isArray(a)&&a.length>=min&&a.length<=max&&a.every(x=>str(x,80));
export function validSubmission(p){
  if(!exact(p,['id','card','fit','feedback'])||typeof p.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(p.id)||
    !(p.fit===null||Number.isInteger(p.fit)&&p.fit>=1&&p.fit<=5)||typeof p.feedback!=='string'||p.feedback.length>1000)return false;
  const c=p.card;
  return exact(c,['title','identity','tritype','ocean','types','role','base','effective','nature','boost','drop','ability','hiddenAbility','moves','item','createdVersion','renderVersion'])&&
    str(c.title,100)&&str(c.identity,20)&&/^[1-9]{3}$/.test(c.tritype)&&
    (c.ocean===null||Array.isArray(c.ocean)&&c.ocean.length===5&&c.ocean.every(n=>n===0||n===1))&&
    names(c.types,1,2)&&c.types.every(t=>TYPES.includes(t))&&new Set(c.types).size===c.types.length&&names(c.role,1,2)&&
    stats(c.base)&&c.base.every(n=>Number.isInteger(n)&&n>=20&&n<=180)&&c.base.reduce((a,b)=>a+b,0)===600&&stats(c.effective)&&
    str(c.nature,40)&&str(c.boost,20)&&str(c.drop,20)&&str(c.ability,80)&&str(c.hiddenAbility,80)&&
    Array.isArray(c.moves)&&c.moves.length===4&&c.moves.every(m=>exact(m,['name','category'])&&str(m.name,80)&&typeof m.category==='string'&&m.category.length<=80)&&
    exact(c.item,['name','quip'])&&str(c.item.name,80)&&str(c.item.quip,500)&&version(c.createdVersion)&&version(c.renderVersion);
}
