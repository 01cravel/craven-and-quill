import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../dist/client/create.html',import.meta.url),'utf8'),css=readFileSync(new URL('../dist/client/create.css',import.meta.url),'utf8'),js=readFileSync(new URL('../dist/client/create.js',import.meta.url),'utf8');
// 10 Dec 2026 (Luke): one screen. Their cover and total, a postcode-first address, and Pay. The three-screen
// version lost everyone who reached it (recordings, 8 to 10 Dec).
test('the last screen is one screen: cover, total, short address and Pay',()=>{
  const step=html.match(/<section class="step" data-step="11"[\s\S]*?<\/section>\s*<dialog/)[0];
  assert.ok(step.indexOf('id="review-book"')<step.indexOf('id="order-price"')&&step.indexOf('id="order-price"')<step.indexOf('id="postcode"'),'cover and total sit above the address');
  assert.ok(step.indexOf('id="postcode"')<step.indexOf('id="address-line1"')&&step.indexOf('id="address-line1"')<step.indexOf('id="recipient-name"'),'postcode first, then street, then name');
  assert.match(step,/Where shall we post it\?/);assert.match(step,/House number and street/);
  assert.match(html,/class="review-ticks"><li>You see every page and approve it before we print<\/li><li>Your finished proof arrives by email within 2 days<\/li><\/ul>/);
  assert.match(html,/3,000\+ of our books sold/);
  assert.match(css,/\.step\[data-step="11"\] :is\([^)]*\.send-to[^)]*#to-address[^)]*#to-review[^)]*\)\{display:none!important\}/);
  assert.doesNotMatch(css,/\[data-stage="where"\] :is\(/);
  assert.match(js,/track\('story_step_view',\{step:7\}\)/);assert.match(js,/track\('story_step_view',\{step:12\}\)/);
  assert.match(js,/payBarNote\(`Add \$\{what\} to pay\.`\)/);
  assert.match(js,/\/api\/address\/town\?postcode=/);
  assert.match(html,/id="order-offer"[^>]*>[\s\S]*held for/);
});

// 11 Dec 2026 (Luke): recordings showed shoppers leaving the pay screen to look at example books.
test('the pay screen can show a finished example book without leaving the page',()=>{
  const step=html.match(/<section class="step" data-step="11"[\s\S]*?<\/section>\s*<dialog/)[0];
  assert.match(step,/<button type="button" class="peek-book" id="peek-book"[^>]*>[\s\S]*See a finished book/);
  assert.ok(step.indexOf('id="peek-book"')<step.indexOf('id="postcode"'),'the peek sits above the address');
  assert.match(js,/\$\('#peek-book'\)\?\.addEventListener\('click',\(\)=>\{[^}]*openExamples\(false\)/);
  assert.match(js,/Back to my order/);
});
