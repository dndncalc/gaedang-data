// node test.mjs : 쿠팡을 부르지 않는 시험
import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import {execFileSync} from 'node:child_process'; import {pathToFileURL,fileURLToPath} from 'node:url';
import {UNIT_CATS,catOf,readItem,record,enrich,pickCats,optKey} from './units.mjs';
let n=0; const t=(name,f)=>{f();n++;console.log('통과',name)};
const R=(id,name,price)=>readItem(catOf(id),name,price);
t('묶음 수 읽기(실제 상품명)',()=>{
  for(const [id,name,want] of [
    ['battery','하이퍼맥스 스탠다드 알카라인 AA 건전지, 15개, 24개입',360],
    ['tissue','모나리자 보타닉포레 블라썸 3겹 고급롤화장지, 27m, 30롤, 3개',90],
    ['water2l','몽 생수 2L x 6개 물 2리터 사무실생수, 6개, 2L',6],
    ['mask','닥터피앤비 프리미엄 국산 KF94 대형 보건용 마스크 100매 (10매씩 포장), 화이트, 10개, 10개입',100],
    ['egg','도시목장 무항생제 싱싱특란 20구 30구 60구 파손보상, 1개, 30구',30],
    ['egg','무항생제 특란 60구, 2개, 30구',60],
    ['wipes','순수공감 프라임 아기물티슈 캡형 프리미엄 엠보싱, 10개, 72매, 70g',10],
    ['cup','PPM 페이퍼맥스 무료배송 NEW CAT 종이컵 1000개 180ml, 1개입, 1000개',1000],
    ['rice','2026년햅쌀[명가] 지리산메뚜기쌀 백미20/당일도정/판매자도정, 20kg, 1개, 상등급',20],
    ['soymilk','성균관 뼈를위한 호두와 아몬드 두유 190ml x 24팩, 190ml, 48개',48],
  ]) assert.equal(R(id,name,10000)?.count,want,name);
  assert.equal(R('capsule','캡슐, 100개입, 25개',167810),null);
});
t('비교하면 안 되는 상품 빼기',()=>{
  for(const [id,name] of [['coffee','자판기용 커피믹스 마일드모카 900g 12개, 900g, 12개입, 1개'],['rice','알뜰습관 2026년산 햅쌀 떡죽용 싸래기쌀 백미 등외, 20kg, 1개, 등외'],['tissue','정원 점보롤 화장지 16롤/업소용 휴지, 1박스, 16롤, 130m'],['cup','커피데이 테이크아웃컵 10온스 무지종이컵 1000개 300ml, 1세트, 1000개입'],['battery','필립스 알카라인 건전지 AA20개+AAA20개, 1개, 40개입'],['egg','특란 40구, 1개, 30구']]) assert.equal(R(id,name,10000),null,name);
});
t('크기 맞춘 값: 짧은 휴지가 싸 보이는 착시',()=>{
  const a=R('tissue','가, 20m, 30롤, 1개',9500), b=R('tissue','나, 30m, 30롤, 1개',10800);
  assert.ok(a.perUnit<b.perUnit); assert.ok(a.base>b.base); assert.equal(a.base,158.3);
  assert.equal(R('wipes','다, 100매, 10개',10000).base,100);
  assert.equal(R('soda','라, 355ml, 6개',6000).base,281.7);
});
const item=(v,price,name='석수, 500ml, 20개')=>({id:1,name,price,url:`https://link.coupang.com/re/AFFSDP?itemId=${v}&vendorItemId=${v}`});
t('같은 상품 번호라도 옵션이 다르면 할인으로 치지 않음',()=>{
  const h={}; record(h,item(100,20280),'2026-12-20T00:00:00Z'); record(h,item(20,4490),'2026-12-20T00:00:00Z');
  const e=enrich(h,item(20,4490)); assert.equal(e.off,undefined); assert.equal(e.drop,undefined); assert.equal(e.low,undefined);
});
t('같은 옵션이 실제로 내리면 할인',()=>{
  const h={}; record(h,item(1,10000),'2026-12-20T00:00:00Z'); record(h,item(1,9000),'2026-12-21T00:00:00Z');
  const e=enrich(h,item(1,9000)); assert.equal(e.drop,10); assert.equal(e.prev,10000); assert.equal(e.low,true);
});
t('옛 기록이 새 기록 뒤로 끼어들지 않음',()=>{ const h={}; record(h,item(1,9000),'2026-12-21T05:00:00Z'); record(h,item(1,10000),'2026-12-20T00:00:00Z'); assert.equal(h[optKey(item(1,1))].p.length,1); });
t('새 물건 5가지(2026-12-25)',()=>{
  for(const [id,name,n,base] of [['bap','오뚜기 흰밥, 210g, 24개',24],['ramen','오뚜기 진라면 매운맛 120g, 40개',40],['ramen','삼양라면, 5개입, 8개',40],['hotpack','하루온 군인핫팩 포켓용 대용량 핫팩 160g, 30개',30,208.3],['tuna','동원참치 라이트 스탠다드, 85g, 12개',12,980.4],['laver','곰곰 광천 도시락김, 5g, 32개',32,625]]){ const r=R(id,name,10000); assert.equal(r?.count,n,name); if(base) assert.equal(r.base,base,name); }
  for(const [id,name] of [['bap','현미 가득 미미곤약밥 140kcal, 150g, 20개'],['bap','CJ 햇반 백미 + 찰잡곡밥 210g, 24개'],['ramen','소컵라면 20종 40개입, 40개'],['ramen','신라면 5봉 + 안성탕면 5봉, 10개'],['hotpack','붙이는 핫팩 60g, 50개'],['tuna','동원참치 선물세트 90g 9개, 9개'],['laver','광천김 이모카세 1호 도시락김 12p, 48g, 1개']]) assert.equal(R(id,name,10000),null,name);
});
t('검색 한도: 1시간에 8번을 넘지 않고 오래된 분류부터',()=>{
  const now=Date.parse('2026-12-25T10:00:00Z'), ago=m=>new Date(now-m*60e3).toISOString();
  const units=UNIT_CATS.map((c,i)=>({id:c.id,tried:ago(i*100)}));
  assert.deepEqual(pickCats(units,[],now),UNIT_CATS.slice(-4).reverse().map(c=>c.id));
  assert.equal(pickCats(units,Array(8).fill(ago(30)),now).length,0);
  assert.equal(pickCats(units,Array(5).fill(ago(64)),now).length,1);
  assert.equal(pickCats(units,Array(8).fill(ago(70)),now).length,4);
});
t('비어 있는 분류를 먼저 다시 받되 다른 분류를 막지 않음',()=>{ const now=Date.parse('2026-12-26T00:00:00Z'), ago=m=>new Date(now-m*60e3).toISOString(), full=[1,2,3];
  const units=UNIT_CATS.map((c,i)=>({id:c.id,tried:ago(i*60),items:c.id==='bap'?[]:full})); assert.equal(pickCats(units,[],now)[0],'bap');
  const again=UNIT_CATS.map((c,i)=>({id:c.id,tried:ago(c.id==='bap'?0:i<6?1500:60),items:c.id==='bap'?[]:full})); assert.ok(!pickCats(again,[],now).includes('bap')); });
