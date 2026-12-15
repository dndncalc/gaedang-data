// 개당얼마 미니앱용 데이터 만들기: 쿠팡 파트너스 API → deals.json (+ history.json 가격 기록)
import fs from 'node:fs';
import path from 'node:path';
import {cp} from './cp_api.mjs';
const B='/v2/providers/affiliate_open_api/apis/openapi/v1';
const SUB='gaedangapp';
const OUT = process.argv[2] || path.resolve('../gaedang/public/deals.json');
const HIST = path.join(path.dirname(OUT), 'history.json');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let prev={}; try{prev=JSON.parse(fs.readFileSync(OUT,'utf8'))}catch{}
let hist={}; try{hist=JSON.parse(fs.readFileSync(HIST,'utf8'))}catch{}

const UNIT_CATS=[
 {id:'water500',label:'500ml',name:'생수 500ml',icon:'💧',kw:['생수 500ml','무라벨 생수 500ml'],unit:'병',need:/(^|[^\d])500\s*ml/i},
 {id:'water2l',label:'2L',name:'생수 2L',icon:'🚰',kw:['생수 2L','무라벨 생수 2L'],unit:'병',need:/(^|[^\d.])2\s*l\b/i},
 {id:'tissue',label:'휴지',name:'휴지',icon:'🧻',kw:['3겹 롤화장지','두루마리 휴지 30롤'],unit:'롤'},
 {id:'wipes',label:'물티슈',name:'물티슈',icon:'🧴',kw:['물티슈 캡형 100매','아기물티슈 캡형'],unit:'팩'},
 {id:'capsule',label:'세제',name:'캡슐세제',icon:'🫧',kw:['캡슐세제','캡슐 세탁세제 대용량'],unit:'개'},
 {id:'soda',label:'음료',name:'탄산수',icon:'🥤',kw:['탄산수 500ml','플레인 탄산수'],unit:'병',need:/(500|350|355|300)\s*ml/i},
 {id:'kitchen',label:'키친타월',name:'키친타월',icon:'🍽️',kw:['키친타월','키친타올 대용량'],unit:'롤'},
 {id:'coffee',label:'커피',name:'커피믹스',icon:'☕',kw:['커피믹스','맥심 모카골드 커피믹스'],unit:'개'},
 {id:'egg',label:'계란',name:'계란',icon:'🥚',kw:['계란 30구','특란 60구'],unit:'구'},
 {id:'rice',label:'쌀',name:'쌀',icon:'🍚',kw:['쌀 10kg','백미 20kg'],unit:'kg'},
 {id:'cup',label:'종이컵',name:'종이컵',icon:'🥛',kw:['종이컵 1000개','종이컵 대용량'],unit:'개'},
 {id:'mask',label:'마스크',name:'KF94 마스크',icon:'😷',kw:['KF94 마스크 대형 100매','KF94 마스크 50매'],unit:'매'},
 {id:'battery',label:'건전지',name:'AA 건전지',icon:'🔋',kw:['AA 건전지 대용량','알카라인 건전지 AA'],unit:'개'},
 {id:'soymilk',label:'두유',name:'두유',icon:'🧃',kw:['두유 190ml','두유 24팩'],unit:'팩'},
 {id:'zipper',label:'지퍼백',name:'지퍼백',icon:'🛍️',kw:['지퍼백 대용량','위생백 지퍼백'],unit:'매'},
];
const BEST_CATS=[[1014,'생활용품'],[1012,'식품'],[1013,'주방용품'],[1010,'뷰티'],[1024,'건강식품'],[1016,'가전디지털'],[1011,'출산·유아'],[1029,'반려동물']];

export function parseCount(name, unit){
  const toks=name.split(',').map(s=>s.trim()).slice(1);
  if(!toks.length) return null;
  let per=null, packs=null, kg=null;
  for(const t of toks){
    let m;
    if((m=t.match(/^(\d+)\s*개입$/))) per=(per||1)*+m[1];
    else if((m=t.match(/^(\d+)\s*(구|롤|봉|병|캔|매입)$/))) per=(per||1)*+m[1];
    else if(unit==='매' && (m=t.match(/^(\d+)\s*매$/))) per=(per||1)*+m[1];
    else if((m=t.match(/^(\d+)\s*(개|팩|박스|묶음)$/))) packs=(packs||1)*+m[1];
    else if((m=t.match(/^(\d+(?:\.\d+)?)\s*kg$/i))) kg=+m[1];
  }
  if(unit==='kg'){ if(!kg) return null; return kg*(packs||1); }
  if(unit==='팩'){ return packs||per||null; }
  if(per) return per*(packs||1);
  return packs&&packs>=2?packs:null;
}
const now=new Date(); const stamp=now.toISOString().slice(0,13); // 시간 단위
const slim=p=>({id:p.productId,name:p.productName,price:p.productPrice,img:p.productImage,url:p.productUrl,rocket:!!p.isRocket,free:!!p.isFreeShipping,cat:p.categoryName||''});
const seenNow=new Set();
function record(it){
  const k=String(it.id); seenNow.add(k);
  const h=hist[k]||(hist[k]={p:[]});
  const last=h.p[h.p.length-1];
  if(!last||last[0]!==stamp) h.p.push([stamp,it.price]); else last[1]=it.price;
  if(h.p.length>120) h.p=h.p.slice(-120);
  h.s=now.toISOString();
}
function enrich(it){
  const h=hist[String(it.id)]; if(!h||!h.p.length) return it;
  const prices=h.p.map(x=>x[1]);
  const cutoff=Date.now()-30*864e5;
  const p30=h.p.filter(x=>Date.parse(x[0]+':00:00Z')>=cutoff).map(x=>x[1]);
  const min=Math.min(...prices), max=Math.max(...prices);
  const prevDiff=[...prices].reverse().find(v=>v!==it.price);
  const out={...it, rec:prices.length, first:prices[0], hi:max};
  if(prices.length>=2){
    if(it.price<=min && max>it.price) out.low=true;               // 기록 중 최저 + 내려간 적 있음
    if(p30.length>=2 && it.price<=Math.min(...p30)) out.low30=true;
    if(prevDiff && prevDiff>it.price) out.drop=Math.round((1-it.price/prevDiff)*100); // 직전보다 ↓%
    if(max>it.price) out.off=Math.round((1-it.price/max)*100);    // 기록 최고가 대비
    out.chart=prices.slice(-30);
  }
  return out;
}
async function call(q){ for(let i=0;i<3;i++){ try{ const r=await cp('GET',B+q); if(r.rCode==='0') return r.data; console.error('실패',q,r.rCode||r.status,(r.rMessage||r.text||'').slice(0,80)); }catch(e){console.error('오류',q,e.message)} await sleep(3000*(i+1)); } return null; }

