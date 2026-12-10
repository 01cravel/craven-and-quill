// UK address finder. The Ideal Postcodes key stays on the server: the page only ever talks to /api/address/*.
// Suggestions are free; each resolved address costs one lookup credit, so resolves are rate limited harder.
import {ownerSession} from './owner-auth.js';
const HOST='https://api.ideal-postcodes.co.uk/v1';
const HOUR=60*60*1000;
const LIMITS={search:300,resolve:30};
const buckets={search:new Map(),resolve:new Map()};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const text=(value,max=120)=>String(value||'').replace(/[\u0000-\u001f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,max);

function limited(kind,request){
  const now=Date.now(),ip=request.headers.get('CF-Connecting-IP')||'unknown',map=buckets[kind];
  if(map.size>5000)for(const [key,value] of map)if(now-value.since>=HOUR)map.delete(key);
  const bucket=map.get(ip);
  if(!bucket||now-bucket.since>=HOUR){map.set(ip,{since:now,count:1});return false;}
  bucket.count+=1;return bucket.count>LIMITS[kind];
}

// The site's own address goes with every request, in case the key is limited to named websites.
async function supplier(env,path,params,site){
  const url=new URL(HOST+path);url.searchParams.set('api_key',env.IDEAL_POSTCODES_API_KEY);
  for(const [key,value] of Object.entries(params))url.searchParams.set(key,value);
  const response=await (env.fetch||fetch)(url,{headers:{Accept:'application/json',...(site?{Origin:site,Referer:site+'/'}:{})},signal:AbortSignal.timeout(6000)});
  const data=await response.json().catch(()=>null);
  return {ok:response.ok&&data?.code===2000,status:response.status,data};
}

// 1 Dec 2026: the address service refused every search for an unknown time and nobody was told; shoppers just saw no
// suggestions. A failure now emails the owner what the service said, at most twice a day (a small marker file in
// storage remembers the last one). Never the key itself.
const why=r=>`HTTP ${r.status}${r.data?.code?', code '+r.data.code:''}${r.data?.message?', '+text(r.data.message,160):''}`;
async function tellOwner(env,reason){
  try{
    if(!env.BOOK_ASSETS||!env.RESEND_API_KEY||!env.ORDER_EMAIL_FROM)return;
    const marker='alerts/address-finder',last=await env.BOOK_ASSETS.head(marker);
    if(last?.uploaded&&Date.now()-new Date(last.uploaded).getTime()<12*HOUR)return;
    await env.BOOK_ASSETS.put(marker,reason,{httpMetadata:{contentType:'text/plain'}});
    await (env.fetch||fetch)('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,'Content-Type':'application/json'},
      body:JSON.stringify({from:env.ORDER_EMAIL_FROM,to:['cravenluke@gmail.com'],subject:'Address finder is not working on the site',
        text:`The address finder on cravenandquill.com is failing, so shoppers have to type their whole address by hand.\n\nWhat the address service (Ideal Postcodes) answered: ${reason}\n\nUsual causes: the account has run out of lookups, or the key was changed. The order desk has an exact check at /api/address/check.`}),signal:AbortSignal.timeout(8000)});
  }catch{}
}

// Luke chose not to top up the address service (1 Dec 2026), so "available" has to mean it really works: pages were
// inviting a search that always failed. The service says, free of charge, whether a key can be used; that answer is
// remembered for ten minutes. Anything unclear counts as usable, so a blip never switches a working finder off.
const keyChecks=new Map();
async function usable(env,site){
  const key=env.IDEAL_POSTCODES_API_KEY,seen=keyChecks.get(key);
  if(seen&&Date.now()-seen.at<10*60*1000)return seen.ok;
  let ok=true;
  try{const r=await supplier(env,'/keys/'+encodeURIComponent(key),{},site);if(r.ok&&r.data?.result?.available===false)ok=false;}catch{}
  keyChecks.set(key,{at:Date.now(),ok});return ok;
}

