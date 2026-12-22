const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { performance } = require('node:perf_hooks');
const { run, context, element } = require('./helpers/compare-app.cjs');
context.performance = performance;

test('scientific step strings are parsed as exact non-negative integers', () => {
    for (const [input, expected] of [
        ['1e308', 10n ** 308n], ['e308', 10n ** 308n], ['1.25e3',1250n],
        ['.5e3',500n], ['1.500e1',15n], ['0e10',0n], ['2E+4',20000n],
        ['1,000',1000n], ['9007199254740993e1',90071992547409930n]
    ]) {
        context.expInput = input;
        const actual=run('ordinal_walk_parse_steps(expInput)');
        assert.equal(actual.ok,true,input);assert.equal(actual.steps,expected,input);
    }
    for (const input of ['1e4097','1e999999999999999999999','-1e308','1e-3','1.5e0','ee308','Infinity','e','1e1x']) {
        context.expInput=input;assert.equal(run('ordinal_walk_parse_steps(expInput).ok'),false,input);
    }
    assert.equal(run(`ordinal_walk_parse_steps('1e4097').reason`),'too_large');
});

test('1e308 is an exact direct jump and count-back under a proven term budget', () => {
    const forward=run(`ordinal_walk_create_advancer('1,1','1e308',30000,3).step(1)`);
    assert.equal(forward.done,true);assert.equal(forward.result.status,'ok');
    assert.equal(forward.result.steps,10n**308n);assert.equal(forward.countedSteps,10n**308n);
    assert.equal(forward.work,0);
    const seq=forward.result.result.split(',').map(Number);
    assert.equal(seq.length,10831);
    context.expResult=forward.result.result;
    const reverse=run(`ordinal_walk_create_counter('1,1',expResult,30000,3).step(1)`);
    assert.equal(reverse.done,true);assert.equal(reverse.result.steps,10n**308n);
    assert.equal(reverse.work,0);
    // Independent evaluator of the resulting preorder CNF forest: replace ω
    // by 4 and verify the resulting index, without calling the index's rank.
    let pos=0;
    function evaluate(depth) {
        let total=0n;
        while(pos<seq.length && seq[pos]===depth) {
            pos++;
            total += 4n ** evaluate(depth+1);
        }
        return total;
    }
    assert.equal(evaluate(1),10n**308n+2n);
    assert.equal(pos,seq.length);
    // It is the maximum over every intervening index, not output length,
    // that proves the unrestricted rank matches the user's bounded walk.
    assert.equal(run(`ordinal_walk_make_hereditary_index(3).maxPrefixSize(10n**308n+2n)`),26812n);
    assert.equal(run(`ordinal_walk_direct_advance([1,1],10n**308n,26811,3)`),null);
    assert.equal(run(`ordinal_walk_direct_advance([1,1],10n**308n,26812,3).length`),10831);
});

test('larger exact outputs support 1e308 at additional bases when the term proof holds', () => {
    for (const [base, maxTerms, outputTerms] of [[4,31005,6272],[7,42266,16832],[15,89872,39731],[31,135025,53444]]) {
        const forward=run(`ordinal_walk_create_advancer('1,1','1e308',${maxTerms},${base}).step(1)`);
        assert.equal(forward.done,true,`base ${base}`);
        assert.equal(forward.result.status,'ok');
        assert.equal(forward.result.steps,10n**308n);
        assert.equal(forward.work,0);
        const seq=forward.result.result.split(',').map(Number);
        assert.equal(seq.length,outputTerms);
        context.expResult=forward.result.result;
        const back=run(`ordinal_walk_create_counter('1,1',expResult,${maxTerms},${base}).step(1)`);
        assert.equal(back.done,true);assert.equal(back.result.steps,10n**308n);assert.equal(back.work,0);
        let pos=0;
        function evaluate(depth) {
            let total=0n;
            while(pos<seq.length && seq[pos]===depth) {
                pos++;
                total += BigInt(base+1) ** evaluate(depth+1);
            }
            return total;
        }
        assert.equal(evaluate(1),10n**308n+2n,`independent rank at base ${base}`);
        assert.equal(pos,seq.length);
        assert.equal(run(`ordinal_walk_make_hereditary_index(${base}).maxPrefixSize(10n**308n+2n)`),BigInt(maxTerms));
        assert.equal(run(`ordinal_walk_direct_advance([1,1],10n**308n,${maxTerms-1},${base})`),null);
    }
    // The real 1e308 result at base 63 exceeds the new 65,536 output cap.
    // Do not guess or truncate it: decline to the exact fallback.
    assert.ok(run(`ordinal_walk_make_hereditary_index(63).size(10n**308n+2n)`) > 65536n);
    assert.equal(run(`ordinal_walk_direct_advance([1,1],10n**308n,337946,63)`),null);
    // Base 2 crosses the excluded epsilon tower before reaching 1e308, even
    // with a huge term budget; the unrestricted rank must not be applied.
    assert.equal(run(`ordinal_walk_direct_advance([1,1],10n**308n,1000000,2)`),null);
});

