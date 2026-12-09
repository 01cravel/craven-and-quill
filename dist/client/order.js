// The private page for one book.
// 1 Dec 2026 (Luke): an unpaid saved book opens as three phone screens: the book itself (flick through the pages,
// "See options"), then A4 or A5, then delivery and pay. Before this the page was one long status page, never asked
// for a delivery address, and loaded its pictures one after another.
// Every other state (paid, proof to check, posted) keeps the status view further down this file.
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const query=new URLSearchParams(location.search),id=query.get('id')||'',linkKey=new URLSearchParams(location.hash.slice(1)).get('key')||'';
// The payment page sends the shopper back to this page without the key. The browser keeps it two ways for that
// moment: a cookie for this one book (set below), and this tab's own memory in case the cookie was refused.
let key=linkKey;try{if(linkKey)sessionStorage.setItem('cq-book-key-'+id,linkKey);else if(/^[a-f0-9-]{36}$/.test(id))key=sessionStorage.getItem('cq-book-key-'+id)||'';}catch{}
const offerFromLink=query.get('offer')?.trim().toUpperCase()||'';
// A test copy (test=1 in the link) is the owner trying a customer's book: nothing is logged and nothing is saved to
// that book. It stays a test copy for the rest of this tab's visit, including after a trip to the payment page.
let testCopy=query.get('test')==='1';try{if(testCopy)sessionStorage.setItem('cq-book-test-'+id,'1');else if(/^[a-f0-9-]{36}$/.test(id)&&sessionStorage.getItem('cq-book-test-'+id)==='1')testCopy=true;}catch{}
let order=null,cat=null,privateLink=location.href,sessionReady=Promise.resolve(true);
// The page's <head> has already asked for the book, its cover and the prices. Used once, on the first load.
let boot=window.cqBoot||null;const bootCover=boot?.cover||null;
const auth=()=>key?{Authorization:'Bearer '+key}:{};
const headers=()=>({'Content-Type':'application/json',...auth()});
const money=p=>'£'+(p/100).toFixed(2);
const poss=n=>n+(/s$/i.test(n)?'’':'’s');
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const labels={saved:'Saved, no payment',awaiting_payment:'Awaiting payment',checkout_pending:'Payment setup needs our review',awaiting_review:'Paid, awaiting our review',generating:'Preparing an illustration',building:'Preparing your book',proof_ready:'Your proof is ready to check',awaiting_approval:'Your proof approved, awaiting our final review',approved:'Approved, awaiting release to print',submitting:'Sending to printer',supplier_unknown:'Printer confirmation under review',submitted:'Sent to printer',on_hold:'On hold, our team will help'};
async function call(action,data){const r=await fetch('/api/orders/'+id+(action?'/'+action:''),{method:data?'POST':'GET',headers:headers(),...(data?{body:JSON.stringify({revision:order?.revision,...data})}:{})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Could not read this book.');return d;}

async function load(){
  const first=boot;boot=null;
  const [c,o]=await Promise.all([first?.catalog,first?.order]);
  cat=c||await fetch('/api/orders/catalog').then(r=>r.json());
  if(o?.ok)order=o.data;else if(o?.data?.error)throw new Error(o.data.error);else order=await call('');
  // Back from the payment page: ask the payment provider whether it was paid.
  if(order.paymentProvider==='ziina'&&order.status==='awaiting_payment'){try{const checked=await call('check-payment',{});order=checked?.id?checked:await call('');}catch{}}
}
const buying=()=>!!cat?.checkoutEnabled&&order.paymentStatus==='unpaid'&&['saved','awaiting_payment'].includes(order.status);
function opened(){$('#sb-loading').hidden=true;document.body.classList.remove('is-opening');}
function fail(text){opened();document.body.classList.remove('is-buying');$('#sb').hidden=true;$('#status-view').hidden=false;$('#message').textContent=/not found/i.test(text)?'We couldn’t open this book. Please open the link from our email again, or reply to that email and we’ll help.':text;}
async function refresh(){
  // A failed re-read (a dropped signal) leaves what is already on screen alone.
  try{await load();}catch(e){if(built&&order&&!$('#sb').hidden)return;return fail(e.message);}
  opened();
  if(buying())showBuy();else{document.body.classList.remove('is-buying');$('#sb').hidden=true;$('#head-note').textContent='Your private book';await showStatus();}
}

/* ---------- The unpaid saved book: book, size, delivery and pay ---------- */
let built=false,screen='book',size=null,slides=[],at=0,active=0,coverUrl=null,paying=false,county='';
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches,finePointer=matchMedia('(hover:hover) and (pointer:fine)').matches;
const childName=()=>String(order.names||'').trim();
const setVh=()=>document.documentElement.style.setProperty('--sbvh',innerHeight+'px');
// Quiet notes for Luke: opened, saw the sizes, reached delivery, tapped Pay. Never from a test copy.
function ping(data){if(!linkKey||testCopy)return;fetch('/api/orders/'+id+'/viewed',{method:'POST',headers:headers(),body:JSON.stringify({token:key,...data}),keepalive:true}).catch(()=>{});}
// Sizes this book can be bought in. A book with a one-off code keeps the size the code was worked out for.
function sizes(){const all=['a4','a5'].filter(x=>(cat.products||[]).some(p=>p.id===x));return !order.discount||order.discount.ownerGift?all:all.filter(x=>x===order.size);}
// What the shopper pays for a size: book, postage, any discount. The server works out the same sums at checkout.
function priceFor(s){
  const p=(cat.products||[]).find(x=>x.id===s);if(!p)return null;
  const book=order.fullPrice?p.regularPricePence:p.pricePence,post=cat.shippingPence||0,d=order.discount;let off=0,what='';
  if(d?.ownerGift){off=d.offBySize?.[s]??d.amountPence??0;what=d.percent?'Thank-you '+d.percent+'% off':'Thank-you discount';}
  else if(d&&s===order.size){off=d.amountPence||0;what=d.firstOrder?'First order 10% off':'Offer '+(d.code||'');}
  let total=book+post-off;
  if(s===order.size&&total!==order.amount){total=order.amount;off=Math.max(0,book+post-total);if(!what)what='Discount';}
  // 8 Dec 2026 (Luke): a thank-you discount shows the full price crossed out next to the new one.
  return {book,post,off,what,total,was:s===order.size&&order.priceWas>total?order.priceWas:d?.ownerGift&&off>0?book+post:null};
}
function showBuy(){
  document.body.classList.add('is-buying');$('#status-view').hidden=true;$('#sb').hidden=false;
  const name=childName(),title=order.story?.title||'Your book';
  $('#head-note').textContent=name?poss(name)+' book':'Your book';$('#sb-title').textContent=title;document.title=title+' | Craven & Quill';
  if(!sizes().includes(size))size=sizes().includes(order.size)?order.size:sizes()[0];
  if(!built){
    built=true;buildReader();fillForm();void startFinder();
    // Back from the payment page without paying (that link carries no key): straight to delivery and pay.
    const back=!linkKey&&order.status==='awaiting_payment';
    if(back){$('#sb-pay-note').textContent='Your payment wasn’t finished, so nothing has been charged. Your book is still here.';$('#sb-pay-note').hidden=false;}
    if(testCopy){$('#sb-pay-note').textContent='Test copy: nothing is saved and Pay is off.';$('#sb-pay-note').hidden=false;}
    try{history.replaceState({...history.state,sb:back?'pay':'book',sbDepth:0},'');}catch{}
    renderPrices();go(back?'pay':'book',false);fitWords();ping({});
    // The flip-through book page (book.html) sends its Order button here, straight to the sizes.
    if(!back&&query.get('step')==='options')go('size');
  }else renderPrices();
}
function renderPrices(){
  const p=priceFor(size);if(!p)return;
  // 8 Dec 2026 (Luke): the Christmas email promises 10% already on and "order today". Say both where the price is.
  const deal=$('#sb-deal'),gift=order.discount?.ownerGift&&p.off>0,beforeXmas=Date.now()<Date.parse('2026-12-14T23:59:00Z');
  if(deal){deal.hidden=!gift;deal.textContent=gift?(order.discount.percent?order.discount.percent+'% off, already on.':'Your discount is already on.')+(beforeXmas?' Order today for Christmas.':''):'';}
  const bar=$('#sb-price');bar.replaceChildren(el('b','',money(p.total)));if(p.was)bar.append(el('s','',money(p.was)));bar.append(el('span','','with UK postage'));
  const box=$('#sb-sizes'),list=sizes();box.replaceChildren();
  for(const s of list){
    const q=priceFor(s);if(!q)continue;
    const card=el('button','sb-size');card.type='button';card.dataset.size=s;card.setAttribute('aria-label',s.toUpperCase()+' hardback, '+money(q.total)+' with UK postage');
    const pic=el('span','sb-size-pic'),frame=el('span');frame.append(coverImage());pic.append(frame);
    const text=el('span','sb-size-text'),price=el('span','sb-size-price');
    if(q.was)price.append(el('s','',money(q.was)));price.append(el('strong','',money(q.total)),el('span','','with UK postage'));
    text.append(el('b','',s.toUpperCase()+' hardback'),el('small','',s==='a4'?'21 × 29.7 cm, like a sheet of printer paper':'14.8 × 21 cm, half the size of A4'),price);
    const arrow=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS('http://www.w3.org/2000/svg','path');arrow.setAttribute('viewBox','0 0 24 24');arrow.setAttribute('aria-hidden','true');path.setAttribute('d','M9 5l7 7-7 7');arrow.append(path);
    card.append(pic,text,arrow);card.onclick=()=>{size=s;go('pay');};box.append(card);
  }
  $('#sb-size-title').textContent=list.length>1?'Pick '+(childName()?poss(childName()):'their')+' book':(childName()?poss(childName()):'Your')+' hardback';
  $('#sb-size-intro').textContent=list.length>1?'Both are proper hardbacks with the same 24 pages. Tap the one you’d like.':'A proper hardback with 24 pages. Want the other size? Reply to our email and we’ll switch it.';
  const name=childName();
  $('#sb-total-name').textContent=name?poss(name)+' book':'Your book';$('#sb-total-label').textContent=size.toUpperCase()+' hardback';$('#sb-total-change').hidden=list.length<2;
  $('#sb-total-book-price').textContent=money(p.book);$('#sb-total-off-line').hidden=!p.off;$('#sb-total-off-line').classList.toggle('is-off',!!p.off);$('#sb-total-off-what').textContent=p.what;$('#sb-total-off').textContent='−'+money(p.off);
  $('#sb-total-post').textContent=money(p.post);$('#sb-total-sum').textContent=money(p.total);if(!paying)$('#sb-paybtn-text').textContent='Pay '+money(p.total);
  $('#sb-code-ask').hidden=testCopy||!!order.discount||order.status!=='saved'||!$('#sb-code').hidden;
  const days=xmasDays(),xmas=$('#sb-xmas');xmas.hidden=days===null;if(days!==null)xmas.textContent=days<=1||order.discount?.ownerGift?'Order today to have it for Christmas.':'Order by 14 December to have it for Christmas. '+days+' days left.';
  paintCover();
}
// Our own Christmas order date, the same rule as the book maker. Gone once it has passed.
function xmasDays(){const now=new Date();const year=now.getMonth()===11&&now.getDate()>14?null:now.getFullYear();if(year===null||now.getMonth()<9)return null;return Math.ceil((new Date(year,11,14,23,59,59)-now)/86400000);}
// Small copies of the shopper's own cover (size cards, order box) appear as soon as the cover has loaded.
function coverImage(){const im=new Image();im.alt='';im.dataset.sbCover='';im.hidden=!coverUrl;if(coverUrl)im.src=coverUrl;return im;}
function paintCover(){if(!coverUrl)return;for(const im of $$('[data-sb-cover],#sb-total-pic')){if(im.src!==coverUrl)im.src=coverUrl;im.hidden=false;}}
// Each screen is a step in the browser's history, so the phone's back key goes back one screen instead of leaving the page.
function go(name,push=true){
  screen=name;for(const s of ['book','size','pay'])$('#sb-'+s).hidden=s!==name;
  if(push){try{history.pushState({...history.state,sb:name,sbDepth:(history.state?.sbDepth||0)+1},'');}catch{}}
  scrollTo(0,0);
  if(name==='book')requestAnimationFrame(()=>{jump(at);fitWords();pump();});else $('#sb-'+name+' h1')?.focus({preventScroll:true});
  if(name==='size'&&push)ping({step:'options'});
  if(name==='pay'){renderPrices();if(push)ping({step:'delivery'});}
}
addEventListener('popstate',e=>{if(built&&!$('#sb').hidden)go(['book','size','pay'].includes(e.state?.sb)?e.state.sb:'book',false);});
$('#sb-options').onclick=()=>go('size');
// Our own Back buttons step the same history back, so they and the phone's back key always agree.
for(const b of $$('[data-sb-to]'))b.addEventListener('click',()=>{if((history.state?.sbDepth||0)>0)history.back();else{go(b.dataset.sbTo,false);try{history.replaceState({...history.state,sb:b.dataset.sbTo,sbDepth:0},'');}catch{}}});

/* The book: one slide per page, the real printed pages when we have them. */
function buildReader(){
  const reader=$('#sb-reader'),name=childName(),title=order.story?.title||'Your book',spreads=order.story?.spreads||[];
  const pages=order.bookPages?.length===24?order.bookPages:null,peek=order.peek||null,noArt=!pages&&!peek;
  slides=[];reader.replaceChildren();
  // Every slide is the book itself: the closed hardback for the covers, the open book for the story
  // (picture page on the left, words page on the right).
  const add=({kind,label,fileKey,alt,words,printed,number})=>{
    const node=el('article','sb-slide is-'+kind),art=el('div','sb-art');node.setAttribute('aria-label',label);node.append(art);
    let pic;
    if(kind==='spread'){
      const open=el('div','sb-open'),right=el('div','sb-leaf sb-right');pic=el('div','sb-leaf sb-left sb-pic');
      right.append(el('p','sb-words',words||''),el('small','sb-folio',String(number)));open.append(pic,right);art.append(open);
      const caption=el('p','sb-caption',words||'');caption.hidden=true;caption.setAttribute('aria-hidden','true');node.append(caption);
    }else{
      pic=el('div','sb-closed sb-pic'+(kind==='back'?' is-back':''));art.append(pic);
      if(words)node.append(el('p','sb-after',words));
    }
    const rec={label,fileKey:fileKey||null,pic,img:null,state:fileKey?'idle':'none',node};
    if(fileKey){
      pic.classList.add('is-waiting');const im=new Image();im.alt=alt;im.decoding='async';im.draggable=false;pic.append(im);rec.img=im;
      if(kind==='cover'&&!printed){const band=el('div','sb-band');band.append(el('small','','A personalised story for '+(name||'someone special')),el('strong','',title));pic.append(band);}
    }else{
      pic.classList.add('is-blank');
      if(kind==='cover'){pic.append(el('small','','A personalised story for '+(name||'someone special')),el('strong','',title));if(noArt)pic.append(el('small','','We draw the pictures after you order. You approve the whole book before we print it.'));}
      else pic.append(el('small','','This picture is drawn after you order.'));
    }
    slides.push(rec);reader.append(node);
  };
  add({kind:'cover',label:'Front cover',fileKey:pages?pages[0]:peek?.cover,alt:'Front cover of '+title,printed:!!pages});
  spreads.forEach((p,i)=>add({kind:'spread',label:'Page '+(i+1)+' of '+spreads.length,fileKey:pages?pages[2+2*i]:peek?.scenes?.[i],alt:'The picture for page '+(i+1),words:p.text,number:i+1}));
  if(pages)add({kind:'back',label:'Back cover',fileKey:pages[23],alt:'Back cover of '+title,words:'The end. That’s '+(name?poss(name):'the')+' whole book.'});
  // The cover was asked for by name before the book's details arrived. It is the same picture the first slide wants.
  const first=slides[0];
  if(first.fileKey&&bootCover&&(!!order.bookPages)===!!pages)urls.set(first.fileKey,bootCover.then(b=>b?URL.createObjectURL(b):fetchPicture(first.fileKey)));
  setAt(0);
  // The page on show follows the swipe. After an arrow or a tap it is the page being turned to, so quick taps each turn one more page.
  const settle=()=>{const w=reader.clientWidth;if(!w)return;const i=Math.max(0,Math.min(slides.length-1,Math.round(reader.scrollLeft/w)));if(turningTo!==null){if(i!==turningTo)return;turningTo=null;}if(i!==at)setAt(i);};
  let tick=0;reader.addEventListener('scroll',()=>{if(tick)return;tick=requestAnimationFrame(()=>{tick=0;settle();});},{passive:true});
  for(const type of ['touchstart','pointerdown'])reader.addEventListener(type,()=>{turningTo=null;},{passive:true});
  reader.addEventListener('click',e=>{if(e.target.closest('.sb-words,button,a'))return;const r=reader.getBoundingClientRect();turn(e.clientX<r.left+r.width*.35?-1:1);});
  reader.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();turn(1);}if(e.key==='ArrowLeft'){e.preventDefault();turn(-1);}});
  $('#sb-prev').onclick=()=>turn(-1);$('#sb-next').onclick=()=>turn(1);
}
// The words sit on the right-hand page at the size the page gives them. If they would not fit they are made smaller,
// and where that leaves them too small to read comfortably (long pages on a small phone) the same words are also
// shown under the book.
function fitWords(){
  if(!built||screen!=='book'||$('#sb').hidden)return;
  const fit=decide=>{let changed=false;for(const s of slides){const page=s.node.querySelector('.sb-right'),words=page?.querySelector('.sb-words'),caption=s.node.querySelector('.sb-caption');if(!words||!page.clientHeight)continue;
    let size=Math.max(11,Math.min(25,page.clientWidth*.086));words.style.fontSize=size+'px';   // about a twelfth of the page's width
    while(words.scrollHeight>page.clientHeight+1&&size>9){size-=.5;words.style.fontSize=size+'px';}
    if(decide&&caption){const hide=size>=12.5;if(caption.hidden!==hide){caption.hidden=hide;changed=true;}}}return changed;};
  if(fit(true))fit(false);   // a caption takes room from the book, so the words are fitted once more
}
function setAt(i){
  at=i;$('#sb-prev').disabled=i===0;$('#sb-next').disabled=i===slides.length-1;
  $('#sb-where').textContent=i===0&&slides.length>1?(finePointer?'Front cover. Use the arrows to turn the pages.':'Front cover. Swipe to turn the pages.'):slides[i].label;
  const s=slides[i];if(s.state==='failed'){s.state='idle';s.pic.classList.add('is-waiting');}
  pump();
}
function jump(i,smooth=false){const reader=$('#sb-reader');reader.scrollTo({left:i*reader.clientWidth,behavior:smooth&&!reduceMotion?'smooth':'auto'});}
let turningTo=null,turnTimer=0;
function turn(n){const to=Math.max(0,Math.min(slides.length-1,at+n));if(to===at)return;turningTo=to;setAt(to);jump(to,true);clearTimeout(turnTimer);turnTimer=setTimeout(()=>{turningTo=null;},1200);}
// Pictures load with the private key, two at a time: the page being looked at first, then the next, then the rest in order.
const urls=new Map();
const fetchPicture=fileKey=>fetch('/api/orders/'+id+'/file?file='+encodeURIComponent(fileKey),{headers:auth()}).then(r=>{if(!r.ok)throw new Error('picture');return r.blob();}).then(b=>URL.createObjectURL(b));
function picture(fileKey){if(!urls.has(fileKey))urls.set(fileKey,fetchPicture(fileKey));return urls.get(fileKey);}
function pump(){
  while(active<2){
    const i=[at,at+1,...slides.keys()].find(n=>slides[n]?.state==='idle');if(i===undefined)return;
    const s=slides[i];s.state='loading';active++;
    picture(s.fileKey).then(u=>{s.img.onload=()=>{s.img.classList.add('in');s.pic.classList.remove('is-waiting');};s.img.src=u;s.state='done';if(i===0){coverUrl=u;paintCover();}})
      // A picture that fails is tried once more straight away, and again whenever its page is turned to.
      .catch(()=>{urls.delete(s.fileKey);s.tries=(s.tries||0)+1;if(s.tries<2)s.state='idle';else{s.state='failed';s.pic.classList.remove('is-waiting');}})
      .finally(()=>{active--;pump();});
  }
}
addEventListener('resize',()=>{setVh();if(built&&screen==='book'&&!$('#sb').hidden){fitWords();jump(at);}});
// The story font changes the size of the words when it arrives, so they are fitted again then.
document.fonts?.ready?.then(()=>fitWords()).catch(()=>{});

