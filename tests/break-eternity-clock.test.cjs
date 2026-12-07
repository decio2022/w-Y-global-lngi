const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { run, context, element, trigger } = require('./helpers/compare-app.cjs');

test('the locally vendored Decimal is loaded before all application scripts', () => {
    const html = fs.readFileSync(path.join(__dirname, '../main.html'), 'utf8');
    const vendor = html.indexOf('src="vendor/break_eternity.min.js"');
    assert.ok(vendor >= 0 && vendor < html.indexOf('src="ui.js'));
    assert.equal(run(`new Decimal('1e1000').isFinite()`), true);
    assert.equal(run(`new Decimal('ee1000').isFinite()`), true);
    assert.ok(fs.readFileSync(path.join(__dirname, '../vendor/break_eternity.LICENSE'), 'utf8').includes('MIT License'));
});

test('ordinary time values and ordinal mappings remain compatible', () => {
    for (const [value, sequence] of [[2,'1,1'],[3,'1,2'],[4,'1,3'],[4.0078125,'1,3,4'],[4.008056640625,'1,3,4,3'],[5,'1,4']]) {
        assert.equal(run(`num_to_lngi(${value})[0]`), sequence);
        const roundTrip = run(`get_time(get_time_inv(${value}))`);
        assert.ok(Math.abs(roundTrip - value) < 1e-12);
    }
    assert.equal(run('get_time_inv(2)'), 0);
    assert.equal(run('get_time_inv(3)'), 85536000);
});

test('decimal clock reaches far beyond Number range without Infinity', () => {
    assert.equal(run(`get_time_decimal('1e1000').isFinite()`), true);
    assert.ok(Math.abs(run(`get_time_decimal('1e1000').toNumber()`) - 499.0317431287606) < 1e-10);
    assert.equal(run(`get_time_decimal('ee1000').isFinite()`), true);
    assert.equal(run(`get_time_inv_decimal(500).isFinite()`), true);
    assert.equal(run(`get_time_inv(500)`), Infinity); // legacy Number adapter only
    assert.match(run(`formatSeconds(new Decimal('1e1000'))`), /approximately .*e.* years/);
    assert.match(run(`format_achievement_time(500)`), /Beyond calendar range.*e/);
});

test('time controls parse layered values and reject invalid or negative speed', () => {
    const speed=element('input_timeSpeed'), offset=element('input_timeOffset');
    try {
        speed.value='1e1000'; trigger('input_timeSpeed','input');
        assert.equal(run('timeSpeed.toString()'), '1e1000');
        assert.equal(speed['aria-invalid'], 'false');
        speed.value='1garbage'; trigger('input_timeSpeed','input');
        assert.equal(speed['aria-invalid'], 'true');
        assert.equal(run('timeSpeed.toString()'), '1e1000');
        speed.value='-1'; trigger('input_timeSpeed','input');
        assert.equal(speed['aria-invalid'], 'true');
        assert.equal(run('timeSpeed.toString()'), '1e1000');
        offset.value='-ee1000'; trigger('input_timeOffset','input');
        assert.equal(offset['aria-invalid'], 'false');
        assert.equal(run('timeOffset.isFinite() && timeOffset.lt(0)'), true);
        offset.value='1,2'; trigger('input_timeOffset','input');
        assert.equal(offset['aria-invalid'], 'true');
        assert.equal(run('timeOffset.lt(0)'), true);
    } finally { run('resettime()'); }
});

test('visualizer sync follows the valid Analyzer, not the Decimal clock', () => {
    context.saveMisc = () => {};
    context.requestAnimationFrame = () => {};
    let draws=0;context.renderer={requestDraw(recalculate){assert.equal(recalculate,true);draws++;}};
    try {
        element('search_input').value='1,3,4,3';
        element('input').value = '1,2';
        element('MaxTerms').valueAsNumber=2; // Analyzer sync must not truncate.
        element('_UPDATEMODE').checked = true;
        run(`page=3; virtualElapsed=new Decimal('ee1000'); timeSpeed=new Decimal(0); timeOffset=new Decimal(0); lastRealTime=Date.now(); update()`);
        assert.equal(run('virtualElapsed.isFinite()'), true);
        assert.equal(element('input').value, '1,3,4,3');
        assert.match(element('visualizer_sync_status').textContent,/Synced with Analyzer/);
        assert.equal(draws,1);
        assert.doesNotMatch(element('time').innerHTML, /Infinity|visualizer sync limit/);
        run('update()');assert.equal(draws,1,'unchanged input does not request redraw');
        element('search_input').value='1,3';run('update()');
        assert.equal(element('input').value,'1,3');assert.equal(draws,2);
        element('_UPDATEMODE').checked=false;element('input').value='1,2,2';
        element('search_input').value='1,4';run('update()');
        assert.equal(element('input').value,'1,2,2');assert.equal(element('visualizer_sync_status').textContent,'');
        element('_UPDATEMODE').checked=true;run('update()');
        assert.equal(element('input').value,'1,4');assert.equal(draws,3);
        element('search_input').value='not a sequence';run('update()');
        assert.equal(element('input').value,'1,4');
        assert.match(element('visualizer_sync_status').textContent,/paused.*valid sequence/);
        element('search_input').value='';run('update()');
        assert.equal(element('input').value,'1,4');
        run('revert_time_to_start()');
        assert.equal(run('virtualElapsed.add(timeOffset).eq(0)'), true);
        run('resettime()');
        assert.equal(run('timeSpeed.eq(1) && timeOffset.eq(0)'), true);
    } finally { run('page=1; resettime()');delete context.renderer; }
});

test('go to specific time respects the current virtual elapsed value and speed', () => {
    try {
        run(`virtualElapsed = new Decimal(123456); timeOffset = new Decimal(0); timeSpeed = new Decimal(4)`);
        element('sex').value = '1,3';
        run('specific_time()');
        assert.equal(run('virtualElapsed.add(timeOffset).eq(get_time_inv_decimal(4))'), true);
        assert.equal(element('input_timeOffset').value, run('timeOffset.div(1000).toString()'));
    } finally { run('resettime()'); }
});

test('search rejects unsafe sequence terms and reports dates beyond calendar limits', () => {
    element('search_input').value='1,500';
    run('search_time()');
    assert.match(element('search_result').innerHTML, /Beyond calendar range/);
    element('search_input').value='1,9007199254740993';
    run('search_time()');
    assert.match(element('search_result').textContent, /safe-integer limit/);
    assert.equal(run('searched_ordinal'), null);
});
