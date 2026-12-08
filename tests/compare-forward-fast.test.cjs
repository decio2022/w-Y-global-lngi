const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { run, context } = require('./helpers/compare-app.cjs');
vm.runInContext(fs.readFileSync('compare-y.js','utf8'), context);
vm.runInContext(fs.readFileSync('compare-term.js','utf8'), context);

test('normal compare joins completed directed prefixes and keeps exact results', () => {
    const r=run(`(()=>{
      const memo=new Map();
      const a=ordinal_walk_create_counter('1,3','1,3,4',8,3,memo).step(Infinity);
      const b=ordinal_walk_create_counter('1,3,4','1,3,5',8,3,memo).step(Infinity);
      const warm=ordinal_walk_create_counter('1,3','1,3,5,1',8,3,memo).step(Infinity);
      const cold=ordinal_walk_create_counter('1,3','1,3,5,1',8,3,new Map()).step(Infinity);
      return {a,b,warm,cold};
    })()`);
    assert.equal(r.warm.result.steps,r.cold.result.steps);
    assert.equal(r.warm.result.steps,r.a.result.steps+r.b.result.steps+1n);
    assert.ok(r.warm.work<r.cold.work);
});

test('Y forward counting and advancement chain only reachable paths', () => {
    run('y_compare_caches.clear()');
    const r=run(`(()=>{
      const a=y_compare_create_worker('count','1,2','1,3',5,3).step(Infinity);
      const b=y_compare_create_worker('count','1,3','1,4',5,3).step(Infinity);
      const total=a.result.steps+b.result.steps;
      const advanced=y_compare_create_worker('advance','1,2',total,5,3).step(Infinity);
      const extended=y_compare_create_worker('count','1,2','1,4,5',5,3).step(Infinity);
      y_compare_caches.clear();
      const cold=y_compare_create_worker('count','1,2','1,4,5',5,3).step(Infinity);
      return {total,advanced,extended,cold};
    })()`);
    assert.equal(r.advanced.result.result,'1,4');
    assert.equal(r.advanced.result.steps,r.total);
    assert.ok(r.advanced.work<=2);
    assert.equal(r.extended.result.steps,r.cold.result.steps);
    assert.ok(r.extended.work<r.cold.work);
});

test('tracker reuses only completed proofs with compatible boundaries and settings', () => {
    const r=run(`(()=>{
      ordinal_term_completed_searches.length=0;
      const partial=ordinal_term_tracker_create_worker(10,10,10).step(1);
      const countAfterPartial=ordinal_term_completed_searches.length;
      const cold=ordinal_term_tracker_create_worker(10,10,10).step(Infinity);
      const warm=ordinal_term_tracker_create_worker(10,10,10,'1,2').step(1);
      const different=ordinal_term_tracker_create_worker(10,10,9,'1,2').step(0);
      const atAnswer=ordinal_term_tracker_create_worker(10,10,10,cold.result.sequence).step(0);
      const increasing=ordinal_term_tracker_create_worker(10,10,10,'1,2',true).step(0);
      return {partial,countAfterPartial,cold,warm,different,atAnswer,increasing};
    })()`);
    assert.equal(r.partial.done,false);assert.equal(r.countAfterPartial,0);
    assert.equal(r.warm.result.sequence,r.cold.result.sequence);
    assert.equal(r.warm.result.after,'1,2');assert.equal(r.warm.work,0);
    assert.equal(r.different.done,false);assert.equal(r.atAnswer.done,false);assert.equal(r.increasing.done,false);
});
