import test from 'node:test';import assert from 'node:assert/strict';
import {xmasMessage} from '../src/followups.js';
test('Christmas last-chance email shows the character, the date and the 10%',()=>{
  const m=xmasMessage({names:'Archie',title:'Archie and the Super Save',image:'https://x/c.png',link:'https://x/b',unsub:'https://x/u'});
  assert.equal(m.subject,'Last chance to get Archie’s book for Christmas');
  assert.match(m.html,/<img src="https:\/\/x\/c.png"/);assert.match(m.text,/order by Monday 14 December/);assert.match(m.text,/10% off/);assert.match(m.text,/Unsubscribe: https:\/\/x\/u/);
});
