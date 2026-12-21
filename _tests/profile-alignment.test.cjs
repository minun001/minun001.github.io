const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');

const read = (path) => readFileSync(join(__dirname, '..', path), 'utf8');
const section = (id) => read('profile/index.html').split(`id="${id}"`)[1].split('</section>')[0];

test('Public academic identity and degree use the confirmed Hanyang profile from one config', () => {
  const config = read('_config.yml');
  assert.match(config, /academic_affiliation:\s+institution: "Hanyang University"\s+department: "Department of Transportation and Logistics Engineering"\s+location: "Seoul, Republic of Korea"\s+degree: "M\.S\."\s+start: "2025-03"/);
  for (const path of ['_includes/home-research.html', 'profile/index.html', 'news/index.html']) {
    assert.match(read(path), /assign academic_affiliation = site\.academic_affiliation/);
  }
  assert.match(read('profile/index.html'), /<dt>Location<\/dt>\s*<dd>\{\{ academic_affiliation\.location \| escape \}\}<\/dd>/);
  assert.match(read('profile/index.html'), /<strong>\{\{ academic_affiliation\.degree \| escape \}\} Student<\/strong>\s*<span>\{\{ academic_affiliation\.institution \| escape \}\}<\/span>\s*<span>\{\{ academic_affiliation\.department \| escape \}\}<\/span>/);
  assert.match(read('profile/index.html'), /Soonchunhyang University, Department of AI and Big Data, Asan, Korea/);
  for (const path of ['_config.yml', '_includes/home-research.html', 'profile/index.html', 'news/index.html', '_includes/affiliation-clarification.html']) {
    assert.doesNotMatch(read(path), /\b(?:campus|ansan|erica)\b/i, path);
  }
});

test('Profile distinguishes current VITA research from past SAIL undergraduate research', () => {
  const experience = section('profile-experience');
  assert.match(experience, /Graduate Researcher, VITA/);
  assert.match(experience, /Visual Intelligence for Transportation AI<\/a>, \{\{ academic_affiliation\.institution \| escape \}\}, \{\{ academic_affiliation\.location \| escape \}\}/);
  assert.match(experience, /href="https:\/\/vita\.hanyang\.ac\.kr\/"/);
  assert.match(experience, /<em>Current<\/em>/);
  const visit = read('_data/research_participation.yml').split('projects:')[0];
  assert.match(visit, /institution: Kingston University/);
  assert.match(visit, /role: Exchange and Visiting Research Student/);
  assert.match(visit, /start: "2025-12"/);
  assert.match(visit, /end: "2026-02"/);
  assert.match(experience, /include participation-period\.html entry=visit/);
  assert.match(experience, /publications\/theorising-service-routines/);
  assert.match(experience, /Undergraduate Researcher, SAIL/);
  assert.match(experience, /Smart Autonomous and Infrastructure Lab, Soonchunhyang University/);
  assert.match(experience, /Jul\. 2023 - Feb\. 2025/);
  assert.doesNotMatch(experience, /Jul\. 2023 - Present|Graduate Researcher, Smart|Mar\. 2025/);
  assert.match(experience, /exploring VLMs and VLAs/);
});

test('Projects highlight first-author work and distinguish current and completed participation', () => {
  const projects = section('profile-projects');
  assert.match(projects.split('<details')[0], /TGCA: vehicle trajectory prediction/);
  assert.match(projects, /First author \| IEEE T-ITS, 2026/);
  assert.match(projects.split('<details')[0], /unless project\.end/);
  assert.match(projects.split('<details')[1], /if project\.end/);
  const data = read('_data/research_participation.yml');
  for (const [id, start, end, role] of [
    ['metropolitan-mobility', '2025-01', null, 'Participating researcher'],
    ['safety-monitoring', '2026-04', null, 'Participating researcher'],
    ['childcare-vision', '2024-09', '2026-04', 'Participating researcher'],
    ['bk21-energy', '2025-03', '2026-08', 'Research assistant'],
    ['dsc-legal-ai', '2024-08', '2024-11', 'Project leader, proposal contributor, and researcher'],
  ]) {
    const entry = data.split('  - id: ' + id)[1]?.split(/\r?\n  - id: /)[0];
    assert.ok(entry, id);
    assert.ok(entry.includes('start: "' + start + '"'), id);
    assert.ok(entry.includes('role: ' + role), id);
    if (end) assert.ok(entry.includes('end: "' + end + '"'), id);
    else assert.doesNotMatch(entry, /end:/);
  }
  assert.match(data, /nonverbal child-caregiver interactions/);
  assert.match(data, /SolarNexus/);
  assert.doesNotMatch(projects + data, /Principal Investigator|2,300|2,871|82%|11%|project budget/i);
  for (const page of ['profile', 'research', 'news']) {
    const template = read(page + '/index.html');
    assert.match(template, /site\.data\.research_participation\b/);
    assert.match(template, /include participation-period\.html/);
  }
});

