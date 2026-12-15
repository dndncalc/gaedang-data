import crypto from 'node:crypto';
import fs from 'node:fs';
const K = process.env.COUPANG_ACCESS_KEY ? {access_key:process.env.COUPANG_ACCESS_KEY, secret_key:process.env.COUPANG_SECRET_KEY} : JSON.parse(fs.readFileSync('C:/Users/admin/.aside/u/0/work/tools/secrets/coupang_partners_api.json','utf8'));
const HOST='https://api-gateway.coupang.com';
export async function cp(method, pathWithQuery, body){
  const [path, query=''] = pathWithQuery.split('?');
  const now=new Date(); const p=n=>String(n).padStart(2,'0');
  const dt=`${String(now.getUTCFullYear()).slice(2)}${p(now.getUTCMonth()+1)}${p(now.getUTCDate())}T${p(now.getUTCHours())}${p(now.getUTCMinutes())}${p(now.getUTCSeconds())}Z`;
  const sig=crypto.createHmac('sha256',K.secret_key).update(dt+method+path+query).digest('hex');
  const auth=`CEA algorithm=HmacSHA256, access-key=${K.access_key}, signed-date=${dt}, signature=${sig}`;
  const r=await fetch(HOST+pathWithQuery,{method,headers:{Authorization:auth,'Content-Type':'application/json;charset=UTF-8'},body:body?JSON.stringify(body):undefined});
  const t=await r.text(); try{return JSON.parse(t)}catch{return {status:r.status,text:t.slice(0,500)}}
}

