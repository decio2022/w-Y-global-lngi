const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {run, context, element} = require('./helpers/compare-app.cjs');
vm.runInContext(fs.readFileSync('compare-y.js','utf8'), context);

test('scientific step display is exact, optional and round trips', () => {
    const setting = element('compare_scientific_steps');
    setting.checked = true;
    for (const [n, expected] of [[0n,'0'],[999n,'999'],[1000n,'1e3'],[1234n,'1.234e3'],[1000100n,'1.0001e6'],[10n**400n,'1e400'],[2n**1024n,null]]) {
        context.testNumber = n;
        const text = run('ordinal_compare_format_steps(testNumber)');
        if (expected !== null) assert.equal(text, expected);
        assert.equal(run(`ordinal_walk_parse_steps(${JSON.stringify(text)}).steps`), n);
    }
    setting.checked = false;
    assert.equal(run('ordinal_compare_format_steps(1234n)'), '1,234');
});

test('scientific setting formats normal and Y results without changing counts', () => {
    element('compare_scientific_steps').checked = true;
    try {
        run(`ordinal_compare_render_result({status:'ok',steps:1234n,start:'1,1',target:'1,2',effectiveTarget:'1,2',skippedTarget:false,maxTerms:4,base:3})`);
        assert.match(element('compare_result').innerHTML, /1\.234e3 steps/);
        for(const [id,value] of Object.entries({y_compare_start:'1,2',y_compare_steps:'1e400',y_compare_max_terms:'2',y_compare_base:'3',y_compare_speed:'1'})) element(id).value=value;
        run(`y_compare_set_mode('advance',false); y_compare_run()`);
        assert.match(element('y_compare_result').textContent, /8 Y steps/);
        assert.match(element('y_compare_result').textContent, /cap/);
        run(`globalThis.savedYFactory = y_compare_create_worker;
             y_compare_create_worker = () => ({step: () => ({done:true,result:{status:'ok',steps:1234n,start:'1,2',result:'1,3',maxTerms:5,base:3}})});
             y_compare_run(); y_compare_create_worker = savedYFactory`);
        assert.match(element('y_compare_result').textContent, /1\.234e3 Y steps/);
    } finally { element('compare_scientific_steps').checked = false; run('y_compare_cancel(false)'); }
});
