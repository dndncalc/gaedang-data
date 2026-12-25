// 한 번만: 옛 deals.json 묶음(snap\*.json)에서 옵션별 가격 기록을 되살리고, 지금 자료를 새 형식으로 바꾼다. 쿠팡은 부르지 않는다.
// node migrate.mjs <옛자료폴더> <나올폴더> [상품을 남길 일수]
import fs from 'node:fs'; import path from 'node:path';
import {UNIT_CATS,readItem,dropOutliers,optKey,checkedAt,record,enrich,strip,metric} from './units.mjs';
const [,,SNAP,OUT,DAYS='2']=process.argv;
const snaps=fs.readdirSync(SNAP).filter(f=>f.startsWith('20')).map(f=>JSON.parse(fs.readFileSync(path.join(SNAP,f),'utf8'))).sort((a,b)=>a.updatedAt<b.updatedAt?-1:1);
const cur=snaps.at(-1), nowMs=Date.parse(cur.updatedAt), hist={}, pool={}, best={};
for(const s of snaps){
  for(const it of [...s.today,...s.best.flatMap(b=>b.items)]) record(hist,it,s.updatedAt);
  for(const u of s.unit){
    const c=UNIT_CATS.find(x=>x.id===u.id); if(!c) continue;
    const group=dropOutliers(u.items.map(it=>{const r=readItem(c,it.name,it.price); return r&&optKey(it)?{...strip(it),...r,at:checkedAt(it)||s.updatedAt}:null;}).filter(Boolean));
    for(const it of group){
      record(hist,it,it.at);
      const k=optKey(it),m=(pool[c.id]??=new Map()),o=m.get(k); if(!o||o.at<=it.at) m.set(k,it);
      const v=metric(c,it); if(v&&(!best[c.id]||v<best[c.id].v)) best[c.id]={v,at:it.at,name:it.name};
    }
  }
}
const out={updatedAt:cur.updatedAt,disclosure:cur.disclosure,searchLog:[]};
const plus=it=>enrich(hist,it,nowMs);
out.today=cur.today.map(strip).map(x=>({...x,at:cur.updatedAt})).map(plus);
out.unit=UNIT_CATS.map(c=>{
  const list=[...(pool[c.id]?.values()||[])], at=list.map(x=>x.at).sort().at(-1);
  const items=dropOutliers(list.filter(x=>x.at===at||nowMs-Date.parse(x.at)<+DAYS*864e5||Date.parse(at)-Date.parse(x.at)<60e3)).sort((a,b)=>a.perUnit-b.perUnit).map(plus);
  return {id:c.id,label:c.label,name:c.name,icon:c.icon,unit:c.unit,...(c.base?{baseLabel:c.base.label}:{}),at,tried:at,best:best[c.id],items};
});
out.best=cur.best.map(b=>({...b,items:b.items.map(strip).map(x=>({...x,at:cur.updatedAt})).map(plus)}));
fs.mkdirSync(OUT,{recursive:true});
fs.writeFileSync(path.join(OUT,'deals.json'),JSON.stringify(out)); fs.writeFileSync(path.join(OUT,'history.json'),JSON.stringify(hist));
for(const u of out.unit) console.log(u.name,u.at?.slice(0,16),u.items.length+'개','최저',metric(UNIT_CATS.find(c=>c.id===u.id),u.items[0]||{}),'기록최저',u.best?.v,u.best?.name.slice(0,30));
console.log('기록 옵션',Object.keys(hist).length);
