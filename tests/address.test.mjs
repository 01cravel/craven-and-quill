import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import {addressFromSupplier} from '../dist/server/address.js';
let ip=1;
const get=(env,path,{origin}={})=>worker.fetch(new Request('https://cq.test/api/address/'+path,{headers:{...(origin?{Origin:origin}:{}),'CF-Connecting-IP':`198.51.100.${ip++}`}}),env);
const hit={id:'paf_23747771',suggestion:'10 Downing Street, London, SW1A',udprn:23747771,urls:{udprn:'/v1/udprn/23747771'}};
const full={line_1:'Flat 2',line_2:'10 Downing Street',line_3:'',post_town:'LONDON',postcode:'sw1a 2aa',county:'London'};
function supplierEnv(){const calls=[];return {calls,IDEAL_POSTCODES_API_KEY:'ak_test_key',fetch:async url=>{calls.push(String(url));const u=new URL(url);if(u.pathname.endsWith('/gbr'))return Response.json({result:full,code:2000,message:'Success'});return Response.json({result:{hits:[hit,{id:'bad id!',suggestion:'x'}]},code:2000,message:'Success'});}};}

test('without a key the finder reports unavailable and the page falls back to typing',async()=>{
 const env={};assert.deepEqual(await (await get(env,'status')).json(),{available:false});
 assert.equal((await get(env,'search?q=10%20Downing')).status,503);assert.equal((await get(env,'resolve?id=paf_1')).status,503);
});
test('search returns only safe suggestions and never leaks the key',async()=>{
 const env=supplierEnv();assert.deepEqual(await (await get(env,'status')).json(),{available:true});env.calls.length=0;   // the status check may ask the service whether the key is usable
 const r=await get(env,'search?q=10%20Downing');const body=await r.text();
 assert.equal(r.status,200);assert.ok(!body.includes('ak_test_key'));assert.deepEqual(JSON.parse(body),{hits:[{id:hit.id,suggestion:hit.suggestion}]});
 const called=new URL(env.calls[0]);assert.equal(called.origin+called.pathname,'https://api.ideal-postcodes.co.uk/v1/autocomplete/addresses');assert.equal(called.searchParams.get('query'),'10 Downing');assert.equal(called.searchParams.get('api_key'),'ak_test_key');
 assert.deepEqual(await (await get(env,'search?q=a')).json(),{hits:[]});assert.equal(env.calls.length,1);
});
test('resolve fills a UK address the order form accepts',async()=>{
 const env=supplierEnv();const r=await get(env,'resolve?id=paf_23747771');
 assert.equal(r.status,200);assert.deepEqual((await r.json()).address,{line1:'Flat 2',line2:'10 Downing Street',townOrCity:'LONDON',county:'London',postcode:'SW1A 2AA'});
 assert.ok(env.calls[0].includes('/autocomplete/addresses/paf_23747771/gbr'));
 assert.equal((await get(env,'resolve?id=..%2Fsecret')).status,400);assert.equal(env.calls.length,1);
});
test('cross-site requests, wrong methods and supplier failures fail closed',async()=>{
 const env=supplierEnv();assert.equal((await get(env,'search?q=10%20Downing',{origin:'https://evil.test'})).status,403);
 assert.equal((await worker.fetch(new Request('https://cq.test/api/address/search',{method:'POST'}),env)).status,404);
 env.fetch=async()=>Response.json({code:4020,message:'Token balance depleted'},{status:402});
 assert.equal((await get(env,'resolve?id=paf_1')).status,502);assert.equal((await get(env,'search?q=10%20Downing')).status,502);
});
test('paid lookups are limited per visitor',async()=>{
 const env=supplierEnv();const headers={'CF-Connecting-IP':'203.0.113.9'};let last;
 for(let i=0;i<31;i++)last=await worker.fetch(new Request('https://cq.test/api/address/resolve?id=paf_1',{headers}),env);
 assert.equal(last.status,429);assert.equal(env.calls.length,30);
});
test('supplier fields map to our address shape',()=>{
 assert.deepEqual(addressFromSupplier({line_1:'1 High St',line_2:'',line_3:'Little Snoring',post_town:'FAKENHAM',postcode:'nr21 0aa'}),{line1:'1 High St',line2:'Little Snoring',townOrCity:'FAKENHAM',county:'',postcode:'NR21 0AA'});
});