test('Toolkit prioritizes research methods while retaining tools without duplicated collaboration copy', () => {
  const toolkit = section('profile-stack');
  assert.ok(toolkit.indexOf('Research methods') < toolkit.indexOf('Programming'));
  assert.match(toolkit, /Trajectory prediction, computer vision, deep learning, multimodal AI/);
  for (const tool of ['Python', 'PyTorch', 'R, Java', 'TensorFlow', 'Keras', 'scikit-learn', 'NumPy', 'pandas', 'Matplotlib', 'Seaborn', 'Tableau', 'NodeXL']) {
    assert.ok(toolkit.includes(tool), tool);
  }
  assert.equal((toolkit.match(/Codex, OpenClaw, Slack/g) || []).length, 1);
  assert.doesNotMatch(toolkit, /<dt>AI collaboration<\/dt>/);
});

test('Home and Research connect concise first-author claims to the existing publication', () => {
  const home = read('_includes/home-research.html');
  const featured = home.split('aria-labelledby="featured-title"')[1].split('</section>')[0];
  const intro = featured.match(/<p>(Temporal graph[^<]+)<\/p>/)[1];
  assert.ok(intro.split(/\s+/).length <= 30);
  assert.match(intro, /vehicle trajectory prediction/);
  assert.match(featured, /primary_project\.role \| escape/);
  assert.match(featured, /featured\.venue \| escape/);
  assert.match(read('profile/index.html'), /First-author research in <a[^>]*#publication-5nxA0vEk-isC/);
  assert.match(read('_data/research_projects.yml'), /role: First author/);
  assert.match(read('_includes/research-project-card.html'), /if include\.project\.role/);
});

test('Verified publication news replaces the unsupported acceptance year without changing other milestones', () => {
  const news = read('news/index.html');
  const publication = news.split('id="news-tits-publication-2026"')[1].split('</article>')[0];
  const archive = JSON.parse(read('_data/google-scholar-publications.json'));
  const paper = archive.sections.flatMap(group => group.items).find(item => item.id === '5nxA0vEk-isC');
  assert.match(publication, /Oct\. 2026/);
  assert.match(publication, /27\(10\), 12737-12750/);
  assert.ok(publication.includes(`https://doi.org/${paper.doi}`));
  assert.ok(news.indexOf('id="news-tits-publication-2026"') < news.indexOf('id="news-hanyang-masters-2025"'));
  assert.doesNotMatch(news, /Trajectory prediction paper accepted by IEEE T-ITS/);
  for (const id of ['news-safety-monitoring-2026', 'news-euroma-award-2026', 'news-hanyang-masters-2025']) {
    assert.ok(news.includes(`id="${id}"`));
  }
  assert.match(news, /Started the \{\{ academic_affiliation\.degree \| escape \}\} program in the \{\{ academic_affiliation\.department \| escape \}\} at \{\{ academic_affiliation\.institution \| escape \}\} in \{\{ academic_affiliation\.start \| append: '-01' \| date: '%B %Y' \}\}/);
  assert.doesNotMatch(news, /speaker diarization|<img\b/);
});

test('Home and News agree on the March 2025 Hanyang start and the correct archive year', () => {
  const home = read('_includes/home-research.html');
  const news = read('news/index.html');
  const year = news.split('id="news-2025"')[1].split('id="news-2024"')[0];
  const milestone = year.split('id="news-hanyang-masters-2025"')[1].split('</article>')[0];
  assert.match(home, /datetime="\{\{ academic_affiliation\.start \| escape \}\}">\{\{ academic_affiliation\.start \| append: '-01' \| date: '%b\. %Y' \}\}<\/time><a href="[^"]+\?news=academic#news-hanyang-masters-2025"/);
  assert.equal((news.match(/id="news-hanyang-masters-2025"/g) || []).length, 1);
  assert.match(milestone, /data-news-kind="academic"/);
  assert.match(milestone, /<time class="news-date" datetime="\{\{ academic_affiliation\.start \| escape \}\}">\{\{ academic_affiliation\.start \| append: '-01' \| date: '%b\. %Y' \}\}<\/time>/);
  assert.match(milestone, /Started \{\{ academic_affiliation\.degree \| escape \}\} at \{\{ academic_affiliation\.institution \| escape \}\}/);
  assert.ok(year.indexOf('TRACS-LLM publication') < year.indexOf('id="news-hanyang-masters-2025"'));
  assert.ok(year.indexOf('id="news-hanyang-masters-2025"') < year.indexOf('BK21 AIoT-Energy Project'));
  for (const page of [home, news, read('profile/index.html')]) {
    assert.doesNotMatch(page, /news-hanyang-admission-2026|2026-07-31|Jul\. 31, 2026|July 31, 2026|admitted as a transfer student/i);
  }
});

test('Publications exposes DOI publisher links and keeps Scholar and BibTeX controls', () => {
  const publications = read('publications/index.html');
  assert.match(publications, /href="https:\/\/doi\.org\/\{\{ item\.doi \| escape \}\}"[^>]*>Publisher<\/a>/);
  assert.match(publications, /data-bibtex-target="bibtex-\{\{ item\.id \}\}"/);
  assert.match(publications, /Google Scholar<\/a>/);
  const overrides = JSON.parse(read('tools/scholar_publication_overrides.json'));
  for (const record of overrides.manual_records) {
    assert.doesNotMatch(record.summary ?? '', /scheduled|will be presented|was presented/);
  }
});
