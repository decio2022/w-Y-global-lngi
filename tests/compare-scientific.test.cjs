const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {run, context, element} = require('./helpers/compare-app.cjs');
vm.runInContext(fs.readFileSync('compare-y.js','utf8'), context);

test('scientific display uses three decimal places and marks rounding', () => {
    const setting = element('compare_scientific_steps');
    setting.checked = true;
    for (const [n, expected] of [[0n,'0'],[999n,'999'],[1000n,'1.000e3'],[1234n,'1.234e3'],[1000100n,'≈1.000e6'],[99999n,'≈1.000e5'],[10n**400n,'1.000e400']]) {
        context.testNumber = n;
        assert.equal(run('ordinal_compare_format_steps(testNumber)'), expected);
    }
    assert.equal(run("ordinal_compare_format_sequence('1,1000,12345')"), '1,1.000e3,≈1.235e4');
    setting.checked = false;
    assert.equal(run('ordinal_compare_format_steps(1234n)'), '1,234');
});

test('scientific sequence and tracker inputs are parsed exactly within safe-integer bounds', () => {
    assert.equal(run("ordinal_walk_parse_sequence('1,3,1e1').seq"), '1,3,10');
    assert.equal(run("y_compare_parse('1,3,1e1').seq"), '1,3,10');
    assert.equal(run("ordinal_compare_parse_term('1.234e3')"), 1234);
    assert.equal(run("Number.isNaN(ordinal_compare_parse_term('1.2345e3'))"), true);
    assert.equal(run("Number.isNaN(ordinal_compare_parse_term('1e100'))"), true);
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

test('rounded sequence and tracker displays preserve exact analyzer actions', () => {
    vm.runInContext(fs.readFileSync('compare-term.js','utf8'), context);
    element('compare_scientific_steps').checked = true;
    try {
        run(`ordinal_compare_render_advance_result({status:'ok',steps:1000n,start:'1,3',result:'1,3,12345',maxTerms:4,base:3})`);
        let html = element('compare_result').innerHTML;
        assert.match(html, /1,3,≈1\.235e4/);
        assert.match(html, /ordinal_compare_open_in_analyzer\('1,3,12345'\)/);
        run(`globalThis.originalTracker = ordinal_term_tracker_create_worker;
          ordinal_term_tracker_create_worker = () => ({step: () => ({done:true,candidates:1,result:{status:'ok',term:12345,sequence:'1,3,12345',after:null,maxTerms:4,base:3}})});
          ordinal_term_tracker_run(0,'12345',4,3);
          ordinal_term_tracker_create_worker = originalTracker`);
        html = element('compare_result').innerHTML;
        assert.match(html, /containing ≈1\.235e4/);
        assert.match(html, /ordinal_compare_open_in_analyzer\('1,3,12345'\)/);
        run(`globalThis.savedYFactory = y_compare_create_worker;
          y_compare_create_worker = () => ({step: () => ({done:true,result:{status:'ok',steps:12345n,start:'1,2,12345',result:'1,3,12345',maxTerms:5,base:3}})});
          y_compare_run(); y_compare_create_worker = savedYFactory`);
        assert.match(element('y_compare_result').textContent, /≈1\.235e4 Y steps: 1,2,≈1\.235e4 → 1,3,≈1\.235e4/);
    } finally { element('compare_scientific_steps').checked = false; run('y_compare_cancel(false)'); }
});