test('1e308 direct jumps can prove just the requested interval, not all earlier indices', () => {
    const index=run('ordinal_walk_make_hereditary_index(3)');
    const from=2n*10n**308n+2n, to=from+10n**308n;
    assert.equal(index.maxPrefixSize(to),26880n);
    assert.equal(index.maxIntervalSize(from,to),26819n);
    context.intervalStart=index.sequence(from).join(',');
    const forward=run(`ordinal_walk_create_advancer(intervalStart,'1e308',26819,3).step(1)`);
    assert.equal(forward.done,true); assert.equal(forward.work,0);
    assert.equal(forward.result.steps,10n**308n);
    assert.equal(forward.result.result,index.sequence(to).join(','));
    context.intervalTarget=forward.result.result;
    const back=run(`ordinal_walk_create_counter(intervalStart,intervalTarget,26819,3).step(1)`);
    assert.equal(back.done,true); assert.equal(back.work,0); assert.equal(back.result.steps,10n**308n);
    assert.equal(run(`ordinal_walk_direct_advance(intervalStart.split(',').map(Number),10n**308n,26818,3)`),null);
});

test('the direct-output limit is enforced without truncation', () => {
    const index=run('ordinal_walk_make_hereditary_index(65536)');
    const word=index.sequence(65536n);
    assert.equal(word.length,65536);
    assert.equal(index.rank(word),65536n);
    assert.equal(index.sequence(65537n).length,2); // Base rollover, not one extra term.
    assert.equal(run(`ordinal_walk_make_hereditary_index(65537).sequence(65537n)`),null);
});

test('rank-proved long sequence validation agrees with the original validator', () => {
    const seq=run(`ordinal_walk_direct_advance([1,1],10n**50n,10000,3)`);
    assert.ok(seq.length>512);
    context.longSeq=Array.from(seq);
    assert.equal(run('ordinal_walk_standard(longSeq)'),true);
    assert.equal(run('ordinal_walk_parse_sequence(longSeq,3).ok'),true);
    const invalid=Array.from(seq);invalid[invalid.length-1]=999;
    context.longSeq=invalid;
    assert.equal(run('ordinal_walk_standard(longSeq)'),false);
    assert.equal(run('ordinal_walk_parse_sequence(longSeq,3).ok'),false);
});

test('scientific requests preserve the real cap and reject fractional steps', () => {
    const result=run(`ordinal_walk_create_advancer('1,1','1e308',2,3).step(Infinity)`);
    const reference=run(`ordinal_walk_create_counter('1,1','1,100',2,3).step(Infinity)`);
    assert.equal(result.result.status,'exceeds_cap');
    assert.equal(result.result.stepsToCap,reference.result.steps);
    assert.equal(result.countedSteps,reference.result.steps);
    assert.equal(run(`ordinal_walk_create_advancer('1,1','1.2e0',2,3).step(1).result.status`),'invalid_steps');
});

test('Y Compare accepts scientific steps but still stops at its own cap', () => {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../compare-y.js'),'utf8'),context);
    const result=run(`y_compare_create_worker('advance','1,2','1e308',2,3).step(Infinity)`);
    assert.equal(result.done,true);
    assert.equal(result.result.status,'cap');
    assert.equal(result.result.result,'1,10');
    assert.equal(result.result.requested,10n**308n);
    assert.ok(result.result.steps < result.result.requested);
});

test('Decimal rates report measured accounted steps without Number overflow', () => {
    assert.equal(run(`ordinal_compare_format_rate(10n**308n,1000)`),'≈1e308');
    assert.equal(run(`ordinal_compare_format_rate(10n**308n,10)`),'≈1e310');
    assert.equal(run(`ordinal_compare_format_rate(0n,10)`),'≈0');
    for(const [id,value] of Object.entries({compare_start:'1,1',compare_steps:'1e308',compare_max_terms:'30000',compare_base:'3',compare_speed:'1'}))element(id).value=value;
    try {
        const r=run(`ordinal_compare_set_mode('advance',false); ordinal_compare_run()`);
        assert.equal(r.steps,10n**308n);
        assert.match(element('compare_result').innerHTML,/Measured average: ≈.*e3\d\d accounted steps\/s/);
        assert.match(element('compare_result').innerHTML,/includes bulk skips/);
    } finally { run('ordinal_compare_cancel(false)'); }
    const html=fs.readFileSync(path.join(__dirname,'../main.html'),'utf8');
    assert.match(html,/1e308/);assert.match(html,/not individual operations/);
});
