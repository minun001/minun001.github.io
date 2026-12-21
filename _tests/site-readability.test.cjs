const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');

const read = (path) => readFileSync(join(__dirname, '..', path), 'utf8');

test('Profile uses the user-confirmed March 2025 Hanyang M.S. start', () => {
  const profile = read('profile/index.html');
  const graduate = profile.split('class="about-entry education-card"')[1].split('</li>')[0];
  assert.match(graduate, /<h3>\{\{ academic_affiliation\.degree \| escape \}\} in \{\{ academic_affiliation\.department \| remove_first: 'Department of ' \| escape \}\}<\/h3>/);
  assert.match(graduate, /\{\{ academic_affiliation\.department \| escape \}\}, \{\{ academic_affiliation\.institution \| escape \}\}, \{\{ academic_affiliation\.location \| escape \}\}/);
  assert.match(graduate, /include participation-period\.html entry=academic_affiliation/);
  assert.match(read('_includes/participation-period.html'), /assign participation_start = include\.entry\.start \| append: '-01'/);
  assert.doesNotMatch(graduate, /2026|transfer|Admitted|Graduate studies:/);
});

test('Research directions distinguish linked publications from informational cards', () => {
  const directions = read('_data/research_directions.yml');
  const cards = read('_includes/research-direction-cards.html');
  assert.doesNotMatch(directions, /link: \/profile\/#profile-research/);
  assert.equal((directions.match(/group: primary/g) || []).length, 3);
  assert.equal((directions.match(/group: related/g) || []).length, 2);
  assert.match(cards, /if direction\.link/);
  assert.match(cards, /<article class="research-topic-card"/);
  assert.match(read('profile/index.html'), /<summary>Related research:/);
});

test('Publication counts and category navigation share one source and preserve DOM hooks', () => {
  const publications = read('publications/index.html');
  assert.equal((publications.match(/aria-label="Jump to publication type"/g) || []).length, 1);
  assert.doesNotMatch(publications, /aria-label="Publication summary"/);
  assert.match(publications, /class="pub-summary-item" href="#\{\{ section\.key \}\}" data-publication-summary=/);
  for (const hook of ['data-publications-root', 'data-publication-search', 'data-publication-reset', 'data-publication-summary-count', 'data-publication-section']) {
    assert.ok(publications.includes(hook));
  }
});

test('News keeps images absent and avoids claiming an unverified completed presentation', () => {
  const news = read('news/index.html');
  assert.doesNotMatch(news, /<img\b/);
  const euroma = news.split('<h3>EurOMA 2026 conference contribution</h3>')[1].split('</article>')[0];
  assert.ok(euroma);
  assert.doesNotMatch(euroma, /will be presented|was presented/);
  for (const id of ['news-its-congress-2026', 'news-hanyang-masters-2025', 'news-tits-publication-2026']) {
    assert.ok(news.includes(`id="${id}"`));
    assert.ok(read('_includes/home-research.html').includes(`#${id}`));
  }
});

test('Workspace puts sign-in before its optional preview and keeps the dashboard gated', () => {
  const workspace = read('workspace/index.html');
  assert.ok(workspace.indexOf('id="workspace-login-form"') < workspace.indexOf('aria-label="Workspace preview"'));
  assert.match(workspace, /data-workspace-view="dashboard" data-workspace-private hidden/);
  assert.match(workspace, /id="workspace-helper-url" type="url"/);
  assert.doesNotMatch(workspace, /workspace-login-preview-meter" aria-hidden/);
});

test('News keeps known dates while ordering 2026 events newest first', () => {
  const news = read('news/index.html');
  const year = news.split('id="news-2026"')[1].split('id="news-2025"')[0];
  assert.ok(year.indexOf('news-its-congress-2026') < year.indexOf('news-tits-publication-2026'));
  assert.doesNotMatch(year, /news-hanyang-masters-2025/);
  assert.ok(year.indexOf('EurOMA 2026 conference contribution') < year.indexOf('news-euroma-award-2026'));
  assert.doesNotMatch(news, /Fall Conference Presentation on Traffic Sentencing/);
  assert.match(news, /conference presentation on traffic sentencing prediction<\/h3>\s*<div[^>]*><span class="news-date">Apr\. 2024/);
});

test('Mobile Publications keeps full category labels and readable counts in compact rows', () => {
  const publications = read('publications/index.html');
  assert.match(publications, /\.pub-summary-item\{grid-template-columns:minmax\(0,1fr\) auto;/);
  assert.match(publications, /\.pub-summary-item strong\{font-size:1rem;white-space:nowrap\}/);
  assert.doesNotMatch(publications, /min-height:3em/);
  assert.match(publications, /\.pub-meta-row\{grid-template-columns:3\.5rem minmax\(0,1fr\)/);
});

test('Hero art and original figures reflow without cropping the research diagrams', () => {
  const css = read('assets/mobility.css');
  assert.match(css, /\.mobility-hero-art img\s*\{[^}]*object-fit: cover/);
  assert.match(css, /\.mobility-feature-figure img\s*\{[^}]*object-fit: contain/);
  assert.match(css, /\.research-project-figure img\s*\{[^}]*object-fit: contain/);
  assert.match(css, /@media \(max-width: 860px\)[\s\S]*\.mobility-hero-content \{ grid-row: 1/);
  assert.match(css, /@media \(max-width: 860px\)[\s\S]*\.mobility-hero-art \{[^}]*grid-row: 2/);
  assert.match(read('_includes/research-gallery.html'), /data-interval="7000"/);
});

function topButtonFixture(protectedBounds) {
  const windowEvents = {};
  const button = {
    visible: false,
    classList: { toggle: (name, value) => { if (name === 'is-visible') button.visible = value; } },
    getBoundingClientRect: () => ({ left: 296, right: 355, top: 774, bottom: 826 }),
    addEventListener() {},
  };
  const window = { scrollY: 521, addEventListener: (name, listener) => { windowEvents[name] = listener; } };
  const document = {
    querySelector: (selector) => selector === '[data-top-clear-area]' && protectedBounds
      ? { getBoundingClientRect: () => protectedBounds }
      : null,
    createElement: () => button,
    body: { appendChild() {} },
  };
  const source = read('assets/site.js').replace(/\}\)\(\);\s*$/, 'installTopButton();})();');
  runInNewContext(source, { window, document: { ...document, addEventListener() {} } });
  return { button, window, windowEvents };
}

test('Top control yields to the TGCA figure and returns when clear in either axis', () => {
  assert.match(read('_includes/tgca-approach.html'), /<figure[^>]*data-top-clear-area/);
  const bounds = { left: 29, right: 344, top: 720, bottom: 880, width: 315, height: 160 };
  const { button, windowEvents } = topButtonFixture(bounds);
  assert.equal(button.visible, false);

  bounds.bottom = 769;
  windowEvents.scroll();
  assert.equal(button.visible, false, 'Keep clearance as the figure passes the button');

  bounds.bottom = 760;
  windowEvents.scroll();
  assert.equal(button.visible, true);

  bounds.bottom = 880;
  bounds.right = 270;
  windowEvents.resize();
  assert.equal(button.visible, true, 'The figure does not reach the button horizontally');
});

test('Top control retains its scroll threshold on pages without a protected figure', () => {
  const { button, window, windowEvents } = topButtonFixture();
  assert.equal(button.visible, true);
  window.scrollY = 520;
  windowEvents.scroll();
  assert.equal(button.visible, false);
});

test('Profile uses the supplied portrait with a face-safe crop in the existing frame', () => {
  const profile = read('profile/index.html');
  const portrait = readFileSync(join(__dirname, '..', 'assets/img/bio-HyunsikMin_profile.png'));
  assert.match(profile, /picture \{ display: block; aspect-ratio: 5 \/ 4; \}/);
  assert.match(profile, /object-fit: cover; object-position: center 35%;/);
  assert.match(profile, /grid-template-columns: minmax\(0, 1fr\) minmax\(280px, 420px\)/);
  assert.match(profile, /grid-template-areas: "copy" "portrait" "contact"/);
  assert.ok(profile.indexOf('<figure class="photo-card">') < profile.indexOf('<div class="profile-contact">'));
  assert.match(profile, /class="about-portrait" src="\{\{ '\/assets\/img\/bio-HyunsikMin_profile\.png' \| relative_url \}\}"[^>]*width="1103" height="1426"/);
  assert.doesNotMatch(profile, /KakaoTalk_20260318_150626/);
  assert.equal(portrait.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.equal(portrait.readUInt32BE(16), 1103);
  assert.equal(portrait.readUInt32BE(20), 1426);
  for (const width of [480, 880]) {
    const name = 'bio-HyunsikMin_profile-' + width + '.webp';
    const webp = readFileSync(join(__dirname, '..', 'assets/img', name));
    assert.ok(profile.includes(name + "' | relative_url }} " + width + 'w'));
    assert.equal(webp.toString('ascii', 0, 4), 'RIFF');
    assert.equal(webp.toString('ascii', 8, 12), 'WEBP');
    assert.ok(webp.length < portrait.length / 5);
  }
});

test('Profile keeps all honors while showing three highlights before the disclosure', () => {
  const awards = read('profile/index.html').split('id="profile-awards"')[1].split('</section>')[0];
  assert.equal((awards.match(/<li>/g) || []).length, 9);
  assert.equal((awards.split('<details')[0].match(/<li>/g) || []).length, 3);
  assert.match(awards, /<summary>More honors and awards<\/summary>/);
});

test('Research separates paper-linked work from exploratory directions without inventing results', () => {
  const directions = read('_data/research_directions.yml');
  assert.equal((directions.match(/question:/g) || []).length, 3);
  assert.equal((directions.match(/status: Related publication/g) || []).length, 1);
  assert.equal((directions.match(/status: Research direction/g) || []).length, 2);
  assert.match(read('_includes/research-direction-cards.html'), /direction\.question \| escape/);
});

test('Past conference wording is neutral and the Home news digest is newest first', () => {
  const news = read('news/index.html');
  const home = read('_includes/home-research.html');
  const featured = home.split('aria-labelledby="updates-title"')[1].split('</section>')[0];
  assert.match(featured, /<h2 id="updates-title">Selected milestones<\/h2>/);
  const academicMilestone = featured.indexOf('?news=academic#news-hanyang-masters-2025');
  assert.ok(academicMilestone > 0);
  assert.ok(featured.indexOf('Oct. 2026') < academicMilestone);
  assert.ok(featured.indexOf('?news=journal#news-tits-publication-2026') < academicMilestone);
  assert.match(featured, /\?news=conference#news-its-congress-2026/);
  assert.doesNotMatch(featured, /<img\b/);
  const contribution = news.split('id="news-its-congress-2026"')[1].split('</article>')[0];
  assert.doesNotMatch(contribution, /scheduled|was presented|will be presented/);
  assert.doesNotMatch(read('_includes/home-research.html'), /Scheduled talk/);
});

test('Mobile News uses one timeline with accessible filter and year-jump controls', () => {
  const news = read('news/index.html');
  assert.doesNotMatch(news, /class="news-featured"|<img\b/);
  assert.match(news, /\.news-filter\{display:flex;flex-wrap:wrap/);
  assert.match(news, /\.news-filter button\{[^}]*min-height:44px/);
  assert.match(news, /\.news-jump\.page-index a\{min-height:44px/);
  assert.match(news, /@media \(max-width:980px\)[\s\S]*\.news-year\{grid-template-columns:minmax\(0,1fr\)/);
  for (const category of ['all', 'journal', 'conference', 'project', 'award', 'academic']) {
    assert.ok(news.includes(`data-news-filter="${category}"`));
  }
  for (const year of ['2026', '2025', '2024', '2023', '2021']) {
    assert.match(news, new RegExp('href="#news-' + year + '"'));
    assert.match(news, new RegExp('id="news-' + year + '" data-news-year'));
  }
});

test('Public pages keep navigation and useful fallbacks when JavaScript is unavailable', () => {
  const markup = read('_layouts/default.html');
  const fallback = markup.split('<noscript><style>')[1].split('</style></noscript>')[0];
  assert.match(fallback, /\.mobility-site \.site-header \.nav \{ display: flex; flex-wrap: wrap/);
  assert.match(fallback, /\.mobility-site :is\(\.nav-toggle, \.news-filter, \.pub-search-wrap,[^}]+\{ display: none/);
  assert.match(read('publications/index.html'), /<noscript><p class="pub-noscript">[^<]*Find command/);
  assert.match(read('profile/index.html'), /<noscript><a href="mailto:\{\{ site\.email \| escape/);
});

test('TimesFM shares site colors and keeps authentication and forecasting hooks', () => {
  const css = read('assets/timesfm-forecast.css');
  const html = read('workspace/timesfm/index.html');
  assert.match(css, /--timesfm-ink: var\(--text-title\)/);
  assert.match(css, /--timesfm-accent: var\(--accent\)/);
  assert.match(css, /\.timesfm-hero,\s*\.timesfm-panel \{[^}]*border-radius: 12px;[^}]*box-shadow: none/);
  assert.match(html, /script_bundle: timesfm/);
  assert.match(html, /id="timesfm-auth-gate" hidden/);
  assert.match(html, /id="timesfm-app" hidden/);
});

test('Public pages do not link to the removed VLA page', () => {
  for (const path of ['index.html', '_includes/home-research.html', '_includes/footer.html', 'profile/index.html', 'research/index.html', 'publications/index.html', 'news/index.html', 'workspace/index.html', 'workspace/timesfm/index.html']) {
    assert.doesNotMatch(read(path), /\/VLA\//, path);
  }
});

function helperFixture(href = 'https://minun001.github.io/workspace/') {
  class Element {
    constructor() { this.listeners = {}; this.hidden = true; this.value = ''; this.dataset = {}; }
    addEventListener(type, listener) { this.listeners[type] = listener; }
    focus() { this.focused = true; }
    emit(type) { this.listeners[type]({ preventDefault() {} }); }
  }
  const elements = Object.fromEntries(['workspace-helper-setup', 'workspace-helper-form', 'workspace-helper-url', 'workspace-helper-clear', 'workspace-password', 'workspace-status'].map(id => [id, new Element()]));
  const storage = new Map();
  const location = new URL(href);
  location.assign = (url) => { location.assigned = url; };
  const window = {
    location,
    localStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
  };
  const source = read('assets/workspace.js').replace(/\}\)\(\);\s*$/, 'window.testHelper = { normalizeHelperBaseUrl, bindHelperSetup, prepareWorkspaceConfig };})();');
  runInNewContext(source, { window, document: { addEventListener() {}, getElementById: id => elements[id] }, URL, URLSearchParams, console });
  return { elements, window, storage, api: window.testHelper };
}

test('Helper URLs retain the trusted-host restriction and reject embedded credentials', () => {
  const { api } = helperFixture();
  assert.equal(api.normalizeHelperBaseUrl('https://owned-helper.trycloudflare.com/'), 'https://owned-helper.trycloudflare.com');
  for (const url of ['https://untrusted.example', 'https://trycloudflare.com.attacker.example', 'https://user:password@owned-helper.trycloudflare.com', 'http://127.0.0.1:8765', 'javascript:alert(1)']) {
    assert.equal(api.normalizeHelperBaseUrl(url), '');
  }
  assert.equal(helperFixture('http://127.0.0.1:4000/workspace/').api.normalizeHelperBaseUrl('http://127.0.0.1:8765/'), 'http://127.0.0.1:8765');
});

test('Helper setup navigates to the existing auth flow, saves only the URL, and clears the password', () => {
  const { api, elements, window, storage } = helperFixture('https://minun001.github.io/workspace/?clearWorkspaceHelper=1&returnTo=%2Fworkspace%2Ftimesfm%2F');
  api.bindHelperSetup({ provider: 'remote-helper', localAuth: {} });
  assert.equal(elements['workspace-helper-setup'].hidden, false);
  assert.equal(elements['workspace-helper-setup'].open, true);
  elements['workspace-helper-url'].value = 'https://owned-helper.trycloudflare.com/';
  elements['workspace-password'].value = 'test-only-unsent-value';
  elements['workspace-helper-form'].emit('submit');
  const next = new URL(window.location.assigned);
  assert.equal(next.searchParams.get('workspaceHelper'), 'https://owned-helper.trycloudflare.com');
  assert.equal(next.searchParams.has('clearWorkspaceHelper'), false);
  assert.equal(next.searchParams.get('returnTo'), '/workspace/timesfm/');
  assert.equal(elements['workspace-password'].value, '');
  assert.deepEqual([...storage.entries()], [['workspace.helperBaseUrl', 'https://owned-helper.trycloudflare.com']]);
  const reloaded = helperFixture(next.toString());
  const config = reloaded.api.prepareWorkspaceConfig({ provider: 'remote-helper', localAuth: {} });
  assert.equal(config.provider, 'local-helper');
  assert.equal(config.localAuth.sessionEndpoint, 'https://owned-helper.trycloudflare.com/local-auth/session');
  assert.equal(config.localAuth.loginEndpoint, 'https://owned-helper.trycloudflare.com/local-auth/login');
});

test('Invalid helper input never saves a URL or sends credentials', () => {
  const { api, elements, window, storage } = helperFixture();
  api.bindHelperSetup({ provider: 'remote-helper', localAuth: {} });
  elements['workspace-helper-url'].value = 'https://untrusted.example';
  elements['workspace-helper-form'].emit('submit');
  assert.equal(window.location.assigned, undefined);
  assert.equal(storage.size, 0);
  assert.equal(elements['workspace-helper-url'].focused, true);
});

test('Clearing a saved helper removes both query aliases without touching credentials or auth config', () => {
  const { api, elements, window, storage } = helperFixture('https://minun001.github.io/workspace/?workspaceHelper=https%3A%2F%2Fowned-helper.trycloudflare.com&helper=https%3A%2F%2Fowned-helper.trycloudflare.com');
  storage.set('workspace.helperBaseUrl', 'https://owned-helper.trycloudflare.com');
  storage.set('unrelated-key', 'preserve');
  api.bindHelperSetup({ provider: 'local-helper', localAuth: { helperBaseUrl: 'https://owned-helper.trycloudflare.com' } });
  elements['workspace-helper-clear'].emit('click');
  const next = new URL(window.location.assigned);
  assert.equal(next.searchParams.has('workspaceHelper'), false);
  assert.equal(next.searchParams.has('helper'), false);
  assert.equal(next.searchParams.get('clearWorkspaceHelper'), '1');
  assert.equal(storage.has('workspace.helperBaseUrl'), false);
  assert.equal(storage.get('unrelated-key'), 'preserve');
});
