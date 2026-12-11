const state={storyError:'',emailNeedsLink:false,pageArt:[],pageArtFor:null,previewId:null,rewritesRemaining:3,step:1,storyMode:'invent',names:'',secondName:'',age:'',mood:'adventure',ownIdea:'',details:'',storyDraft:null,storyBasis:null,storylineNeedsUpdate:false,storyPage:0,ideas:[],selected:0,photos:[],photoChecks:[],characterImages:[],product:'a4',price:29.99,postage:3.99};
const pageJobs=new Set();
const pageArtKey=()=>'reference-1:'+state.previewId;
const $=selector=>document.querySelector(selector);
const $$=selector=>[...document.querySelectorAll(selector)];
const track=(event,data={})=>{const names={story_maker_open:'maker_start',free_preview_created:'preview_success',free_preview_failed:'preview_error'};const allowed=['maker_start','photo_open','photo_picked','photo_passed','photo_failed','story_generated','story_edited','checkout_start','checkout_error','book_saved'];const value=names[event]||(event==='story_step_view'?'step_'+data.step:event==='photos_checked'?(data.passed?'photo_passed':'photo_failed'):event);if(allowed.includes(value)||/^step_(?:[1-9]|1[0-3])$/.test(value)||names[event])window.cqMeasurement?.record(value);};
track('story_maker_open',{offer:'one_page_free'});
// First-screen behaviour: how long the name page is on screen (visible time only), whether
// they typed a name, whether they pressed start, and any script error on the page. Tells a
// shopper who left in two seconds apart from one who read the page and then left.
let onFirstScreen=true,firstScreenSeconds=0;
window.cqMeasurement?.record('timer_on');
setInterval(()=>{if(!onFirstScreen||document.visibilityState!=='visible')return;firstScreenSeconds++;if([5,15,30,60].includes(firstScreenSeconds))window.cqMeasurement?.record('stay_'+firstScreenSeconds+'s');},1000);
$('#names').addEventListener('input',()=>window.cqMeasurement?.record('name_typed'),{once:true});
$('.step[data-step="1"] [data-next="2"]').addEventListener('click',()=>window.cqMeasurement?.record('start_tapped'));
// Record what went wrong, not just that something did, so the owner can tell a broken page from in-app browser noise.
addEventListener('error',e=>window.cqMeasurement?.record('page_error',`${e.message||'Error'} at ${String(e.filename||'unknown').split('/').pop().split('?')[0]||'unknown'}:${e.lineno||0}`));
addEventListener('unhandledrejection',e=>window.cqMeasurement?.record('page_error',`Promise: ${String(e.reason?.message||e.reason||'unknown')}`));

const ideaBanks={
  funny:[
    ['The Great Cake Mix-Up','A runaway birthday cake gathers a whole town for the silliest party ever.'],
    ['The Very Polite Dragon','A hiccupping dragon needs help saying excuse me without setting the curtains alight.'],
    ['Penguins at Breakfast','Three penguins arrive for pancakes and try very hard to act normal.'],
    ['The Socks That Escaped','Every missing sock has built a secret kingdom and sent an invitation to tea.'],
    ['The Moon Has the Giggles','The moon cannot stop laughing, and the stars need help getting to sleep.']
  ],
  adventure:[
    ['The Map Beneath the Moon','A silver map opens a river to a library hidden among the clouds.'],
    ['The Lantern Beyond the Woods','A small light reveals a hidden path and a lost fox waiting to be guided home.'],
    ['The Cloudship Captain','A silver cloudship lands outside with an empty captain’s chair and a storm ahead.'],
    ['The Library Beneath the Lake','A paper boat leads to a library where unfinished stories need a brave ending.'],
    ['The Mountain That Moved','A wandering mountain must be brought home before the last light leaves the valley.']
  ],
  classic:[
    ['The Little Cloud','A tiny cloud needs a kind friend to help the garden and find its family.'],
    ['The Birthday Star','A fallen star needs help finding the warmest light in the whole wide world.'],
    ['The Door in the Old Oak','A tiny garden door opens onto a kingdom preparing for its first spring.'],
    ['The Snowdrop Crown','The first flower of spring must be carried safely through a quiet, sleeping wood.'],
    ['The Little House of Light','A lonely house glows brighter with every act of kindness.']
  ]
};
let ideaOffset=0;
let photoUrls=[];

function fullNames(){return[state.names,state.secondName].filter(Boolean).join(' and ');}
function getBookSlug(){const value=fullNames().toLowerCase();if(value.includes('luke')||state.mood==='funny')return'luke';if(value.includes('noah')||state.age==='3-5'||state.mood==='classic')return'noah';return'amara';}
function updateCover(){const ready=!!state.characterImages[0];$('#mini-cover').hidden=!ready;$('.story-side .gift-page-preview').hidden=ready;$('#mini-cover-art').src=state.characterImages[0]||'assets/storybook.webp';$('#cover-caption').textContent=ready?'Your character, cover design follows after payment':'Your inside gift page';$('#mini-cover-art').alt='Your illustrated character';}
function updateGiftPage(){
 const name=$('#names').value.trim()||'Someone special',sender=$('#sender-name').value.trim(),message=$('#dedication').value.trim();
 $$('[data-gift-name]').forEach(el=>el.textContent=name);
 $$('[data-gift-sender]').forEach(el=>{el.textContent=sender?'Given with love by '+sender:'';el.hidden=!sender;});
 $$('[data-gift-message]').forEach(el=>{el.textContent=message;el.hidden=!message;});
}

// Tap-to-choose interests. Choices are written into the description box as one plain
// sentence ("Loves football and baking."), so the story, the draft and the checks all
// keep reading a single field.
const LIKES={child:['Football','Dinosaurs','Unicorns','Animals','Space','Baking','Dancing','Superheroes','Princesses','Trains','Pirates','Drawing'],
  grown:['Football','Cooking','Gardening','Travel','Music','Dogs','Cats','Golf','Fishing','Running','Films','Books']};
const LIKE_SENTENCE=/^Loves ([^.]+)\.\s*/;
function readLikes(text){const found=LIKE_SENTENCE.exec(text);return {items:found?found[1].split(/,\s*|\s+and\s+/).map(v=>v.trim()).filter(Boolean):[],rest:found?text.slice(found[0].length):text};}
function writeLikes(items,rest){const list=items.length>1?items.slice(0,-1).join(', ')+' and '+items[items.length-1]:items[0]||'';return [list&&`Loves ${list}.`,rest.trim()].filter(Boolean).join(' ');}
function syncLikes(){
  const box=$('#like-chips'),field=$('#personal-details');if(!box||!field)return;
  const set=state.age==='teen-adult'?'grown':'child';
  if(box.dataset.set!==set){box.dataset.set=set;box.replaceChildren(...LIKES[set].map(label=>{const chip=document.createElement('button');chip.type='button';chip.className='like-chip';chip.textContent=label;chip.dataset.like=label.toLowerCase();return chip;}));}
  const chosen=new Set(readLikes(field.value).items.map(v=>v.toLowerCase()));
  for(const chip of box.children)chip.setAttribute('aria-pressed',String(chosen.has(chip.dataset.like)));
  const picked=[...box.children].filter(chip=>chosen.has(chip.dataset.like)).length,count=$('#love-count');
  if(count)count.textContent=picked?`${picked} picked`:'Tap two or three';
  const first=(niceName($('#names').value.trim()).split(/\s+/)[0])||'them',line=$('#love-line');
  if(line){const items=readLikes(field.value).items.map(v=>v.toLowerCase());const list=items.length>1?items.slice(0,-1).join(', ')+' and '+items[items.length-1]:items[0];
   line.textContent=list?`A story about ${first}, ${list}.`:`A story about ${first} and…`;line.classList.toggle('empty',!list);}
  const extra=$('#love-extra');if(extra){extra.placeholder=`For example, ${first==='them'?'they':first} wants to be a vet.`;if(document.activeElement!==extra)extra.value=readLikes(field.value).rest;}
}
function toggleLike(like){
  const field=$('#personal-details'),{items,rest}=readLikes(field.value);
  const at=items.findIndex(v=>v.toLowerCase()===like);
  if(at>=0)items.splice(at,1);else items.push(like);
  field.value=writeLikes(items,rest).slice(0,800);
  $('#step-9-error').textContent='';
  field.dispatchEvent(new Event('input',{bubbles:true}));
}

function updateLive(){
  updateGiftPage();if(typeof paintHardback==='function')paintHardback();
  state.names=niceName($('#names').value.trim());
  state.secondName=$('#second-person').hidden?'':$('#second-name').value.trim();
  state.age=($('input[name="age"]:checked')||{}).value||'';
  syncLikes();
  state.mood=($('input[name="mood"]:checked')||{}).value||'adventure';
  state.details=state.storyMode==='plot'?'':$('#personal-details').value.trim();
  $('#live-name').textContent=(fullNames()||'Someone special').toUpperCase();
  $$('[data-first-name]').forEach(el=>el.textContent=state.names||'them');$('#first-page-title').textContent=state.names?`${state.names}’s book.`:'Their book.';
  fitCoverName();
  const ageLabels={'3-5':'Age 3–5','6-8':'Age 6–8','9-11':'Age 9–11','9-12':'Age 9–12','teen-adult':'Teen or adult'};
  $('#live-age').textContent=ageLabels[state.age]||'Your reader';
  $('#live-mood').textContent=state.mood==='own'?'Their own idea':state.mood[0].toUpperCase()+state.mood.slice(1);
  const chosen=state.ideas[state.selected];
  $('#live-title').textContent=state.storyDraft?.title||(state.mood==='own'?'Their own adventure':chosen?.[0]||ideaBanks[state.mood]?.[0]?.[0]||'Their own story');
  updateCover();
  updateStoryGate();
}

function scrollToStepTop(number){
  document.activeElement?.blur();
  const heading=[...document.querySelectorAll(`.step[data-step="${number}"] h1,.step[data-step="${number}"] h2`)].find(el=>el.getClientRects().length);
  if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}
  const resetScroll=()=>{if(state.step!==number)return;$('.step-panel').scrollTop=0;if(!matchMedia('(max-width:780px)').matches)window.scrollTo({top:0,left:0,behavior:'instant'});};
  resetScroll();requestAnimationFrame(resetScroll);
}

