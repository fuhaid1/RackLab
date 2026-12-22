import test from 'node:test';
import assert from 'node:assert/strict';
import {report, hits, compare} from '../dashboard/analysis.js';

const metrics = (kind, rows) => Object.fromEntries(report({kind, rows}).m);

test('delivery includes both sequence endpoints', () => {
  const r = metrics('delivery', [123,124,127].map((seq,i)=>({seq,s:i*2})));
  assert.equal(r.delivery,60);
  assert.equal(r.missing,2);
});

test('latency uses successful attempts and nearest rank', () => {
  const rows = Array.from({length:30},(_,i)=>({ok:true,delay:30-i}));
  const r = metrics('ping',[...rows,{ok:false}]);
  assert.equal(r.p95,29);
  assert.equal(r.avg,15.5);
  assert.equal(r.attempts,31);
});

test('wet transitions count once', () => {
  assert.equal(hits('water',{water:false},{water:true}),1);
  assert.equal(hits('water',{water:true},{water:true}),0);
});

test('energy comparison requires matched initial temperatures', () => {
  const run = (variant,temp,wh) => ({kind:'energy',complete:true,variant,limit:3600,load:'A',
    rows:[{s:0,temp,wh:0},{s:3600,temp:29,wh}]});
  const auto = run('auto',31,3);
  assert.equal(compare(auto,[run('fixed',32,4)]),undefined);
  assert.equal(compare(auto,[run('fixed',31.5,4)]).pct,25);
});