/* Delivery and pay */
const line1=$('#sb-line1'),fields=()=>({name:$('#sb-name'),line1,line2:$('#sb-line2'),town:$('#sb-town'),postcode:$('#sb-postcode')});
const tidyPostcode=v=>{v=String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');return v.length>4?v.slice(0,-3)+' '+v.slice(-3):v;};
const validPostcode=v=>/^[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}$/.test(tidyPostcode(v));
function showLine2(on){$('#sb-line2-wrap').hidden=!on;$('#sb-add-line2').hidden=on;}
function fillForm(){const r=order.recipient||{},a=r.address||{},f=fields();f.name.value=r.name||'';f.line1.value=a.line1||'';f.line2.value=a.line2||'';f.town.value=a.townOrCity||'';f.postcode.value=a.postalOrZipCode||'';county=a.stateOrCounty||'';showLine2(!!a.line2);}
$('#sb-add-line2').onclick=()=>{showLine2(true);$('#sb-line2').focus();};
// 1 Dec 2026 (Luke, on his phone: "it feels crowded when you load up the keyboard"). Typing the address is one box at a time:
// the box being typed in moves to the top of the screen, so with the keyboard up only it and the next box show, and
// the keyboard's own key moves on to the next box. After the last box the keyboard closes and the total and Pay come into view.
let focusTimer=0;
const addressBoxes=()=>$$('#sb-form input').filter(i=>i.id!=='sb-code-input'&&i.offsetParent!==null);
for(const input of $$('#sb-form input')){
  if(input.id==='sb-code-input')continue;
  input.addEventListener('keydown',e=>{
    if(e.key!=='Enter'||e.isComposing)return;
    if(input===line1&&activeHit>=0&&!$('#sb-hits').hidden)return;   // Enter is choosing a suggested address
    e.preventDefault();const boxes=addressBoxes(),next=boxes[boxes.indexOf(input)+1];
    if(next)next.focus();else{input.blur();$('#sb-paybtn').scrollIntoView({block:'center',behavior:reduceMotion?'auto':'smooth'});}
  });
  input.addEventListener('focus',()=>{
    if(finePointer)return;clearTimeout(focusTimer);
    focusTimer=setTimeout(()=>{if(document.activeElement!==input)return;const label=document.querySelector('label[for="'+input.id+'"]')||input;scrollTo({top:Math.max(0,label.getBoundingClientRect().top+scrollY-14),behavior:reduceMotion?'auto':'smooth'});},320);
  });
}
// A box that was marked stops being marked as soon as it is typed in.
for(const input of $$('#sb-form input'))input.addEventListener('input',()=>{if(input.getAttribute('aria-invalid')==='true'){input.setAttribute('aria-invalid','false');input.removeAttribute('aria-describedby');document.getElementById(input.id+'-need')?.remove();}});
$('#sb-postcode').addEventListener('blur',e=>{e.target.value=tidyPostcode(e.target.value);});
// A phone's one-tap address fill can land in the hidden second line: show it when that happens.
$('#sb-line2').addEventListener('change',e=>{if(e.target.value.trim())showLine2(true);});
function readAddress(){
  const f=fields(),missing=[];
  // Each empty box says what it needs, right under itself, and the first one is brought into view.
  const need=(input,ok,say)=>{input.setAttribute('aria-invalid',ok?'false':'true');let hint=document.getElementById(input.id+'-need');if(ok){hint?.remove();input.removeAttribute('aria-describedby');return;}if(!hint){hint=el('small','sb-need');hint.id=input.id+'-need';input.insertAdjacentElement('afterend',hint);}hint.textContent=say;input.setAttribute('aria-describedby',hint.id);missing.push(input);};
  need(f.name,!!f.name.value.trim(),'Add a name for the parcel');need(f.line1,!!f.line1.value.trim(),'Add the first line of the address');need(f.town,!!f.town.value.trim(),'Add the town or city');
  need(f.postcode,validPostcode(f.postcode.value),f.postcode.value.trim()?'Check the postcode, like YO1 7AA':'Add the postcode');
  if(missing.length){$('#sb-error').textContent=missing.length>1?'Please fill in the boxes marked above.':'Please fill in the box marked above.';missing[0].focus();missing[0].scrollIntoView({block:'center',behavior:reduceMotion?'auto':'smooth'});return null;}
  $('#sb-error').textContent='';
  if(f.line2.value.trim())showLine2(true);
  return {name:f.name.value.trim(),address:{line1:f.line1.value.trim(),line2:f.line2.value.trim(),townOrCity:f.town.value.trim(),stateOrCounty:county,postalOrZipCode:tidyPostcode(f.postcode.value),countryCode:'GB'}};
}
$('#sb-form').addEventListener('submit',async e=>{
  e.preventDefault();if(paying)return;
  if(!$('#sb-hits').hidden)closeHits();
  $('#sb-error').classList.remove('is-note');
  const recipient=readAddress();if(!recipient)return;
  // A test copy (the owner trying a customer's book) stops here. Opening a payment page would change that book:
  // it would hold the tester's address and count as "payment started", which drops the customer from our emails.
  if(testCopy){$('#sb-error').classList.add('is-note');$('#sb-error').textContent='Test copy: all filled in correctly. Pay is switched off here, so this customer’s book is not changed. On their own link it opens the secure payment page.';return;}
  paying=true;const button=$('#sb-paybtn'),text=$('#sb-paybtn-text'),shown=priceFor(size)?.total;button.disabled=true;text.textContent='Opening secure payment…';
  ping({buy:true});
  try{
    // The payment page sends the shopper back here without the key, so the browser must hold it first.
    if(linkKey&&!(await sessionReady))sessionReady=call('session',{token:linkKey}).then(()=>true,()=>false);
    await sessionReady;
    let r;
    try{r=await call('checkout',{size,recipient});}
    catch(error){
      // The book was updated since this page opened (we fixed a page, say): read it again and try once more,
      // but never at a different price from the one on screen.
      if(!/^This order changed/i.test(error.message))throw error;
      order=await call('');
      if(!buying())throw new Error('This book has changed. Please check it, then try again.');
      if(priceFor(size)?.total!==shown)throw new Error('The price has changed. Please check the new total, then press Pay again.');
      r=await call('checkout',{size,recipient});
    }
    location.assign(r.url);
  }catch(error){
    paying=false;button.disabled=false;$('#sb-error').textContent=error.message;
    try{order=await call('');}catch{}
    if(order&&buying())renderPrices();else void refresh();
  }
});
// Coming back with the phone's back key from the payment page: the button must work again and the book is re-read.
addEventListener('pageshow',e=>{if(!e.persisted||!built)return;paying=false;$('#sb-paybtn').disabled=false;void refresh();});
// A code from one of our emails.
$('#sb-code-show').onclick=()=>{$('#sb-code').hidden=false;$('#sb-code-ask').hidden=true;$('#sb-code-input').focus();};
$('#sb-code-apply').onclick=async()=>{const button=$('#sb-code-apply'),code=$('#sb-code-input').value.trim().toUpperCase();if(!code)return;button.disabled=true;try{order=await call('apply-offer',{code});$('#sb-code').hidden=true;$('#sb-error').textContent='';renderPrices();}catch(error){$('#sb-error').textContent=error.message;try{order=await call('');}catch{}}finally{button.disabled=false;}};

/* UK address finder: type the first line or a postcode, pick the address. Typing it all in always works too. */
let finderOn=false,findTimer=0,findCtl=null,hits=[],activeHit=-1;
const findNote=text=>{$('#sb-find-note').textContent=text;};
// The address box only invites a search when the search really works; otherwise it just asks for the house number and street.
const finderHint=()=>{line1.placeholder=finderOn?'Start typing, or your postcode':'House number and street';};
async function startFinder(){try{const r=await fetch('/api/address/status',{signal:AbortSignal.timeout(4000)});finderOn=r.ok&&(await r.json()).available===true;}catch{finderOn=false;}finderHint();}
function closeHits(){hits=[];activeHit=-1;$('#sb-hits').hidden=true;$('#sb-hits').replaceChildren();line1.setAttribute('aria-expanded','false');line1.removeAttribute('aria-activedescendant');}
function markHit(){[...$('#sb-hits').children].forEach((li,i)=>li.setAttribute('aria-selected',String(i===activeHit)));if(activeHit>=0)line1.setAttribute('aria-activedescendant','sb-hit-'+activeHit);else line1.removeAttribute('aria-activedescendant');}
async function searchAddress(text){
  findCtl?.abort();const ctl=findCtl=new AbortController();
  try{
    const r=await fetch('/api/address/search?q='+encodeURIComponent(text),{signal:ctl.signal}),d=await r.json().catch(()=>({}));
    if(ctl!==findCtl)return;
    // When the address service is down the shopper is told, instead of the box just doing nothing.
    if(!r.ok){if(r.status!==429){finderOn=false;finderHint();}closeHits();findNote(r.status===429?'Too many searches. Please type your address in.':'Address search isn’t working right now. Please type your address in.');return;}
    hits=d.hits||[];activeHit=-1;const list=$('#sb-hits');list.replaceChildren();findNote(hits.length?'':'No match yet. Keep typing, or type the address in yourself.');
    hits.forEach((hit,i)=>{const li=el('li','',hit.suggestion);li.id='sb-hit-'+i;li.setAttribute('role','option');li.setAttribute('aria-selected','false');li.addEventListener('pointerdown',ev=>ev.preventDefault());li.addEventListener('click',()=>pickAddress(i));list.append(li);});
    list.hidden=!hits.length;line1.setAttribute('aria-expanded',String(hits.length>0));
    // On a phone the keyboard covers the lower half of the screen: bring the box to the top so the suggestions show above it.
    if(hits.length&&!finePointer)line1.scrollIntoView({block:'start',behavior:reduceMotion?'auto':'smooth'});
  }catch(error){if(error?.name!=='AbortError')findNote('Address search isn’t working right now. Please type your address in.');}
}
async function pickAddress(i){
  const hit=hits[i];if(!hit)return;closeHits();findNote('Getting the full address…');
  try{
    const r=await fetch('/api/address/resolve?id='+encodeURIComponent(hit.id),{signal:AbortSignal.timeout(8000)}),d=await r.json().catch(()=>({}));
    if(!r.ok||!d.address)throw new Error(d.error||'That address could not be loaded. Type it in instead.');
    const a=d.address,f=fields();f.line1.value=a.line1;f.line2.value=a.line2||'';showLine2(!!a.line2);f.town.value=a.townOrCity;f.postcode.value=tidyPostcode(a.postcode);county=a.county||'';
    for(const input of [f.line1,f.town,f.postcode]){input.setAttribute('aria-invalid','false');input.removeAttribute('aria-describedby');document.getElementById(input.id+'-need')?.remove();}$('#sb-error').textContent='';findNote('');
  }catch(error){findNote(error.message);}
}
// Only real typing searches. A phone filling in a saved address must not open the list over the form.
line1.addEventListener('input',e=>{clearTimeout(findTimer);county='';const text=line1.value.trim(),typed=/^(insert(Text|CompositionText|FromPaste)|delete)/.test(e.inputType||'');if(!finderOn||!typed||text.length<3){closeHits();return;}findTimer=setTimeout(()=>searchAddress(text),250);});
line1.addEventListener('keydown',e=>{if($('#sb-hits').hidden)return;if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();activeHit=(activeHit+(e.key==='ArrowDown'?1:-1)+hits.length+1)%(hits.length+1);if(activeHit===hits.length)activeHit=-1;markHit();}else if(e.key==='Enter'&&activeHit>=0){e.preventDefault();void pickAddress(activeHit);}else if(e.key==='Escape')closeHits();});
line1.addEventListener('blur',()=>setTimeout(closeHits,150));

