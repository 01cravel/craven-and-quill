import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../dist/client/'+name,import.meta.url),'utf8');
const html=read('create.html'),source=read('create.js'),css=read('create.css');
const first=html.slice(html.indexOf('data-step="1"'),html.indexOf('data-step="9"'));

test('first screen shows a real photo-to-character example inside the book, the price and everything that was already there',()=>{
 const book=first.slice(first.indexOf('class="hardback"'),first.indexOf('class="hb-field"')),heading=first.indexOf('Their photo becomes their own storybook');
 assert.ok(heading>0&&heading<first.indexOf('class="hardback"'),'the promise is the heading, above the book');
 assert.match(book,/<img class="start-example-photo" src="assets\/example-photo\.webp"[^>]*alt="[^"]+"/,'the child photo sits on the left page');
 assert.match(book,/<img class="start-example-art" src="assets\/example-character\.webp"[^>]*alt="[^"]+"/,'the drawn page sits on the right page');
 assert.ok(book.indexOf('start-example-art')<book.indexOf('id="hb-name"'),'the typed name sits under the drawing');
 assert.ok(!first.includes('logo-mark-on-white'),'the book is never blank');
 // The Christmas date starts hidden, so it can never show after the date if the script fails to load.
 assert.match(first,/<p class="start-offer"><b>Hardback from <span data-from-price>£24\.99<\/span>\.<\/b> <span id="start-xmas" hidden>Order by 14 Dec for Christmas\.<\/span><\/p>/);
 for(const kept of ['assets/open-hardback.webp','id="hb-name"','id="names"','3,000+ of our books sold','<b>Free preview.</b> About 2 minutes. No card needed.','data-next="2"','Add their photo <span>'])assert.ok(first.includes(kept),kept+' is still on the first screen');
 assert.ok(first.indexOf('class="proof"')<first.indexOf('class="start-offer"')&&first.indexOf('class="start-offer"')<first.indexOf('class="start-promise"'),'price sits between the rating and the free-preview line');
 const rules=css.slice(css.indexOf('.start-title{max-width'));
 assert.doesNotMatch(rules,/\.start-[a-z-]+[^{}]*\{[^}]*(rotate|skew|perspective)/,'the example pictures are never tilted');
});

test('first screen price follows the cheapest book in the live catalogue and keeps the default if none loads',async()=>{
 const body=source.slice(source.indexOf('async function loadOrderCatalog(){'),source.indexOf('function setPayLabel(){'));
 const run=async catalogue=>{const price={textContent:'£24.99'},ctx={price,state:{},orderCatalog:null,offerEndsAt:0,document:{querySelector:()=>null},$$:selector=>selector==='[data-from-price]'?[price]:[],endOffer(){},updateProduct(){},tickHold(){},fetch:async()=>catalogue===null?{ok:false}:{ok:true,json:async()=>catalogue}};vm.runInNewContext(body,ctx);await ctx.loadOrderCatalog();return price.textContent;};
 assert.equal(await run({products:[{id:'a4',pricePence:2999},{id:'a5',pricePence:2499}],shippingPence:399}),'£24.99');
 assert.equal(await run({products:[{id:'a4',pricePence:2799},{id:'a5',pricePence:2150}]}),'£21.50');
 assert.equal(await run({products:[]}),'£24.99','an empty catalogue leaves the default');
 assert.equal(await run(null),'£24.99','a failed catalogue leaves the default');
});

test('first screen Christmas date shows until 14 December, says today on the day, then hides itself',()=>{
 const body=source.slice(source.indexOf('function xmasDays(){'),source.indexOf('async function preparePreview(){'));
 assert.ok(source.includes('void loadOrderCatalog();updateXmas();'),'the date is set as soon as the page loads');
 const at=(...when)=>{const start={hidden:true,textContent:''},line={hidden:true,textContent:''};const Real=Date;class Fixed extends Real{constructor(...a){if(a.length)super(...a);else super(...when);}}
  const ctx={Date:Fixed,Math,$:id=>({'#start-xmas':start,'#xmas-line':line})[id]||null};vm.runInNewContext(body,ctx);ctx.updateXmas();return [start.hidden?null:start.textContent,line.hidden?null:line.textContent];};
 assert.deepEqual(at(2026,11,1,9),['Order by 14 Dec for Christmas.','Order by 14 December to have it for Christmas. 14 days left.']);
 assert.deepEqual(at(2026,11,13,10),['Order by 14 Dec for Christmas.','Order by 14 December to have it for Christmas. 2 days left.']);
 assert.deepEqual(at(2026,11,14,10),['Order today for Christmas.','Order today to have it for Christmas.']);
 assert.deepEqual(at(2026,11,15,0),[null,null]);
 assert.deepEqual(at(2026,8,20,10),[null,null],'not shown before October');
 assert.deepEqual(at(2027,0,5,10),[null,null]);
});
