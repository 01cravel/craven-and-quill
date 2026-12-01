// 1 Dec 2026 (Luke): the page an emailed book link opens. For an unpaid saved book it is three phone screens:
// the book in the first screen with "See options", then A4 or A5, then delivery and pay.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../dist/client/'+name,import.meta.url),'utf8');
const html=read('order.html'),source=read('order.js'),css=read('saved-book.css'),book=read('book.html');
const between=(text,from,to)=>{const a=text.indexOf(from),b=text.indexOf(to,a+from.length);assert.ok(a>=0&&b>a,'found '+from);return text.slice(a,b);};

test('saved book: the book, its cover and the prices are asked for before the styles load',()=>{
 const head=between(html,'<head>','</head>'),boot=head.indexOf('window.cqBoot='),styles=head.indexOf('rel="stylesheet"');
 assert.ok(boot>0&&boot<styles,'the first requests start before the stylesheets');
 const script=between(head,'<script>','</script>');
 assert.match(script,/order:fetch\(at,\{headers\}\)/);assert.match(script,/cover:fetch\(at\+'\/file\?peek=cover',\{headers\}\)/);assert.match(script,/catalog:fetch\('\/api\/orders\/catalog'\)/);
 // The private key travels in a header, never in the address of a request.
 assert.match(script,/Authorization:'Bearer '\+key/);assert.doesNotMatch(script,/[?&]key=/);
 assert.match(source,/let boot=window\.cqBoot\|\|null;const bootCover=boot\?\.cover\|\|null;/);
 assert.match(html,/<meta name="referrer" content="no-referrer">/);assert.match(html,/<meta name="robots" content="noindex,nofollow">/);
});

test('saved book: three screens in order, the book first with See options, then sizes, then delivery and pay',()=>{
 const at=id=>html.indexOf('id="'+id+'"');
 assert.ok(at('sb-book')>0&&at('sb-book')<at('sb-size')&&at('sb-size')<at('sb-pay')&&at('sb-pay')<at('status-view'));
 const first=between(html,'id="sb-book"','id="sb-size"');
 assert.match(first,/<div class="sb-reader" id="sb-reader"/);assert.match(first,/<button type="button" class="sb-cta" id="sb-options">See options<\/button>/);
 assert.match(first,/id="sb-prev" aria-label="Previous page"/);assert.match(first,/id="sb-next" aria-label="Next page"/);
 // Only the book screen shows at first; the other two wait their turn.
 assert.match(html,/<section class="sb-screen sb-book" id="sb-book" aria-labelledby="sb-title">/);assert.match(html,/id="sb-size" aria-labelledby="sb-size-title" hidden/);assert.match(html,/id="sb-pay" data-clarity-mask="true" aria-labelledby="sb-pay-title" hidden/);
 const sizes=between(html,'id="sb-size"','id="sb-pay"');
 for(const kept of ['A proper hardback','24 full-colour pages','You approve it first','3,000+ of our books sold','<b>4.9</b>'])assert.ok(sizes.includes(kept),kept+' is on the sizes screen');
 assert.match(sizes,/<p class="sb-xmas" id="sb-xmas" hidden><\/p>/,'the Christmas date starts hidden, so it cannot show after the date if the script fails');
 assert.match(source,/card\.onclick=\(\)=>\{size=s;go\('pay'\);\};/,'tapping a size carries on to delivery and pay');
 assert.doesNotMatch(html,/cookie/i,'no cookie banner');
});

test('saved book: delivery asks for what the printer needs and Pay sends it with the size',()=>{
 const pay=between(html,'id="sb-pay"','id="status-view"');
 for(const [id,auto] of [['sb-name','shipping name'],['sb-line1','shipping address-line1'],['sb-line2','shipping address-line2'],['sb-town','shipping address-level2'],['sb-postcode','shipping postal-code']])assert.match(pay,new RegExp('<input id="'+id+'"[^>]*autocomplete="'+auto+'"'),id+' can be filled by the phone');
 assert.match(pay,/<button type="submit" class="sb-cta sb-paybtn" id="sb-paybtn">/);assert.match(pay,/Secure checkout\./);assert.match(pay,/You approve the finished book before anything prints\./);
 assert.match(source,/r=await call\('checkout',\{size,recipient\}\);/);
 assert.match(source,/await sessionReady;/,'the key is kept in the browser before leaving for the payment page');
 // Inputs are 16px so a phone does not zoom the page when one is tapped.
 assert.match(css,/\.sb input\{[^}]*font:16px/);
 // Postcodes are tidied and checked the same way as the book maker.
 const ctx={};vm.runInNewContext(between(source,'const tidyPostcode=','function showLine2')+';out=[tidyPostcode("yo17aa"),validPostcode("yo1 7aa"),validPostcode("LS14AB"),validPostcode("12345"),validPostcode("")];',ctx);
 assert.deepEqual([...ctx.out],['YO1 7AA',true,true,false,false]);
});