/* ---------- Every other state: paid, proof to check, posted ---------- */
async function showStatus(){try{await sessionReady;$('#status-view').hidden=false;paidHero();reportSale();$('#title').textContent=order.story.title;$('#content').hidden=false;$('#message').textContent='';$('#status').textContent=labels[order.status]||'Our team is checking your book';$('#format').textContent=order.label;$('#amount').textContent='£'+(order.amount/100).toFixed(2);$('#offer-box').hidden=order.paymentStatus!=='unpaid'||order.status!=='saved'||!!order.discount;$('#offer-note').textContent=order.discount?`Offer ${order.discount.code} applied. Total £${(order.amount/100).toFixed(2)}.`:'';$('#address').textContent=[order.recipient.name,...Object.values(order.recipient.address)].filter(Boolean).join(', ');$('#dedication').textContent=['A story just for '+order.names,order.senderName?'Given with love by '+order.senderName:'',order.dedication].filter(Boolean).join('\n\n');$('#pay').hidden=!(cat.checkoutEnabled&&order.paymentStatus==='unpaid'&&['saved','awaiting_payment'].includes(order.status));$('#payment-note').textContent=order.paymentStatus==='paid'?(order.paymentMode==='test'?'TEST payment only. No real payment or printing.':'Payment confirmed. Nothing prints until both approvals are complete.'):'No payment has been recorded.'+(cat.checkoutEnabled?' Continue to secure payment when ready.':' Checkout is not open yet. Your book is saved with no charge or commitment.');privateLink=(await call('return-link',{})).url;$('#private-link').textContent=privateLink;$('#private-link').href=privateLink;$('#story').replaceChildren();const reader=document.createElement('div');reader.className='story-reader';reader.tabIndex=0;reader.setAttribute('aria-label','Swipe or use arrow keys to turn story pages');const peekImg=(k,alt)=>{const img=document.createElement('img');img.src=`/api/orders/${id}/file?file=${encodeURIComponent(k)}`;img.alt=alt;img.decoding='async';return img;};if(order.peek?.cover){const article=document.createElement('article');article.className='peek-cover';const cover=document.createElement('div');cover.className='peek-cover-art';const by=document.createElement('small'),t=document.createElement('strong');by.textContent='A personalised story for '+order.names;t.textContent=order.story.title;const band=document.createElement('div');band.className='peek-cover-title';band.append(by,t);cover.append(peekImg(order.peek.cover,order.story.title+' cover'),band);article.append(cover);reader.append(article);}for(const [i,p] of order.story.spreads.entries()){const article=document.createElement('article'),folio=document.createElement('small'),text=document.createElement('p');folio.textContent=(i+1)+' of '+order.story.spreads.length;text.textContent=p.text;const art=order.peek?.scenes?.[i];if(art){article.className='peek-spread';const book=document.createElement('div'),left=document.createElement('div'),words=document.createElement('div');book.className='peek-book';left.className='peek-left';words.className='peek-words';left.append(peekImg(art,'Story page '+(i+1)+', illustrated'));words.append(text,folio);book.append(left,words);article.append(book);}else{folio.textContent='Story page '+folio.textContent;article.append(folio,text);}reader.append(article);}const nav=document.createElement('div'),prev=document.createElement('button'),next=document.createElement('button');prev.textContent='← Previous';next.textContent='Next →';prev.className=next.className='secondary';const turnStory=n=>reader.scrollBy({left:n*reader.clientWidth,behavior:'smooth'});prev.onclick=()=>turnStory(-1);next.onclick=()=>turnStory(1);reader.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();turnStory(e.key==='ArrowLeft'?-1:1);}};nav.append(prev,next);$('#story').append(reader,nav);if(order.peek){const card=$('#story-card');card.querySelector('h2').textContent=order.names+'’s book';card.classList.add('peek-card');$('#content').prepend(card);let cta=card.querySelector('.peek-pay');if(!cta){cta=document.createElement('p');cta.className='peek-pay';const goPay=document.createElement('a');goPay.href='#pay';goPay.className='button';goPay.textContent='Order the hardback, £'+(order.amount/100).toFixed(2);goPay.onclick=e=>{e.preventDefault();if(!$('#pay').hidden)$('#pay').click();else $('#pay').scrollIntoView({behavior:'smooth',block:'center'});};cta.append(goPay);card.append(cta);}}$('#proof-section').hidden=!order.proof;if(order.proof){const proofUrl=await callProofUrl();$('#proof').src=proofUrl;$('#download-proof').href=proofUrl;$('#approve').disabled=order.status!=='proof_ready';$('#proof-confirm').disabled=order.status!=='proof_ready';$('#proof-note').textContent=order.customerApproved?'You approved this version. Our team must still release it before printing.':'Printing stays on hold until you approve this proof.';}$('#shipping').hidden=!order.shipments?.length;$('#tracking').replaceChildren();for(const s of order.shipments||[]){const p=document.createElement('p');p.textContent=[s.carrier?.name||s.carrier,s.trackingNumber].filter(Boolean).join(' · ');if(s.trackingUrl&&s.trackingUrl.startsWith('https://')){const a=document.createElement('a');a.href=s.trackingUrl;a.textContent=' Track delivery';a.target='_blank';a.rel='noopener';p.append(a);}$('#tracking').append(p);}}catch(e){$('#status-view').hidden=false;$('#message').textContent=e.message;}}
// Tell Google about a real paid sale (same ID as the server feed, so it is never counted twice).
function reportSale(){if(order.paymentStatus==='paid'&&order.paymentMode==='live'&&!order.discount?.ownerTest)void window.cqMeasurement?.purchase?.({eventId:order.id,value:order.amount/100});}
function paidHero(){const early=order.paymentStatus==='paid'&&['awaiting_review','generating','building','checkout_pending'].includes(order.status);document.body.classList.toggle('is-paid',early);$('#paid-hero').hidden=!early;if(!early)return;const name=String(order.names||'').trim()||'your little one';for(const n of document.querySelectorAll('[data-paid-name]'))n.textContent=name;const possName=order.names?name+(/s$/i.test(name)?'’':'’s'):'their';for(const n of document.querySelectorAll('[data-paid-poss]'))n.textContent=possName;$('#paid-story').textContent=order.story?.title||'their storybook';$('#paid-pill').textContent=order.paymentMode==='test'?'Test payment, nothing will print':'Payment received, £'+(order.amount/100).toFixed(2);const to=order.recipient?.name,pc=order.recipient?.address?.postalOrZipCode;$('#paid-post').textContent='Printed and posted'+(to?' to '+to:'')+(pc?' in '+pc:'')+'.';}
async function callProofUrl(){return `/api/orders/${id}/file?proof=${encodeURIComponent(order.proof.hash)}`;}
$('#copy-link').onclick=async()=>{try{await navigator.clipboard.writeText(privateLink);$('#message').textContent='Private link copied.';}catch{$('#message').textContent='Copy the private link shown above.';}};
$('#refresh').onclick=refresh;$('#offer-input').value=offerFromLink;$('#apply-offer').onclick=async()=>{try{$('#apply-offer').disabled=true;const code=$('#offer-input').value.trim().toUpperCase();await call('apply-offer',{code});await refresh();$('#message').textContent='Offer applied. Check the new total before payment.';}catch(e){$('#message').textContent=e.message;}finally{$('#apply-offer').disabled=false;}};
$('#pay').onclick=async()=>{try{$('#pay').disabled=true;const r=await call('checkout',{});location.assign(r.url);}catch(e){$('#pay').disabled=false;await refresh();$('#message').textContent=e.message;}};
$('#approve').onclick=async()=>{try{if(!$('#proof-confirm').checked)throw new Error('Check every page, then tick the approval box.');$('#approve').disabled=true;await call('approve-proof',{confirm:true,proofHash:order.proof.hash});await refresh();}catch(e){$('#message').textContent=e.message;$('#approve').disabled=false;}};

(async()=>{
  setVh();
  if(!/^[a-f0-9-]{36}$/.test(id))return fail('Open the private link from your saved book.');
  // Keep the key in this browser (a cookie for this one book), so the page still opens when the payment page sends the shopper back.
  if(key)sessionReady=call('session',{token:key}).then(()=>true,()=>false);
  await refresh();
  if(order&&!testCopy&&/^CQ[A-Z0-9]{10}$/.test(offerFromLink)&&order.paymentStatus==='unpaid'&&order.status==='saved'&&!order.discount){try{await call('apply-offer',{code:offerFromLink});await refresh();if($('#sb').hidden)$('#message').textContent='Offer applied. Check the new total before payment.';}catch(e){if($('#sb').hidden)$('#message').textContent=e.message;else $('#sb-error').textContent=e.message;}}
})();
