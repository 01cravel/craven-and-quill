import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../dist/client/create.html',import.meta.url),'utf8'),css=readFileSync(new URL('../dist/client/create.css',import.meta.url),'utf8'),js=readFileSync(new URL('../dist/client/create.js',import.meta.url),'utf8');
// 4 Dec 2026 (Luke): the address is its own screen, then "Ready to order" shows their cover, the total, the price hold and Pay.
test('the last screen is split: address first, then Ready to order with their book and Pay',()=>{
  assert.match(html,/id="review-book"[\s\S]*id="rb-art"[\s\S]*id="rb-title"[\s\S]*id="rb-to"[\s\S]*id="rb-change"/);
  assert.match(html,/id="to-review"/);assert.match(html,/id="back-where"/);
  assert.match(html,/class="review-ticks"><li>You see every page and approve it before we print<\/li><li>Your finished proof arrives by email within 2 days<\/li><\/ul>/);
  assert.doesNotMatch(html,/Order by 14 December for Christmas<\/li>/);
  assert.match(css,/\[data-stage="where"\] :is\([^)]*#join-launch[^)]*\.order-total[^)]*\)/);
  assert.match(css,/\[data-stage="review"\] :is\([^)]*\.address-manual[^)]*\)/);
  assert.match(js,/stage==='review'\?'Ready to order'/);assert.match(js,/track\('story_step_view',\{step:12\}\)/);
  assert.match(html,/id="order-offer"[^>]*>[\s\S]*held for/);
});