test('saved book: prices per size match the server sums, and an old price is only shown for the size it applied to',()=>{
 const pricing=between(source,'function sizes(){','function showBuy(){');
 const cat={products:[{id:'a4',pricePence:2999,regularPricePence:3999},{id:'a5',pricePence:2499,regularPricePence:3499}],shippingPence:399};
 const run=order=>{const ctx={order,cat,Math};vm.runInNewContext(pricing+';out=JSON.stringify({sizes:sizes(),a4:priceFor("a4"),a5:priceFor("a5")});',ctx);return JSON.parse(ctx.out);};
 // The re-priced books: 10% thank-you on either size, "was £39.58" only on the A4 it was saved as.
 let r=run({size:'a4',amount:3058,fullPrice:false,priceWas:3958,discount:{code:'THANKYOU10PC',ownerGift:true,percent:10,amountPence:340,offBySize:{a4:340,a5:290}}});
 assert.deepEqual(r.sizes,['a4','a5']);assert.deepEqual(r.a4,{book:2999,post:399,off:340,what:'Thank-you 10% off',total:3058,was:3958});assert.deepEqual(r.a5,{book:2499,post:399,off:290,what:'Thank-you 10% off',total:2608,was:null});
 // No code: both sizes at today's prices.
 r=run({size:'a4',amount:3398,fullPrice:false,discount:null});assert.deepEqual(r.sizes,['a4','a5']);assert.equal(r.a4.total,3398);assert.equal(r.a5.total,2898);assert.equal(r.a4.off,0);
 // A one-off code was worked out for one size, so only that size is offered.
 r=run({size:'a5',amount:2648,fullPrice:false,discount:{code:'FIRST10',amountPence:250,firstOrder:true}});assert.deepEqual(r.sizes,['a5']);assert.deepEqual(r.a5,{book:2499,post:399,off:250,what:'First order 10% off',total:2648,was:null});
 // A book still on the old regular price shows that price.
 r=run({size:'a4',amount:4398,fullPrice:true,discount:null});assert.equal(r.a4.book,3999);assert.equal(r.a4.total,4398);assert.equal(r.a5.total,3898);
 // Whatever the page works out, the saved size never shows a total different from the one the server holds.
 r=run({size:'a5',amount:200,fullPrice:false,discount:{code:'TEST',ownerTest:true,amountPence:0}});assert.equal(r.a5.total,200);assert.equal(r.a5.off,2698);
});