// 전체 실행 시험: 가짜 쿠팡으로 매시간 30번 돌린다
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gd-')); const mock=path.join(dir,'mock.mjs'), log=path.join(dir,'calls.txt');
fs.writeFileSync(mock,`import fs from 'node:fs';
export async function cp(m,p){ const q=new URL('http://x'+p); fs.appendFileSync(${JSON.stringify(log)},q.pathname.split('/').slice(-2).join('/')+'\\n');
 if(process.env.FAIL) return {rCode:'500'};
 const mk=(id,name,price)=>({productId:id,productName:name,productPrice:price,productImage:'https://i/x.jpg',productUrl:'https://link.coupang.com/re/AFFSDP?itemId='+id+'&vendorItemId='+id+price%7,isRocket:true});
 if(p.includes('/search')){ const k=q.searchParams.get('keyword'); return {rCode:'0',data:{productData:/생수 500/.test(k)?[mk(1,'가 생수, 500ml, 20개',4490),mk(1,'가 생수, 500ml, 100개',19000)]:[]}}; }
 return {rCode:'0',data:[mk(9,'특가',1000)]}; }`);
const run=(env={})=>execFileSync(process.execPath,[fileURLToPath(new URL('./build_deals.mjs',import.meta.url)),path.join(dir,'deals.json')],{env:{...process.env,MOCK_FILE:pathToFileURL(mock).href,...env},encoding:'utf8',stdio:['ignore','pipe','ignore']});
t('전체 실행: 연달아 5번 돌려도 검색 8번까지',()=>{ for(let i=0;i<5;i++) run(); const s=fs.readFileSync(log,'utf8').split('\n').filter(x=>x.endsWith('/search')).length; assert.equal(s,8); });
t('전체 실행: 용량이 다른 생수가 섞이지 않음',()=>{ const d=JSON.parse(fs.readFileSync(path.join(dir,'deals.json'))); const w=d.unit.find(u=>u.id==='water500'); assert.equal(w.items.length,2); assert.ok(w.items.every(i=>!i.off&&!i.drop)); assert.equal(w.best.v,190); });
t('쿠팡이 모두 실패해도 상품이 남고 갱신 시각은 그대로',()=>{ const f=path.join(dir,'deals.json'); const a=JSON.parse(fs.readFileSync(f)); a.searchLog=[]; fs.writeFileSync(f,JSON.stringify(a)); fs.writeFileSync(log,'');
  const src=fs.readFileSync(new URL('./build_deals.mjs',import.meta.url),'utf8'); assert.match(src,/tries-1/); run({FAIL:'1'}); const b=JSON.parse(fs.readFileSync(f)); assert.equal(b.updatedAt,a.updatedAt); assert.equal(b.unit[0].items.length,2); assert.equal(b.today.length,1); assert.equal(fs.readFileSync(log,'utf8').split('\n').filter(x=>x.endsWith('/search')).length,8); });
fs.rmSync(dir,{recursive:true,force:true});
console.log(`모두 통과 ${n}개`);
