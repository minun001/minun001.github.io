const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

const read = path => readFileSync(join(__dirname, '..', path), 'utf8');

function citationFixture() {
  const bodyClasses = new Set();
  const document = {
    body: { classList: { add: name => bodyClasses.add(name), remove: name => bodyClasses.delete(name) } },
    listeners: {},
    addEventListener(name, listener) { this.listeners[name] = listener; },
  };
  class Element {
    constructor(attrs = {}) {
      this.attrs = attrs;
      this.listeners = {};
      this.isConnected = true;
      this.textContent = '';
      this.visible = true;
    }
    addEventListener(name, listener) { this.listeners[name] = listener; }
    getAttribute(name) { return this.attrs[name] || null; }
    getClientRects() { return this.visible ? [{}] : []; }
    focus() { document.activeElement = this; }
    closest() { return this.attrs['data-bibtex-target'] || this.attrs['data-bibtex-content'] ? this : null; }
  }
  const trigger = new Element({ 'data-bibtex-target': 'test-citation' });
  const dialog = new Element();
  const close = new Element();
  const copy = new Element();
  const content = new Element();
  const status = new Element();
  const source = new Element();
  source.textContent = '  @article{example, author={One Author and Another Author}}  ';
  dialog.open = false;
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; };
  dialog.controls = [close, copy];
  dialog.querySelectorAll = selector => selector === '[data-bibtex-close]' ? [close] : dialog.controls;
  dialog.contains = node => node === dialog || dialog.controls.includes(node);
  dialog.getBoundingClientRect = () => ({ left: 30, right: 350, top: 50, bottom: 460 });
  const elements = {
    'bibtex-modal': dialog, 'bibtex-content': content, 'bibtex-copy-state': status,
    'bibtex-copy-button': copy, 'test-citation': source,
  };
  document.getElementById = id => elements[id];
  const clipboard = { async writeText(value) { clipboard.value = value; } };
  const script = read('publications/index.html').match(/<script>\s*([\s\S]*?)<\/script>/)[1];
  runInNewContext(script, { document, Element, navigator: { clipboard } });
  document.listeners.DOMContentLoaded();
  function open() {
    trigger.focus();
    document.listeners.click({ target: trigger });
  }
  function key(name, shiftKey = false) {
    const event = { key: name, shiftKey, prevented: false, preventDefault() { this.prevented = true; } };
    document.listeners.keydown(event);
    return event;
  }
  return { document, trigger, dialog, close, copy, content, status, clipboard, bodyClasses, open, key };
}

test('Opening a citation focuses its first control and preserves its content', () => {
  const f = citationFixture();
  f.open();
  assert.equal(f.dialog.open, true);
  assert.equal(f.bodyClasses.has('bibtex-open'), true);
  assert.equal(f.document.activeElement, f.close);
  assert.equal(f.content.textContent, '@article{example, author={One Author and Another Author}}');
  assert.match(read('publications/index.html'), /<dialog[^>]*id="bibtex-modal"[^>]*aria-labelledby="bibtex-title"/);
  assert.match(read('publications/index.html'), /id="bibtex-copy-state" role="status" aria-live="polite"/);
});

test('Tab and Shift+Tab wrap inside the citation dialog', () => {
  const f = citationFixture();
  f.open();
  assert.equal(f.key('Tab').prevented, false);
  assert.equal(f.key('Tab', true).prevented, true);
  assert.equal(f.document.activeElement, f.copy);
  assert.equal(f.key('Tab').prevented, true);
  assert.equal(f.document.activeElement, f.close);
  f.trigger.focus();
  assert.equal(f.key('Tab').prevented, true);
  assert.equal(f.document.activeElement, f.close);
});

test('Escape returns focus to the original citation button without trapping a closed page', () => {
  const f = citationFixture();
  f.open();
  assert.equal(f.key('Escape').prevented, true);
  assert.equal(f.dialog.open, false);
  assert.equal(f.bodyClasses.has('bibtex-open'), false);
  assert.equal(f.document.activeElement, f.trigger);
  assert.equal(f.status.textContent, 'Ready to copy.');
  assert.equal(f.key('Tab').prevented, false);
});

test('Close and backdrop restore focus; a removed trigger is not focused', () => {
  const f = citationFixture();
  f.open();
  f.close.listeners.click();
  assert.equal(f.document.activeElement, f.trigger);
  f.open();
  f.dialog.listeners.click({ target: f.dialog, clientX: 40, clientY: 70 });
  assert.equal(f.dialog.open, true);
  f.dialog.listeners.click({ target: f.dialog, clientX: 15, clientY: 15 });
  assert.equal(f.dialog.open, false);
  assert.equal(f.document.activeElement, f.trigger);
  f.open();
  f.trigger.isConnected = false;
  f.close.listeners.click();
  assert.equal(f.document.activeElement, f.close);
});

