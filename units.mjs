// 개당얼마 공통 계산: 분류, 묶음 수 읽기, 용량 맞춘 비교값, 옵션별 가격 기록
// 데이터 도구(build_deals.mjs)와 웹(build_web.mjs)이 같은 파일을 쓴다.

// base: 묶음 하나하나의 크기가 달라서 1개값만으로는 불공평한 분류에 쓰는 기준
export const UNIT_CATS=[
 {id:'water500',label:'500ml',name:'생수 500ml',icon:'💧',kw:['생수 500ml','무라벨 생수 500ml'],unit:'병',need:/(^|[^\d])500\s*ml/i},
 {id:'water2l',label:'2L',name:'생수 2L',icon:'🚰',kw:['생수 2L','무라벨 생수 2L'],unit:'병',need:/(^|[^\d.])2\s*l(?![a-z])/i},
 {id:'tissue',label:'휴지',name:'휴지',icon:'🧻',kw:['3겹 롤화장지','두루마리 휴지 30롤'],unit:'롤',deny:/점보|업소용/,base:{of:'m',per:10,label:'10m당',max:60}},
 {id:'wipes',label:'물티슈',name:'물티슈',icon:'🧴',kw:['물티슈 캡형 100매','아기물티슈 캡형'],unit:'팩',base:{of:'매',per:10,label:'10장당',max:200}},
 {id:'capsule',label:'세제',name:'캡슐세제',icon:'🫧',kw:['캡슐세제','캡슐 세탁세제 대용량'],unit:'개'},
 {id:'soda',label:'음료',name:'탄산수',icon:'🥤',kw:['탄산수 500ml','플레인 탄산수'],unit:'병',need:/(500|350|355|300)\s*ml/i,base:{of:'ml',per:100,label:'100ml당',max:1500}},
 {id:'kitchen',label:'키친타월',name:'키친타월',icon:'🍽️',kw:['키친타월','키친타올 대용량'],unit:'개',base:{of:'매',per:10,label:'10장당',max:400}},
 {id:'coffee',label:'커피',name:'커피믹스',icon:'☕',kw:['커피믹스','맥심 모카골드 커피믹스'],unit:'개',deny:/자판기/,maxG:30},
 {id:'egg',label:'계란',name:'계란',icon:'🥚',kw:['계란 30구','특란 60구'],unit:'구'},
 {id:'rice',label:'쌀',name:'쌀',icon:'🍚',kw:['쌀 10kg','백미 20kg'],unit:'kg',deny:/싸래기|싸라기|떡죽|등외/},
 {id:'cup',label:'종이컵',name:'종이컵',icon:'🥛',kw:['종이컵 1000개','종이컵 대용량'],unit:'개',maxMl:200},
 {id:'mask',label:'마스크',name:'KF94 마스크',icon:'😷',kw:['KF94 마스크 대형 100매','KF94 마스크 50매'],unit:'매'},
 {id:'battery',label:'건전지',name:'AA 건전지',icon:'🔋',kw:['AA 건전지 대용량','알카라인 건전지 AA'],unit:'개',deny:/AAA/i},
 {id:'soymilk',label:'두유',name:'두유',icon:'🧃',kw:['두유 190ml','두유 24팩'],unit:'팩',base:{of:'ml',per:100,label:'100ml당',max:1000}},
 {id:'zipper',label:'지퍼백',name:'지퍼백',icon:'🛍️',kw:['지퍼백 대용량','위생백 지퍼백'],unit:'매',deny:/세트/},
 {id:'bap',label:'즉석밥',name:'즉석밥',icon:'🍙',kw:['햇반','오뚜기밥'],unit:'개',need:/(200|210)\s*g/,deny:/죽|곤약|컵반|덮밥|잡곡|현미|흑미|선물/},
 {id:'ramen',label:'라면',name:'봉지라면',icon:'🍜',kw:['신라면','진라면'],unit:'개',deny:/컵|용기|쌀라면|세트|멀티라면|사리|파스타|\+|각 ?\d/,maxG:150},
 {id:'hotpack',label:'핫팩',name:'핫팩',icon:'🔥',kw:['핫팩 대용량','군인 핫팩 포켓용'],unit:'개',deny:/붙이는|발난로|발바닥|신발|충전|찜질|USB|보온대/i,base:{of:'g',per:100,label:'100g당',max:250}},
 {id:'tuna',label:'참치',name:'참치캔',icon:'🐟',kw:['동원참치','사조참치'],unit:'개',deny:/세트|업소용|파우치/,base:{of:'g',per:100,label:'100g당',max:300}},
 {id:'laver',label:'김',name:'도시락김',icon:'🌊',kw:['도시락김','재래 도시락김'],unit:'개',deny:/세트|김밥|자반|가루|스낵/,base:{of:'g',per:10,label:'10g당',max:20}},
];
export const catOf=id=>UNIT_CATS.find(c=>c.id===id);

