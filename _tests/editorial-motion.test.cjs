const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

const read = (path) => readFileSync(join(__dirname, '..', path), 'utf8');
const source = read('assets/editorial-motion.js');
const active = 'data-editorial-motion-active';

function fixture({ reduced = false, supported = true, legacy = false, playback = false } = {}) {
  function target(...names) {
    const attributes = new Set(names);
    const events = [];
    return {
      events,
      dispatchEvent: (event) => events.push(event.type),
      setAttribute: (name) => attributes.add(name),
      removeAttribute: (name) => attributes.delete(name),
      hasAttribute: (name) => attributes.has(name),
    };
  }

  const nodes = [target('data-editorial-motion'), target('data-editorial-motion')];
  if (playback) nodes.push(target('data-motion-on-enter'));
  const watching = new Set();
  const timers = new Map();
  const docEvents = {};
  const winEvents = {};
  let onIntersect;
  let onPreference;
  let nextTimer = 0;

  class Observer {
    constructor(callback) { onIntersect = callback; }
    observe(node) { watching.add(node); }
    unobserve(node) { watching.delete(node); }
    disconnect() { watching.clear(); }
  }

  const motion = { matches: reduced };
  if (legacy) motion.addListener = (callback) => { onPreference = callback; };
  else motion.addEventListener = (name, callback) => { if (name === 'change') onPreference = callback; };

  const document = {
    hidden: false,
    getElementById: (id) => id === 'main-content' ? { querySelectorAll: () => nodes } : null,
    addEventListener: (name, callback) => { docEvents[name] = callback; },
  };
  const window = {
    matchMedia: () => motion,
    IntersectionObserver: supported ? Observer : undefined,
    setTimeout: (callback) => { const timer = ++nextTimer; timers.set(timer, callback); return timer; },
    clearTimeout: (timer) => timers.delete(timer),
    addEventListener: (name, callback) => { winEvents[name] = callback; },
  };

  runInNewContext(source, { document, window, Event: class { constructor(type) { this.type = type; } } });
  docEvents.DOMContentLoaded();
  return {
    nodes,
    watching,
    timers,
    intersect: (node, isIntersecting = true, intersectionRatio = 1) =>
      onIntersect?.([{ target: node, isIntersecting, intersectionRatio }]),
    clearTimers: () => { for (const callback of [...timers.values()]) callback(); },
    setReduced: (value) => { motion.matches = value; onPreference?.(); },
    setHidden: (value) => { document.hidden = value; docEvents.visibilitychange?.(); },
    pageHide: () => winEvents.pagehide?.(),
    pageShow: () => winEvents.pageshow?.(),
  };
}

test('Entrance effects start only in view, clean up and do not replay on a second visit', () => {
  const f = fixture();
  const [first, second] = f.nodes;
  assert.deepEqual([...f.watching], [first, second]);
  f.intersect(first, false);
  assert.equal(first.hasAttribute(active), false);
  f.intersect(first);
  assert.equal(first.hasAttribute(active), true);
  assert.deepEqual([...f.watching], [second]);
  assert.equal(second.hasAttribute(active), false);
  f.clearTimers();
  assert.equal(first.hasAttribute(active), false);
  f.intersect(first);
  assert.equal(first.hasAttribute(active), false);
  f.intersect(second);
  assert.equal(second.hasAttribute(active), true);
  assert.equal(f.watching.size, 0);
});

test('Reduced motion leaves effects inactive and can cancel an in-flight effect', () => {
  const f = fixture({ reduced: true, legacy: true });
  const [first, second] = f.nodes;
  assert.equal(f.watching.size, 0);
  f.intersect(first);
  assert.equal(first.hasAttribute(active), false);
  f.setReduced(false);
  f.intersect(first);
  assert.equal(first.hasAttribute(active), true);
  f.setReduced(true);
  assert.equal(first.hasAttribute(active), false);
  assert.equal(f.timers.size, 0);
  f.setReduced(false);
  assert.deepEqual([...f.watching], [second]);
});

test('Playable diagrams wait until most of the graphic is visible and receive one entrance event', () => {
  const f = fixture({ playback: true });
  const playback = f.nodes[2];
  f.intersect(playback, true, .5);
  assert.deepEqual(playback.events, []);
  assert.equal(f.watching.has(playback), true);
  f.intersect(playback, true, .65);
  f.intersect(playback);
  assert.deepEqual(playback.events, ['editorial-motion-enter']);
  assert.equal(f.watching.has(playback), false);
  assert.equal(f.timers.size, 0);
});

test('Hidden tabs pause effects and a restored page observes only unseen targets', () => {
  const f = fixture();
  const [first, second] = f.nodes;
  f.intersect(first);
  f.setHidden(true);
  f.intersect(second);
  assert.equal(first.hasAttribute(active), false);
  assert.equal(second.hasAttribute(active), false);
  assert.equal(f.watching.size, 0);
  f.setHidden(false);
  f.pageHide();
  assert.equal(f.watching.size, 0);
  f.pageShow();
  assert.deepEqual([...f.watching], [second]);
});

test('No observer leaves content untouched and CSS never hides it in the base state', () => {
  const f = fixture({ supported: false });
  assert.equal(f.watching.size, 0);
  assert.ok(f.nodes.every((node) => !node.hasAttribute(active)));
  const css = read('assets/editorial-motion.css');
  const base = css.split('@media (prefers-reduced-motion: no-preference)')[0];
  assert.doesNotMatch(base, /animation:|opacity:|visibility:|display:\s*none/);
  assert.match(css, /@media \(max-width: 640px\)[\s\S]*--editorial-rise: \.16rem/);
});

test('The motion layer is scoped to all five public pages and keeps existing effects', () => {
  const layout = read('_layouts/default.html');
  assert.match(layout, /if page.page_effects %}[\s\S]*?editorial-motion\.css[\s\S]*?endif/);
  assert.match(layout, /if page.page_effects %}[\s\S]*?site-signatures\.js[\s\S]*?editorial-motion\.js[\s\S]*?endif/);
  for (const file of ['index.html', 'profile/index.html', 'research/index.html', 'publications/index.html', 'news/index.html']) {
    assert.match(read(file), /^page_effects: true$/m);
  }
  for (const file of ['analytics/index.html', 'workspace/index.html', 'viewer/index.html']) {
    assert.doesNotMatch(read(file), /^page_effects: true$/m);
  }
  assert.match(read('_includes/tgca-approach.html'), /data-editorial-motion="sequence"[\s\S]*data-tgca-play hidden/);
  assert.doesNotMatch(read('news/index.html'), /<img\b/);
});

test('New entry accents are attached to existing content rather than extra figures or controls', () => {
  const css = read('assets/editorial-motion.css');
  const animated = css.split('@media (prefers-reduced-motion: no-preference)')[1];
  assert.match(read('_includes/home-research.html'), /class="mobility-direction-copy" data-editorial-motion="copy"/);
  assert.match(read('profile/index.html'), /class="profile-research-summary" data-editorial-motion="sequence"/);
  assert.match(read('profile/index.html'), /class="about-list" data-editorial-motion="sequence"/);
  assert.match(read('publications/index.html'), /class="pub-summary pub-jump page-index"[^>]+data-editorial-motion="totals"/);
  const news = read('news/index.html');
  assert.equal((news.match(/<h2 data-editorial-motion="year">/g) || []).length, (news.match(/class="news-year-head"/g) || []).length);
  for (const effect of ['copy', 'totals', 'year']) assert.ok(animated.includes(`data-editorial-motion="${effect}"`));
});