test('A dialog without enabled visible controls keeps focus on the dialog', () => {
  const f = citationFixture();
  f.close.disabled = true;
  f.copy.visible = false;
  f.open();
  assert.equal(f.document.activeElement, f.dialog);
  assert.equal(f.key('Tab').prevented, true);
  assert.equal(f.document.activeElement, f.dialog);
});

test('Copy reports success or a manual-copy fallback without changing the citation', async () => {
  const f = citationFixture();
  f.open();
  await f.copy.listeners.click();
  assert.equal(f.clipboard.value, f.content.textContent);
  assert.equal(f.status.textContent, 'Copied to clipboard.');
  f.clipboard.writeText = async () => { throw new Error('Clipboard unavailable'); };
  await f.copy.listeners.click();
  assert.equal(f.status.textContent, 'Copy failed. Select and copy manually.');
  assert.match(f.content.textContent, /One Author and Another Author/);
});

function newsFixture(query = '') {
  function element(attrs = {}) {
    const classes = new Set();
    return {
      attrs, hidden: false, listeners: {},
      getAttribute: name => attrs[name] || null,
      setAttribute(name, value) { attrs[name] = value; },
      addEventListener(name, listener) { this.listeners[name] = listener; },
      classList: {
        toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); },
        remove: name => classes.delete(name),
        contains: name => classes.has(name),
      },
    };
  }
  const buttons = ['all', 'journal', 'conference', 'project', 'award', 'academic']
    .map(kind => element({ 'data-news-filter': kind }));
  const years = ['2026', '2025', '2024'].map(year => {
    const node = element();
    node.id = 'news-' + year;
    node.items = [];
    node.querySelectorAll = () => node.items;
    return node;
  });
  years[0].items = [element({ 'data-news-kind': 'academic' }), element({ 'data-news-kind': 'conference' })];
  years[1].items = [element({ 'data-news-kind': 'journal' })];
  years[2].items = [element({ 'data-news-kind': 'project' })];
  years.forEach(year => {
    year.closest = () => year.hidden ? year : null;
    year.items.forEach(item => {
      item.id = 'item-' + item.attrs['data-news-kind'];
      item.closest = () => item.hidden ? item : year.closest();
    });
  });
  const targets = new Map(years.flatMap(year => [year, ...year.items]).map(node => [node.id, node]));
  const links = years.map(year => element({ href: '#' + year.id }));
  const empty = element();
  const selectors = {
    '[data-news-filter]': buttons,
    '[data-news-item]': years.flatMap(year => year.items),
    '[data-news-year]': years,
    '.news-jump a[href^="#"]': links,
  };
  const root = {
    contains: target => targets.get(target.id) === target,
    querySelectorAll: selector => selectors[selector] || [],
    querySelector: selector => selector === '[data-news-empty]' ? empty : years.find(year => '#' + year.id === selector),
  };
  const window = {
    location: new URL('https://minun001.github.io/news/' + query),
    history: { replaceState(_state, _title, url) { window.location = new URL(url, window.location); } },
  };
  const source = read('assets/site.js').replace(/\}\)\(\);\s*$/, 'window.bindNewsFilter = bindNewsFilter;})();');
  runInNewContext(source, {
    window, URLSearchParams,
    document: { querySelector: () => root, getElementById: id => targets.get(id), addEventListener() {} },
  });
  window.bindNewsFilter();
  const click = kind => buttons.find(button => button.attrs['data-news-filter'] === kind).listeners.click();
  return { window, buttons, years, links, empty, click };
}

test('News year links follow the visible filtered years and All restores them', () => {
  const f = newsFixture('?news=academic');
  assert.deepEqual(f.years.map(year => year.hidden), [false, true, true]);
  assert.deepEqual(f.links.map(link => link.hidden), [false, true, true]);
  f.click('journal');
  assert.deepEqual(f.links.map(link => link.hidden), [true, false, true]);
  f.click('all');
  assert.ok(f.links.every(link => !link.hidden));
  assert.ok(f.years.every(year => !year.hidden));
  assert.equal(f.window.location.search, '');
});

