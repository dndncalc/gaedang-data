// 개당얼마 데이터 만들기: 쿠팡 파트너스 API → deals.json (+ history.json 옵션별 가격 기록)
// 2026-12-25 고침: 가격 기록을 옵션별로 분리, 가장 오래된 분류부터 갱신, 검색 한도 보호, 용량 맞춘 비교값 추가
import fs from 'node:fs';
import path from 'node:path';
import {cp as realCp} from './cp_api.mjs';
import {UNIT_CATS,readItem,dropOutliers,optKey,record,enrich,strip,pickCats,metric} from './units.mjs';
const B='/v2/providers/affiliate_open_api/apis/openapi/v1';
const SUB='gaedangapp';
const OUT=process.argv[2]||'deals.json';
const HIST=path.join(path.dirname(OUT),'history.json');
// 시험용: MOCK_FILE을 주면 쿠팡을 부르지 않는다
const cp=process.env.MOCK_FILE?(await import(process.env.MOCK_FILE)).cp:realCp;
const WAIT=process.env.MOCK_FILE?0:1200;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const read=f=>{ if(!fs.existsSync(f)) return {}; return JSON.parse(fs.readFileSync(f,'utf8')); }; // 깨진 파일이면 멈춘다(덮어쓰지 않음)
const prev=read(OUT);
let hist=read(HIST);
if(Object.keys(hist).some(k=>!k.includes('_'))) hist=Object.fromEntries(Object.entries(hist).filter(([k])=>k.includes('_'))); // 옵션이 섞인 옛 기록은 버린다
const BEST_CATS=[[1014,'생활용품'],[1012,'식품'],[1013,'주방용품'],[1010,'뷰티'],[1024,'건강식품'],[1016,'가전디지털'],[1011,'출산·유아'],[1029,'반려동물']];
const KEEP_MS=48*3600e3; // 이번 검색에 안 나온 상품도 48시간까지는 확인 시각과 함께 남긴다
const now=new Date(), iso=now.toISOString();
const slim=p=>({id:p.productId,name:p.productName,price:p.productPrice,img:p.productImage,url:p.productUrl,rocket:!!p.isRocket,free:!!p.isFreeShipping,cat:p.categoryName||'',at:iso});

async function call(q,tries=3){
  for(let i=0;i<tries;i++){
    try{ const r=await cp('GET',B+q); if(r.rCode==='0') return r.data; console.error('실패',q.slice(0,80),r.rCode||r.status,(r.rMessage||r.text||'').slice(0,80)); }
    catch(e){ console.error('오류',q.slice(0,80),e.message); }
    if(i<tries-1) await sleep(3000*(i+1));
  }
  return null;
}

const out={updatedAt:iso,disclosure:'본 앱은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.',searchLog:(prev.searchLog||[]).filter(t=>now-Date.parse(t)<24*3600e3),today:[],unit:[],best:[]};
const fresh=[]; // 이번에 실제로 확인한 상품만 기록한다

const g=await call(`/products/goldbox?subId=${SUB}&imageSize=512x512`);
out.today=g?g.map(slim):(prev.today||[]).map(strip);
if(g) fresh.push(...out.today);
await sleep(WAIT);

const pick=new Set(pickCats(prev.unit,out.searchLog,now.getTime(),{maxCats:+(process.env.SEARCH_CATS_PER_RUN||4)}));
const got=[];
for(const c of UNIT_CATS){
  const old=(prev.unit||[]).find(x=>x.id===c.id);
  const unit={id:c.id,label:c.label,name:c.name,icon:c.icon,unit:c.unit,...(c.base?{baseLabel:c.base.label}:{}),at:old?.at,tried:old?.tried,best:old?.best};
  let list=null;
  if(pick.has(c.id)){
    unit.tried=iso;
    for(const kw of c.kw){
      out.searchLog.push(new Date().toISOString()); // 부르기 전에 센다. 검색은 다시 시도하지 않는다(한도 보호)
      const d=await call(`/products/search?keyword=${encodeURIComponent(kw)}&limit=10&subId=${SUB}&imageSize=300x300`,1);
      const l=d?.productData||(Array.isArray(d)?d:null);
      if(l) list=(list||[]).concat(l);
      await sleep(WAIT);
    }
  }
  const newer=(list||[]).map(slim).filter(x=>optKey(x));
  const newKeys=new Set(newer.map(optKey));
  const kept=(old?.items||[]).map(strip).filter(x=>!newKeys.has(optKey(x))&&(!list||now-Date.parse(x.at||0)<KEEP_MS));
  const seen=new Set();
  let items=[...newer,...kept].filter(x=>{const k=optKey(x); if(!k||seen.has(k)) return false; seen.add(k); return true;})
    .map(x=>{const r=readItem(c,x.name,x.price); if(!r) return null; const {count,perUnit,size,base,...rest}=x; return {...rest,...r};}).filter(Boolean);
  items=dropOutliers(items).sort((a,b)=>a.perUnit-b.perUnit);
  unit.items=items;
  if(list) console.log('받음',c.id,list.length,'씀',items.filter(x=>newKeys.has(optKey(x))).length,'| 거름:',newer.filter(x=>!items.some(y=>optKey(y)===optKey(x))).map(x=>x.name.slice(0,50)).join(' / ')||'없음');
  if(list){
    unit.at=iso; got.push(c.id);
    const f=items.filter(x=>newKeys.has(optKey(x))); fresh.push(...f);
    for(const x of f){ const v=metric(c,x); if(v&&(!unit.best||v<unit.best.v)) unit.best={v,at:iso,name:x.name}; } // 지금까지 본 가장 싼 값
  }
  out.unit.push(unit);
}
for(const [cid,label] of BEST_CATS){
  const d=await call(`/products/bestcategories/${cid}?limit=20&subId=${SUB}&imageSize=300x300`);
  const old=(prev.best||[]).find(x=>x.id===cid);
  if(!d){ if(old) out.best.push({...old,items:old.items.map(strip)}); continue; }
  const prevRank=new Map((old?.items||[]).map((x,i)=>[x.id,i+1]));
  const items=d.map((p,i)=>{const it=slim(p),pr=prevRank.get(it.id); it.rankUp=pr?pr-(i+1):(old?99:0); return it;});
  out.best.push({id:cid,label,items}); fresh.push(...items);
  await sleep(WAIT);
}
if(!g&&!got.length&&!fresh.length){ console.error('새로 받은 자료가 없음. 이전 상품을 그대로 두고 검색 기록만 남김'); out.updatedAt=prev.updatedAt||iso; }
for(const it of fresh) record(hist,it,iso);
const plus=it=>enrich(hist,it,now.getTime());
out.today=out.today.map(plus);
out.unit=out.unit.map(u=>({...u,items:u.items.map(plus)}));
out.best=out.best.map(b=>({...b,items:b.items.map(plus)}));
for(const k of Object.keys(hist)) if(now-Date.parse(hist[k].s||0)>30*864e5) delete hist[k];
if(path.dirname(OUT)) fs.mkdirSync(path.dirname(OUT),{recursive:true});
for(const [f,v] of [[OUT,out],[HIST,hist]]){ fs.writeFileSync(f+'.tmp',JSON.stringify(v)); fs.renameSync(f+'.tmp',f); }
console.log('새로 받은 분류',got.join(',')||'없음','| 특가',out.today.length,'| 단가',out.unit.map(u=>u.name+':'+u.items.length).join(' '),'| 기록 옵션',Object.keys(hist).length,'| 1시간 검색',out.searchLog.filter(t=>now-Date.parse(t)<36e5).length);
