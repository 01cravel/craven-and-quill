import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../dist/client/create.html',import.meta.url),'utf8');
const js=readFileSync(new URL('../dist/client/create.js',import.meta.url),'utf8');
const buttons=step=>{const m=html.match(new RegExp(`<section class="step[^"]*" data-step="${step}"[\\s\\S]*?</section>`));return [...m[0].matchAll(/data-(next|back)="(\d+)"/g)].map(x=>x[1]+x[2]).join(' ');};
test('photo comes straight after the name (4 Dec 2026)',()=>{
 assert.equal(buttons(1),'next2','name button goes to the photo');
 assert.ok(html.includes('data-next="2">Add their photo <span>'),'name button says what happens next');
 assert.equal(buttons(2),'back1 next9','photo screen: back to name, on to the about-them taps');
 assert.equal(buttons(9),'back2 next8','story choice: back to photo, on to reading age');
 assert.equal(buttons(8),'back9 next5','reading age: back to story choice, on to their book');
 assert.ok(html.includes('Next, a few quick taps about <span data-first-name>them</span>, then we draw them'),'photo screen says the taps come next');
 assert.ok(html.includes('id="age-continue" type="button" data-next="5">Draw <span data-first-name>them</span>'),'the reading age screen is where drawing starts');
 assert.ok(html.includes('value="invent"><span><b>Write it for me</b>')&&html.includes('value="plot"><span><b>I’ve got an idea</b>'),'two clear story choices');
 assert.ok(js.includes("$('#interests-options').hidden=!picked||own;$('#own-options').hidden=!picked||!own;"),'inputs only show once they choose');
 assert.ok(js.includes("if(state.step===8){$('#step-8-error').textContent='';updateLive();buildIdeas();"),'the story is written once the age is known');
 assert.match(js,/const order=\[1,2,9,8,5,6,11\]/);
 assert.ok(js.includes("if(next===5||state.step===4)void preparePreview();"),'drawing starts when they reach their book, once everything is in');
 assert.ok(js.includes("if(state.step===2&&next===9&&$('input[name=\"age\"]:checked')"),'changing a photo later skips the taps they already answered');
});

test('Facebook ad visitors start on the photo screen with a name box (7 Dec 2026)',()=>{
 assert.ok(html.includes('id="photo-name-wrap" hidden'),'name box on the photo screen, hidden for everyone else');
 assert.ok(html.indexOf('id="photos"')<html.indexOf('id="photo-name"')&&html.indexOf('id="photo-name"')<html.indexOf('id="early-email"'),'10 Dec: photo first, then the name, then the email');
 assert.ok(js.includes("/^(mk_|rt_)/.test(creative)")&&js.includes('fbclid'),'spots Facebook ads by their ad code or click id');
 assert.ok(js.includes("if(fromFacebookAd()&&state.step===1&&!$('#names').value.trim())"),'only a fresh visit jumps to the photo');
 assert.ok(js.includes("if(!state.names){$('#step-2-error').textContent='Type their first name to continue.'"),'photo screen will not go on without a name');
});

test('the photo screen asks for the photo alone, then the rest (10 Dec 2026)',()=>{
 const css=readFileSync(new URL('../dist/client/create.css',import.meta.url),'utf8');
 assert.match(css,/\.step\[data-step="2"\]:not\(:has\(\.upload-wrap\.has-photo\)\) :is\(#photo-name-wrap,#early-email-wrap,#photo-next\)\{display:none!important\}/);
 assert.ok(html.includes('id="photo-missed" role="status" hidden>No photo picked yet.'),'a nudge waits for people who come back with no photo');
 assert.ok(js.includes("$('#photos').addEventListener('cancel'"),'closing the gallery without choosing shows the nudge');
 assert.ok(html.includes('<strong>Add their photo</strong>'));
});
