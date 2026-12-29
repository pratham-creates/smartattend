// Regenerates the SEO tags in index.html plus sitemap.xml from SITE_URL in config.js.
// Run after changing SITE_URL (for example when moving to a new GitHub account):  node seo.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const cfg = readFileSync(new URL('./config.js', import.meta.url), 'utf8');
const m = cfg.match(/SITE_URL\s*=\s*'([^']+)'/);
if (!m) throw new Error('SITE_URL not found in config.js');
const base = m[1].replace(/\/?$/, '/');
const TITLE = 'How many lectures can I skip? SmartAttend attendance tracker';
const DESC = 'How many lectures can you skip and still stay at 75%? SmartAttend is a free college attendance tracker for Indian students. No account, works offline.';
const OG_IMAGE = base + '11-og-smartattend-2.png';
const OG_ALT = 'SmartAttend, an attendance tracker for college students';
const ICON_512 = base + 'icons/icon-512.png';
const VERSION = (readFileSync(new URL('./sw.js', import.meta.url), 'utf8').match(/smartattend-v(\d+)/) || [0, '1'])[1];
const TODAY = new Date().toISOString().slice(0, 10);

// The person behind the app. `name` is the spelling on his LinkedIn and GitHub profiles.
// alternateName carries the spellings a search or a typed name may use instead: the same
// name split at the surname, and the common transliterations of "Rangoonwala".
const PERSON = {
  name: 'Pratham Rangoonwala',
  alternateName: ['Pratham Rangunwala', 'Pratham Rangoon Wala', 'Pratham Rangonwala', 'Pratham Rangoonwalla', 'Pratham Rangoonwala (pratham-py)', 'Pratham Rangoonwala (pratham-creates)'],
  url: 'https://www.linkedin.com/in/pratham-ds',
  description: 'Student in an Integrated MSc IT programme at SDJ College, VNSGU, and the person who built SmartAttend.',
  knowsAbout: ['Attendance tracking', 'GPA and SGPA calculation', 'Web apps that work offline', 'Data analysis with Python and SQL'],
  sameAs: ['https://www.linkedin.com/in/pratham-ds', 'https://github.com/Pratham719', 'https://github.com/pratham-creates']
};

