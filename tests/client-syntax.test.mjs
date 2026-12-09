import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

// 9 Dec 2026: a duplicate name in order.js stopped every saved-book page opening, and no test noticed.
// Every script the site serves to shoppers must at least load.
test('every page script served to shoppers loads without a syntax error',()=>{
  const dir=new URL('../dist/client/',import.meta.url).pathname;
  for(const f of readdirSync(dir).filter(f=>f.endsWith('.js'))){
    try{execFileSync(process.execPath,['--check',dir+f],{stdio:'pipe'});}catch(e){assert.fail(f+' does not load: '+String(e.stderr).split('\n').slice(0,5).join(' '));}
  }
});