// The public list has no "post town". A parish is a real place name where there is one; otherwise the council area,
// but only when that is itself a town or city. Anything doubtful returns nothing and the shopper types it.
const NOT_TOWNS=/^(kirklees|calderdale|sandwell|tameside|trafford|knowsley|sefton|medway|thurrock|torbay|halton|highland|fife|moray|angus|powys|gwynedd|ceredigion|cornwall|dorset|somerset|cumberland|northumberland|rutland|wiltshire|shropshire|buckinghamshire|county durham|na h-eileanan siar)$/i;
const plain=name=>{const n=text(name,60).replace(/,? ?unparished area$/i,'').replace(/^(city|county|borough) of /i,'').replace(/, (city|county) of$/i,'').replace(/ city$/i,'').trim();
  return !n||n.length>24||/\b(and|of|with|upon|cum)\b|,|\//i.test(n)||/^(north|south|east|west|mid|central|upper|lower|greater) /i.test(n)||/shire$/i.test(n)||NOT_TOWNS.test(n)?'':n;};
export function townFromPostcode(d){
  if(!d)return '';
  if(d.region==='London')return 'London';
  const parish=/unparished/i.test(d.parish||'')?'':plain(d.parish);
  return parish||plain(d.admin_district);
}

export function addressFromSupplier(a){
  const postcode=text(a?.postcode,12).toUpperCase();
  return {line1:text(a?.line_1,200),line2:text([a?.line_2,a?.line_3].filter(Boolean).join(', '),200),townOrCity:text(a?.post_town,100),county:text(a?.county,100),postcode};
}

export async function addressApi(request,env){
  const url=new URL(request.url);
  if(!url.pathname.startsWith('/api/address/'))return null;
  if(request.method!=='GET')return reply({error:'Not found.'},404);
  const origin=request.headers.get('Origin');
  if(origin&&origin!==url.origin)return reply({error:'Please reload the page and try again.'},403);
  const available=!!env.IDEAL_POSTCODES_API_KEY;
  const action=url.pathname.slice('/api/address/'.length);
  // 10 Dec 2026: postcode to town from the free public list (postcodes.io), so shoppers type less. Needs no key.
  // Council-style names that are not a town ("East Riding of Yorkshire") are left out; the shopper types the town.
  if(action==='town'){
    const code=text(url.searchParams.get('postcode'),12).toUpperCase().replace(/[^A-Z0-9]/g,'');
    if(!/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(code))return reply({town:''});
    if(limited('search',request))return reply({town:''});
    try{
      const r=await (env.fetch||fetch)('https://api.postcodes.io/postcodes/'+code,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(4000)});
      const d=r.ok?(await r.json().catch(()=>null))?.result:null;
      const town=townFromPostcode(d);
      return reply({town});
    }catch{return reply({town:''});}
  }
  if(action==='status')return reply({available:available&&await usable(env,url.origin)});
  // Owner only: what the address service really answers right now, and whether the key is usable.
  if(action==='check'){
    if(!await ownerSession(request,env))return reply({error:'Not found.'},404);
    if(!available)return reply({ok:false,reason:'No address service key is set on the site.'});
    const out={ok:false};
    try{const r=await supplier(env,'/autocomplete/addresses',{query:'10 Downing Street',limit:'1',context:'gbr'},url.origin);out.ok=r.ok;out.search={http:r.status,code:r.data?.code??null,message:text(r.data?.message,200),hits:(r.data?.result?.hits||[]).length};}catch(error){out.search={threw:text(error?.name||'error',60)};}
    try{const r=await supplier(env,'/keys/'+encodeURIComponent(env.IDEAL_POSTCODES_API_KEY),{},url.origin);out.key={http:r.status,code:r.data?.code??null,message:text(r.data?.message,200),usable:r.data?.result?.available??null};}catch(error){out.key={threw:text(error?.name||'error',60)};}
    return reply(out);
  }
  if(!available)return reply({error:'Address search is unavailable. Enter the address instead.',available:false},503);
  if(action==='search'){
    const query=text(url.searchParams.get('q'),80);
    if(query.length<2)return reply({hits:[]});
    if(limited('search',request))return reply({error:'Too many searches. Enter the address instead.'},429);
    try{
      const r=await supplier(env,'/autocomplete/addresses',{query,limit:'7',context:'gbr'},url.origin);
      if(!r.ok){if(r.data?.code===4020)keyChecks.set(env.IDEAL_POSTCODES_API_KEY,{at:Date.now(),ok:false});await tellOwner(env,why(r));return reply({error:'Address search is unavailable. Enter the address instead.'},502);}
      const hits=(r.data.result?.hits||[]).filter(hit=>typeof hit?.id==='string'&&/^[A-Za-z0-9_]{1,40}$/.test(hit.id)).map(hit=>({id:hit.id,suggestion:text(hit.suggestion,160)})).slice(0,7);
      return reply({hits});
    }catch(error){await tellOwner(env,'no answer ('+text(error?.name||'error',40)+')');return reply({error:'Address search is unavailable. Enter the address instead.'},502);}
  }
  if(action==='resolve'){
    const id=url.searchParams.get('id')||'';
    if(!/^[A-Za-z0-9_]{1,40}$/.test(id))return reply({error:'Choose an address from the list.'},400);
    if(limited('resolve',request))return reply({error:'Too many address lookups. Enter the address instead.'},429);
    try{
      const r=await supplier(env,`/autocomplete/addresses/${encodeURIComponent(id)}/gbr`,{},url.origin);
      if(r.status===404)return reply({error:'That address could not be found. Try again or enter it instead.'},404);
      if(!r.ok){await tellOwner(env,why(r));return reply({error:'Address search is unavailable. Enter the address instead.'},502);}
      const address=addressFromSupplier(r.data.result);
      if(!address.line1||!address.townOrCity||!address.postcode)return reply({error:'That address is incomplete. Enter it instead.'},422);
      return reply({address});
    }catch{return reply({error:'Address search is unavailable. Enter the address instead.'},502);}
  }
  return reply({error:'Not found.'},404);
}