const FEATURES = [
  'Mark each lecture Present, Absent, Cancelled or Holiday. Cancelled and holiday lectures are not counted.',
  'See attendance by subject and overall, against your target (75% by default, you can change it).',
  'For each subject: how many lectures you can safely skip, or how many you need to attend to recover.',
  'Try what-if scenarios: see where your attendance ends up if you attend or miss the next lectures.',
  'Weekly timetable with room and faculty. Copy a day to other days, or plan a single day that differs.',
  'Add a photo of your day timetable. The app reads the date, times and subjects on your phone, and you check them before saving.',
  'Calendar view with a filter by status.',
  'Attendance marks: set your college rule and see the marks your attendance earns.',
  'GPA planner: expected, lowest and highest SGPA from the marks you enter, with your own grading system and CGPA.',
  'Backup and restore as a file. Export attendance as CSV.',
  'Light and dark theme.',
  'Installs to your home screen and works offline.',
  'Free. No ads. Sign-in only if you want sync.',
  'Share the app with classmates through an install QR code.'
];
const NOT = [
  'It does not connect to your college portal or ERP. You enter your own subjects and mark lectures yourself.',
  'It does not sync between phones. Your data stays on one device. Use backup and restore to move it.',
  'It is not on the Play Store or App Store. It installs from the browser.'
];
const FAQ = [
  ['How is attendance percentage calculated?', 'Attendance % is lectures attended divided by lectures conducted. Lectures marked Cancelled or Holiday are not counted as conducted.'],
  ['How many lectures can I skip and still stay above 75%?', 'Open a subject. SmartAttend shows Safe to skip: how many more lectures you can miss and stay at or above your target. The target is 75% by default and you can change it in Settings.'],
  ['How many lectures can I bunk and still be safe?', 'Open a subject and read Safe to skip. It counts from your own attendance and your target, so the number is exact rather than a guess. Bunk and skip mean the same thing here.'],
  ['How many lectures do I need to attend to get back to 75%?', 'Open a subject. If you are below your target, SmartAttend shows To recover: how many lectures in a row you need to attend to reach it.'],
  ['What happens if my attendance falls below 75%?', 'The subject stops showing Safe to skip and shows To recover: how many lectures in a row you need to attend to get back to your target. If you have entered your college\'s attendance-to-marks rule, it also shows the marks that attendance earns.'],
  ['Do cancelled and holiday lectures count?', 'No. Mark a lecture as Cancelled or Holiday and it is left out of the count, so it does not lower your attendance.'],
  ['Is SmartAttend free?', 'Yes. It is free, with no ads. Signing in is only for sync.'],
  ['Where is my data stored?', 'On your own phone, in your browser storage. The app has no server and does not send your attendance anywhere unless you sign in to sync it. Because of this, your data belongs to that browser on that phone. Use Backup in Settings to keep a copy or move to another phone. The site also uses usage analytics, and anything you type is masked in those recordings.'],
  ['What is SmartAttend?', 'SmartAttend is a free attendance tracker for college students. You mark lectures on your timetable, and it shows your attendance for each subject, how many lectures you can skip, and how many you need to attend. It also has a GPA planner.'],
  ['Do I need to create an account?', 'You can use it without signing in. Signing in with Google is only for syncing across phones.'],
  ['Does it work offline?', 'Yes. After you open it once and install it, it works without internet.'],
  ['How do I install it on my phone?', 'On Android, open the site in Chrome and tap Install in the app, or use the browser menu and choose Add to Home screen. You can also scan the install QR code from a classmate phone. On iPhone, open it in Safari, tap Share, then Add to Home Screen.'],
  ['Is it a Play Store or App Store app?', 'No. It is a web app that installs from the browser, so it needs no app store and very little space.'],
  ['Can I use a different attendance rule, like 80%?', 'Yes. Set your target in Settings. The attendance-to-marks rule can also be set for each subject.'],
  ['Is 75% attendance compulsory in college?', 'That depends on your college, and many set 75% as the minimum. SmartAttend starts at 75% and you can change the target in Settings, so it follows your college\'s rule rather than assuming one.'],
  ['Are lab periods counted separately from theory?', 'Only if you set them up that way. Add the lab as its own subject and its attendance is counted on its own. If your college counts labs with the theory, add the lab\'s code (like LAB-3) to that subject and its periods land there. Either way the app counts what you mark and nothing else.'],
  ['What is detention and can SmartAttend warn me before it?', 'Detention is your college\'s own shortage rule, and the app does not know it. What it can show is the distance: how far you are below your target, and how many lectures in a row bring you back, so a shortage is visible while there is still time to attend.'],
  ['Can I add a timetable photo?', 'Yes. Add a photo of your day timetable and the app reads the date, lecture times and subjects on your phone. You check every row before saving. The first time, it downloads a reading tool of about 9 MB. Photos with unclear text may need a few fixes by hand.'],
  ['Can I plan my GPA with it?', 'Yes. Enter the marks you expect, or a range, and it shows your expected, lowest and highest SGPA using your own grading system. It also keeps your CGPA from earlier semesters.'],
  ['Can I move my data to a new phone?', 'Yes. Download a backup file from Settings, open SmartAttend on the new phone, and restore it from the file or by pasting the backup text. You can also export attendance as a CSV file.'],
  ['Does it connect to my college portal or sync between devices?', 'It does not connect to your college portal. Syncing across devices is optional and only happens if you sign in with Google.']
];
const FAQ_TOP = 6;
const CMP = {
  head: ['', 'Free apps with ads', 'Paid apps', 'College portal apps', 'SmartAttend'],
  rows: [
    ['Price', 'Free, with upgrades', 'Monthly fee', 'Often free', 'Free', 1],
    ['Ads', 'Common', 'Usually none', 'Varies', 'No ads', 1],
    ['Sign-up', 'Varies', 'Usually yes', 'Yes', 'No sign-up', 1],
    ['Your data', 'Varies', 'On their servers', 'On their servers', 'Stays on your phone', 1],
    ['Trackers', 'Varies', 'Varies', 'Varies', 'None in the app', 1],
    ['Offline', 'Varies', 'Varies', 'Varies', 'Works offline', 1],
    ['Sync, college link', 'No', 'Sync only', 'Yes', 'Not available', 0]
  ]
};
const ICON = { ok: '<svg class="sa-ci" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', no: '<svg class="sa-ci off" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 12h12"/></svg>', shield: '<svg class="sa-ci" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2.200 2.2L15.5 10"/></svg>' };
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const about = `<!-- about:start (generated by seo.mjs) -->
<main class="sa-about" id="about" data-theme="paper">
<div class="sa-about-in">
<header><p class="micro">About SmartAttend</p><h1>Can I skip tomorrow's lecture?</h1>
<p>That is the question behind SmartAttend. Every student asks it near exams, and most of us answer it with a calculator and a guess. SmartAttend keeps the count for you, so you can see your attendance for each subject and decide with real numbers.</p>
<p>It is a free attendance tracker for college students. It works offline, needs no account, and keeps your data on your phone.</p></header>
<section aria-labelledby="ab-feat"><h3 id="ab-feat">What SmartAttend does</h3><ul>${FEATURES.map(f => `<li>${esc(f)}</li>`).join('')}</ul></section>
<section aria-labelledby="ab-not"><h3 id="ab-not">What it does not do</h3><p>We would rather tell you now than have you find out later.</p><ul>${NOT.map(f => `<li>${esc(f)}</li>`).join('')}</ul></section>
<section aria-labelledby="ab-cmp"><h3 id="ab-cmp">How it compares</h3><p>These are general patterns across types of attendance apps, not a review of any one app. Check any app before you choose it.</p>
<table class="sa-cmp"><thead><tr>${CMP.head.map((h, i) => i ? (i === 4 ? `<th scope="col" class="me">${ICON.shield}<span>${esc(h)}</span></th>` : `<th scope="col">${esc(h)}</th>`) : '<td></td>').join('')}</tr></thead><tbody>${CMP.rows.map(r => `<tr>${[0, 1, 2, 3, 4].map(i => i === 0 ? `<th scope="row">${esc(r[0])}</th>` : i === 4 ? `<td class="me">${r[5] ? ICON.ok : ICON.no}<span>${esc(r[4])}</span></td>` : `<td>${esc(r[i])}</td>`).join('')}</tr>`).join('')}</tbody></table>
<div class="sa-pick"><h4>SmartAttend is for you if you want</h4><ul><li>${ICON.ok}Free, with no ads</li><li>${ICON.ok}No account or sign-up</li><li>${ICON.ok}Nothing leaving your phone</li></ul><h5>Pick a synced app instead if you want</h5><ul class="n"><li>${ICON.no}Attendance on more than one device</li><li>${ICON.no}Attendance pulled from your college portal</li></ul></div></section>
<section aria-labelledby="ab-faq"><h3 id="ab-faq">FAQ</h3><div class="sa-faq">${FAQ.map(([q, a]) => `<details open><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></section>
</div>
</main>
<!-- about:end -->`;
const tags = `<!-- seo:start (generated by seo.mjs from SITE_URL in config.js) -->
<title>${TITLE}</title>
<meta name="google-site-verification" content="D0EKBi3IIFr8n66LnGdOmpR3RZ_td4Dzy0VfJ-DkYxQ" />
<meta name="description" content="${DESC}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${base}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="SmartAttend">
<meta property="og:title" content="${TITLE}">
<meta property="og:description" content="${DESC}">
<meta property="og:url" content="${base}">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${OG_ALT}">
<meta property="og:locale" content="en_IN">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${TITLE}">
<meta name="twitter:description" content="${DESC}">
<meta name="twitter:image" content="${OG_IMAGE}">
<meta name="twitter:image:alt" content="${OG_ALT}">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'SmartAttend', url: base, description: DESC, applicationCategory: 'EducationalApplication', applicationSubCategory: 'Attendance tracker', operatingSystem: 'Any', platform: 'Web browser on Android, iPhone, Windows, macOS and Linux', image: ICON_512, screenshot: OG_IMAGE, softwareVersion: VERSION, inLanguage: 'en', audience: { '@type': 'EducationalAudience', educationalRole: 'student' }, isAccessibleForFree: true, browserRequirements: 'Requires JavaScript. Works in current Chrome, Edge, Safari and Firefox.', featureList: FEATURES, author: { '@id': base + '#pratham' }, publisher: { '@id': base + '#org' }, offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR', availability: 'https://schema.org/InStock' } })}</script>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': [{ '@type': 'WebSite', '@id': base + '#website', url: base, name: 'SmartAttend', description: DESC, inLanguage: 'en', publisher: { '@id': base + '#org' }, author: { '@id': base + '#pratham' } }, { '@type': 'Organization', '@id': base + '#org', name: 'SmartAttend', url: base, logo: ICON_512, founder: { '@id': base + '#pratham' }, sameAs: ['https://github.com/pratham-creates/smartattend'] }, { '@type': 'Person', '@id': base + '#pratham', name: PERSON.name, alternateName: PERSON.alternateName, url: PERSON.url, description: PERSON.description, knowsAbout: PERSON.knowsAbout, sameAs: PERSON.sameAs }] })}</script>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })}</script>
<!-- seo:end -->`;
let html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
if (/<!-- seo:start/.test(html)) html = html.replace(/<!-- seo:start[\s\S]*?<!-- seo:end -->/, () => tags);
else html = html.replace(/<title>[^<]*<\/title>/, () => tags);
writeFileSync(new URL('./index.html', import.meta.url), html);
// The About block in index.html is maintained by hand (it has drifted from the template above), so it is left as is.
// llms.txt is maintained by hand, not generated here.
// robots.txt is not generated here: edit it by hand.
const URLS = [[base, 'weekly', '1.0'], [base + 'calculator/', 'monthly', '0.8'], [base + 'how-many-classes-can-i-miss/', 'monthly', '0.8']];
writeFileSync(new URL('./sitemap.xml', import.meta.url), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${URLS.map(([loc, freq, pri]) => `    <url>\n          <loc>${loc}</loc>\n          <lastmod>${TODAY}</lastmod>\n          <changefreq>${freq}</changefreq>\n          <priority>${pri}</priority>\n    </url>`).join('\n')}\n</urlset>\n`);
console.log('SEO files written for', base);
