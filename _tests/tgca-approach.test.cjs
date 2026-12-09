const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

const read = (path) => readFileSync(join(__dirname, '..', path), 'utf8');
const script = read('assets/tgca-approach.js');

function setup({ reduced = false, canAnimate = true } = {}) {
  const frames = new Map();
  const attributes = new Map([['data-near-y', '133'], ['data-far-y', '79'], ['y', '0']]);
  const sceneEvents = {};
  const buttonEvents = {};
  const docEvents = {};
  const winEvents = {};
  let nextFrame = 0;
  const play = {
    hidden: true,
    addEventListener: (type, fn) => { buttonEvents[type] = fn; },
  };
  const reveal = {
    getAttribute: (name) => attributes.get(name) ?? null,
    setAttribute: (name, value) => attributes.set(name, value),
  };
  const motion = {
    matches: reduced,
    addEventListener: (type, fn) => { if (type === 'change') winEvents.motionChange = fn; },
  };
  const diagram = {
    querySelector: (selector) => ({
      '[data-tgca-play]': play,
      '[data-tgca-scene]': { addEventListener: (type, fn) => { sceneEvents[type] = fn; } },
      '[data-tgca-reveal]': reveal,
    })[selector],
    setAttribute: (name, value) => attributes.set(name, value),
    removeAttribute: (name) => attributes.delete(name),
  };
  const document = {
    hidden: false,
    querySelector: (selector) => selector === '[data-tgca-approach]' ? diagram : null,
    addEventListener: (type, fn) => { docEvents[type] = fn; },
  };
  const window = {
    matchMedia: () => motion,
    addEventListener: (type, fn) => { winEvents[type] = fn; },
    requestAnimationFrame: canAnimate ? (fn) => { const id = ++nextFrame; frames.set(id, fn); return id; } : undefined,
    cancelAnimationFrame: (id) => frames.delete(id),
  };
  runInNewContext(script, { document, window });
  return {
    play,
    frames,
    clip: () => Number(attributes.get('y')),
    playing: () => attributes.has('data-tgca-playing'),
    click: () => buttonEvents.click?.(),
    enter: () => sceneEvents['editorial-motion-enter']?.(),
    draw(time) {
      const scheduled = [...frames.values()];
      frames.clear();
      for (const draw of scheduled) draw(time);
    },
    setReduced: (value) => { motion.matches = value; winEvents.motionChange?.(); },
    hidePage: () => winEvents.pagehide?.(),
  };
}

test('TGCA draws once on entry from the near part of the road toward the horizon', () => {
  const f = setup();
  assert.equal(f.play.hidden, false);
  assert.equal(f.clip(), 0);
  assert.equal(f.frames.size, 0);
  f.enter();
  assert.equal(f.clip(), 133);
  assert.equal(f.playing(), true);
  f.draw(10);
  f.draw(535);
  assert.equal(f.clip(), 92.5);
  f.draw(1060);
  assert.equal(f.clip(), 0);
  assert.equal(f.playing(), false);
  f.enter();
  assert.equal(f.frames.size, 0);
});

test('Manual replay cancels an unfinished frame and does not queue a later automatic replay', () => {
  const f = setup();
  f.click();
  f.click();
  assert.equal(f.frames.size, 1);
  f.draw(0);
  f.draw(1200);
  f.enter();
  assert.equal(f.frames.size, 0);
  f.click();
  assert.equal(f.playing(), true);
  f.hidePage();
  assert.equal(f.frames.size, 0);
  assert.equal(f.clip(), 0);
});

test('TGCA remains static with reduced motion and cancels an in-flight animation if it is enabled', () => {
  const f = setup({ reduced: true });
  assert.equal(f.play.hidden, true);
  f.click();
  f.enter();
  assert.equal(f.frames.size, 0);
  f.setReduced(false);
  assert.equal(f.play.hidden, false);
  f.click();
  f.setReduced(true);
  assert.equal(f.play.hidden, true);
  assert.equal(f.frames.size, 0);
  assert.equal(f.clip(), 0);
});

test('TGCA includes the three steps and leaves the complete SVG available without animation support', () => {
  const { play, frames, clip } = setup({ canAnimate: false });
  assert.equal(play.hidden, true);
  assert.equal(frames.size, 0);
  assert.equal(clip(), 0);
  const html = read('_includes/tgca-approach.html');
  assert.match(html, /Observe motion[\s\S]+Model interactions[\s\S]+Predict the path/);
  assert.match(html, /aria-labelledby="tgca-path-title" aria-describedby="tgca-path-description"/);
  assert.match(html, /data-tgca-scene data-motion-on-enter/);
  assert.match(html, /<clipPath[^>]*>\s*<rect x="0" y="0"[^>]+data-tgca-reveal/);
  assert.match(html, /ego vehicle's hood/);
  assert.doesNotMatch(html, /stroke-dashoffset=|<animate\b/);
  assert.match(html, /data-tgca-play hidden/);
  assert.match(html, /not experimental data/);
});

test('Home keeps the former vision anchor and puts the research questions directly after the hero', () => {
  const html = read('_includes/home-research.html');
  assert.match(html, /kind='route' label='vehicle trajectory animation' autoplay=true[\s\S]*?<\/section>\s+<section[^>]+id="home-research"[\s\S]+id="research-vision"/);
  assert.doesNotMatch(html, /class="mobility-shell mobility-vision"|Explore the research program/);
});

test('Publications avoids a redundant Scholar action only when the count already links to Scholar', () => {
  const html = read('publications/index.html');
  assert.match(html, /item\.citation_source == 'scholar' and item\.citation_count != nil[\s\S]*?item\.scholar_url and item\.scholar_url != ''[\s\S]*?assign has_citation_link = true/);
  assert.match(html, /if has_citation_link %}\s+<a class="pub-citation-link"[^>]*>Cited by/);
  assert.match(html, /if publication_scholar_url and publication_scholar_url != '' and has_citation_link == false %}\s+<a[^>]*>Google Scholar<\/a>/);
});
