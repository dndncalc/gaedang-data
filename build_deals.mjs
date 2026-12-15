// 개당얼마 미니앱용 데이터 만들기: 쿠팡 파트너스 API → deals.json
import fs from 'node:fs';
import path from 'node:path';
import {cp} from './cp_api.mjs';
const B='/v2/providers/affiliate_open_api/apis/openapi/v1';
const SUB='gaedangapp';
const OUT = process.argv[2] || path.resolve('../gaedang/public/deals.json');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let prev={}; try{prev=JSON.parse(fs.readFileSync(OUT,'utf8'))}catch{}

const UNIT_CATS=[
 {id:'water500',label:'생수 500ml',emoji:'💧',kw:['생수 500ml','무라벨 생수 500ml'],unit:'병',need:/(^|[^\d])500\s*ml/i},
 {id:'water2l',label:'생수 2L',emoji:'🚰',kw:['생수 2L','무라벨 생수 2L'],unit:'병',need:/(^|[^\d.])2\s*l\b/i},
 {id:'soda',label:'탄산수',emoji:'🫧',kw:['탄산수 500ml','플레인 탄산수'],unit:'병',need:/(500|350|355|300)\s*ml/i},
 {id:'tissue',label:'휴지',emoji:'🧻',kw:['3겹 롤화장지','두루마리 휴지 30롤'],unit:'롤'},
 {id:'wipes',label:'물티슈',emoji:'🧴',kw:['물티슈 캡형 100매','아기물티슈 캡형'],unit:'팩'},
 {id:'kitchen',label:'키친타월',emoji:'🍽️',kw:['키친타월','키친타올 대용량'],unit:'롤'},
 {id:'capsule',label:'캡슐세제',emoji:'🫧',kw:['캡슐세제','캡슐 세탁세제 대용량'],unit:'개'},
 {id:'ramen',label:'라면',emoji:'🍜',kw:['신라면 멀티팩','진라면 40개'],unit:'봉'},
 {id:'coffee',label:'커피믹스',emoji:'☕',kw:['커피믹스','맥심 모카골드 커피믹스'],unit:'개'},
 {id:'egg',label:'계란',emoji:'🥚',kw:['계란 30구','특란 60구'],unit:'구'},
 {id:'rice',label:'쌀',emoji:'🍚',kw:['쌀 10kg','백미 20kg'],unit:'kg'},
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
    else if((m=t.match(/^(\d+)\s*(개|팩|박스|묶음)$/))) packs=(packs||1)*+m[1];
    else if((m=t.match(/^(\d+(?:\.\d+)?)\s*kg$/i))) kg=+m[1];
  }
  if(unit==='kg'){ if(!kg) return null; return kg*(packs||1); }
  if(unit==='팩'){ return packs||per||null; }
  if(per) return per*(packs||1);
  return packs&&packs>=2?packs:null;
}
const slim=p=>({id:p.productId,name:p.productName,price:p.productPrice,img:p.productImage,url:p.productUrl,rocket:!!p.isRocket,free:!!p.isFreeShipping,cat:p.categoryName||''});

async function call(q){ for(let i=0;i<3;i++){ try{ const r=await cp('GET',B+q); if(r.rCode==='0') return r.data; console.error('실패',q,r.rCode||r.status,(r.rMessage||r.text||'').slice(0,80)); }catch(e){console.error('오류',q,e.message)} await sleep(3000*(i+1)); } return null; }

const out={updatedAt:new Date().toISOString(), disclosure:'이 미니앱은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.', today:[], unit:[], best:[]};
// 1) 오늘의 특가(골드박스)
const g=await call(`/products/goldbox?subId=${SUB}&imageSize=512x512`);
out.today = g? g.map(slim) : (prev.today||[]);
await sleep(1200);
// 2) 개당 가격 비교
for(const c of UNIT_CATS){
  let list=null;
  for(const kw of c.kw){
    const d=await call(`/products/search?keyword=${encodeURIComponent(kw)}&limit=10&subId=${SUB}&imageSize=300x300`);
    const l=d?.productData||(Array.isArray(d)?d:null);
    if(l) list=(list||[]).concat(l);
    await sleep(1200);
  }
  if(!list){ const old=(prev.unit||[]).find(x=>x.id===c.id); if(old) out.unit.push(old); continue; }
  let items=list.map(p=>{const n=parseCount(p.productName,c.unit); if(!n||n<=0) return null; if(c.need&&!c.need.test(p.productName)) return null; return {...slim(p),count:n,perUnit:Math.round(p.productPrice/n*10)/10};}).filter(Boolean);
  const seen=new Set(); items=items.filter(x=>{const k=x.id+'_'+x.price; if(seen.has(k))return false; seen.add(k); return true;});
  if(items.length>=3){ const s=[...items].map(x=>x.perUnit).sort((a,b)=>a-b); const med=s[Math.floor(s.length/2)]; items=items.filter(x=>x.perUnit>=med*0.3 && x.perUnit<=med*3); }
  items.sort((a,b)=>a.perUnit-b.perUnit);
  out.unit.push({id:c.id,label:c.label,emoji:c.emoji,unit:c.unit,items});
  await sleep(1200);
}
// 3) 많이 팔린(카테고리 베스트)
for(const [cid,label] of BEST_CATS){
  const d=await call(`/products/bestcategories/${cid}?limit=20&subId=${SUB}&imageSize=300x300`);
  if(!d){ const old=(prev.best||[]).find(x=>x.id===cid); if(old) out.best.push(old); continue; }
  out.best.push({id:cid,label,items:d.map(slim)});
  await sleep(1200);
}
fs.mkdirSync(path.dirname(OUT),{recursive:true});
fs.writeFileSync(OUT, JSON.stringify(out));
console.log('저장',OUT,'오늘',out.today.length,'단가',out.unit.map(u=>u.label+':'+u.items.length).join(' '),'베스트',out.best.map(b=>b.label+':'+b.items.length).join(' '));