const tokens=name=>String(name).split(',').map(s=>s.trim()).slice(1); // 첫 칸은 상품 이름, 그 뒤가 고른 옵션

// 모두 몇 개인지. "15개, 24개입" = 24개들이 15묶음 = 360개
export function parseCount(name, unit){
  const toks=tokens(name);
  if(!toks.length) return null;
  let per=null, packs=null, kg=null;
  for(const t of toks){
    let m;
    if((m=t.match(/^(\d+)\s*개입$/))) per=(per||1)*+m[1];
    else if((m=t.match(/^(\d+)\s*(구|롤|봉|병|캔|매입)$/))) per=(per||1)*+m[1];
    else if(unit==='매' && (m=t.match(/^(\d+)\s*매$/))) per=(per||1)*+m[1];
    else if((m=t.match(/^(\d+)\s*(개|팩|박스|묶음|세트)$/))) packs=(packs||1)*+m[1];
    else if((m=t.match(/^(\d+(?:\.\d+)?)\s*kg$/i))) kg=+m[1];
  }
  if(unit==='kg') return kg?kg*(packs||1):null;
  if(unit==='팩') return packs||per||null;
  if(per) return per*(packs||1);
  return packs&&packs>=2?packs:null;
}

// 1개의 크기(길이 m, 장수, ml). 옵션 칸에서만 읽고, 없으면 null
export function parseSize(name, of){
  if(of==='g'){ // 무게는 제목에 적힌 경우가 많다. 서로 다른 무게가 둘 이상이면 판단하지 않는다
    const g=new Set([...String(name).matchAll(/(\d+(?:\.\d+)?)\s*g(?![a-z])/gi)].map(m=>+m[1])); return g.size===1?[...g][0]:null;
  }
  for(const t of tokens(name)){
    let m;
    if(of==='m' && (m=t.match(/^(\d+(?:\.\d+)?)\s*m$/i))) return +m[1];
    if(of==='ml'){ if((m=t.match(/^(\d+(?:\.\d+)?)\s*ml$/i))) return +m[1]; if((m=t.match(/^(\d+(?:\.\d+)?)\s*l$/i))) return +m[1]*1000; }
    if(of==='매' && (m=t.match(/^(\d+)\s*(매|매입|개입)$/))) return +m[1];
  }
  return null;
}

// 제목에 적힌 총수량과 옵션 수량이 서로 맞지 않으면 의심(true). 제목에 숫자가 여럿이면 판단하지 않는다.
export function countConflict(name, unit, count){
  const title=String(name).split(',')[0];
  const re={롤:/(\d+)\s*롤/g, 구:/(\d+)\s*구/g, 매:/(\d+)\s*매/g}[unit];
  if(!re) return false;
  const nums=[...title.matchAll(re)].map(m=>+m[1]);
  if(nums.length!==1) return false;
  return nums[0]%count!==0 && count%nums[0]!==0;
}

const r1=n=>Math.round(n*10)/10;
// 상품 하나를 분류 기준으로 읽는다. 비교할 수 없으면 null
export function readItem(cat, name, price){
  if(!(price>0)||price>100000) return null; // 총 10만원 넘는 업소용 대량 묶음은 뺀다
  if(cat.need&&!cat.need.test(name)) return null;
  if(cat.deny&&cat.deny.test(name)) return null;
  if(cat.maxG){ const m=name.match(/(\d+(?:\.\d+)?)\s*g(?![a-z])/i); if(m&&+m[1]>cat.maxG) return null; }
  if(cat.maxMl){ const ml=[...name.matchAll(/(\d+)\s*ml/gi)].map(m=>+m[1]); if(ml.some(v=>v>cat.maxMl)) return null; }
  const count=parseCount(name,cat.unit);
  if(!count||count<=0) return null;
  if(countConflict(name,cat.unit,count)) return null;
  const out={count, perUnit:r1(price/count)};
  if(cat.base){
    const size=parseSize(name,cat.base.of);
    if(size&&size>1&&size<=cat.base.max){ out.size=size; out.base=r1(price/count/size*cat.base.per); }
  }
  return out;
}
// 순위를 매길 값: 크기를 맞춘 값이 있으면 그것, 없으면 1개값
export const metric=(cat,it)=>cat.base?(it.base??null):it.perUnit;

