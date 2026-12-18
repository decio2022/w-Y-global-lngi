const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {run,context}=require('./helpers/compare-app.cjs');
vm.runInContext(fs.readFileSync(path.join(__dirname,'../compare-y.js'),'utf8'),context);
function literal(code){
    return run(`(()=>{const old=y_compare_saturated_run;try{y_compare_caches.clear();y_compare_saturated_run=()=>null;return ${code}}finally{y_compare_caches.clear();y_compare_saturated_run=old}})()`);
}

test('unit-parent repetition agrees with full raw FS across dimensions, roots and truncation',()=>{
    const sequences=['1,2','1,2,3','1,2,4,3','1,2,4,8,3','1,2,4,8,16,5',
        '1,3,4','1,3,10,4','1,3,10,37,4','1,4,5','1,4,20,5','1,5,6'];
    for(const seq of sequences)for(const base of [2,3,8])for(const raw of [false,true]) {
        const original=seq.split(',').map(Number);
        const all=run(`ordinal_walk_unit_fs_batch([${seq}],${base},Infinity,${raw})`);
        assert.notEqual(all,null);
        for(let i=0;i<all.length;i++) {
            let expected=run(`Y_Sequence.fs('${seq}',${i+1})`).split(',').map(Number);
            if(!raw)expected.pop();
            assert.deepEqual(Array.from(all[i]),expected,`${seq}/${base}/${raw}/${i}`);
        }
        for(const limit of [3,6,10]) {
            const bounded=run(`ordinal_walk_unit_fs_batch([${seq}],${base},${limit},${raw})`);
            for(let i=0;i<bounded.length;i++)assert.deepEqual(Array.from(bounded[i]),Array.from(all[i]).slice(0,bounded[i].length));
        }
        assert.deepEqual(original,seq.split(',').map(Number));
    }
    assert.equal(run('ordinal_walk_unit_fs_batch([1,3,10],3,10)'),null);
});

test('compiled unit-parent copies match full raw FS and preserve truncated endpoint markers',()=>{
    const module=new WebAssembly.Module(fs.readFileSync(path.join(__dirname,'../native/compare-count.wasm')));
    const e=new WebAssembly.Instance(module).exports;
    for(const seq of ['1,2,3','1,2,4,3','1,2,4,8,3','1,2,4,8,16,5'])for(const base of [2,3])for(const limit of [6,10,15]) {
        const arr=seq.split(',').map(Number);
        new Int32Array(e.memory.buffer,e.input(),36).set(arr);
        const n=e.debugfs(arr.length,limit,base);
        const data=new Int32Array(e.memory.buffer,e.debugout(),57);
        for(let k=0;k<n;k++) {
            const actual=Array.from(data.slice(k*19+1,k*19+1+data[k*19]));
            const expected=run(`Y_Sequence.fs('${seq}',${k+1})`).split(',').map(Number).slice(0,-1);
            assert.deepEqual(actual,expected.slice(0,actual.length));
            if(expected.length>limit)assert.ok(actual.length>limit,'do not turn a truncated prefix into an excluded exact endpoint');
        }
    }
});

test('saturated Y ranges obey ancestor base-th cutoffs, not just local tail bounds',()=>{
    assert.equal(run('y_compare_saturated_run([1,3,4,7,8],5,3)'),11);
    assert.equal(run('y_compare_saturated_run([1,3,5,7,8],5,3)'),8);
    for(const [start,end,max,base]of [['1,3','1,4',5,3],['1,2','1,6',3,2],['1,2','1,6',3,3],
        ['1,3,4,7,8','1,3,5',5,3],['1,3,5,7,8','1,3,6',5,3]]){
        const code=`y_compare_create_worker('count','${start}','${end}',${max},${base}).step(Infinity)`;
        const reference=literal(code),actual=run(code);
        assert.equal(actual.result.steps,reference.result.steps,`${start}->${end}/${max}/${base}`);
        assert.equal(actual.result.result,reference.result.result);
    }
    const code=`y_compare_create_worker('count','1,3','1,4',5,3).step(Infinity)`;
    const after=run(code);
    assert.equal(after.result.steps,1636n);assert.ok(after.work*4<Number(after.result.steps));
    const satCode=`y_compare_create_worker('advance','1,3,4,7,8',3n,5,3).step(Infinity)`;
    const beforeSat=literal(satCode),afterSat=run(satCode);
    assert.equal(afterSat.result.result,'1,3,4,7,11');assert.ok(afterSat.work*4<beforeSat.work);
});

test('arbitrary saturated starts, partial runs and carry boundaries match literal Y steps',()=>{
    for(const start of ['1,3,4,7,8','1,3,4,7,11','1,3,5,7,8','1,2,3,4','1,3,9,10'])for(const base of [2,3,8]) {
        for(const n of [0,1,2,7,25]) {
            const code=`y_compare_create_worker('advance','${start}',${n}n,${start.split(',').length},${base}).step(Infinity)`;
            const reference=literal(code),actual=run(code);
            assert.equal(actual.result.result,reference.result.result,`${start}+${n}/${base}`);
            assert.equal(actual.result.steps,reference.result.steps);
        }
    }
});

test('seven-billion exact saturated skip and independent raw endpoint bound require one batch',()=>{
    const input=run(`Y_Sequence.fs('1,4',12)`).split(',').map(Number);
    input.push(input.at(-1)+1);
    const raised=input.slice(0,-1);raised[raised.length-1]++;
    const raw=run(`Y_Sequence.fs('${raised.join(',')}',1)`).split(',').map(Number);
    const end=input.slice();end[end.length-1]+=7000000000;
    assert.ok(end.at(-1)<raw[input.length-1]);
    assert.equal(run(`y_compare_parse('${end.join(',')}').ok`),true);
    assert.equal(run(`maximizeordinal('${end.join(',')}',64,15,Y_COMPARE_CAP)`),end.join(','));
    const jump=run(`y_compare_create_worker('advance','${input.join(',')}',7000000000n,15,64).step(Infinity)`);
    assert.equal(jump.done,true);assert.equal(jump.result.result,end.join(','));assert.equal(jump.result.steps,7000000000n);
    assert.equal(jump.countedSteps,7000000000n);assert.equal(jump.work,1);
    const back=run(`y_compare_create_worker('count','${input.join(',')}','${end.join(',')}',15,64).step(Infinity)`);
    assert.equal(back.result.steps,7000000000n);assert.equal(back.work,1);
    run(`globalThis.saturatedDeadlineWorker=y_compare_create_worker('advance','${input.join(',')}',7000000000n,15,64)`);
    assert.equal(run('saturatedDeadlineWorker.step(1,ordinal_walk_now()-1).countedSteps'),0n);
    const partial=run('saturatedDeadlineWorker.step(1)');assert.equal(partial.countedSteps,7000000000n);
    assert.equal(run('saturatedDeadlineWorker.step(1).result.steps'),7000000000n);
});