test('saved book: the real printed pages are used when they exist, the drawn-early pictures otherwise',()=>{
 const reader=between(source,'function buildReader(){','function setAt(i){');
 assert.match(reader,/const pages=order\.bookPages\?\.length===24\?order\.bookPages:null/);
 assert.match(reader,/fileKey:pages\?pages\[0\]:peek\?\.cover/);assert.match(reader,/fileKey:pages\?pages\[2\+2\*i\]:peek\?\.scenes\?\.\[i\]/,'picture pages are the even pages after the opening page');
 assert.match(reader,/if\(pages\)add\(\{label:'Back cover',fileKey:pages\[23\]/);
 assert.match(reader,/if\(cover&&!printed\)/,'only a cover with no printed title gets the title set over it');
 // Pictures load with the key in a header, two at a time, the page on show first.
 assert.match(source,/fetch\('\/api\/orders\/'\+id\+'\/file\?file='\+encodeURIComponent\(fileKey\),\{headers:auth\(\)\}\)/);assert.match(source,/while\(active<2\)\{/);assert.match(source,/\[at,at\+1,\.\.\.slides\.keys\(\)\]\.find\(n=>slides\[n\]\?\.state==='idle'\)/);
});

test('saved book: the book is shown flat, never tilted or drawn, and fits one phone screen',()=>{
 for(const rule of css.match(/[^{}]*\.sb-(?:pic|slide|size-pic|total-pic|art|reader|loading-page|band)[^{}]*\{[^}]*\}/g)||[])assert.doesNotMatch(rule,/rotate|skew|perspective|matrix/,'no tilt in '+rule.slice(0,40));
 assert.match(css,/\.sb-book\{[^}]*height:calc\(var\(--sbvh,100vh\) - var\(--head\)\)/);assert.match(css,/@supports \(height:100svh\)\{\.sb-book\{height:calc\(100svh - var\(--head\)\)\}\}/);
 assert.match(css,/\.sb-pic\{[^}]*aspect-ratio:1000\/1414/,'pictures keep the real page shape');assert.match(css,/\.sb-pic img\{[^}]*object-fit:cover/);
 assert.match(css,/\.sb-reader\{[^}]*scroll-snap-type:x mandatory/);assert.match(css,/\.sb-slide\{[^}]*scroll-snap-stop:always/,'one flick turns one page');
 assert.match(css,/@media \(prefers-reduced-motion:reduce\)/);
});

test('saved book: the Christmas order date shows until 14 December, says today on the day, then goes',()=>{
 const body=between(source,'function xmasDays(){','// Small copies of the shopper');
 const at=(...when)=>{const Real=Date;class Fixed extends Real{constructor(...a){if(a.length)super(...a);else super(...when);}}const ctx={Date:Fixed,Math};vm.runInNewContext(body+';out=xmasDays();',ctx);return ctx.out;};
 assert.equal(at(2026,11,1,9),14);assert.equal(at(2026,11,14,10),1);assert.equal(at(2026,11,15,0),null);assert.equal(at(2026,8,20,10),null);assert.equal(at(2027,0,5,10),null);
 assert.match(source,/days<=1\?'Order today to have it for Christmas\.':'Order by 14 December to have it for Christmas\. '\+days\+' days left\.'/);
});

test('saved book: a test copy (the owner trying a customer link) logs nothing and changes nothing on that book',()=>{
 // It stays a test copy for the whole visit in that tab, even on pages opened without test=1.
 assert.match(source,/let testCopy=query\.get\('test'\)==='1';try\{if\(testCopy\)sessionStorage\.setItem\('cq-book-test-'\+id,'1'\);else if\([^)]*\)&&sessionStorage\.getItem\('cq-book-test-'\+id\)==='1'\)testCopy=true;\}catch\{\}/);
 assert.match(source,/function ping\(data\)\{if\(!linkKey\|\|testCopy\)return;/,'nothing is logged or emailed');
 const pay=between(source,"$('#sb-form').addEventListener('submit'","addEventListener('pageshow'"),stop=pay.indexOf('if(testCopy){'),checkout=pay.indexOf("call('checkout'");
 assert.ok(stop>0&&stop<checkout&&/if\(testCopy\)\{[^}]*return;\}/.test(pay),'Pay stops before any payment page is asked for');
 assert.ok(pay.indexOf('readAddress()')<stop,'the address is still checked, so the form can be tried');
 assert.match(source,/\$\('#sb-code-ask'\)\.hidden=testCopy\|\|/,'no discount code can be put on the book');
 assert.match(source,/if\(order&&!testCopy&&\/\^CQ\[A-Z0-9\]\{10\}\$\/\.test\(offerFromLink\)/,'a code in the link is not applied either');
 assert.match(book,/'&step=options'\+\(testCopy\?'&test=1':''\)/,'the flip-through page passes the test copy on');
});

test('saved book: paid books keep their status page, and the older flip-through page hands its Order button to the sizes',()=>{
 for(const id of ['paid-hero','proof-section','approve','proof-confirm','shipping','private-link'])assert.ok(html.includes('id="'+id+'"'),id+' is still on the page');
 assert.match(source,/const buying=\(\)=>!!cat\?\.checkoutEnabled&&order\.paymentStatus==='unpaid'&&\['saved','awaiting_payment'\]\.includes\(order\.status\);/);
 assert.match(source,/if\(!back&&query\.get\('step'\)==='options'\)go\('size'\);/);
 const buy=between(book,'async function buy(size){','addEventListener(\'pageshow\'');
 assert.match(buy,/location\.href='\/order\.html\?id='\+encodeURIComponent\(id\)\+'&step=options'\+\(testCopy\?'&test=1':''\)\+'#key='\+key;/);
 assert.doesNotMatch(buy,/\/checkout/,'the flip-through page no longer opens the payment page with no address');
});
