const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const historySource = fs.readFileSync(path.join(root, 'changelog-history.js'), 'utf8');
const history = vm.runInNewContext(historySource + '\nCHANGELOG_HISTORY');

test('offline snapshot contains the full reachable commit history and file changes', () => {
    assert.ok(history.length >= 256);
    assert.equal(new Set(history.map(e => e.hash)).size, history.length);
    const comparison = history.find(e => e.hash.startsWith('4ca0a2a'));
    assert.equal(comparison.subject, 'Reuse completed exact comparison intervals');
    assert.ok(comparison.files.some(file => file.path === 'search.js' && file.status === 'M'));
    assert.ok(history.some(e => e.hash.startsWith('5d3945a')));
    assert.ok(history.every(e => /^[0-9a-f]{40}$/.test(e.hash) && Array.isArray(e.files)));
    // In a full Git checkout, independently verify that no reachable commit
    // at the recorded snapshot HEAD has been omitted (including merge sides).
    try {
        const shallow = execFileSync('git', ['rev-parse', '--is-shallow-repository'], {cwd:root, encoding:'utf8'}).trim();
        if (shallow === 'false') {
            const hashes = execFileSync('git', ['rev-list', history[0].hash], {cwd:root, encoding:'utf8'}).trim().split('\n');
            assert.deepEqual(new Set(history.map(e => e.hash)), new Set(hashes));
        }
    } catch (err) {
        if (err.code !== 'ENOENT' && !String(err.message).includes('not a git repository')) throw err;
    }
});

test('page has current-work notes, offline scripts, search and accessible controls', () => {
    const html = fs.readFileSync(path.join(root, 'main.html'), 'utf8');
    for (const id of ['btn_changelog','changelog-mode','changelog-heading','changelog-current-heading','changelog-search','changelog-count','changelog-list'])
        assert.ok(html.includes(`id="${id}"`), id);
    assert.match(html, /aria-controls="changelog-mode"/);
    assert.match(html, /role="status" aria-live="polite"/);
    assert.match(html, /not yet fully migrated to Decimal/);
    assert.ok(html.indexOf('src="changelog-history.js?') < html.indexOf('src="changelog.js?'));
    assert.ok(html.indexOf('src="changelog.js?') < html.indexOf('src="ui.js?'));
});

class FakeNode {
    constructor(tag) { this.tagName=tag; this.children=[]; this.dataset={}; this.listeners={}; this.value=''; this.textContent=''; this.open=false; }
    set innerHTML(_) { throw new Error('untrusted history must never use innerHTML'); }
    get firstChild() { return this.children[0] || null; }
    appendChild(node) {
        if (node.tagName === '#fragment') this.children.push(...node.children);
        else this.children.push(node);
        return node;
    }
    removeChild(node) { this.children.splice(this.children.indexOf(node),1); }
    append(...nodes) { this.children.push(...nodes); }
    replaceChildren(node) { this.children = node.tagName === '#fragment' ? node.children.slice() : [node]; }
    addEventListener(type, fn) { this.listeners[type]=fn; }
}
function renderer(entries) {
    const els = Object.fromEntries(['changelog-list','changelog-count','changelog-search'].map(id => [id,new FakeNode('div')]));
    const doc = { getElementById:id => els[id] || null, createElement:tag => new FakeNode(tag), createDocumentFragment:() => new FakeNode('#fragment') };
    const ctx = vm.createContext({document:doc, CHANGELOG_HISTORY:entries});
    vm.runInContext(fs.readFileSync(path.join(root, 'changelog.js'), 'utf8'), ctx);
    return {ctx, els};
}