// 너무 싸거나 비싼 값(수량을 잘못 읽었을 가능성) 빼기
export function dropOutliers(items, val=x=>x.perUnit){
  if(items.length<3) return items;
  const s=items.map(val).sort((a,b)=>a-b), med=s[Math.floor(s.length/2)];
  return items.filter(x=>val(x)>=med*0.45&&val(x)<=med*3);
}

// 옵션(용량·묶음)까지 구분하는 이름표. 같은 상품 번호라도 20개들이와 100개들이는 다른 물건이다.
export function optKey(it){
  try{ const q=new URL(it.url).searchParams; const v=q.get('vendorItemId')||q.get('itemId'); return v?`${it.id}_${v}`:null; }catch{ return null; }
}
export function checkedAt(it){ // 검색으로 받은 상품은 주소에 받은 시각(한국시간)이 들어 있다
  const m=String(it.url).match(/requestid=(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)/);
  return m?new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+09:00`).toISOString():null;
}

export function record(hist, it, iso){
  const k=optKey(it); if(!k) return;
  const stamp=iso.slice(0,13), h=hist[k]||(hist[k]={p:[]}), last=h.p.at(-1);
  if(last&&last[0]===stamp) last[1]=it.price; else if(!last||last[0]<stamp) h.p.push([stamp,it.price]);
  if(h.p.length>120) h.p=h.p.slice(-120);
  if(!h.s||h.s<iso) h.s=iso;
}
const EXTRA=['chart','low','low30','drop','off','rec','first','hi','prev','prevAt','unit','cname'];
export const strip=it=>{const o={...it}; for(const k of EXTRA) delete o[k]; return o;};
export function enrich(hist, it, nowMs=Date.now()){
  const h=hist[optKey(it)]; if(!h||!h.p.length) return it;
  const prices=h.p.map(x=>x[1]), min=Math.min(...prices), max=Math.max(...prices);
  const p30=h.p.filter(x=>Date.parse(x[0]+':00:00Z')>=nowMs-30*864e5).map(x=>x[1]);
  const before=[...h.p].reverse().find(x=>x[1]!==it.price);
  const out={...it, rec:prices.length, first:prices[0], hi:max};
  if(prices.length>=2){
    if(it.price<=min&&max>it.price) out.low=true;
    if(p30.length>=2&&it.price<=Math.min(...p30)&&Math.max(...p30)>it.price) out.low30=true;
    if(before&&before[1]>it.price){ const d=Math.round((1-it.price/before[1])*100); if(d>=1) out.drop=d; out.prev=before[1]; out.prevAt=before[0]+':00:00Z'; }
    if(max>it.price){ const d=Math.round((1-it.price/max)*100); if(d>=1) out.off=d; }
    out.chart=prices.slice(-30);
  }
  return out;
}

// 한 시간 검색 한도(쿠팡 10번) 안에서 이번에 새로 받을 분류를 고른다: 가장 오래된 것부터
export function pickCats(prevUnits, log, nowMs, {maxCats=4, limit=8, windowMs=65*60e3}={}){
  const used=(log||[]).filter(t=>nowMs-Date.parse(t)<windowMs).length;
  const room=Math.max(0,Math.floor((limit-used)/2));
  // 상품이 3개도 안 되는 분류는 20시간 앞당겨 다시 받는다
  const age=id=>{ const u=(prevUnits||[]).find(x=>x.id===id), t=Date.parse(u?.tried||0)||0; return u?.tried&&(u.items||[]).length<3?t-20*3600e3:t; };
  return [...UNIT_CATS].sort((a,b)=>age(a.id)-age(b.id)).slice(0,Math.min(maxCats,room)).map(c=>c.id);
}
