const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

const read = (path) => readFileSync(join(__dirname, '..', path), 'utf8');
const script = read('assets/tgca-approach.js');

function setup({ reduced = false, canAnimate = true } = {}) {
  const calls = [];
  let onClick;
  let onChange;
  const play = {
    hidden: true,
    addEventListener: (type, fn) => { if (type === 'click') onClick = fn; },
  };
  const reveal = canAnimate ? {
    animate(frames, timing) {
      const call = { frames, timing, cancelled: false };
      calls.push(call);
      return { cancel: () => { call.cancelled = true; } };
    },
  } : {};
  const motion = {
    matches: reduced,
    addEventListener: (type, fn) => { if (type === 'change') onChange = fn; },
  };
  const diagram = {
    querySelector: (selector) => ({
      '[data-tgca-play]': play,
      '[data-tgca-reveal]': reveal,
    })[selector],
  };
  runInNewContext(script, {
    document: { querySelector: (selector) => selector === '[data-tgca-approach]' ? diagram : null },
    window: { matchMedia: () => motion },
  });
  return {
    play,
    calls,
    click: () => onClick?.(),
    setReduced: (value) => { motion.matches = value; onChange?.(); },
  };
}

test('TGCA draws the forecast only on request and allows a clean replay', () => {
  const { play, calls, click } = setup();
  assert.equal(play.hidden, false);
  assert.equal(calls.length, 0);
  click();
  assert.equal(calls[0].frames[0].strokeDashoffset, '1');
  assert.equal(calls[0].frames[1].strokeDashoffset, '0');
  assert.ok(calls[0].timing.duration < 1000);
  click();
  assert.equal(calls.length, 2);
  assert.equal(calls[0].cancelled, true);
});

test('TGCA remains static with reduced motion and cancels an in-flight animation if it is enabled', () => {
  const { play, calls, click, setReduced } = setup({ reduced: true });
  assert.equal(play.hidden, true);
  click();
  assert.equal(calls.length, 0);
  setReduced(false);
  assert.equal(play.hidden, false);
  click();
  setReduced(true);
  assert.equal(play.hidden, true);
  assert.equal(calls[0].cancelled, true);
});

test('TGCA includes the three steps and leaves the complete SVG available without animation support', () => {
  const { play, calls } = setup({ canAnimate: false });
  assert.equal(play.hidden, true);
  assert.equal(calls.length, 0);
  const html = read('_includes/tgca-approach.html');
  assert.match(html, /Observe motion[\s\S]+Model interactions[\s\S]+Predict the path/);
  assert.match(html, /aria-labelledby="tgca-path-title" aria-describedby="tgca-path-description"/);
  assert.match(html, /pathLength="1"[^>]+stroke-dasharray="1 1"/);
  assert.doesNotMatch(html, /stroke-dashoffset=|<animate\b/);
  assert.match(html, /data-tgca-play hidden/);
  assert.match(html, /not experimental data/);
});

test('Home keeps the former vision anchor and puts the research questions directly after the hero', () => {
  const html = read('_includes/home-research.html');
  assert.match(html, /Play a vehicle trajectory animation[\s\S]*?<\/section>\s+<section[^>]+id="home-research"[\s\S]+id="research-vision"/);
  assert.doesNotMatch(html, /class="mobility-shell mobility-vision"|Explore the research program/);
});

test('Publications avoids a redundant Scholar action only when the count already links to Scholar', () => {
  const html = read('publications/index.html');
  assert.match(html, /item\.citation_source == 'scholar' and item\.citation_count != nil[\s\S]*?item\.scholar_url and item\.scholar_url != ''[\s\S]*?assign has_citation_link = true/);
  assert.match(html, /if has_citation_link %}\s+<a class="pub-citation-link"[^>]*>Cited by/);
  assert.match(html, /if publication_scholar_url and publication_scholar_url != '' and has_citation_link == false %}\s+<a[^>]*>Google Scholar<\/a>/);
});