const out={updatedAt:now.toISOString(), disclosure:'본 앱은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.', today:[], unit:[], best:[]};
const g=await call(`/products/goldbox?subId=${SUB}&imageSize=512x512`);
out.today = g? g.map(slim) : (prev.today||[]).map(({chart,low,low30,drop,off,rec,first,hi,...r})=>r);
await sleep(1200);
// 쿠팡 검색 API는 1시간 10번 제한(1회 위반 24시간 차단, 3회면 파트너스 전체 차단) → 한 번 돌 때 분류 2개(검색 4번)만 새로 받고 나머지는 이전 값 유지
const PER_RUN = +(process.env.SEARCH_CATS_PER_RUN || 2);
const slot = Math.floor(Date.now()/3600e3);
const pick = new Set(Array.from({length:PER_RUN},(_,i)=>UNIT_CATS[(slot*PER_RUN+i)%UNIT_CATS.length].id));
const strip = ({chart,low,low30,drop,off,rec,first,hi,unit,cname,...r})=>r;
const fresh = new Set();
for(const c of UNIT_CATS){
  const old=(prev.unit||[]).find(x=>x.id===c.id);
  if(!pick.has(c.id) && old && old.items?.length){ out.unit.push({id:c.id,label:c.label,name:c.name,icon:c.icon,unit:c.unit,items:old.items.map(strip)}); continue; }
  let list=null;
  for(const kw of c.kw){
    const d=await call(`/products/search?keyword=${encodeURIComponent(kw)}&limit=10&subId=${SUB}&imageSize=300x300`);
    const l=d?.productData||(Array.isArray(d)?d:null);
    if(l) list=(list||[]).concat(l);
    await sleep(1200);
  }
  const meta={id:c.id,label:c.label,name:c.name,icon:c.icon,unit:c.unit};
  if(!list){ if(old) out.unit.push({...meta,items:(old.items||[]).map(strip)}); continue; }
  let items=list.map(p=>{const n=parseCount(p.productName,c.unit); if(!n||n<=0) return null; if(c.need&&!c.need.test(p.productName)) return null; return {...slim(p),count:n,perUnit:Math.round(p.productPrice/n*10)/10};}).filter(Boolean);
  const seen=new Set(); items=items.filter(x=>{const k=x.id+'_'+x.price; if(seen.has(k))return false; seen.add(k); return true;});
  if(items.length>=3){ const s=[...items].map(x=>x.perUnit).sort((a,b)=>a-b); const med=s[Math.floor(s.length/2)]; items=items.filter(x=>x.perUnit>=med*0.45 && x.perUnit<=med*3); }
  items.sort((a,b)=>a.perUnit-b.perUnit);
  out.unit.push({...meta,items}); fresh.add(c.id);
}
for(const [cid,label] of BEST_CATS){
  const d=await call(`/products/bestcategories/${cid}?limit=20&subId=${SUB}&imageSize=300x300`);
  const old=(prev.best||[]).find(x=>x.id===cid);
  if(!d){ if(old) out.best.push(old); continue; }
  const prevRank=new Map((old?.items||[]).map((x,i)=>[x.id,i+1]));
  const items=d.map((p,i)=>{const it=slim(p); const pr=prevRank.get(it.id); it.rankUp = pr? pr-(i+1) : (old? 99 : 0); return it;});
  out.best.push({id:cid,label,items});
  await sleep(1200);
}
// 가격 기록 갱신 → 항목에 기록 정보 붙이기
for(const it of out.today) record(it);
for(const u of out.unit) if(fresh.has(u.id)) for(const it of u.items) record(it);
for(const b of out.best) for(const it of b.items) record(it);
out.today=out.today.map(enrich);
out.unit=out.unit.map(u=>({...u,items:u.items.map(enrich)}));
out.best=out.best.map(b=>({...b,items:b.items.map(enrich)}));
// 30일 넘게 안 보인 상품 기록 지우기
const cut=Date.now()-30*864e5; for(const k of Object.keys(hist)) if(!seenNow.has(k) && Date.parse(hist[k].s||0)<cut) delete hist[k];
fs.mkdirSync(path.dirname(OUT),{recursive:true});
fs.writeFileSync(OUT, JSON.stringify(out));
fs.writeFileSync(HIST, JSON.stringify(hist));
console.log('새로 받은 분류',[...fresh].join(','),'| 저장',OUT,'오늘',out.today.length,'단가',out.unit.map(u=>u.name+':'+u.items.length).join(' '),'기록 상품',Object.keys(hist).length);


