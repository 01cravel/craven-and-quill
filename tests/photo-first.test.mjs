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
 assert.equal(buttons(9),'back2 next5','about-them taps: back to photo, on to their book');
 assert.ok(html.includes('Next, a few quick taps about <span data-first-name>them</span>, then we draw them'),'photo screen says the taps come next');
 assert.ok(html.includes('data-next="5">Draw <span data-first-name>them</span>'),'the taps screen is where drawing starts');
 assert.match(js,/const order=\[1,2,9,5,6,11\]/);
 assert.ok(js.includes("if(next===5||state.step===4)void preparePreview();"),'drawing starts when they reach their book, once everything is in');
 assert.ok(js.includes("if(state.step===2&&next===9&&$('input[name=\"age\"]:checked')"),'changing a photo later skips the taps they already answered');
});