test('history renders safely, searches metadata and files, and opens details lazily', () => {
    const sample = [
        {hash:'a'.repeat(40), date:'2026-12-04T00:00:00Z', author:'Test', subject:'<img src=x onerror=alert(1)>', body:'<script>bad</script>', files:[{status:'M',path:'<b>danger</b>.js'}]},
        {hash:'b'.repeat(40), date:'2026-11-10T00:00:00Z', author:'Other', subject:'Previous change', body:'', files:[{status:'R100',path:'old.js',to:'new.js'}]}
    ];
    const {ctx,els}=renderer(sample);
    vm.runInContext('changelog_render()',ctx);
    assert.match(els['changelog-count'].textContent,/2 of 2/);
    const entry=els['changelog-list'].children[0];
    assert.equal(entry.children.length,1, 'details are built only when expanded');
    assert.equal(entry.children[0].children[0].textContent, sample[0].subject);
    entry.open=true;entry.listeners.toggle();
    const content=entry.children[1];
    assert.equal(content.children[0].textContent,sample[0].body);
    assert.equal(content.children[2].children[0].textContent,'M  <b>danger</b>.js');
    const link=content.children[3];
    assert.equal(link.href,`https://github.com/decio2022/w-Y-global-lngi/commit/${'a'.repeat(40)}`);
    assert.equal(link.rel,'noopener noreferrer');
    entry.listeners.toggle();assert.equal(entry.children.length,2,'do not duplicate details');
    els['changelog-search'].value='NEW.JS';els['changelog-search'].listeners.input();
    assert.match(els['changelog-count'].textContent,/1 of 2/);
    assert.equal(els['changelog-list'].children[0].children[0].children[0].textContent,'Previous change');
    const second=els['changelog-list'].children[0];second.open=true;second.listeners.toggle();
    assert.equal(second.children[1].children[1].children[0].textContent,'R100  old.js → new.js');
    els['changelog-search'].value='not found';els['changelog-search'].listeners.input();
    assert.equal(els['changelog-list'].children[0].textContent,'No commits match this search.');
    els['changelog-search'].value='';els['changelog-search'].listeners.input();
    assert.equal(els['changelog-list'].children.length,2);
});

test('static fallback remains visible when the history script fails to load', () => {
    const html=fs.readFileSync(path.join(root,'main.html'),'utf8');
    assert.match(html,/changelog-fallback:start/);
    assert.match(html,/Add changelog tab and Decimal clock integration/);
    const {ctx,els}=renderer(undefined);
    const fallback=new FakeNode('p');fallback.textContent='Recent changes';
    els['changelog-list'].appendChild(fallback);
    vm.runInContext('changelog_render()',ctx);
    assert.match(els['changelog-count'].textContent,/Complete history is unavailable/);
    assert.equal(els['changelog-list'].firstChild,fallback);
});

test('navigation shows the changelog alone and returns to other tabs', () => {
    const els=new Map(), listeners=new Map();
    function el(id) {
        if (!els.has(id)) els.set(id, { value:'', style:{}, hidden:false, checked:false,
            setAttribute(k,v) { this[k]=v; },
            addEventListener(t,fn) { listeners.set(`${id}:${t}`,fn); } });
        return els.get(id);
    }
    let renders=0;
    const ctx=vm.createContext({console, document:{getElementById:el, querySelectorAll:()=>[], addEventListener(){}, documentElement:{style:{setProperty(){}}}},
        window:{addEventListener(){}}, localStorage:{getItem(){return null},setItem(){}}, changelog_render(){renders++}, setTimeout(){} });
    vm.runInContext(fs.readFileSync(path.join(root,'ui.js'),'utf8'),ctx);
    vm.runInContext('update_page()',ctx);
    assert.equal(el('changelog-mode').hidden,true);
    listeners.get('btn_changelog:click')();
    assert.equal(vm.runInContext('page',ctx),11);
    assert.equal(el('changelog-mode').hidden,false);
    assert.equal(el('btn_changelog')['aria-pressed'],'true');
    assert.equal(el('future-milestone').hidden,true);
    assert.equal(el('compare-mode').hidden,true);
    assert.equal(el('y-compare-mode').hidden,true);
    assert.equal(el('mountain').hidden,true);
    assert.equal(renders,1);
    listeners.get('btn_compare:click')();
    assert.equal(el('changelog-mode').hidden,true);
    assert.equal(el('btn_changelog')['aria-pressed'],'false');
    assert.equal(el('compare-mode').hidden,false);
});