// Names typed in lower case ("luke craven") show and print as "Luke Craven". Capitals already typed are kept.
function niceName(v){return v.replace(/(^|[\s\-'’])(\p{Ll})/gu,(m,a,b)=>a+b.toUpperCase());}
function showStep(number){
  const order=[1,2,9,8,5,6,11];
  number={3:9,13:11,12:9,7:11,10:5}[number]||number;
  if(!order.includes(number)&&number!==4)number=1;
  const previous=state.step;
  if(number===2)syncEarlyEmail();
  document.documentElement.style.setProperty('--step-direction',order.indexOf(number)<order.indexOf(previous)?'-1':'1');
  state.step=number;keepStepFields();
  if(number===2){updatePhotoGate();renderPhotoThumbnails(state.photos);}
  if(number===11){updateProduct();defaultSendTo();updateSendTo(true);showKnownEmail();if(previous!==11){followupStage('size');delete $('.step[data-step="11"]').dataset.stage;payStage();}}
  if(number===9)configureBrief();
  $$('.step').forEach(step=>{const active=Number(step.dataset.step)===number;step.hidden=!active;step.classList.toggle('active',active);});
  $$('.journey-step').forEach(item=>{const n=Number(item.dataset.progress);const at=order.indexOf(number===4?5:number);item.classList.toggle('active',order.indexOf(n)===at);item.classList.toggle('done',order.indexOf(n)<at);});
  const names={1:'Their name',9:'Their story',8:'Reading age',2:'Their photo',4:'Their story',5:'Their book',6:'Book size',11:'Delivery and pay'};
  const visibleStep=order.indexOf(number===4?5:number)+1;$('#progress-num').textContent=visibleStep;$('#progress-name').textContent=`Step ${visibleStep} of ${order.length}: ${names[number]}`;$('#progress-fill').style.width=`${visibleStep/order.length*100}%`;
  $('.journey').setAttribute('aria-label',`Step ${visibleStep} of ${order.length}: ${names[number]}`);
  if(number===11)queueMicrotask(()=>void prepareAddressStep());
  document.body.dataset.step=number;
  if(number===4&&state.storyDraft)requestAnimationFrame(()=>turnStoryPage(state.storyPage,'instant'));
  if(number===5||number===6||number===11)void refreshHold();else document.body.classList.remove('hold-on');
  if(number===5){ensurePreview();updateReveal();updateXmas();if(state.characterImages[0])renderPreviewBook();updateMeet();}
  if(number===13)renderGiftBook();
  renderSideBook();
  if([4,5,11].includes(number))void drawPages();
  scrollToStepTop(number);
  if(number===6)followupStage('size');
  if(number===6){const f=(state.names||'').trim().split(/\s+/)[0];$('#size-name').textContent=f?f+'\u2019s':'their';requestAnimationFrame(observeBookPrice);}
  onFirstScreen=number===1;
  track('story_step_view',{step:number});
  window.dispatchEvent(new Event('cq-draft-change'));
}

function configureBrief(){
 const picked=$('input[name="story-mode"]:checked');if(picked)state.storyMode=picked.value;
 const own=state.storyMode==='plot';
 // Nothing shows until they choose: write it for me (tap what they love) or I have an idea (say what happens).
 $('#interests-options').hidden=!picked||own;$('#own-options').hidden=!picked||!own;
 $('#brief-intro').textContent=own?'What should happen? Even one sentence is enough.':'What do they love? Tap a few.';
 $('#brief-help-copy').textContent=own?'Who is the hero? What do they want? What goes wrong? For example: they score the winning goal at Wembley, but their lucky boots have gone missing.':'Say who they are (a child, a grown-up or a pet), one or two things they love, and anything you’d like to happen.';
}
function validBrief(){
 const field=state.storyMode==='plot'?$('#own-idea'):$('#personal-details');
 if(field.value.trim())return true;
 showStep(9);$('#step-9-error').textContent=state.storyMode==='plot'?'Give us a sentence about what should happen.':'Tap one thing they love, or write a line about them.';field.focus();return false;
}
function buildIdeas(){
 if(state.storyMode==='plot'){const own=$('#own-idea').value.trim(),about=$('#personal-details');if(own&&!about.value.trim())about.value=own;state.storyMode='invent';state.details=about.value.trim();}
 state.ideas=[['Their own adventure',state.storyMode==='plot'?$('#own-idea').value.trim():'Write the story from this description of them. If it says what should happen, follow that. Otherwise invent a simple, believable plot built around the one or two strongest details. Leave other details out rather than cramming them in, and do not substitute an unrelated stock plot.']];
 state.selected=0;configureBrief();updateLive();
}

let storyWriting=false,storyRequest=0;
function storyBasis(){return JSON.stringify({names:state.names,secondName:state.secondName,age:state.age,mood:state.mood,details:state.details,idea:state.storyMode==='plot'?$('#own-idea').value.trim():'Write the story from this description of them. If it says what should happen, follow that. Otherwise invent a simple, believable plot built around the one or two strongest details. Leave other details out rather than cramming them in, and do not substitute an unrelated stock plot.'});}
function draftValid(story){return Boolean(typeof story?.title==='string'&&story.title.trim()&&story.title.length<=120&&typeof story?.synopsis==='string'&&story.synopsis.trim()&&story.synopsis.length<=600&&Array.isArray(story.spreads)&&story.spreads.length===10&&story.spreads.every(page=>typeof page?.text==='string'&&page.text.trim()&&page.text.length<=1500&&typeof page?.image_scene==='string'&&page.image_scene.trim()&&page.image_scene.length<=800));}
function updateStoryGate(){
  const outdated=Boolean(state.storyDraft&&(state.storyBasis!==storyBasis()||state.storylineNeedsUpdate));
  $('#story-outdated').hidden=!outdated;
  $('#story-outdated').textContent=state.storylineNeedsUpdate?'You changed the storyline. Choose Rewrite story to update the pages before continuing.':'You changed their details or starting idea. Your draft is still here. Choose Rewrite story before continuing.';
  $('#use-story').disabled=storyWriting||!draftValid(state.storyDraft)||outdated;
  $('#use-story').hidden=!draftValid(state.storyDraft)||outdated;
  $('#generate-story').hidden=draftValid(state.storyDraft)&&!outdated;
  $('#generate-story').disabled=storyWriting;
  $('#revise-story').disabled=storyWriting||state.rewritesRemaining<=0;
  $('#rewrite-label').textContent=state.rewritesRemaining>0?`Rewrite story · ${state.rewritesRemaining} left`:'No rewrites left · you can still edit';
  $('#generate-story').textContent=storyWriting?'Writing your story…':state.storyDraft?'Update my story':'Write their story';
}
function invalidatePreview(){state.characterImages=[];state.pageArt=[];state.previewId=null;$('#sent-line').hidden=true;$('#choose-book').disabled=true;}
function editDraft(){
  if(!state.storyDraft)return;
  state.storyDraft.title=$('#story-title').value;
  if(state.storyDraft.synopsis!==$('#story-synopsis').value)state.storylineNeedsUpdate=true;
  state.storyDraft.synopsis=$('#story-synopsis').value;
  $$('#story-pages textarea').forEach((field,index)=>{state.storyDraft.spreads[index].text=field.value;});
  track('story_edited');updateLive();
}
function updateStoryPage(index){
  const total=state.storyDraft?.spreads.length||0;
  state.storyPage=Math.max(0,Math.min(index,total-1));
  $('#story-page-position').textContent=`Page ${state.storyPage+1} of ${total}`;
  $('#story-previous').disabled=state.storyPage===0;
  $('#story-next').disabled=state.storyPage>=total-1;
  $$('#story-pages .story-page').forEach((page,i)=>{page.inert=i!==state.storyPage;page.setAttribute('aria-hidden',String(i!==state.storyPage));});
}
function turnStoryPage(index,behavior){
  const pages=$('#story-pages');if(!state.storyDraft||!pages.clientWidth)return;
  updateStoryPage(index);
  pages.scrollTo({left:state.storyPage*pages.clientWidth,behavior:behavior||(matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth')});
}
function renderStoryDraft(){
  const story=state.storyDraft;$('#story-editor').hidden=false;$('#story-summary').textContent=story.synopsis;
  $('#story-title').value=story.title;$('#story-synopsis').value=story.synopsis;
  const pages=$('#story-pages');pages.replaceChildren();
  story.spreads.forEach((page,index)=>{
    const panel=document.createElement('article');panel.className='story-page';panel.setAttribute('role','group');panel.setAttribute('aria-roledescription','page');panel.setAttribute('aria-label',`Page ${index+1} of ${story.spreads.length}`);
    const folio=document.createElement('p');folio.className='story-page-folio';folio.textContent=`Page ${index+1}`;
    const label=document.createElement('label');label.htmlFor=`story-page-${index+1}`;label.textContent=`Story text for page ${index+1}`;
    label.className='story-page-label';
    const field=document.createElement('textarea');field.id=label.htmlFor;field.rows=6;field.readOnly=true;field.maxLength=1500;field.value=page.text;field.addEventListener('input',editDraft);
    const edit=document.createElement('button');edit.type='button';edit.className='edit-page';edit.textContent='Edit text';edit.addEventListener('click',()=>{field.readOnly=!field.readOnly;edit.textContent=field.readOnly?'Edit text':'Done';if(!field.readOnly)field.focus({preventScroll:true});});
    const art=document.createElement('figure');art.className='page-art';art.dataset.page=index;if(index>2){art.classList.add('later');art.innerHTML='<span>Picture drawn after you order</span>';}panel.append(art,edit,label,field);pages.append(panel);
  });
  turnStoryPage(state.storyPage,'instant');
  updateLive();paintPageArt();
}
async function writeStory(revision=false){
  if(storyWriting)return;
  if(revision&&state.rewritesRemaining<=0)return;
  updateLive();if(!validBrief())return;
  const error=$('#step-4-error');error.textContent='';
  const basis=JSON.parse(storyBasis());
  if(!basis.age){showStep(8);$('#step-8-error').textContent='Tap their age first.';return;}
  if(!basis.names){showStep(1);$('#step-1-error').textContent='Type their first name to start.';$('#names').focus();return;}
  if(!basis.idea){error.textContent='Add a starting idea before generating the story.';$('#own-idea').focus();return;}
  if(revision&&!draftValid(state.storyDraft)){error.textContent='Keep a title, storyline and words on all ten pages before updating the story.';return;}
  const changes=revision?$('#story-changes').value.trim():'';
  const capturedBasis=storyBasis(),request=++storyRequest;
  const previous=revision?JSON.parse(JSON.stringify(state.storyDraft)):null;
  storyWriting=true;updateStoryGate();
  $('#story-writing-status').textContent=revision?'Updating the story. Your current version stays below.':'';const stopQuill=()=>{};state.storyError='';updateReveal();
  $$('#story-editor input,#story-editor textarea').forEach(field=>field.disabled=true);
  try{
    const response=await fetch('/api/generate-story',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...basis,changes,previousStory:previous}),signal:AbortSignal.timeout(85000)});
    const result=await response.json().catch(()=>({}));
    if(Number.isInteger(result.rewritesRemaining))state.rewritesRemaining=result.rewritesRemaining;
    window.dispatchEvent(new Event('cq-draft-change'));
    if(!response.ok||result.ok!==true||!draftValid(result.story))throw new Error(result.error||'The story did not finish. Your current draft has not changed. Please try again.');
    if(request!==storyRequest||capturedBasis!==storyBasis())throw new Error('Your details changed while we were writing. Your draft has not changed. Generate again with the latest details.');
    if(!revision)state.storyPage=0;
    state.storyDraft=result.story;state.storyBasis=capturedBasis;state.storylineNeedsUpdate=false;renderStoryDraft();
    window.dispatchEvent(new Event('cq-draft-change'));$('#story-changes').value='';$('#story-writing-status').textContent='';
    track('story_generated');void drawPages();if(!revision){$('#story-editor').open=false;if(state.characterImages.length)renderPreviewBook();else if(state.step===5)ensurePreview();}else{renderPreviewBook();$('#story-editor').open=true;$('.rewrite-options').open=false;}
  }catch(cause){error.textContent=cause.name==='TimeoutError'?'The story took too long. Your draft has not changed. Please try again.':cause.message||'We could not write the story. Your draft has not changed.';$('#story-writing-status').textContent='';if(!revision)state.storyError=error.textContent;}
  finally{stopQuill();storyWriting=false;$$('#story-editor input,#story-editor textarea').forEach(field=>field.disabled=false);updateStoryGate();updateReveal();}
}

// Story wait: a Craven & Quill quill writes the opening lines about the child while the story is written.
let quillRun=0;
const QUILL='<svg class="quill" viewBox="0 0 64 64" aria-hidden="true"><path class="quill-feather" d="M60 3C40 5 24 16 16 33c-3 7-4 12-4 15l5-3c2-9 9-17 18-23-6 7-10 13-12 20 9-5 18-14 25-27 3-5 7-9 12-12z"/><path class="quill-shaft" d="M12 48 3 61"/><path class="quill-nib" d="M5 58l-2 4 4-2z"/></svg>';
function quillDesk(){
  const desk=$('#quill-desk'),out=$('#quill-lines');if(!desk||!out)return()=>{};
  const run=++quillRun,first=(($('#names').value||'').trim().split(/,|&| and /i)[0]||'').trim(),name=first?first.charAt(0).toUpperCase()+first.slice(1):'our hero';
  const raw=(($('#personal-details').value||'').trim()||($('#own-idea')?.value||'').trim()).replace(/\s+/g,' ');
  let loves=raw.replace(/^loves?\s+/i,'').replace(/[.!]+$/,'');if(loves.length>70)loves=loves.slice(0,70).replace(/\s+\S*$/,'')+'…';
  const lines=['Once upon a time,','there was a hero called '+name+'.',loves?(/^(loves?|likes?)\b/i.test(raw)||!/\b(loves?|likes?)\b/i.test(raw)?name+' loved '+loves.charAt(0).toLowerCase()+loves.slice(1)+'.':raw):name+' was ready for anything.','And today, an adventure begins…'];
  out.innerHTML='';const pen=document.createElement('span');pen.className='quill-pen';pen.innerHTML=QUILL;
  desk.hidden=false;
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(calm){lines.forEach(l=>{const d=document.createElement('span');d.className='quill-line';d.textContent=l;out.append(d);});return()=>{quillRun++;desk.hidden=true;};}
  (async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms));
    while(run===quillRun){out.textContent='';
      for(const l of lines){if(run!==quillRun)return;const d=document.createElement('span');d.className='quill-line';const t=document.createTextNode('');d.append(t,pen);out.append(d);
        for(const ch of l){if(run!==quillRun)return;t.data+=ch;await wait(ch===' '?40:/[,.…]/.test(ch)?260:55+Math.random()*45);}await wait(380);}
      await wait(2600);}})();
  return()=>{quillRun++;desk.hidden=true;};
}

// (1 Dec 2026) The old size-page book drawing was removed: its leftover code threw an error each time a shopper switched A4/A5.

// Delivery: send straight to the child or to the buyer first. Prefills the child's name when sending to them.
function updateSendTo(entering){const to=$('input[name="send-to"]:checked')?.value||'them',field=$('#recipient-name'),child=fullNames();
  document.querySelectorAll('[data-send-name]').forEach(el=>el.textContent=child||'them');
  $('#recipient-name-label').textContent='Name on the parcel';
  const set=v=>{field.value=v;field.dispatchEvent(new Event('input',{bubbles:true}));};
  if(to==='them'&&child&&(!field.value.trim()||!entering&&field.dataset.autofill==='me')){set(child);field.dataset.autofill='them';}
  else if(to==='me'&&!entering&&field.dataset.autofill==='them'){set('');field.dataset.autofill='me';field.focus();}
  else if(entering&&!field.value.trim()&&to==='them'&&child){set(child);field.dataset.autofill='them';}}
// The delivery page is two short screens: first who it goes to, then the address and payment.
// 28 Nov 2026: tell the server they reached the size or pay page (stalled-checkout email, Luke's whole-book list).
function followupStage(stage){const email=$('#email').value.trim().toLowerCase();if(!state.previewId||!validPreviewEmail())return;fetch('/api/orders/followup-stage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,previewId:state.previewId,stage}),keepalive:true}).catch(()=>{});}
// 10 Dec 2026 (Luke): recordings showed everyone who reached the three delivery screens typing an address and leaving.
// It is now one screen: their cover and total, a short address (postcode first, the town fills itself in) and Pay.
// The funnel keeps its two counts: step 7 when they reach the screen, step 12 once the address is complete.
let addressDoneTracked=false;
function addressComplete(){return ['recipient-name','address-line1','town','postcode'].every(id=>$('#'+id).value.trim())&&validUkPostcode($('#postcode').value);}
function noteAddressDone(){if(addressDoneTracked||state.step!==11||!addressComplete())return;addressDoneTracked=true;track('story_step_view',{step:12});}
function payStage(){
 const page=$('.step[data-step="11"]'),fresh=page.dataset.stage!=='review';page.dataset.stage='review';
 $('#step-11-title').textContent='Ready to order';fillReadyToOrder();
 if(fresh&&state.step===11){followupStage('pay');scrollToStepTop(11);track('story_step_view',{step:7});noteAddressDone();}
}
// 4 Dec 2026 (Luke): the address is its own screen; "Ready to order" then shows their own cover, title and where it goes.
function fillReadyToOrder(){
 const art=state.characterImages?.[0],title=String(state.storyDraft?.title||'').trim(),first=(state.names||'').trim().split(/\s+/)[0];
 $('#rb-art').hidden=!art;if(art&&$('#rb-art').getAttribute('src')!==art)$('#rb-art').src=art;
 $('#rb-cover-title').textContent=title;$('#rb-title').textContent=title||(first?`${first}\u2019s book`:'Their book');
 $('#rb-size').textContent=$('#order-label').textContent||'';
 const v=id=>$('#'+id).value.trim();
 $('#rb-to').textContent=[v('recipient-name'),[v('address-line1'),v('address-line2'),v('town')].filter(Boolean).join(', ')+' '+tidyPostcode(v('postcode'))].filter(x=>x.trim()).join(', ');
}
function goToReview(){
 const invalid=['recipient-name','address-line1','town','postcode'].find(id=>!$('#'+id).value.trim());
 if(invalid){$('#step-11-error').textContent='Complete the UK delivery address.';$('#'+invalid).focus();return;}
 if(!validUkPostcode($('#postcode').value)){$('#step-11-error').textContent='Check the postcode. It should look like YO1 7AA.';if(addressFinder.mode!=='manual')setAddressMode('manual');$('#postcode').focus();return;}
 $('#postcode').value=tidyPostcode($('#postcode').value);$('#step-11-error').textContent='';
 document.activeElement?.blur?.();updateProduct();payStage('review');
}
$('#to-review').addEventListener('click',goToReview);
$('#postcode').addEventListener('keydown',event=>{if(event.key==='Enter'&&$('.step[data-step="11"]').dataset.stage==='where'){event.preventDefault();goToReview();}});
$('#back-where').addEventListener('click',()=>payStage('where'));
$('#rb-change').addEventListener('click',()=>payStage('where'));
async function goToAddress(){
 if(!validPreviewEmail()){$('#step-10-error').textContent='Enter your email so we can send your receipt and proof.';$('#email').focus();return;}
 if(!await saveEmailOnce())return;
 payStage('where');
}
$('#to-address').addEventListener('click',()=>void goToAddress());
$('#back-who').addEventListener('click',()=>payStage('who'));
// Tapping a choice moves straight on once we already have their email.
$$('.send-option').forEach(option=>option.addEventListener('click',()=>{if(state.step===11&&validPreviewEmail())setTimeout(()=>void goToAddress(),280);}));
let sendToChosen=false;
function defaultSendTo(){if(sendToChosen)return;const want=state.age==='teen-adult'?'them':'me';const radio=$(`input[name="send-to"][value="${want}"]`);if(radio&&!radio.checked){radio.checked=true;const field=$('#recipient-name');if(field.dataset.autofill){field.value='';delete field.dataset.autofill;}}}
document.querySelectorAll('input[name="send-to"]').forEach(r=>r.addEventListener('change',event=>{if(event.isTrusted)sendToChosen=true;updateSendTo(false);}));
$('#recipient-name').addEventListener('input',e=>{if(e.isTrusted)delete $('#recipient-name').dataset.autofill;});
$('#personal-details').addEventListener('input',updateLive);
// The visible box holds only the extra words; the picked loves live in the chips, and both are joined into the one stored field.
$('#love-extra')?.addEventListener('input',e=>{const field=$('#personal-details');field.value=writeLikes(readLikes(field.value).items,e.target.value).slice(0,800);$('#step-9-error').textContent='';field.dispatchEvent(new Event('input',{bubbles:true}));});
$('#own-idea').addEventListener('input',updateLive);
$('#story-title').addEventListener('input',editDraft);$('#story-synopsis').addEventListener('input',editDraft);
$('#generate-story').addEventListener('click',()=>{
  updateLive();if(!validBrief())return;
  if(!JSON.parse(storyBasis()).idea){$('#step-4-error').textContent='Add a starting idea first.';$('#own-idea').focus();return;}
  void writeStory(draftValid(state.storyDraft));
});
// Email sits on the pay screen. It is saved as soon as a valid address is typed, so a shopper who
// stops before paying can still be reminded and is counted as a signup.
let savedEmail='';
async function saveEmailOnce(){
  const email=$('#email').value.trim().toLowerCase();
  if(!validPreviewEmail()||email===savedEmail)return true;
  try{await capturePreviewEmail();savedEmail=email;recordQuote();$('#step-10-error').textContent='';return true;}
  catch(error){$('#step-10-error').textContent=error.message||'We could not save your email. Please try again.';return false;}
}
function recordQuote(){
  if(!state.previewId||!validPreviewEmail())return;
  const body={...quoteContact(),size:state.product,pricePence:Math.round(state.price*100),names:fullNames()||state.names||'',title:state.storyDraft?.title||''};
  const key=JSON.stringify([JSON.stringify(quoteContact()),body.size,body.pricePence]);if(lastQuoteKey===key)return;lastQuoteKey=key;
  window.cqMeasurement?.record('price_visible');
  saveQueue=saveQueue.then(()=>postQuote('quote-view',body)).catch(()=>{if(lastQuoteKey===key)lastQuoteKey='';});
}
$('#email').addEventListener('change',()=>{void saveEmailOnce();});
// The email is asked for on the photo page, just before the character is drawn, so everyone who gets a
// character can be sent a link back to it. It is copied into the pay screen's email box, which stays editable.
const earlyEmail=$('#early-email');
earlyEmail.addEventListener('input',()=>{$('#email').value=earlyEmail.value.trim().toLowerCase();$('#step-2-error').textContent='';});
function syncEarlyEmail(){if($('#email').value&&earlyEmail.value.trim().toLowerCase()!==$('#email').value.trim().toLowerCase())earlyEmail.value=$('#email').value;$('#early-email-label').textContent=`Where shall we send ${state.names||'their'}${state.names?'’s':''} character?`;}
// Once the character exists, email the link back to it. One email per character, never repeated.
async function sendPreviewLink(){
  const id=state.previewId,email=$('#email').value.trim().toLowerCase();
  if(!id||!validPreviewEmail()||state.previewEmailed===id)return;
  state.previewEmailed=id;
  try{
    if(state.emailNeedsLink||email!==savedEmail){await capturePreviewEmail(state.emailNeedsLink);savedEmail=email;}
    recordQuote();
    if(await window.cqEmailDraft()){$('#sent-line').textContent=`We’ve emailed a link to this book to ${email}.`;$('#sent-line').hidden=false;}
  }catch{state.previewEmailed=null;}
}
$('#email').addEventListener('blur',()=>{void saveEmailOnce();});
// 28 Nov (Luke): for shoppers not ready to buy. Emails the private link to their saved book (same email as the
// automatic one); the chase emails follow from there. The server allows one send a minute.
$('#email-book').addEventListener('click',async()=>{
  const button=$('#email-book'),label=$('#email-book-text'),email=$('#email').value.trim().toLowerCase();
  if(!validPreviewEmail()||!state.previewId){label.textContent='Add your email on the photo page first';return;}
  button.disabled=true;label.textContent='Sending…';track('email_book_tap');
  try{
    if(state.emailNeedsLink||email!==savedEmail){await capturePreviewEmail(state.emailNeedsLink);savedEmail=email;}
    const sent=await window.cqEmailDraft();
    label.textContent=sent?`Sent to ${email}. Check your inbox.`:'Saved, but the email failed. Tap to try again.';
    button.classList.toggle('done',sent);if(!sent)button.disabled=false;
  }catch(e){label.textContent=/minute/.test(e.message)?'Already sent. Check your inbox.':'Could not send. Tap to try again.';button.disabled=false;}
});
$('#edit-words').addEventListener('click',()=>{$('#story-editor').open=true;showStep(4);});
$('#revise-story').addEventListener('click',()=>{void writeStory(true);});
$('#story-previous').addEventListener('click',()=>turnStoryPage(state.storyPage-1));
$('#story-next').addEventListener('click',()=>turnStoryPage(state.storyPage+1));
$('#story-pages').addEventListener('scroll',()=>{const pages=$('#story-pages');if(pages.clientWidth&&state.storyDraft)updateStoryPage(Math.round(pages.scrollLeft/pages.clientWidth));},{passive:true});
$('#story-pages').addEventListener('keydown',event=>{
  if(event.target.matches('input,textarea,button')||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  event.preventDefault();
  if(event.key==='Home'||event.key==='End')turnStoryPage(event.key==='Home'?0:state.storyDraft.spreads.length-1,'instant');
  else turnStoryPage(state.storyPage+(event.key==='ArrowLeft'?-1:1));
});
new ResizeObserver(()=>turnStoryPage(state.storyPage,'instant')).observe($('#story-pages'));

// iPhone AutoFill on the delivery step can quietly fill fields on other, hidden steps too, turning the
// hero's first name into the buyer's contact name. Only take changes to these fields while their own
// step is on screen; anything else is put back.
const stepFields=['names','second-name','sender-name','dedication'].map(id=>$('#'+id));
const keptFieldValues=new Map();
function keepStepFields(){stepFields.forEach(field=>keptFieldValues.set(field,field.value));}
stepFields.forEach(field=>field.addEventListener('input',event=>{
  if(!field.closest('.step').hidden){keptFieldValues.set(field,field.value);return;}
  event.stopImmediatePropagation();field.value=keptFieldValues.get(field)??'';
}));
keepStepFields();
$('#names').addEventListener('input',updateLive);
$('#sender-name').addEventListener('input',()=>{updateGiftPage();updateGiftBook();});
$('#dedication').addEventListener('input',()=>{updateGiftPage();updateGiftBook();});
$('#second-name').addEventListener('input',updateLive);
$$('input[name="age"]').forEach(input=>input.addEventListener('change',updateLive));
$('#like-chips').addEventListener('click',event=>{const chip=event.target.closest('.like-chip');if(chip)toggleLike(chip.dataset.like);});
$$('input[name="mood"]').forEach(input=>input.addEventListener('change',()=>{ideaOffset=0;buildIdeas();}));

$$('[data-prompt]').forEach(button=>button.addEventListener('click',()=>{$('#own-idea').value=button.dataset.prompt;updateLive();$('#own-idea').focus();}));

async function inspectPhoto(file){
  const allowed=['image/jpeg','image/png','image/webp'];
  if(!allowed.includes(file.type))return{pass:false,message:'Use a JPG, PNG or WebP image.'};
  let bitmap;
  try{bitmap=await window.cqPhotoUpload.decode(file);}catch{return{pass:false,message:'This image could not be read. Try another file.'};}
    const canvas=document.createElement('canvas');const size=180;canvas.width=size;canvas.height=size;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0,size,size);bitmap.close?.();
  const data=ctx.getImageData(0,0,size,size).data;let light=0,contrast=0,edges=0;const grey=[];
  for(let index=0;index<data.length;index+=4){const value=.299*data[index]+.587*data[index+1]+.114*data[index+2];grey.push(value);light+=value;}
  light/=grey.length;for(const value of grey)contrast+=(value-light)*(value-light);contrast=Math.sqrt(contrast/grey.length);
  for(let y=1;y<size-1;y++){for(let x=1;x<size-1;x++){const index=y*size+x;edges+=Math.abs(4*grey[index]-grey[index-1]-grey[index+1]-grey[index-size]-grey[index+size]);}}
  edges/=((size-2)*(size-2));
  if(light<45||light>225)return{pass:false,message:'The face is too dark or washed out. Use an evenly lit photo.'};
  if(contrast<22||edges<9)return{pass:false,message:'The photo is too soft. Use a sharper, clearer photo.'};
  let faceMessage='Light and sharpness passed. Confirm the face manually below.';
  if('FaceDetector' in window){
    try{const detector=new FaceDetector({fastMode:true,maxDetectedFaces:5});const image=await createImageBitmap(file);const faces=await detector.detect(image);image.close();if(faces.length>1)return{pass:false,message:'More than one face was found. Upload one person per photo.'};faceMessage=faces.length?'One clear face found. Confirm it manually below.':'Light and sharpness passed. For a person, make sure the face is clear. Pets are welcome too.';}catch{}
  }
  return{pass:true,message:faceMessage};
}

// The email was asked for on the photo page, so the pay page shows it instead of asking again.
function showKnownEmail(){
 const known=validPreviewEmail();
 $('#preview-email-wrap').hidden=known;$('#email-known').hidden=true;
 if(known)$('#email-known-addr').textContent=$('#email').value.trim();
}
$('#email-change').addEventListener('click',()=>{$('#preview-email-wrap').hidden=false;$('#email-known').hidden=true;$('#email').focus();});
function validPreviewEmail(){
  const email=$('#email').value.trim();
  return email.length<=254&&/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(email)&&$('#email').validity.valid;
}
function validPhotoCount(){return state.secondName?state.photos.length===2:state.photos.length>=1&&state.photos.length<=3;}
function updatePhotoGate(){
  const requiredCount=$('#second-person').hidden?1:2;
  const ready=validPhotoCount()&&state.photoChecks.length===state.photos.length&&state.photoChecks.every(check=>check.pass)&&$('#photo-permission').checked;
  $('#photo-continue').disabled=!ready;
  $('#extra-photo-wrap').hidden=!state.photos.length||!!state.secondName;$('#extra-photos').disabled=state.photos.length>=3;
  $('.extra-photo-label').textContent=state.photos.length>=3?'Three reference photos added':`+ Add ${3-state.photos.length} more for a better likeness (optional)`;
}
$('#photo-permission').addEventListener('change',updatePhotoGate);
$('#email').addEventListener('input',()=>{updatePhotoGate();$('#step-2-error').textContent='';});
$('#email').addEventListener('change',updatePhotoGate);

function renderPhotoThumbnails(files){
  photoUrls.forEach(URL.revokeObjectURL);photoUrls=[];$('#photo-list').replaceChildren();
  files.forEach((file,index)=>{const url=URL.createObjectURL(file);photoUrls.push(url);const thumb=document.createElement('img');thumb.src=url;thumb.alt=`Selected photo ${index+1}`;thumb.title='Tap to change this photo';thumb.style.cursor='pointer';thumb.addEventListener('click',()=>$('#photos').click());/* 26 Nov: Clarity showed people tapping their photo expecting to change it */const item=document.createElement('div');item.className='photo-reference';const remove=document.createElement('button');remove.type='button';remove.textContent='Remove';remove.setAttribute('aria-label',`Remove photo ${index+1}`);remove.addEventListener('click',()=>void selectPhotos(state.photos.filter((_,i)=>i!==index)));item.append(thumb,remove);$('#photo-list').append(item);});
  $('.upload-wrap').classList.toggle('has-photo',files.length>0);$('.upload strong').textContent=files.length?(files.length>1?'Photos added':'Photo added'):'Add their photo';$('.upload small').textContent=files.length?'Tap to change':'Choose one from your phone, or take one now.';$('.upload-icon').style.backgroundImage=files.length?`url(${photoUrls[0]})`:'';
}
let photoSelection=0;
async function selectPhotos(files){
  const selection=++photoSelection;
  $('#photos').value='';
  photoUrls.forEach(URL.revokeObjectURL);photoUrls=[];
  const requiredCount=$('#second-person').hidden?1:2;
  files=files.slice(0,state.secondName?2:3);
  state.photos=files;state.previewId=null;state.photoChecks=[];state.characterImages=[];$('#photo-list').replaceChildren();$('#step-2-error').textContent='';updatePhotoGate();
  const check=$('#photo-check');check.hidden=false;check.className='photo-check';check.innerHTML='<strong>Checking the photo…</strong>';
  renderPhotoThumbnails(files);
  if(!files.length){check.hidden=true;window.dispatchEvent(new Event('cq-draft-change'));return;}
  const results=await Promise.all(files.map(async file=>{
    try{const prepared=await window.cqPhotoUpload.prepare(file);return{file:prepared,check:await inspectPhoto(prepared)};}
    catch(error){return{file,check:{pass:false,message:error.message||'This photo could not be read. Try a screenshot instead.'}};}
  }));
  if(selection!==photoSelection)return;
  state.photos=results.map(result=>result.file);state.photoChecks=results.map(result=>result.check);
  const failed=state.photoChecks.find(item=>!item.pass);
  const countProblem=!validPhotoCount();
  check.classList.add(failed||countProblem?'fail':'pass');
  check.innerHTML=countProblem?`<strong>Add ${requiredCount===2?'two photos':'one photo'}</strong><span>Use one separate photo for each person.</span>`:failed?`<strong>Use another photo</strong><span>${failed.message||'We need one clear, close-up photo of their face, looking forward.'}</span>`:`<strong>${files.length>1?'Photos look good':'Photo looks good'}</strong><span>Add your email below to continue.</span>`;
  $('#step-2-error').textContent='';
  updatePhotoGate();
  track('photos_checked',{count:files.length,passed:!failed&&!countProblem});window.dispatchEvent(new Event('cq-draft-change'));
}
// 10 Dec 2026: recordings showed people opening their gallery, coming back with no photo and meeting the same silent screen.
let photoPickerOpen=false;
const photoMissed=show=>{$('#photo-missed').hidden=!show;};
$('#photos').addEventListener('click',()=>{track('photo_open');photoPickerOpen=true;photoMissed(false);});
$('#photos').addEventListener('cancel',()=>{photoPickerOpen=false;if(!state.photos.length)photoMissed(true);});
window.addEventListener('focus',()=>{if(!photoPickerOpen)return;setTimeout(()=>{if(!photoPickerOpen)return;photoPickerOpen=false;if(!state.photos.length&&state.step===2)photoMissed(true);},1200);});
$('#photos').addEventListener('change',event=>{photoPickerOpen=false;photoMissed(false);if(event.target.files.length)track('photo_picked');void selectPhotos([...event.target.files]);});
$('#extra-photos').addEventListener('change',event=>{const added=[...event.target.files];event.target.value='';if(state.photos.length+added.length>3){$('#step-2-error').textContent='Choose up to three photos in total.';return;}void selectPhotos([...state.photos,...added]);});

function selectedStory(){
  if(state.storyDraft)return[state.storyDraft.title,state.storyDraft.synopsis];
  if(state.mood==='own'){
    const summary=$('#own-idea').value.trim();
    const hero=fullNames()||'The Hero';
    let customTitle=`${hero}’s Own Adventure`;
    if(/alien|spaceship|space ship|ufo/i.test(summary)&&/dubai/i.test(summary))customTitle=`${hero} and the Visitors Above Dubai`;
    else if(/alien|spaceship|space ship|ufo/i.test(summary))customTitle=`${hero} and the Visitors from the Stars`;
    else if(/birthday|cake/i.test(summary))customTitle=`${hero} and the Birthday Surprise`;
    return[customTitle,summary];
  }
  const selected=$('input[name="story-idea"]:checked');
  state.selected=selected?Number(selected.value):0;
  return state.ideas[state.selected];
}

function previewText(idea){
  if(state.storyDraft)return state.storyDraft.spreads[0].text;
  const who=fullNames()||'Our hero';
  if(state.mood==='own'){
    if(state.age==='3-5')return`${who} took one brave step. ${idea[1]} And that was where the adventure began.`;
    if(['9-11','9-12','teen-adult'].includes(state.age))return`${who} had always thought ordinary days announced themselves clearly. Then ${idea[1].charAt(0).toLowerCase()+idea[1].slice(1)} One choice was about to change everything.`;
    return`${who} noticed something impossible. ${idea[1]} With one brave step, the ordinary world slipped away.`;
  }
  if(state.age==='3-5')return`${who} found something surprising. It wiggled. It sparkled. “Let’s help,” said ${state.names||'our hero'}. And off they went.`;
  if(['9-11','9-12','teen-adult'].includes(state.age))return`${who} knew the day had gone wonderfully wrong when the first clue appeared. ${idea[1]} There was no sensible reason to follow it, which made following it irresistible.`;
  return`${who} noticed a curious light where no light should be. ${idea[1]} With one brave step, the adventure began.`;
}

let drawingProgress=null,generationBusy=false;
async function requestCharacter(file,name){
  const idea=selectedStory();const form=new FormData();
  for(const photo of (Array.isArray(file)?file:[file]))form.append('photo',photo,photo.name||'photo.jpg');form.append('email',$('#email').value.trim().toLowerCase());form.append('name',name);form.append('age',state.age);form.append('mood',state.mood);form.append('story',`${state.details||$('#personal-details').value.trim()} ${state.storyDraft?.spreads[0]?.text||''}`.trim().slice(0,500));
  // Links this preview to the visit only when the visitor allowed site measurement.
  const visit=window.cqMeasurement?.context();if(visit?.measurementConsent&&visit.visitId){form.append('measurementConsent','true');form.append('visitId',visit.visitId);}
  const data=await window.cqPreviewProgress.request(form,event=>{drawingProgress?.update(event);makeList(event.phase);});
  state.previewId=data.previewId||null;void refreshHold();
  return data.image;
}

async function renderStoryArt(){
  const groups=state.secondName?state.photos.map(photo=>[photo]):[state.photos];
  for(let index=0;index<groups.length;index+=1){
    const file=groups[index];const name=index===0?state.names:state.secondName;
    drawingProgress?.person(index,groups.length);
    state.characterImages[index]=state.characterImages[index]||await requestCharacter(file,name);
  }
  $('#preview-image').src=state.characterImages[0];$('#preview-image').alt=`Illustrated ${state.names} on the first story page`;
  const second=$('#preview-image-second');const hasSecond=Boolean(state.characterImages[1]);
  second.hidden=!hasSecond;$('#preview-art').classList.toggle('two-people',hasSecond);
  if(hasSecond){second.src=state.characterImages[1];second.alt=`Illustrated ${state.secondName} on the first story page`;}
}

async function capturePreviewEmail(relink=false){
  state.emailNeedsLink=!state.previewId;
  const response=await fetch('/api/preview-email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:$('#email').value.trim().toLowerCase(),website:$('#website').value,previewId:state.previewId,reminderNotice:'preview-chase-v1',noReminders:!!$('#no-followups')?.checked,...window.cqMeasurement?.context()}),signal:AbortSignal.timeout(15000)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok||result.ok!==true)throw new Error(result.error||'We could not save your email. Please try again.');
  if(result.reminderActive&&state.characterImages[0]){
    void postQuote('followup-character',{...quoteContact(),image:state.characterImages[0],names:fullNames()}).catch(()=>{});
  }
  if(!relink){
    void window.cqMeasurement?.previewLead?.(result.conversion);
    // Tell Meta someone saved their book (no name, email or photo), once per book.
    state.leadEventId=state.leadEventId||crypto.randomUUID();
    void window.cqMeasurement?.savedLead?.(state.leadEventId);
  }
}

function previewReady(){return Boolean(state.characterImages[0]&&draftValid(state.storyDraft)&&!storyWriting);}
function photosReady(){return validPhotoCount()&&state.photoChecks.length===state.photos.length&&state.photoChecks.every(check=>check.pass)&&$('#photo-permission').checked;}
// Starts whatever is still missing for the reveal: the story, the character, or both.
function ensurePreview(){
  if(!storyWriting&&(!draftValid(state.storyDraft)||state.storyBasis!==storyBasis())&&!state.storyError)void writeStory(false);
  if(!state.characterImages[0]&&!generationBusy&&photosReady()&&$('#generation-error').hidden)void preparePreview();
}
function updateReveal(){
  const ready=previewReady();queueMicrotask(updateMeet);
  $('#making-state').hidden=ready;$('#result-state').hidden=!ready;$('#choose-book').disabled=!ready;
  if(state.storyError){$('#generation-error-copy').textContent=state.storyError;$('#generation-error').hidden=false;$('#retry-generation').hidden=false;}
  if(!ready&&!generationBusy&&!state.characterImages[0]&&!photosReady()&&$('#generation-error').hidden&&state.step===5){$('#generation-error-copy').textContent='Add their photo again to see the book. Everything else is saved.';$('#generation-error').hidden=false;$('#retry-generation').hidden=true;$('#blocked-actions').hidden=false;}
}
// Days left to our Christmas order date (14 December), or null outside October to 14 December.
function xmasDays(){
  const now=new Date(),year=now.getMonth()===11&&now.getDate()>14?null:now.getFullYear();
  if(year===null||now.getMonth()<9)return null;
  return Math.ceil((new Date(year,11,14,23,59,59)-now)/86400000);
}
// Honest deadline: our own Christmas order date. Disappears once it has passed.
function updateXmas(){
  const days=xmasDays();
  // First screen (1 Dec 2026): the same date sits beside the price, and hides itself once it has passed.
  const start=$('#start-xmas');if(start){start.textContent=days!==null&&days<=1?'Order today for Christmas.':'Order by 14 Dec for Christmas.';start.hidden=days===null;}
  const line=$('#xmas-line');if(!line)return;
  if(days===null){line.hidden=true;if($('#xmas-strip'))$('#xmas-strip').hidden=true;return;}
  line.textContent=days<=1?'Order today to have it for Christmas.':`Order by 14 December to have it for Christmas. ${days} days left.`;line.hidden=false;
  const strip=$('#xmas-strip');if(strip){$('#xmas-strip-text').textContent=days<=1?'Last day to order for Christmas':`Order by 14 Dec for Christmas. ${days} days left`;strip.hidden=false;line.hidden=true;}
}
async function preparePreview(){
  if(generationBusy)return;generationBusy=true;
  const idea=selectedStory();
  window.cqMeasurement?.record('preview_start');
  $('#choose-book').disabled=true;
  $('#result-story-title').textContent=idea[0];$('#live-title').textContent=idea[0];
  $('#story-copy').textContent=previewText(idea);$('#preview-image').src='assets/storybook.webp';$('#preview-image').alt=`Sample opening illustration format for ${idea[0]}`;
  $('#preview-image-second').hidden=true;$('#preview-art').classList.remove('two-people');
  $('#generation-error').hidden=true;$('#blocked-actions').hidden=true;$('#retry-generation').hidden=false;drawingProgress=window.cqPreviewProgress.start(photoUrls[0]);makeList('start');updateReveal();
  try{
    await renderStoryArt();
    await Promise.all([$('#preview-image'),...(state.characterImages[1]?[$('#preview-image-second')]:[])].map(image=>image.decode()));
    drawingProgress.stop(true);
    updateCover();renderPreviewBook();updateReveal();void drawPages();window.dispatchEvent(new Event('cq-draft-change'));track('free_preview_created',{mood:state.mood,age:state.age,pages_generated:1});void window.cqMeasurement?.characterMade?.();
    void sendPreviewLink();
  }catch(error){
    drawingProgress.stop(false);
    $('#generation-error-copy').textContent=error.message||'The character could not be drawn. Please try again.';$('#generation-error').hidden=false;
    const blocked=error.code==='character_blocked';$('#blocked-actions').hidden=!blocked;$('#retry-generation').hidden=blocked;
    track('free_preview_failed',{reason:blocked?'blocked':'other'});
  }finally{generationBusy=false;updateReveal();}
}

for(let index=0;index<10;index+=1){const marker=document.createElement('span');marker.setAttribute('aria-hidden','true');$('#locked-dots').append(marker);}

$('#retry-generation').addEventListener('click',()=>{$('#generation-error').hidden=true;state.storyError='';ensurePreview();updateReveal();});
$('#change-photo').addEventListener('click',()=>showStep(2));
$('#change-story').addEventListener('click',()=>{state.characterImages=[];showStep(4);});

$$('[data-next]').forEach(button=>button.addEventListener('click',()=>{
  let next=Number(button.dataset.next);
  // Photo now comes before the 'about them' taps (4 Dec 2026). Someone changing their photo later has already answered those, so skip straight back to their book.
  if(state.step===2&&next===9&&$('input[name="age"]:checked')&&(state.storyMode==='plot'?$('#own-idea'):$('#personal-details')).value.trim())next=5;
  // First screen: their name, printed live on the opening page of the hardback.
  if(state.step===1){
    updateLive();
    if(!state.names){$('#step-1-error').textContent='Type their first name to start.';$('#names').focus();return;}
    $('#step-1-error').textContent='';$('#names').blur();
  }
  if(state.step===9&&!$('input[name="story-mode"]:checked')){$('#step-9-error').textContent='Pick one to carry on.';$('.mode-list input')?.focus();return;}
  if(state.step===8&&!$('input[name="age"]:checked')){$('#step-8-error').textContent='Tap their age to continue.';$('.age-list input')?.focus();return;}
  if(state.step===9){updateLive();if(!state.names){showStep(1);$('#step-1-error').textContent='Type their first name to start.';$('#names').focus();return;}}
  if(state.step===9){state.mood=($('input[name="mood"]:checked')||{}).value||'adventure';}
  if(state.step===9){updateLive();const own=state.storyMode==='plot';const field=own?$('#own-idea'):$('#personal-details');if(!field.value.trim()){$('#step-9-error').textContent=own?'Give us a sentence about what should happen.':'Tap one thing they love, or write a line about them.';field.focus();return;}$('#step-9-error').textContent='';}
  if(state.step===8){$('#step-8-error').textContent='';updateLive();buildIdeas();state.storyError='';if(!storyWriting&&(!draftValid(state.storyDraft)||state.storyBasis!==storyBasis()))void writeStory(false);}
  if(state.step===11){
    const invalid=['recipient-name','address-line1','town','postcode'].find(id=>!$('#'+id).value.trim());
    if(invalid){if(false){$('#step-11-error').textContent='Start typing their address and pick it from the list, or enter it yourself.';$('#address-search').focus();return;}$('#step-11-error').textContent='Complete the delivery address to continue.';$('#'+invalid).focus();return;}
    if(!validUkPostcode($('#postcode').value)){$('#step-11-error').textContent='Check the postcode. It should look like YO1 7AA.';if(addressFinder.mode!=='manual')setAddressMode('manual');$('#postcode').focus();return;}
    $('#step-11-error').textContent='';
  }
  if(state.step===3){
    if(!$('input[name="mood"]:checked')){$('#step-3-error').textContent='Choose a story style.';return;}
    state.mood=$('input[name="mood"]:checked').value;$('#step-3-error').textContent='';buildIdeas();updateLive();
  }
  if(state.step===4){
    if(storyWriting||!draftValid(state.storyDraft)){$('#step-4-error').textContent='Generate their story, then read and edit it before continuing.';return;}
    if(state.storyBasis!==storyBasis()||state.storylineNeedsUpdate){$('#step-4-error').textContent='Update the story to use the latest storyline and details before continuing.';return;}
    state.ownIdea=$('#own-idea').value.trim();
    if(state.mood==='own'&&!state.ownIdea){$('#step-4-error').textContent='Tell us what should happen, even in one sentence.';$('#own-idea').focus();return;}
    $('#step-4-error').textContent='';updateLive();
  }
  if(state.step===2){updateLive();if(!state.names){$('#step-2-error').textContent='Type their first name to continue.';($('#photo-name-wrap').hidden?$('#names'):$('#photo-name')).focus();return;}if(!$('#second-person').hidden&&!state.secondName){$('#step-2-error').textContent='Add the other person’s first name, or remove them.';$('#second-name').focus();return;}}
  if(state.step===2||(state.step===4&&!state.characterImages.length)){
    const photoReady=validPhotoCount()&&state.photoChecks.length===state.photos.length&&state.photoChecks.every(check=>check.pass)&&$('#photo-permission').checked;
    if(state.step===4&&!photoReady)showStep(2);
    const requiredCount=$('#second-person').hidden?1:2;
    if(!validPhotoCount()){$('#step-2-error').textContent=`Add ${requiredCount===2?'one clear photo for each person':'one clear photo'} to continue.`;return;}
    if(state.photoChecks.length!==state.photos.length){$('#step-2-error').textContent='Wait for the photo check to finish.';return;}
    const failedPhoto=state.photoChecks.find(item=>!item.pass);
    if(failedPhoto){$('#step-2-error').textContent=failedPhoto.message;$('#photo-check').scrollIntoView({behavior:'smooth',block:'center'});return;}
    
    if(!$('#photo-permission').checked){$('#step-2-error').textContent='Confirm that you have permission to use the photos.';$('#photo-permission').focus();return;}
    if(state.step===2){
      $('#email').value=earlyEmail.value.trim().toLowerCase()||$('#email').value;
      if(!validPreviewEmail()){$('#step-2-error').textContent='Add your email so we can send you their character.';earlyEmail.focus();earlyEmail.scrollIntoView({block:'center'});return;}
      void saveEmailOnce();
    }
    $('#step-2-error').textContent='';if(next===5||state.step===4)void preparePreview();
  }
  if(state.step===4&&state.characterImages.length){$('#story-copy').textContent=previewText(selectedStory());}
  if(state.step===5&&!previewReady()){$('#step-5-error').textContent='Their book is nearly ready.';return;}
  if(state.step===5||state.step===6)updateProduct();
  showStep(next);
}));

$$('[data-back]').forEach(button=>button.addEventListener('click',()=>{if(state.step===5&&button.dataset.back==='4')$('#story-editor').open=true;showStep(Number(button.dataset.back));}));

let orderCatalog=null,orderRequest=null;
var offerCode=new URLSearchParams(location.search).get('offer')?.trim().toUpperCase()||'';
// No emailed code? Everyone gets the 10% first-order welcome code, already filled in. The server checks they have not bought before.
if(!offerCode)offerCode='FIRST10';
if(/^CQ[A-Z0-9]{10}$/.test(offerCode)){$('#offer-code-note').hidden=false;$('#offer-code-note').textContent=`Offer code ${offerCode} will be checked before payment. No discount is applied until the final total updates.`;}
const priceElements=$$('.product .current-price');
let lastQuoteKey='',saveQueue=Promise.resolve();
function quoteContact(){return {email:$('#email').value.trim().toLowerCase(),previewId:state.previewId};}
async function postQuote(path,body){
 const response=await fetch('/api/orders/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(!response.ok)throw new Error((await response.json().catch(()=>({}))).error||'Could not save your reminder preference.');
}
function observeBookPrice(){
 if(state.step!==6||document.visibilityState!=='visible'||!state.previewId||!validPreviewEmail())return;
 const contact=quoteContact(),contactKey=JSON.stringify(contact);
 // Check the price text itself, even on a narrow screen where the options sit below the cover.
 const visible=priceElements.filter(el=>{
   const r=el.getBoundingClientRect();
   if(!r.width||!r.height||r.top<0||r.bottom>innerHeight||r.left<0||r.right>innerWidth)return false;
   return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
 });
 const price=visible.find(el=>el.closest('label').querySelector('input').checked)||visible[0];
 if(!price)return;
 const size=price.closest('label').querySelector('input').value;
 const pricePence=Math.round(Number(price.textContent.replace('£',''))*100);
 const key=JSON.stringify([contactKey,size,pricePence]);
 if(lastQuoteKey===key)return;
 lastQuoteKey=key;
 window.cqMeasurement?.record('price_visible');
 const body={...contact,size,pricePence,names:fullNames()||state.names||'',title:state.storyDraft?.title||''};
 saveQueue=saveQueue.then(async()=>{
   await postQuote('quote-view',body);
 }).catch(()=>{if(lastQuoteKey===key)lastQuoteKey='';});
}
if('IntersectionObserver' in window){
 const observer=new IntersectionObserver(observeBookPrice,{threshold:[0,1]});
 priceElements.forEach(el=>observer.observe(el));
}else{
 window.addEventListener('scroll',observeBookPrice,{passive:true,capture:true});
 window.addEventListener('resize',observeBookPrice);
}
document.addEventListener('visibilitychange',observeBookPrice);
window.addEventListener('online',observeBookPrice);
async function loadOrderCatalog(){try{const r=await fetch('/api/orders/catalog');if(!r.ok)return;orderCatalog=await r.json();for(const product of orderCatalog.products){const radio=document.querySelector(`input[name="product"][value="${product.id}"]`);if(radio){radio.dataset.price=String(product.pricePence/100);radio.closest('label').querySelector('.current-price').textContent=`£${(product.pricePence/100).toFixed(2)}`;const was=radio.closest('label').querySelector('del');if(was&&product.regularPricePence)was.textContent=`£${(product.regularPricePence/100).toFixed(2)}`;}}const fromPence=Math.min(...orderCatalog.products.map(p=>p.pricePence).filter(Number.isInteger));if(Number.isFinite(fromPence)&&fromPence>0)$$('[data-from-price]').forEach(el=>el.textContent=`£${(fromPence/100).toFixed(2)}`);if(Number.isInteger(orderCatalog.shippingPence))state.postage=orderCatalog.shippingPence/100;if(orderCatalog.offerEndsAt)offerEndsAt=Date.parse(orderCatalog.offerEndsAt);endOffer();updateProduct();tickHold();}catch{}}
function setPayLabel(){$('#join-launch').innerHTML='<span class="cta-text">Pay <span data-cta-price></span></span> <svg class="cta-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>';updateCtaPrices();}
// The book screen shows the book price. Postage is added only on the pay screen.
function firstOff(){return offerCode==='FIRST10'?Math.round(state.price*10)/100:0;}
function orderTotal(){return Math.round((state.price+state.postage-firstOff())*100)/100;}
function updateCtaPrices(){$$('[data-cta-price]').forEach(el=>el.textContent=`£${(el.closest('#join-launch')?orderTotal():state.price).toFixed(2)}`);}
// The £10-off line and struck price disappear once the offer date passes.
let offerEndsAt=Date.parse('2026-12-01T23:59:59Z');
function endOffer(){}
// One-hour personal price hold. The server starts the hour when the free preview is made and charges the
// regular price once it has passed, so this countdown is real. Uses the server's clock, not the phone's.
let hold=null,holdFor=null,holdTimer=null,holdShown=null;
async function refreshHold(){
  const id=state.previewId;
  if(id&&holdFor!==id&&/^[a-f0-9-]{36}$/.test(id)){
    try{const r=await fetch('/api/orders/catalog?preview='+id);const c=await r.json();if(r.ok&&c.hold&&state.previewId===id){hold={endsAt:Date.parse(c.hold.endsAt)-Date.parse(c.hold.now)+Date.now(),products:c.products};holdFor=id;}}catch{}
  }
  tickHold();if(!holdTimer)holdTimer=setInterval(tickHold,1000);
}
function tickHold(){
  const clocks=$$('[data-hold-clock]');
  if(!hold||holdFor!==state.previewId){clocks.forEach(el=>el.hidden=true);document.body.classList.remove('hold-on');return;}
  const left=Math.max(0,Math.ceil((hold.endsAt-Date.now())/1000)),over=left<=0,time=`${String(Math.floor(left/60)).padStart(2,'0')}:${String(left%60).padStart(2,'0')}`;
  const money=pence=>`£${(pence/100).toFixed(2)}`;let chosen=null;
  for(const product of hold.products){
    const radio=document.querySelector(`input[name="product"][value="${product.id}"]`);if(!radio||!product.regularPricePence)continue;
    const label=radio.closest('label'),price=over?product.regularPricePence:product.pricePence,saving=product.regularPricePence-product.pricePence;
    radio.dataset.price=String(price/100);label.querySelector('.current-price').textContent=money(price);
    const was=label.querySelector('del'),tag=label.querySelector('.offer-label');
    if(was){was.hidden=over;was.textContent=money(product.regularPricePence);}
    if(tag){tag.hidden=over;tag.textContent=`${money(saving).replace('.00','')} off for ${time}`;}
    if(radio.checked)chosen=product;
  }
  // While the hold runs, the countdown takes the place of the progress bar at the top of the screen
  // (it turns over slowly). Once the hour is up the progress bar comes back and a quiet line says so.
  const showing=!over&&!!chosen&&(state.step===5||state.step===11);
  document.body.classList.toggle('hold-on',showing);$('#top-timer').setAttribute('aria-hidden',String(!showing));
  if(chosen&&!over){$('#top-timer-what').textContent=`${money(chosen.regularPricePence-chosen.pricePence).replace('.00','')} off held for`;$('#top-timer-time').textContent=time;$('#top-timer-fill').style.width=`${Math.min(100,left/36)}%`;}
  const offer=!!chosen&&!over;$('#order-offer').hidden=!offer;$('#order-was').hidden=!offer;
  if(offer){$('#order-was').textContent=money(chosen.regularPricePence);$('#order-offer-what').textContent=`${money(chosen.regularPricePence-chosen.pricePence).replace('.00','')} off`;$('#order-offer-time').textContent=time;}
  clocks.forEach(el=>{el.hidden=!over||!chosen;el.classList.add('over');if(over&&chosen)el.textContent=`The offer has ended. The price is now ${money(chosen.regularPricePence)}.`;});
  const shown=`${holdFor}:${over}`;if(shown!==holdShown){holdShown=shown;updateProduct();}
}
endOffer();
function updateProduct(){
  const chosen=$('input[name="product"]:checked');state.product=chosen.value;state.price=Number(chosen.dataset.price);
  $('#order-label').textContent=state.product==='a4'?'A4 hardback':'A5 hardback';
  $('#order-book-price').textContent=`£${state.price.toFixed(2)}`;
  // 28 Nov (Luke): the pay page shows the full saving from the size page (the struck price on the chosen card),
  // and a small picture of their character so the order still feels like their book.
  const wasPrice=chosen.closest('label')?.querySelector('del')?.textContent.trim()||'';
  const showWas=!!wasPrice&&wasPrice!==`£${state.price.toFixed(2)}`;$('#order-was').hidden=!showWas;if(showWas)$('#order-was').textContent=wasPrice;
  const art=state.characterImages?.[0],first=(state.names||'').trim().split(/\s+/)[0];
  $('#order-art').hidden=!art;if(art&&$('#order-art').getAttribute('src')!==art)$('#order-art').src=art;$('#order-for').textContent=first?`${first}\u2019s book`:'Their book';
  $('#order-postage').textContent=`£${state.postage.toFixed(2)}`;
  const off=firstOff();$('#order-discount-line').hidden=!off;$('#order-discount').textContent=`−£${off.toFixed(2)}`;
  $('#order-price').textContent=`£${orderTotal().toFixed(2)}`;
  updateCtaPrices();if($("#size-toggle"))showSizeChoice();
}
$$('input[name="product"]').forEach(input=>input.addEventListener('change',()=>{orderRequest=null;updateProduct();observeBookPrice();recordQuote();}));
// Book page: one button for the A4, the smaller A5 behind a quiet link, so there is one decision, not two.
function showSizeChoice(){const a5=state.product==='a5';$('#size-now').textContent=a5?'A5 is 14.8 × 21 cm.':'A4 is 21 × 29.7 cm.';$('#size-toggle').textContent=a5?'Prefer the bigger A4?':'Prefer the smaller A5?';}
$('#size-toggle').addEventListener('click',()=>{const next=$(`input[name="product"][value="${state.product==='a5'?'a4':'a5'}"]`);next.checked=true;next.dispatchEvent(new Event('change'));});
$$('input[name="product"]').forEach(input=>input.addEventListener('change',showSizeChoice));showSizeChoice();
// 1 Dec 2026 (Luke: "I hit the pay button and nothing happened"): when Pay has to stop and ask for a second tap, the
// reason sits right above the Pay button in the bottom bar, where the thumb already is, instead of further up the page.
function payBarNote(text){const bar=$('#join-launch').closest('.step-actions');let note=$('#pay-bar-note');if(!note){note=document.createElement('p');note.id='pay-bar-note';note.className='pay-bar-note';note.setAttribute('role','alert');bar.prepend(note);}note.textContent=text;note.hidden=!text;}
$('#join-launch').addEventListener('click',async()=>{
 if($('#pay-bar-note'))payBarNote('');
 const error=$('#step-7-error'),button=$('#join-launch');if(button.disabled)return;
 const typedCode=$('#offer-code').value.replace(/\s/g,'').toUpperCase();if(typedCode){if(!/^(CQ[A-Z0-9]{10}|FIRST10)$/.test(typedCode)){error.textContent='Check the discount code. It starts with CQ and has 12 characters.';$('#offer-code').focus();return;}offerCode=typedCode;updateProduct();}
 if(!validPreviewEmail()){$('#step-10-error').textContent='Enter your email so we can send your receipt and proof.';$('#email').focus();$('#email').scrollIntoView({block:'center'});return;}
 if(!await saveEmailOnce())return;
 if(!$('#purchase-intent').checked||!$('#photo-permission').checked){showStep(2);$('#step-2-error').textContent='Tick to confirm you have permission to use the photo.';return;}
 const fields=['postcode','address-line1','town','recipient-name'];const invalid=fields.find(id=>!$('#'+id).value.trim());if(invalid){showStep(11);payStage();if(addressFinder.mode!=='manual')setAddressMode('manual');const what={'recipient-name':'the name for the parcel','address-line1':'the house number and street',town:'the town',postcode:'the postcode'}[invalid];$('#step-11-error').textContent=`Add ${what} so we know where to post it.`;payBarNote(`Add ${what} to pay.`);$('#'+invalid).focus();$('#'+invalid).scrollIntoView({block:'center'});return;}
 if(!validUkPostcode($('#postcode').value)){$('#step-11-error').textContent='Check the postcode. It should look like YO1 7AA.';payBarNote('Check the postcode to pay.');if(addressFinder.mode!=='manual')setAddressMode('manual');$('#postcode').focus();$('#postcode').scrollIntoView({block:'center'});return;}
 $('#postcode').value=tidyPostcode($('#postcode').value);$('#step-11-error').textContent='';
 if(!draftValid(state.storyDraft)||!state.characterImages.length){error.textContent='Finish the story and character preview first.';return;}
 updateProduct();button.disabled=true;button.textContent='Saving your book…';error.textContent='';
 orderRequest=orderRequest||{id:crypto.randomUUID(),key:crypto.randomUUID()+crypto.randomUUID()};
 try{await window.cqSaveDraft?.();const response=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({measurement:window.cqMeasurement?.context(),requestId:orderRequest.id,accessToken:orderRequest.key,email:$('#email').value.trim().toLowerCase(),size:state.product,story:state.storyDraft,names:fullNames(),age:state.age,previewId:state.previewId,characters:state.characterImages,approvedStory:true,photoPermission:true,dedication:$('#dedication').value.trim(),senderName:$('#sender-name').value.trim(),wishes:{details:state.details||'',ownIdea:state.ownIdea||'',mood:state.mood||'',storyMode:state.storyMode||'',idea:state.ideas?.[state.selected]?.[0]||''},recipient:{name:$('#recipient-name').value.trim(),address:{line1:$('#address-line1').value.trim(),line2:$('#address-line2').value.trim(),townOrCity:$('#town').value.trim(),postalOrZipCode:$('#postcode').value.trim(),countryCode:'GB'}}}),signal:AbortSignal.timeout(45000)});const data=await response.json();if(!response.ok)throw new Error(data.error||'Your book could not be saved. Please retry.');track('book_saved');const privateUrl=`/order.html?id=${data.order.id}#key=${orderRequest.key}`;
 if(offerCode){const applied=await fetch(`/api/orders/${data.order.id}/apply-offer`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+orderRequest.key},body:JSON.stringify({revision:data.order.revision,code:offerCode})});const result=await applied.json().catch(()=>({}));if(!applied.ok&&offerCode==='FIRST10'){
  // 28 Nov (Luke): never carry on to payment at a higher price without telling them. If the 10% truly doesn't apply
  // (already bought, or the book has another offer) show the real total and let them tap Pay again. Anything else
  // (a blip) stops here so they can retry and keep the 10%.
  if(applied.status===409&&/first order|one offer/i.test(result.error||'')){offerCode='';updateProduct();const total=data.order?.amount?`£${(data.order.amount/100).toFixed(2)}`:$('#order-price').textContent;$('#offer-code-note').hidden=false;$('#offer-code-note').textContent=`${result.error} Your total is ${total}. Tap Pay to carry on.`;error.textContent='';button.disabled=false;setPayLabel();payBarNote(`The 10% first-order offer doesn’t apply this time, so the total is ${total}. Tap Pay to carry on.`);return;}
  throw new Error('We couldn’t confirm your 10% off, so we haven’t taken you to payment. Nothing has been charged. Please tap Pay again.');
 }else{if(!applied.ok)throw new Error(result.error||'Your offer could not be applied. Your book is saved and no payment started.');data.order=result;$('#order-price').textContent=`£${(result.amount/100).toFixed(2)}`;$('#offer-code-note').textContent=`Offer ${offerCode} applied. Your total is £${(result.amount/100).toFixed(2)}.`;}}
 if(orderCatalog?.checkoutEnabled){
 const headers={'Content-Type':'application/json',Authorization:'Bearer '+orderRequest.key};
 const session=await fetch(`/api/orders/${data.order.id}/session`,{method:'POST',headers,body:JSON.stringify({token:orderRequest.key})});if(!session.ok)throw Error('Your book is saved. Please retry to open secure payment.');
 track('checkout_start');button.textContent='Opening secure payment…';
 const checkout=await fetch(`/api/orders/${data.order.id}/checkout`,{method:'POST',headers,body:JSON.stringify({revision:data.order.revision}),signal:AbortSignal.timeout(30000)});const payment=await checkout.json();
 if(!checkout.ok){track('checkout_error');location.assign(privateUrl);return;}
 const destination=new URL(payment.url);if(destination.protocol!=='https:'||!(destination.hostname==='ziina.com'||destination.hostname.endsWith('.ziina.com')||destination.hostname==='checkout.stripe.com'))throw Error('Payment address could not be verified. Your book is saved.');
 location.assign(destination.href);
 }else location.assign(privateUrl);}catch(cause){error.textContent=cause.message||'The connection stopped. Retry to save the same book without duplicating it.';button.disabled=false;setPayLabel();}
});
void loadOrderCatalog();updateXmas();

const context=document.modelContext;
if(context?.registerTool){const lifecycle=new AbortController();try{void Promise.resolve(context.registerTool({name:'read_story_maker_state',title:'Read story maker',description:'Read the visible step and non-photo choices. Uploaded images are never exposed.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true,untrustedContentHint:true},execute:()=>({step:state.step,names:fullNames(),age:state.age,mood:state.mood,selectedIdea:selectedStory()?.[0]||null,product:state.product})},{signal:lifecycle.signal})).catch(()=>{});}catch{}}

applyStoryStart();buildIdeas();updateLive();updateProduct();updatePhotoGate();

const characterTest=new URLSearchParams(window.location.search).get('character-test');
if(characterTest&&['127.0.0.1','localhost'].includes(window.location.hostname)){
  void (async()=>{
    const response=await fetch('assets/private-character-proofs/test-upload.png');
    const photo=new File([await response.blob()],'character-test.png',{type:'image/png'});
    state.names=characterTest==='luke'?'Luke':'Jamie';state.photos=[photo];photoUrls=['assets/private-character-proofs/test-upload.png'];
    $('#names').value=state.names;updateLive();showStep(5);await preparePreview();
  })();
}

function fitCoverName(){const el=$('#live-name');if(!el)return;el.style.fontSize='';el.style.whiteSpace='nowrap';let size=parseFloat(getComputedStyle(el).fontSize);while(el.scrollWidth>el.clientWidth&&size>14){size-=1;el.style.fontSize=size+'px';}if(el.scrollWidth>el.clientWidth)el.style.whiteSpace='normal';}
new ResizeObserver(fitCoverName).observe($('#mini-cover'));
document.fonts.ready.then(fitCoverName);

for(const input of $$('input[name="story-mode"]'))input.addEventListener('change',()=>{state.storyMode=input.value;$('#step-9-error').textContent='';configureBrief();updateLive();const box=input.value==='plot'?$('#own-options'):$('#interests-options');requestAnimationFrame(()=>box.scrollIntoView({block:'nearest',behavior:'smooth'}));if(input.value==='plot')setTimeout(()=>$('#own-idea').focus({preventScroll:true}),250);});
for(const input of $$('input[name="age"]'))input.addEventListener('change',()=>{$('#step-8-error').textContent='';});
let quickAdvanceTimer;
for(const [name,step,next] of [['mood',3,5]]){
  for(const input of $$(`input[name="${name}"]`))input.addEventListener('click',()=>{
    if(state.step!==step)return;
    clearTimeout(quickAdvanceTimer);
    quickAdvanceTimer=setTimeout(()=>{if(state.step===step&&input.checked)document.querySelector(`.step[data-step="${step}"] [data-next="${next}"]`).click();},160);
  });
}
$('#names').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();if(state.step===1)$('.step[data-step="1"] [data-next="2"]').click();else event.target.blur();}});
// The hardback on the first screen: their name sets on the opening page as they type.
function paintHardback(){
 const el=$('#hb-name');if(!el)return;
 const name=niceName($('#names').value.trim());
 el.textContent=name||'Their name';el.classList.toggle('empty',!name);
 const first=name.split(/\s+/)[0]||'';
 $('#step-8-title').textContent=first?`How old is ${first}?`:'How old are they?';
 document.querySelectorAll('.age-sample').forEach(el=>{el.textContent='“'+el.dataset.s.split('{n}').join(first||'Your hero')+'”';}); fitAgeSamples();
 $('#step-9-title').textContent=first?`Who writes ${first}’s story?`:'Who writes their story?';$('#age-label').textContent=first?`How old is ${first}?`:'How old are they?';$('#love-label').textContent=first?`What does ${first} love?`:'What do they love?';
 el.style.fontSize='';const box=el.parentElement;let size=parseFloat(getComputedStyle(el).fontSize);
 while(size>12&&(el.scrollWidth>el.clientWidth+1||el.offsetHeight>box.clientHeight*.44)){size-=1;el.style.fontSize=size+'px';}
}
$('#names').addEventListener('input',()=>{paintHardback();const el=$('#hb-name');el.classList.remove('set');void el.offsetWidth;el.classList.add('set');});
$('#names').addEventListener('focus',()=>{document.body.classList.add('naming');if(state.step===1&&matchMedia('(max-width:780px)').matches)setTimeout(()=>$('.step-panel').scrollTo({top:0,behavior:'smooth'}),350);});
$('#names').addEventListener('blur',()=>document.body.classList.remove('naming'));
new ResizeObserver(paintHardback).observe($('#hardback'));
document.fonts.ready.then(paintHardback);
$('#story-maker').addEventListener('submit',event=>event.preventDefault());
showStep(1);

function fillReview(){
  const name=fullNames()||'your character';
  const art=$('#review-art');art.src=state.characterImages[0]||'assets/storybook.webp';art.alt=state.characterImages[0]?`${name}, illustrated`:'Sample storybook illustration';
  $$('[data-review-name]').forEach(el=>el.textContent=fullNames()||'your character');
  $('#review-chapter').textContent=state.storyDraft?.title||'Chapter one';
  renderReviewPage();
}
// Review: flick through every page of their story. The left picture is a placeholder until we illustrate it.
let reviewPage=0;
function renderReviewPage(){const pages=state.storyDraft?.spreads||[];const total=pages.length;
  if(!total){$('#review-text').textContent=previewText(selectedStory());$('#review-pos').hidden=true;$('#review-prev').hidden=$('#review-next').hidden=true;return;}
  reviewPage=Math.max(0,Math.min(total-1,reviewPage));
  $('#review-text').textContent=pages[reviewPage].text;$('#review-folio').textContent=reviewPage+1;
  {const real=state.pageArtFor===pageArtKey()&&state.pageArt[reviewPage];const pg=$('.review-art-page');pg.classList.toggle('real',!!real);pg.classList.toggle('drawing',!real&&reviewPage<3&&pageJobs.has(reviewPage));$('#review-art').src=real||state.characterImages[0]||'assets/storybook.webp';$('.art-badge').textContent=reviewPage<3?'Drawing this page…':'Placeholder picture';$('.art-badge').hidden=!!real;}
  $('#review-pos').hidden=false;$('#review-pos').textContent=`Page ${reviewPage+1} of ${total}`;
  $('#review-prev').hidden=$('#review-next').hidden=false;$('#review-prev').disabled=reviewPage===0;$('#review-next').disabled=reviewPage===total-1;}
$('#review-prev').addEventListener('click',()=>{reviewPage--;renderReviewPage();});
$('#review-next').addEventListener('click',()=>{reviewPage++;renderReviewPage();});
{let x0=null;const spread=$('#review-spread');spread.addEventListener('pointerdown',e=>{x0=e.clientX;});spread.addEventListener('pointerup',e=>{if(x0===null)return;const dx=e.clientX-x0;x0=null;if(Math.abs(dx)>40){reviewPage+=dx<0?1:-1;renderReviewPage();}});}
const examplesDialog=$('#examples-dialog');
function openExamples(fromStart){const frame=$('#examples-frame');if(frame.src==='about:blank'||!frame.src.includes('test-book'))frame.src='test-book.html?book=amara&sample=1&embed=1';$('#examples-cta').hidden=!fromStart;if(fromStart){const a5=$('input[name="product"][value="a5"]'),was=a5?.closest('label')?.querySelector('del')?.textContent;const onOffer=was&&document.querySelector('[data-offer]:not([hidden])');if(a5?.dataset.price)$('#examples-price').textContent=`Hardbacks from £${a5.dataset.price}`;const en=$('#examples-note');en.textContent='';if(onOffer){const d=document.createElement('del');d.textContent=was;en.append(d,' £10 off until 1 Dec. Preview free.');}else en.textContent='The preview is free.';window.cqMeasurement?.record('example_opened');}examplesDialog.showModal();track('examples_opened');}
$('#open-examples').addEventListener('click',()=>{$('#close-examples').textContent='Close';openExamples(false);});
// 11 Dec 2026 (Luke): shoppers left the pay screen to go and look at example books. Show one here, without leaving.
$('#peek-book')?.addEventListener('click',()=>{$('#close-examples').textContent='Back to my order';openExamples(false);track('pay_example_opened');});
$('#see-example')?.addEventListener('click',()=>openExamples(true));
$('#examples-make').addEventListener('click',()=>{examplesDialog.close();});
$('#close-examples').addEventListener('click',()=>examplesDialog.close());
examplesDialog.addEventListener('click',event=>{if(event.target===examplesDialog)examplesDialog.close();});

$('#show-offer-code').addEventListener('click',()=>{const field=$('#offer-code-field');field.hidden=false;$('#show-offer-code').setAttribute('aria-expanded','true');$('#show-offer-code').hidden=true;$('#offer-code').focus();});

// Free preview book: the cover with their character, then each spread laid out like the printed book
// (src/print-book.js): picture on the left, words on the right. The picture is a sketch placeholder
// because we only paint the pages after an order. Folios match the printed interior page numbers.
let previewBookPage=0,previewOpenedFor=null;
// Pages whose free painting failed are left out of the preview book rather than shown half-made.
const pageFailed=new Set();
// The free preview is shown as a real 3D hardback: it lies closed showing the cover, opens itself and
// turns the painted pages. Leaves are stacked a little apart so the book has real thickness.
const PB_GAP=1.5,PB_BLOCK=8;
function sizePreviewBook(){const t=$('#pbook-track');if(t&&t.clientWidth)t.style.setProperty('--pw',Math.round(Math.min(t.clientWidth*.46,236))+'px');}
function pbEl(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!=null)el.textContent=text;return el;}
function bookCoverFace(){
 const title=state.storyDraft?.title||'';
 const cover=pbEl('div','pb3-cover');cover.setAttribute('aria-label','Front cover');
 state.characterImages.filter(Boolean).forEach((src,i)=>{const img=pbEl('img');img.src=src;img.alt=i?`${state.secondName} as a character`:`${state.names} as a character`;img.draggable=false;cover.append(img);});
 const copy=pbEl('div','pbook-cover-copy');copy.append(pbEl('p',null,`A personalised story for ${fullNames()||state.names||'them'}`));if(title)copy.append(pbEl('h3',null,title));
 cover.append(copy);return cover;
}
// rights[i] is the right-hand page when i leaves have been turned; lefts[i] is printed on the back of leaf i.
function buildBook3d(rights,lefts){
 const title=state.storyDraft?.title||'',picture=state.characterImages.find(Boolean);
 const book=pbEl('div','pb3-book');
 book.append(pbEl('div','pb3-shadow'),pbEl('div','pb3-back'),pbEl('div','pb3-edge pb3-back-edge'),pbEl('div','pb3-edge pb3-fore'),pbEl('div','pb3-edge pb3-tail'),pbEl('div','pb3-ribbon'));
 // Spine and back cover, seen when the book twirls round.
 const spine=pbEl('div','pb3-spine');spine.append(pbEl('span',null,title||`${state.names||'Their'}’s story`));
 const backCover=pbEl('div','pb3-backcover');
 if(picture){const img=pbEl('img');img.src=picture;img.alt='';img.draggable=false;backCover.append(img);}
 backCover.append(pbEl('span',null,'Craven & Quill'));
 book.append(spine,backCover);
 rights.forEach((right,i)=>{
  const leaf=pbEl('div','pb3-leaf'+(i===0?' pb3-hard':''));
  const front=pbEl('div','pb3-face pb3-front');front.append(right);
  const rear=pbEl('div','pb3-face pb3-rear');if(lefts[i])rear.append(lefts[i]);
  leaf.append(front,rear);
  if(i===0)leaf.append(pbEl('div','pb3-board-edge'),pbEl('div','pb3-board-tail'));
  book.append(leaf);
 });
 const stage=pbEl('div','pb3');stage.append(book);return stage;
}
// Only the leaves you can see are drawn: the two open pages, plus any page on its way over.
// Every face also hides itself once it is turned away. Browsers that ignore 3D depth or
// hidden backs (some Safari builds) then still show the right pages in the right order.
function showLeaves(leaves,lo,hi){leaves.forEach((leaf,i)=>leaf.classList.toggle('pb3-off',i<lo||i>hi));}
function layoutBook3d(stage,page){
 const leaves=[...stage.querySelectorAll('.pb3-leaf')],n=leaves.length;
 const prev=stage.dataset.page===undefined?page:Number(stage.dataset.page);
 stage.dataset.page=String(page);
 clearTimeout(stage._settle);
 if(prev===page||stage.classList.contains('instant'))showLeaves(leaves,page-1,page);
 else{showLeaves(leaves,Math.min(prev,page)-1,Math.max(prev,page));stage._settle=setTimeout(()=>showLeaves(leaves,page-1,page),1450);}
 stage.dataset.open=page?'1':'0';
 stage.style.setProperty('--depth',(PB_BLOCK+(n-page)*PB_GAP)+'px');
 leaves.forEach((leaf,i)=>{
  const turned=i<page;
  // A page catches the light as it lifts, then settles: shade it only while it is moving.
  if(leaf.dataset.turned!==undefined&&leaf.dataset.turned!==String(turned)&&!stage.classList.contains('instant')){
   leaf.classList.remove('turning');void leaf.offsetWidth;leaf.classList.add('turning');
   clearTimeout(leaf._turnTimer);leaf._turnTimer=setTimeout(()=>leaf.classList.remove('turning'),1400);
  }
  leaf.dataset.turned=String(turned);
  leaf.style.transform=turned?`translateZ(${(i+1)*PB_GAP}px) rotateY(-180deg)`:`translateZ(${PB_BLOCK+(n-i)*PB_GAP}px) rotateY(0deg)`;
 });
}
// The pages shown in the preview book: cover, up to three painted spreads, then "the rest of the story".
function previewBookFaces(){
 const make=pbEl;
 const title=state.storyDraft?.title||'';
 const spreads=state.storyDraft?.spreads||[];
 const who=state.names||'them';
 const rights=[bookCoverFace()],lefts=[];
 // Only the pages we really paint for free are shown. The unpainted ones used to follow as blanks, and
 // recordings showed shoppers flipping through blank after blank and leaving.
 const shown=[0,1,2].filter(i=>i<spreads.length&&!pageFailed.has(`${pageArtKey()}:${i}`));
 shown.forEach(i=>{const spread=spreads[i];
  const art=make('div','pbook-page pbook-art');art.dataset.page=i;art.setAttribute('aria-label',`Page ${i+1} of ${spreads.length}, picture`);
  const painted=state.pageArtFor===pageArtKey()&&state.pageArt[i];
  if(painted){const img=make('img','pbook-paint');img.src=painted;img.alt=`Page ${i+1}, illustrated`;img.draggable=false;art.append(img);}
  else{
   const sketch=make('div','pbook-sketch');
   sketch.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z"/><path d="M18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>';
   sketch.append(make('b',null,`Painting a magical picture of ${who} here`));
   sketch.append(make('i',null,'Ready in a moment'));
   art.append(sketch);
  }
  lefts.push(art);
  const body=make('div','pbook-body');body.append(make('p','pbook-text',spread.text));
  const words=make('div','pbook-page pbook-words');words.append(make('p','pbook-head',title),body,make('span','pbook-folio',String(i*2+3)));
  rights.push(words);
 });
 if(spreads.length>shown.length){
  const left=spreads.length-shown.length;
  const count=make('div','pbook-page pb3-more-count');count.append(make('b',null,String(left)),make('span',null,`more page${left===1?'':'s'}`));lefts.push(count);
  const more=make('div','pbook-page pb3-more');more.append(make('b',null,`The rest of ${state.names?state.names+'’s':'their'} story`),make('p',null,'We paint it when you order. You see every page before we print, and we change anything you don’t love.'));rights.push(more);
 }
 return {rights,lefts};
}
function renderPreviewBook(){
 const track=$('#pbook-track');if(!track)return;
 const {rights,lefts}=previewBookFaces();
 track.replaceChildren(buildBook3d(rights,lefts));
 $('.pbook-nav').hidden=rights.length<2;
 if(previewOpenedFor!==state.previewId&&rights.length>1){previewOpenedFor=state.previewId;previewBookPage=1;}
 previewBookPage=Math.min(previewBookPage,rights.length-1);
 sizePreviewBook();turnPreviewBook(previewBookPage,'instant');
 startAutoFlip();
}
// On the delivery page (wide screens), the side panel shows their book doing the same show as the
// book page: turning through the painted pages, closing, then twirling to show the hardback.
var sideBookRun=0;
function renderSideBook(){
 const host=$('#side-book'),side=$('.story-side'),run=++sideBookRun;if(!host)return;
 const want=state.step===11&&!!state.characterImages[0]&&!!state.storyDraft?.spreads?.length;
 host.hidden=!want;side.classList.toggle('has-book',want);
 if(!want||!host.clientWidth){host.replaceChildren();return;}
 const {rights,lefts}=previewBookFaces(),stage=buildBook3d(rights,lefts);
 stage.classList.add('side-stage','instant');
 host.style.setProperty('--pw',Math.round(Math.min(host.clientWidth*.46,236))+'px');
 host.replaceChildren(stage);layoutBook3d(stage,0);
 requestAnimationFrame(()=>requestAnimationFrame(()=>stage.classList.remove('instant')));
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const live=()=>run===sideBookRun&&state.step===11&&document.visibilityState==='visible';
 const wait=ms=>new Promise(done=>setTimeout(done,ms));
 (async()=>{
  const last=Math.min(3,stage.querySelectorAll('.pb3-leaf').length-1);
  while(run===sideBookRun){
   await wait(2500);if(!live())continue;
   for(let page=1;page<=last&&live();page++){layoutBook3d(stage,page);await wait(3800);}
   if(!live())continue;
   layoutBook3d(stage,0);await wait(1600);if(!live())continue;
   stage.classList.add('twirl');
   const backOn=setTimeout(()=>stage.classList.add('from-back'),1900),backOff=setTimeout(()=>stage.classList.remove('from-back'),3270);
   await wait(6000);clearTimeout(backOn);clearTimeout(backOff);stage.classList.remove('twirl','from-back');
  }
 })();
}
// The message page: the book opens its cover to the first page, where their name and message
// appear as they type, laid out like the printed opening page.
let giftBookTimer=null;
function giverName(text){return String(text||'').trim().replace(/^(?:given\s+)?(?:with\s+)?(?:(?:lots\s+of|all\s+(?:our|my))\s+)?love,?\s+(?:from|by)\s+|^(?:from|by)\s+/i,'').trim();}
function renderGiftBook(){
 const host=$('#gift-book');if(!host||!host.clientWidth)return;
 const page=pbEl('div','pbook-page pb3-gift');
 if(state.storyDraft?.title)page.append(pbEl('p','pb3-gift-title',state.storyDraft.title));
 page.append(pbEl('p','pb3-gift-for','A story just for'),pbEl('strong','pb3-gift-name',fullNames()||state.names||'Someone special'),pbEl('p','pb3-gift-from'),pbEl('p','pb3-gift-message'));
 const stage=buildBook3d([bookCoverFace(),page],[pbEl('div','pbook-page pb3-endpaper')]);
 stage.classList.add('gift-stage','instant');
 host.style.setProperty('--pw',Math.round(Math.min(host.clientWidth*.46,236))+'px');
 host.replaceChildren(stage);
 updateGiftBook();
 clearTimeout(giftBookTimer);
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){layoutBook3d(stage,1);stage.dataset.zoom='1';return;}
 layoutBook3d(stage,0);
 requestAnimationFrame(()=>requestAnimationFrame(()=>stage.classList.remove('instant')));
 giftBookTimer=setTimeout(()=>{layoutBook3d(stage,1);giftBookTimer=setTimeout(()=>{stage.dataset.zoom='1';},1300);},900);
}
function updateGiftBook(){
 const from=$('#gift-book .pb3-gift-from'),note=$('#gift-book .pb3-gift-message');if(!from)return;
 const sender=giverName($('#sender-name').value),message=$('#dedication').value.trim();
 const typingFrom=document.activeElement===$('#sender-name'),typingNote=document.activeElement===$('#dedication');
 from.textContent=`Given with love by ${sender||(typingFrom?'':'…')}`;from.classList.toggle('ghost',!sender&&!typingFrom);
 note.textContent=message||(typingNote?'':'Your message goes here.');note.classList.toggle('ghost',!message&&!typingNote);
 if(typingFrom)from.append(pbEl('span','pb3-caret'));
 if(typingNote)note.append(pbEl('span','pb3-caret'));
}
['focus','blur'].forEach(type=>['#sender-name','#dedication'].forEach(id=>$(id).addEventListener(type,updateGiftBook)));
// Until the shopper touches it, the book shows itself off: it turns through the painted pages,
// closes, then twirls round once so they see the spine and back cover, and starts again.
let autoFlip=null,autoFlipStopped=false,autoShowRunning=false;
const PB_PAGE_MS=3800,PB_TWIRL_MS=6000;
function startAutoFlip(){
 if(autoShowRunning||autoFlipStopped||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 autoShowRunning=true;runAutoShow();
}
async function runAutoShow(){
 const wait=ms=>new Promise(done=>{autoFlip=setTimeout(done,ms);});
 const ready=()=>!autoFlipStopped&&state.step===5&&document.visibilityState==='visible'&&$$('#pbook-track .pb3-leaf').length>1;
 while(!autoFlipStopped){
  await wait(3000);
  if(!ready())continue;
  const last=Math.min(3,state.storyDraft?.spreads?.length||0,$$('#pbook-track .pb3-leaf').length-1);
  for(let page=previewBookPage+1;page<=last;page++){if(!ready())break;turnPreviewBook(page);await wait(PB_PAGE_MS);}
  if(!ready())continue;
  turnPreviewBook(0);await wait(1600);
  if(!ready())continue;
  const spin=$('#pbook-track .pb3');spin.classList.add('twirl');
  // Swap to the back cover while the book faces away (about 1.9s to 3.3s into the spin).
  const backOn=setTimeout(()=>spin.classList.add('from-back'),1900),backOff=setTimeout(()=>spin.classList.remove('from-back'),3270);
  await wait(PB_TWIRL_MS);
  clearTimeout(backOn);clearTimeout(backOff);
  $('#pbook-track .pb3')?.classList.remove('twirl','from-back');
  if(ready())turnPreviewBook(1);
 }
}
function stopAutoFlip(){autoFlipStopped=true;clearTimeout(autoFlip);autoFlip=null;$('#pbook-track .pb3')?.classList.remove('twirl','from-back');}
['pointerdown','touchstart','wheel','keydown'].forEach(type=>$('#preview-book').addEventListener(type,stopAutoFlip,{passive:true}));
// The words on the little book are too small to read on a phone, so the page they are on is shown big underneath.
function showBookWords(){
 const card=$('#words-card'),box=$('#pbook-words');if(!card)return;
 if(wordsEditing!==null&&wordsEditing!==currentWordsPage())saveBookWords();
 const i=currentWordsPage(),text=i>=0?state.storyDraft?.spreads?.[i]?.text:'';
 card.hidden=!text;if(!text)return;
 $('#words-page').textContent=`Page ${i+1} of ${state.storyDraft.spreads.length}`;
 if(wordsEditing===null&&box.textContent!==text){box.textContent=text;box.classList.toggle('fresh',false);void box.offsetWidth;box.classList.add('fresh');}
}
// 28 Nov (Luke): shoppers can change the words right here. Tap the words or the pencil, type, tap Done.
let wordsEditing=null;
function currentWordsPage(){const leaf=$$('#pbook-track .pb3-leaf')[previewBookPage];return previewBookPage>0&&leaf&&!leaf.querySelector('.pb3-more')?previewBookPage-1:-1;}
function editBookWords(){
 const i=currentWordsPage();if(i<0||!state.storyDraft)return;
 stopAutoFlip();wordsEditing=i;
 const field=$('#pbook-words-edit');field.value=state.storyDraft.spreads[i].text;
 $('#pbook-words').hidden=true;field.hidden=false;$('#words-card').classList.add('editing');document.body.classList.add('words-editing');setTimeout(()=>$('#words-card').scrollIntoView({block:'center',behavior:'smooth'}),250);
 $('#words-edit-label').textContent='Done';$('#words-saved').textContent='';
 field.focus();field.setSelectionRange(field.value.length,field.value.length);track('book_words_edit_open');
}
function saveBookWords(){
 const i=wordsEditing;if(i===null)return;wordsEditing=null;
 const field=$('#pbook-words-edit'),text=field.value.replace(/\s+\n/g,'\n').trim().slice(0,1500);
 $('#pbook-words').hidden=false;field.hidden=true;$('#words-card').classList.remove('editing');document.body.classList.remove('words-editing');$('#words-edit-label').textContent='Edit this page';
 if(!state.storyDraft?.spreads?.[i])return;
 if(text&&text!==state.storyDraft.spreads[i].text){
  state.storyDraft.spreads[i].text=text;
  const twin=$$('#story-pages textarea')[i];if(twin)twin.value=text;
  track('story_edited');window.dispatchEvent(new Event('cq-draft-change'));
  renderPreviewBook();$('#words-saved').textContent='Saved. The book shows your words.';
 }
 $('#pbook-words').textContent=state.storyDraft.spreads[i].text;
}
$('#words-edit').addEventListener('click',()=>{wordsEditing===null?editBookWords():saveBookWords();});
$('#pbook-words').addEventListener('click',editBookWords);
$('#pbook-words-edit').addEventListener('keydown',event=>{if(event.key==='Escape'){$('#pbook-words-edit').value=state.storyDraft.spreads[wordsEditing].text;saveBookWords();}});
$('#pbook-words-edit').addEventListener('blur',event=>{if(event.relatedTarget?.id!=='words-edit')saveBookWords();});
function updatePreviewBook(index){
 const leaves=$$('#pbook-track .pb3-leaf');if(!leaves.length)return;
 const n=leaves.length,stage=$('#pbook-track .pb3');
 previewBookPage=Math.max(0,Math.min(index,n-1));
 $('#pbook-pos').textContent=previewBookPage===0?'Cover':leaves[previewBookPage].querySelector('.pb3-more')?'The rest':`Page ${previewBookPage} of ${state.storyDraft?.spreads?.length||n-1}`;
 $('#pbook-prev').disabled=previewBookPage===0;$('#pbook-next').disabled=previewBookPage===n-1;
 layoutBook3d(stage,previewBookPage);
 showBookWords();
 leaves.forEach((leaf,i)=>{
  leaf.querySelector('.pb3-front').setAttribute('aria-hidden',String(i!==previewBookPage));
  leaf.querySelector('.pb3-rear').setAttribute('aria-hidden',String(i!==previewBookPage-1));
 });
}
function turnPreviewBook(index,behavior){
 const stage=$('#pbook-track .pb3');if(!stage)return;
 const instant=behavior==='instant';
 if(instant)stage.classList.add('instant');
 updatePreviewBook(index);
 if(instant)requestAnimationFrame(()=>requestAnimationFrame(()=>stage.classList.remove('instant')));
}
$('#pbook-prev').addEventListener('click',()=>{turnPreviewBook(previewBookPage-1);track('preview_book_turn');});
$('#pbook-next').addEventListener('click',()=>{turnPreviewBook(previewBookPage+1);track('preview_book_turn');});
// Tap the right side to turn on, the left side to turn back, or swipe like a real page.
{const pb=$('#pbook-track');let down=null;
 pb.addEventListener('pointerdown',event=>{down={x:event.clientX,y:event.clientY};});
 pb.addEventListener('pointercancel',()=>{down=null;});
 pb.addEventListener('pointerup',event=>{
  if(!down)return;const dx=event.clientX-down.x,dy=event.clientY-down.y;down=null;
  let step=0;
  if(Math.abs(dx)>24&&Math.abs(dx)>Math.abs(dy))step=dx<0?1:-1;
  else if(Math.abs(dx)<8&&Math.abs(dy)<8){const box=pb.getBoundingClientRect();step=previewBookPage===0||event.clientX-box.left>box.width*.45?1:-1;}
  if(!step)return;
  turnPreviewBook(previewBookPage+step);track('preview_book_turn');
 });
 pb.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight'].includes(event.key))return;event.preventDefault();turnPreviewBook(previewBookPage+(event.key==='ArrowLeft'?-1:1));});
 new ResizeObserver(sizePreviewBook).observe(pb);}

// Delivery address: one search box backed by Royal Mail data. Picking a match fills the hidden fields
// and shows a tidy card. Typing it in stays available, with the second line tucked away until asked for.
const addressFinder={available:null,mode:'manual',timer:0,controller:null,hits:[],active:-1,query:''};
function tidyPostcode(value){const v=String(value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');return v.length>4?`${v.slice(0,-3)} ${v.slice(-3)}`:v;}
function validUkPostcode(value){return /^[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}$/.test(tidyPostcode(value));}
function addressFilled(){return ['address-line1','town','postcode'].every(id=>$('#'+id).value.trim());}
function showAddressCard(){
 const lines=[$('#address-line1').value,$('#address-line2').value,$('#town').value,tidyPostcode($('#postcode').value)].map(v=>v.trim()).filter(Boolean);
 $('#address-card-text').replaceChildren(...lines.flatMap((line,i)=>i?[document.createElement('br'),line]:[line]));
}
// 28 Nov (Luke): the Address box is both the search and where the phone's one-tap address fill lands, so
// town and postcode stay visible and a saved address fills everything at once.
const addrBox=$('#address-line1');
function setAddressMode(mode){
 if(mode==='search')mode='manual';addressFinder.mode=mode;
 $('#address-finder').hidden=mode!=='search';$('#address-card').hidden=mode!=='card';$('#address-manual').hidden=mode!=='manual';
 $('#address-mode').hidden=true;
 $('#address-mode').textContent=mode==='manual'?'Search for the address instead':'Enter the address myself';
 if(mode==='card')showAddressCard();
 if(mode==='manual'){$('#address-line2-wrap').hidden=!$('#address-line2').value.trim();$('#address-add-line').hidden=!$('#address-line2-wrap').hidden;}
 closeAddressResults();
}
function closeAddressResults(){$('#address-results').hidden=true;$('#address-results').replaceChildren();addrBox.setAttribute('aria-expanded','false');addrBox.removeAttribute('aria-activedescendant');addressFinder.active=-1;}
async function prepareAddressStep(){
 if(addressFinder.available===null){
  try{const r=await fetch('/api/address/status',{signal:AbortSignal.timeout(4000)});addressFinder.available=r.ok&&(await r.json()).available===true;}catch{addressFinder.available=false;}
 }
 if(state.step!==11)return;
 if(addressFilled())setAddressMode(addressFinder.available?'card':'manual');
 else setAddressMode(addressFinder.available?'search':'manual');
}
function renderAddressHits(){
 const list=$('#address-results');list.replaceChildren();
 addressFinder.hits.forEach((hit,i)=>{
  const item=document.createElement('li');item.id=`address-hit-${i}`;item.setAttribute('role','option');item.setAttribute('aria-selected',String(i===addressFinder.active));
  const [first,...rest]=hit.suggestion.split(', ');const strong=document.createElement('b');strong.textContent=first;item.append(strong);
  if(rest.length){const small=document.createElement('span');small.textContent=rest.join(', ');item.append(small);}
  item.addEventListener('pointerdown',event=>{event.preventDefault();void pickAddress(i);});list.append(item);
 });
 const manual=document.createElement('li');manual.id='address-hit-manual';manual.setAttribute('role','option');manual.className='address-hit-manual';manual.setAttribute('aria-selected',String(addressFinder.active===addressFinder.hits.length));
 manual.textContent=addressFinder.hits.length?'Can’t see it? Type it in yourself':'No match yet. Type it in yourself';
 manual.addEventListener('pointerdown',event=>{event.preventDefault();useManualAddress();});list.append(manual);
 list.hidden=false;addrBox.setAttribute('aria-expanded','true');
 if(addressFinder.active>=0)addrBox.setAttribute('aria-activedescendant',addressFinder.active===addressFinder.hits.length?'address-hit-manual':`address-hit-${addressFinder.active}`);else addrBox.removeAttribute('aria-activedescendant');
}
function useManualAddress(){const typed=addressFinder.query;closeAddressResults();if(typed&&/^[A-Z]{1,2}\d/i.test(typed)&&validUkPostcode(typed)){if(!$('#postcode').value.trim())$('#postcode').value=tidyPostcode(typed);addrBox.value='';}if(addressFinder.mode!=='manual')setAddressMode('manual');addrBox.focus();track('address_manual');}
async function searchAddresses(query){
 addressFinder.controller?.abort();const controller=new AbortController();addressFinder.controller=controller;
 $('#address-spinner').hidden=false;
 try{
  const r=await fetch('/api/address/search?q='+encodeURIComponent(query),{signal:controller.signal});
  const data=await r.json().catch(()=>({}));
  if(controller!==addressFinder.controller)return;
  if(!r.ok){addressFinder.available=r.status===429?addressFinder.available:false;$('#address-search-note').textContent=data.error||'Address search is unavailable. Enter the address instead.';useManualAddress();return;}
  addressFinder.hits=data.hits||[];addressFinder.active=-1;renderAddressHits();
  $('#address-search-note').textContent=addressFinder.hits.length?`${addressFinder.hits.length} matching addresses. Use the arrow keys or tap one.`:'No matches yet. Keep typing or enter it yourself.';
 }catch(error){if(error.name!=='AbortError'){$('#address-search-note').textContent='Address search is unavailable. Enter the address instead.';}}
 finally{if(controller===addressFinder.controller)$('#address-spinner').hidden=true;}
}
async function pickAddress(index){
 const hit=addressFinder.hits[index];if(!hit)return;
 closeAddressResults();$('#address-spinner').hidden=false;$('#address-search-note').textContent='Getting the full address…';
 try{
  const r=await fetch('/api/address/resolve?id='+encodeURIComponent(hit.id),{signal:AbortSignal.timeout(8000)});
  const data=await r.json().catch(()=>({}));
  if(!r.ok||!data.address)throw new Error(data.error||'That address could not be loaded. Try again or enter it yourself.');
  const a=data.address;$('#address-line1').value=a.line1;$('#address-line2').value=a.line2||'';$('#town').value=a.townOrCity;$('#postcode').value=tidyPostcode(a.postcode);
  ['address-line1','address-line2','town','postcode'].forEach(id=>$('#'+id).dispatchEvent(new Event('input',{bubbles:true})));
  $('#step-11-error').textContent='';$('#address-search-note').textContent='Try a postcode or the first line, like “12 Oak Road”.';
  setAddressMode('card');track('address_picked');window.dispatchEvent(new Event('cq-draft-change'));
 }catch(error){$('#address-search-note').textContent=error.message;addrBox.focus();}
 finally{$('#address-spinner').hidden=true;}
}
addrBox.addEventListener('input',event=>{
 if(!addressFinder.available)return;
 if(!event.inputType||event.inputType==='insertReplacementText'||($('#town').value.trim()&&$('#postcode').value.trim()&&!document.activeElement?.isSameNode(addrBox))){closeAddressResults();return;}
 const query=addrBox.value.trim();addressFinder.query=query;clearTimeout(addressFinder.timer);
 if(query.length<3){addressFinder.controller?.abort();$('#address-spinner').hidden=true;closeAddressResults();return;}
 addressFinder.timer=setTimeout(()=>void searchAddresses(query),180);
});
addrBox.addEventListener('keydown',event=>{
 const open=!$('#address-results').hidden,count=addressFinder.hits.length+1;
 if(event.key==='ArrowDown'||event.key==='ArrowUp'){if(!open)return;event.preventDefault();addressFinder.active=(addressFinder.active+(event.key==='ArrowDown'?1:-1)+count)%count;renderAddressHits();$('#address-results [aria-selected="true"]')?.scrollIntoView({block:'nearest'});}
 else if(event.key==='Enter'){if(!open)return;event.preventDefault();const i=addressFinder.active<0?0:addressFinder.active;if(i>=addressFinder.hits.length)useManualAddress();else void pickAddress(i);}
 else if(event.key==='Escape'&&open){event.preventDefault();closeAddressResults();}
});
addrBox.addEventListener('blur',()=>setTimeout(closeAddressResults,120));
addrBox.addEventListener('focus',()=>{if(addressFinder.hits.length&&addrBox.value.trim().length>=3)renderAddressHits();});
$('#address-change').addEventListener('click',()=>{setAddressMode('manual');addrBox.focus();});
$('#address-mode').addEventListener('click',()=>{if(addressFinder.mode==='manual'){setAddressMode(addressFilled()?'card':'search');if(addressFinder.mode==='search')addrBox.focus();}else useManualAddress();});
$('#address-add-line').addEventListener('click',()=>{$('#address-line2-wrap').hidden=false;$('#address-add-line').hidden=true;$('#address-line2').focus();});
$('#postcode').addEventListener('blur',()=>{const v=$('#postcode').value;if(v.trim())$('#postcode').value=tidyPostcode(v);});
// 10 Dec 2026: a free public postcode list fills the town, so shoppers type less. It never overwrites a town they typed.
let townLookup=0,townFor='';
async function fillTownFromPostcode(){
 const code=tidyPostcode($('#postcode').value),town=$('#town');
 if(!validUkPostcode(code)||code===townFor)return;
 if(town.value.trim()&&!town.dataset.autofill)return;
 townFor=code;const mine=++townLookup;
 try{const r=await fetch('/api/address/town?postcode='+encodeURIComponent(code),{signal:AbortSignal.timeout(5000)});const d=r.ok?await r.json():{};
  if(mine!==townLookup||!d.town||(town.value.trim()&&!town.dataset.autofill))return;
  town.value=d.town;town.dataset.autofill='1';town.dispatchEvent(new Event('input',{bubbles:true}));window.dispatchEvent(new Event('cq-draft-change'));
 }catch{townFor='';}
}
$('#postcode').addEventListener('input',()=>{clearTimeout(fillTownFromPostcode.t);fillTownFromPostcode.t=setTimeout(()=>void fillTownFromPostcode(),250);});
$('#town').addEventListener('input',event=>{if(event.isTrusted)delete $('#town').dataset.autofill;});
['recipient-name','address-line1','town','postcode'].forEach(id=>$('#'+id).addEventListener('input',()=>{if($('#pay-bar-note')&&!$('#pay-bar-note').hidden)payBarNote('');$('#step-11-error').textContent='';noteAddressDone();fillReadyToOrder();}));

// Free preview pages: pages 1 to 3 drawn for real while they read, so they see the actual book before paying.
// When a page finishes painting while they are looking, the book turns to it and the picture develops in.
function revealPainted(i){
 requestAnimationFrame(()=>{paintPageArt();
  const img=document.querySelector(`#pbook-track .pbook-art[data-page="${i}"] img.pbook-paint`);
  if(img){img.classList.toggle('just-painted',false);void img.offsetWidth;img.classList.add('just-painted');}
  if(state.step===5&&!autoFlipStopped&&previewBookPage!==i+1)turnPreviewBook(i+1);
 });
}
function paintPageArt(){
  const fresh=state.pageArtFor===pageArtKey();
  $$('#story-pages .page-art').forEach(fig=>{const i=Number(fig.dataset.page);if(i>2)return;const src=fresh&&state.pageArt[i];
    fig.classList.toggle('drawing',!src);
    if(src){let img=fig.querySelector('img');if(!img){fig.replaceChildren();img=document.createElement('img');img.alt=`Page ${i+1}, illustrated`;fig.append(img);}if(img.src!==src)img.src=src;}
    else if(!pageJobs.has(i)&&fig.dataset.failed==='1'){fig.innerHTML='<span>This picture is drawn after you order</span>';}
    else if(!fig.querySelector('.sketching')){fig.innerHTML=`<span class="sketching">Drawing page ${i+1}<i></i></span>`;}});
  $$('#pbook-track .pbook-art[data-page]').forEach(art=>{const i=Number(art.dataset.page),src=fresh&&state.pageArt[i];if(src&&!art.querySelector('img.pbook-paint')){const img=document.createElement('img');img.className='pbook-paint';img.alt=`Page ${i+1}, illustrated`;img.src=src;art.querySelector('.pbook-sketch')?.remove();art.prepend(img);}});
  const drawn=fresh?[0,1,2].filter(i=>state.pageArt[i]).length:0;
  const sub=$('#reveal-text');if(sub){const busy=pageJobs.size>0&&drawn<3;$('.reveal-sub').classList.toggle('busy',busy);sub.textContent=drawn===3?'Pages 1 to 3 painted. The rest after you order.':busy?(drawn?`${drawn} of 3 pages painted. Painting the next one now.`:'Painting pages 1 to 3 now. Watch them appear.'):'Swipe to turn the pages.';}$('#story-choice-intro').textContent=drawn===3?'Pages 1 to 3 are drawn. Swipe to read the whole story.':pageJobs.size?'We’re drawing the first three pages now. Swipe to read while you wait.':'Swipe to read. Tap Edit text to make it yours.';
  if(state.step===7)renderReviewPage();
  renderPagesList();
}
async function drawPages(){
  if(!pagesAsked())return;
  if(!state.previewId||!state.characterImages[0]||!draftValid(state.storyDraft))return;
  if(state.pageArtFor!==pageArtKey()){state.pageArt=[];state.pageArtFor=pageArtKey();}
  const jobs=[0,1,2].filter(i=>!state.pageArt[i]&&!pageJobs.has(i)).map(async i=>{
    pageJobs.add(i);paintPageArt();
    const spread=state.storyDraft.spreads[i],forId=state.previewId;let done=false;
    try{
      for(let attempt=0;attempt<2&&!done;attempt++){
        const r=await fetch('/api/preview-page/reference-1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({previewId:forId,page:i,characters:state.characterImages.filter(Boolean),scene:spread.image_scene||'',text:spread.text,title:state.storyDraft.title}),signal:AbortSignal.timeout(170000)});
        const d=await r.json().catch(()=>({}));
        if(r.ok&&d.image){if(state.previewId===forId){state.pageArt[i]=d.image;window.dispatchEvent(new Event('cq-draft-change'));track('preview_page_drawn');revealPainted(i);}done=true;}
        else if([400,403,409].includes(r.status))break;
      }
    }catch{}
    finally{pageJobs.delete(i);if(!done){const fig=document.querySelector(`#story-pages .page-art[data-page="${i}"]`);if(fig)fig.dataset.failed='1';if(state.previewId===forId){pageFailed.add(`${pageArtKey()}:${i}`);renderPreviewBook();}}paintPageArt();}
  });
  await Promise.all(jobs);
}

// 26 Nov 2026: Clarity showed people tapping the red error message. Tapping it now jumps to the field that needs fixing.
document.addEventListener('click',event=>{const err=event.target.closest('.error');if(!err||!err.textContent.trim())return;const step=err.closest('section')||document;const f=step.querySelector('input:invalid,textarea:invalid,select:invalid')||step.querySelector('input:not([type=hidden]):not([type=file]),textarea,select');if(f){f.scrollIntoView({block:'center',behavior:'smooth'});try{f.focus({preventScroll:true});}catch{}}});

// Keep every age example on one line, all at the same size (shrinks together for long names)
function fitAgeSamples(){
 const els=[...document.querySelectorAll('.age-sample')];if(!els.length||!els[0].offsetParent)return;
 els.forEach(e=>e.style.fontSize='');
 let size=parseFloat(getComputedStyle(els[0]).fontSize);
 while(size>11&&els.some(e=>e.scrollWidth>e.clientWidth+1)){size-=.5;els.forEach(e=>e.style.fontSize=size+'px');}
}
window.addEventListener('resize',fitAgeSamples);
new MutationObserver(()=>fitAgeSamples()).observe(document.querySelector('.step[data-step="8"]'),{attributes:true,attributeFilter:['hidden','class']});


// 30 Nov (Luke): their book comes in two clear moments. First they meet the character on its own.
// Then, when they tap, we draw the first 3 pages and show them one under the other (no flicking).
function pagesKey(){return 'cq-pages-asked:'+(state.previewId||'')+':'+(state.characterImages?.[0]||'').slice(-40);}
function pagesAsked(){try{return Boolean(state.previewId)&&localStorage.getItem(pagesKey())==='1';}catch{return Boolean(state.pagesAskedNow);}}
function firstName(){return (state.names||'').trim().split(/\s+/)[0]||'';}
function fillNames(){const f=firstName();$$('[data-first-name]').forEach(el=>{if(!el.dataset.fallback)el.dataset.fallback=el.textContent;el.textContent=f||el.dataset.fallback;});$$('[data-first-name-s]').forEach(el=>{if(!el.dataset.fallback)el.dataset.fallback=el.textContent;el.textContent=f?f+'’s':el.dataset.fallback;});}
function makeList(phase){
  const order=['photo','draw','story'];const items=Object.fromEntries($$('#make-list li').map(li=>[li.dataset.k,li]));if(!items.photo)return;
  const at=phase==='start'||phase==='upload'?0:phase==='drawing'||phase==='retry'?1:phase==='received'?2:null;
  if(at!==null)order.forEach((k,i)=>{items[k].classList.toggle('done',i<at);items[k].classList.toggle('now',i===at);});
  if(phase==='received'&&draftValid(state.storyDraft)&&!storyWriting){items.story.classList.add('done');items.story.classList.remove('now');}
  $('#make-safe').hidden=!validPreviewEmail?.();fillNames();
}
function renderPagesList(){
  const list=$('#pages-list');if(!list||!draftValid(state.storyDraft))return;
  const fresh=state.pageArtFor===pageArtKey(),drawn=fresh?[0,1,2].filter(i=>state.pageArt[i]).length:0;
  [0,1,2].forEach(i=>{
    let li=list.children[i];if(!li){li=document.createElement('li');li.className='page-card';li.innerHTML='<figure class="page-pic"></figure><div class="page-words"><span class="page-num"></span><p></p><button type="button" class="text-link page-edit">Change the words</button></div>';li.querySelector('.page-edit').addEventListener('click',()=>{state.storyPage=i;showStep(4);});list.append(li);}
    const src=fresh&&state.pageArt[i],fig=li.querySelector('.page-pic'),failed=pageFailed.has(`${pageArtKey()}:${i}`)&&!pageJobs.has(i);
    if(src){let img=fig.querySelector('img');if(!img){fig.replaceChildren();img=document.createElement('img');img.alt=`Page ${i+1}, illustrated`;fig.append(img);img.addEventListener('load',()=>img.classList.add('in'),{once:true});}if(img.getAttribute('src')!==src)img.src=src;fig.dataset.state='done';}
    else if(failed){fig.dataset.state='failed';fig.innerHTML='<span>We couldn’t paint this one just now. It’s drawn with the rest after you order.</span>';}
    else{fig.dataset.state='painting';if(!fig.querySelector('.page-wait'))fig.innerHTML=`<span class="page-wait"><i aria-hidden="true"></i>Painting page ${i+1}</span>`;}
    li.querySelector('.page-num').textContent=`Page ${i+1}`;li.querySelector('p').textContent=state.storyDraft.spreads[i].text;
  });
  const cov=$('#pages-cover');if(cov&&state.characterImages[0]){const key=state.characterImages[0].slice(-40)+'|'+(state.storyDraft.title||'');if(cov.dataset.key!==key){cov.dataset.key=key;cov.replaceChildren(bookCoverFace());const lab=document.createElement('span');lab.className='pages-cover-label';lab.textContent='Front cover';cov.append(lab);}}
  const busy=pageJobs.size>0&&drawn<3,status=$('#pages-status');pagesRail();
  status.textContent=drawn===3?'All 3 pages are ready.':busy?`Painting page ${drawn+1} of 3. About a minute in all.`:drawn?`${drawn} of 3 pages ready.`:'Starting the painting now.';
  status.classList.toggle('busy',busy);
}
// 1 Dec 2026 (Luke, on his phone): "the book should fit in the first fold with a bouncing arrow to scroll right to see
// the other pages. Not scroll down." On phones the cover and the 3 pages are one book you swipe sideways: the cover, then
// each page as an open book (picture left, words right), sized to fit above the bottom bar. Laptops keep the old layout.
const phonePages=matchMedia('(max-width:780px)');
function pagesRail(){
  const cover=$('#pages-cover'),list=$('#pages-list');if(!cover||!list)return;
  let wrap=$('#pages-wrap');
  if(!wrap){
    wrap=document.createElement('div');wrap.id='pages-wrap';wrap.className='pages-wrap';
    const rail=document.createElement('div');rail.id='pages-rail';rail.className='pages-rail';
    cover.before(wrap);rail.append(cover,list);
    const arrow=document.createElement('button');arrow.type='button';arrow.id='pages-arrow';arrow.className='pages-arrow';arrow.setAttribute('aria-label','Next page');arrow.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
    const pos=document.createElement('p');pos.id='pages-pos';pos.className='pages-pos';pos.setAttribute('aria-live','polite');
    wrap.append(rail,arrow,pos);
    arrow.addEventListener('click',()=>rail.scrollBy({left:rail.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));
    let tick=0;rail.addEventListener('scroll',()=>{cancelAnimationFrame(tick);tick=requestAnimationFrame(railPlace);},{passive:true});
    addEventListener('resize',sizePagesRail);phonePages.addEventListener?.('change',sizePagesRail);document.fonts?.ready?.then(sizePagesRail);
  }
  sizePagesRail();
}
function railPlace(){
  const rail=$('#pages-rail');if(!rail)return;const n=1+$('#pages-list').children.length,i=Math.max(0,Math.min(n-1,Math.round(rail.scrollLeft/Math.max(1,rail.clientWidth))));
  $('#pages-pos').textContent=i===0?'Front cover. Swipe to see the pages.':`Page ${i} of ${n-1}`;$('#pages-arrow').hidden=i>=n-1;$('#pages-arrow').classList.toggle('nudge',i===0);$('#pages-wrap').classList.toggle('at-cover',i===0);
}
function sizePagesRail(){
  const wrap=$('#pages-wrap'),rail=$('#pages-rail');if(!wrap||!rail||$('#pages-state').hidden)return;
  if(!phonePages.matches){wrap.style.removeProperty('--rail-h');$$('#pages-list .page-words p').forEach(p=>p.style.removeProperty('font-size'));return;}
  const step=document.querySelector('.step[data-step="5"]'),bar=step.querySelector('.step-actions'),head=document.querySelector('header');
  const rest=(head?head.getBoundingClientRect().bottom:72)+10,offset=rail.getBoundingClientRect().top-step.getBoundingClientRect().top;
  const room=bar.getBoundingClientRect().top-(rest+offset)-34,wide=(rail.clientWidth-16)/1.414;
  wrap.style.setProperty('--rail-h',Math.round(Math.max(190,Math.min(room,wide)))+'px');
  // The words shrink until they fit their page.
  $$('#pages-list .page-words').forEach(box=>{const p=box.querySelector('p');let size=15;p.style.fontSize=size+'px';while(size>9&&box.scrollHeight>box.clientHeight+1){size-=.5;p.style.fontSize=size+'px';}});
  railPlace();
}
function updateMeet(){
  const ready=previewReady(),asked=pagesAsked();
  $('#meet-state').hidden=!ready||asked;$('#pages-state').hidden=!ready||!asked;
  const first=$('.first-page');if(first)first.hidden=!ready||!asked;
  $('#choose-book').hidden=ready&&!asked;$('#email-book').hidden=ready&&!asked;
  fillNames();
  if(ready&&!asked){const a=state.characterImages[0],b=state.characterImages[1];if($('#meet-image').getAttribute('src')!==a)$('#meet-image').src=a;$('#meet-image').alt=`${firstName()||'Their'} as a storybook character`;$('#meet-image-second').hidden=!b;if(b&&$('#meet-image-second').getAttribute('src')!==b)$('#meet-image-second').src=b;$('#meet-art').classList.toggle('two',Boolean(b));}
  if(ready&&asked){renderPagesList();requestAnimationFrame(sizePagesRail);}
}
$('#draw-pages').addEventListener('click',()=>{
  try{localStorage.setItem(pagesKey(),'1');}catch{state.pagesAskedNow=true;}
  track('preview_pages_requested');window.cqMeasurement?.record?.('pages_requested');
  updateMeet();void drawPages();renderPagesList();
  requestAnimationFrame(()=>{$('#pages-title').focus({preventScroll:true});scrollToStepTop(5);});
});
$('#meet-new-photo').addEventListener('click',()=>{track('preview_new_photo');showStep(2);});
fillNames();

// 7 Dec 2026: half of visitors leave the name screen within seconds, mostly Facebook ad taps.
// Visitors from a Facebook ad start on the photo screen (what the ad promised), with the name box on top of it.
// Everyone else still starts on the name screen, so the two can be compared.
function fromFacebookAd(){
  const q=new URLSearchParams(location.search),c=window.cqMeasurement?.context?.()||{};
  const source=String(c.source||q.get('utm_source')||''),creative=String(c.creative||q.get('utm_content')||'');
  return /^(facebook|fb|meta|instagram|ig)$/i.test(source)||Boolean(c.fbclid||q.get('fbclid'))||/^(mk_|rt_)/.test(creative);
}
{
  const photoName=$('#photo-name');
  // The main name box sits on a hidden screen, whose guard undoes input events, so set it and its kept value directly.
  photoName.addEventListener('input',()=>{const names=$('#names');names.value=photoName.value;keptFieldValues.set(names,names.value);paintHardback();updateLive();window.dispatchEvent(new Event('cq-draft-change'));$('#step-2-error').textContent='';});
  $('#names').addEventListener('input',()=>{if(document.activeElement!==photoName)photoName.value=$('#names').value;});
  photoName.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();photoName.blur();}});
  if(fromFacebookAd()&&state.step===1&&!$('#names').value.trim()){
    document.body.classList.add('photo-start');$('#photo-name-wrap').hidden=false;
    window.cqMeasurement?.record('photo_start');
    showStep(2);
  }
}