// 1 Dec 2026 (Luke: "it should auto fetch the addresses, it's not"). The address service had been refusing every
// search on the live site and nothing said so.
test('owner can see what the address service really answers; nobody else can, and the key never shows',async()=>{
 const {testDb}=await import('./sqlite-d1.mjs'),{createHash}=await import('node:crypto');
 const env=supplierEnv();env.DB=testDb();const token='c'.repeat(64);
 env.DB.sqlite.exec('CREATE TABLE owner_login_sessions (token_hash TEXT PRIMARY KEY, expires_at TEXT NOT NULL)');
 env.DB.sqlite.prepare('INSERT INTO owner_login_sessions VALUES (?,?)').run(createHash('sha256').update(token).digest('hex'),new Date(Date.now()+3600000).toISOString());
 assert.equal((await get(env,'check')).status,404,'not for shoppers');
 env.fetch=async url=>String(url).includes('/keys/')?Response.json({result:{available:false},code:2000,message:'Success'}):Response.json({code:4020,message:'Key balance depleted'},{status:402});
 const r=await worker.fetch(new Request('https://cq.test/api/address/check',{headers:{Cookie:'__Host-cq_owner='+token}}),env),body=await r.text();
 assert.equal(r.status,200);assert.ok(!body.includes('ak_test_key'));
 assert.deepEqual(JSON.parse(body),{ok:false,search:{http:402,code:4020,message:'Key balance depleted',hits:0},key:{http:200,code:2000,message:'Success',usable:false}});
});
test('a failing address service emails the owner what it said, at most twice a day',async()=>{
 const store=new Map(),mails=[];const env={IDEAL_POSTCODES_API_KEY:'ak_test_key',RESEND_API_KEY:'re_test',ORDER_EMAIL_FROM:'books@example.test',
  BOOK_ASSETS:{async head(k){return store.get(k)||null;},async put(k,v){store.set(k,{uploaded:new Date(),body:v});}},
  fetch:async(url,init)=>{if(String(url).includes('api.resend.com')){mails.push(JSON.parse(init.body));return Response.json({id:'m'});}return Response.json({code:4020,message:'Key balance depleted'},{status:402});}};
 assert.equal((await get(env,'search?q=10%20Downing')).status,502);assert.equal(mails.length,1);
 assert.deepEqual(mails[0].to,['cravenluke@gmail.com']);assert.match(mails[0].subject,/Address finder is not working/);assert.match(mails[0].text,/HTTP 402, code 4020, Key balance depleted/);assert.ok(!JSON.stringify(mails[0]).includes('ak_test_key'));
 assert.equal((await get(env,'search?q=11%20Downing')).status,502);assert.equal((await get(env,'resolve?id=paf_1')).status,502);assert.equal(mails.length,1,'not again within 12 hours');
 store.get('alerts/address-finder').uploaded=new Date(Date.now()-13*3600000);
 assert.equal((await get(env,'search?q=12%20Downing')).status,502);assert.equal(mails.length,2);
});
test('requests to the address service say which site they come from, and a working search sends no alert',async()=>{
 let seen=null,mails=0;const env={IDEAL_POSTCODES_API_KEY:'ak_test_key',RESEND_API_KEY:'re_test',ORDER_EMAIL_FROM:'books@example.test',BOOK_ASSETS:{async head(){return null;},async put(){}},
  fetch:async(url,init)=>{if(String(url).includes('api.resend.com')){mails++;return Response.json({id:'m'});}seen=init.headers;return Response.json({result:{hits:[hit]},code:2000,message:'Success'});}};
 assert.equal((await get(env,'search?q=10%20Downing')).status,200);assert.equal(seen.Origin,'https://cq.test');assert.equal(seen.Referer,'https://cq.test/');assert.equal(mails,0);
});

// Luke chose not to top up the address service, so "available" must mean it really works.
test('the finder only says it is available when the key can really be used, and remembers the answer for a while',async()=>{
 let keyCalls=0,usable=false;const env={IDEAL_POSTCODES_API_KEY:'ak_empty_key',fetch:async url=>{if(String(url).includes('/keys/')){keyCalls++;return Response.json({result:{available:usable},code:2000,message:'Success'});}return Response.json({code:4020,message:'Key balance depleted'},{status:402});}};
 assert.deepEqual(await (await get(env,'status')).json(),{available:false},'no lookups left: pages must not offer a search');
 usable=true;assert.deepEqual(await (await get(env,'status')).json(),{available:false});assert.equal(keyCalls,1,'the service is asked once, then the answer is kept for ten minutes');
 // An unclear answer never switches a working finder off.
 const blip={IDEAL_POSTCODES_API_KEY:'ak_blip_key',fetch:async url=>{if(String(url).includes('/keys/'))throw new Error('timeout');return Response.json({result:{hits:[hit]},code:2000,message:'Success'});}};
 assert.deepEqual(await (await get(blip,'status')).json(),{available:true});
 // A search refused for an empty balance switches it off straight away.
 const ran={IDEAL_POSTCODES_API_KEY:'ak_ran_out_key',fetch:async url=>String(url).includes('/keys/')?Response.json({result:{available:true},code:2000,message:'Success'}):Response.json({code:4020,message:'Key balance depleted'},{status:402})};
 assert.deepEqual(await (await get(ran,'status')).json(),{available:true});assert.equal((await get(ran,'search?q=10%20Downing')).status,502);assert.deepEqual(await (await get(ran,'status')).json(),{available:false});
});

test('postcode fills the town from the free public list, and stays blank when unsure (10 Dec 2026)',async()=>{
  const {addressApi,townFromPostcode}=await import('../dist/server/address.js');
  assert.equal(townFromPostcode({region:'London',admin_district:'Camden'}),'London');
  assert.equal(townFromPostcode({parish:'Leeds, unparished area',admin_district:'Leeds'}),'Leeds');
  assert.equal(townFromPostcode({parish:'Hutton Cranswick',admin_district:'East Riding of Yorkshire'}),'Hutton Cranswick');
  assert.equal(townFromPostcode({parish:null,admin_district:'City of Edinburgh'}),'Edinburgh');
  assert.equal(townFromPostcode({parish:'Chester, unparished area',admin_district:'Cheshire West and Chester'}),'');
  assert.equal(townFromPostcode({admin_district:'Kirklees'}),'');
  let asked='';const env={fetch:async url=>{asked=String(url);return new Response(JSON.stringify({result:{admin_district:'Leeds',parish:'Leeds, unparished area'}}),{status:200});}};
  const ok=await addressApi(new Request('https://cq.test/api/address/town?postcode=ls1%204ap'),env);
  assert.deepEqual(await ok.json(),{town:'Leeds'});assert.equal(asked,'https://api.postcodes.io/postcodes/LS14AP');
  const bad=await addressApi(new Request('https://cq.test/api/address/town?postcode=hello'),env);assert.deepEqual(await bad.json(),{town:''});
  const down=await addressApi(new Request('https://cq.test/api/address/town?postcode=LS1%204AP'),{fetch:async()=>{throw new Error('down');}});assert.deepEqual(await down.json(),{town:''});
});