test('An empty News category hides all year links and removes stale active state', () => {
  const f = newsFixture();
  f.links[0].classList.toggle('is-active', true);
  f.click('award');
  assert.equal(f.empty.hidden, false);
  assert.ok(f.links.every(link => link.hidden && !link.classList.contains('is-active')));
  f.click('conference');
  assert.equal(f.empty.hidden, true);
  assert.deepEqual(f.links.map(link => link.hidden), [false, true, true]);
});

test('Invalid News queries still fall back to All with every valid year link', () => {
  const f = newsFixture('?news=foo');
  assert.ok(f.links.every(link => !link.hidden));
  assert.equal(f.window.location.search, '');
  assert.equal(f.buttons[0].attrs['aria-pressed'], 'true');
});

test('Changing News category clears hidden item and year fragments but preserves visible ones', () => {
  const item = newsFixture('?news=academic#item-academic');
  assert.equal(item.window.location.hash, '#item-academic');
  item.click('journal');
  assert.equal(item.window.location.hash, '');
  assert.equal(item.window.location.search, '?news=journal');
  const year = newsFixture('?news=academic#news-2026');
  year.click('conference');
  assert.equal(year.window.location.hash, '#news-2026');
  year.click('journal');
  assert.equal(year.window.location.hash, '');
  const incompatible = newsFixture('?news=journal#item-academic');
  assert.equal(incompatible.window.location.hash, '');
  assert.equal(incompatible.window.location.search, '?news=journal');
});

function mobileNavFixture() {
  class Element {
    constructor() {
      this.attrs = new Map();
      this.listeners = {};
      const classes = new Set();
      this.classList = {
        contains: name => classes.has(name),
        toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); },
      };
    }
    hasAttribute(name) { return this.attrs.has(name); }
    setAttribute(name, value) { this.attrs.set(name, value); }
    getAttribute(name) { return this.attrs.get(name) ?? null; }
    removeAttribute(name) { this.attrs.delete(name); }
    addEventListener(name, callback) { this.listeners[name] = callback; }
    focus() { document.activeElement = this; }
  }
  const toggle = new Element();
  const panel = new Element();
  const backdrop = new Element();
  const links = Array.from({ length: 5 }, () => new Element());
  const background = Array.from({ length: 4 }, () => new Element());
  background[0].setAttribute('inert', '');
  const desktop = new Element();
  const navRoot = {
    querySelector: selector => selector === '.mobile-nav__panel' ? panel : backdrop,
    querySelectorAll: () => links,
  };
  const selectors = {
    '[data-mobile-nav-toggle]': toggle,
    '[data-mobile-nav]': navRoot,
    '.site-header .nav [aria-current="page"]': desktop,
  };
  const document = new Element();
  document.body = new Element();
  document.querySelector = selector => selectors[selector];
  document.querySelectorAll = () => background;
  const window = new Element();
  window.innerWidth = 390;
  const source = read('assets/site.js').replace(/\}\)\(\);\s*$/, 'window.bindMobileNav = bindMobileNav;})();');
  runInNewContext(source, { document, window });
  window.bindMobileNav();
  const key = (key, shiftKey = false) => {
    const event = { key, shiftKey, prevented: false, preventDefault() { this.prevented = true; } };
    document.listeners.keydown(event);
    return event.prevented;
  };
  return { panel, toggle, links, background, desktop, document, window, key };
}

test('Mobile navigation contains keyboard focus and preserves pre-existing background inert state', () => {
  const f = mobileNavFixture();
  f.toggle.listeners.click();
  assert.ok(f.background.every(node => node.hasAttribute('inert')));
  assert.equal(f.panel.hasAttribute('inert'), false);
  assert.equal(f.document.activeElement, f.links[0]);
  f.links.at(-1).focus();
  assert.equal(f.key('Tab'), true);
  assert.equal(f.document.activeElement, f.toggle);
  assert.equal(f.key('Tab', true), true);
  assert.equal(f.document.activeElement, f.links.at(-1));
  assert.equal(f.key('Escape'), true);
  assert.deepEqual(f.background.map(node => node.hasAttribute('inert')), [true, false, false, false]);
  assert.equal(f.document.activeElement, f.toggle);
  assert.equal(f.panel.hasAttribute('inert'), true);
});

test('Widening the viewport closes mobile navigation and restores focus to the desktop link', () => {
  const f = mobileNavFixture();
  f.toggle.listeners.click();
  f.window.innerWidth = 1280;
  f.window.listeners.resize();
  assert.equal(f.toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(f.document.activeElement, f.desktop);
  assert.equal(f.background[1].hasAttribute('inert'), false);
});
