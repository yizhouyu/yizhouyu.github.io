// Every string of the English interface. To add a language: copy this file to lang/<code>.js and add a line to LANGS in i18n.js
// (a key that is missing falls back to English).  P = the names of one passport { n: 'Chinese passport', a: 'Chinese', c: 'China' }, from build/passports.json.
const lc = x => /^eVisa/.test(x) ? x : x.charAt(0).toLowerCase() + x.slice(1);
const an = x => (/^[AEIO]/.test(x) ? 'An ' : 'A ') + x;
export default {
  // the two steps of the identity: the passport, then what the holder has from the US
  passL: 'Passport', docL: 'US status', docPick: { '': 'None', vs: 'US visa', gc: 'Green card' }, close: 'Close', sp: ' ',
  noDocs: { free: 'No US visa or green card option: this passport already gets into most places without a visa.', us: 'No US visa or green card option: US citizens need neither.' },
  idFull: (P, doc) => doc ? `${P.n} + ${doc === 'gc' ? 'US green card' : 'US visa'}` : P.n, idBrief: (P, doc) => doc ? `${P.a} + ${doc === 'gc' ? 'green card' : 'US visa'}` : P.n, idTag: (P, doc) => doc ? `+ ${doc === 'gc' ? 'green card' : 'US visa'}` : P.a,
  home: '← yizhouyu.dev', about: 'About', theme: 'Light / dark', h: 'Where can this passport go?', yrs: 'Green card held for', y0: 'under 3 years', y3: '3 years or more', heldY: y => y >= 3 ? 'card held 3 years or more' : 'card held under 3 years', cmpNone: 'None',
  cat: { free: 'Visa-free', voa: 'Visa on arrival', eta: 'eVisa or ETA', visa: 'Visa in advance', no: 'Not possible or unclear', home: 'Home, or where you live' },
  // what the traveller does, under each colour of the key (catDoS on phones)
  catDo: { free: 'Show your passport and walk in', voa: 'Buy it at the airport when you land', eta: 'Fill in a form online before you fly', visa: 'Apply at an embassy, weeks ahead' },
  catDoS: { free: 'show passport, walk in', voa: 'buy it at the airport', eta: 'online form before you fly', visa: 'embassy, weeks ahead' },
  catShort: { free: 'Visa-free', voa: 'On arrival', eta: 'eVisa / ETA', visa: 'Visa', no: 'No entry', home: 'Home' },
  // one place's 'eta' result, by kind (model.js kindOf): an eVisa, or an electronic travel authorisation
  ek: { ev: 'eVisa', ea: 'ETA (online travel permit)' }, ekS: { ev: 'eVisa', ea: 'ETA' }, maybe: 'Possibly, unverified', later: 'Only after 3 years with the card',
  // one plain sentence for the words of the categories that are not everyday words; shown where they first appear (legend, place card, search pages). v: the word for visa (Spanish only)
  gloss: () => ({ voa: ['Visa on arrival:', 'the visa is issued at the airport or border when you arrive, often for a fee.'], ev: ['eVisa:', 'a visa you apply for and get online; the border still checks it when you arrive.'], ea: ['ETA (eTA, ESTA…):', 'an online travel permit, not a visa, to get before the trip; mostly for travellers who need no visa.'] }),
  better: x => `Easier with: ${x}`, qEasy: 'Fly in or apply online', qWalk: 'Nothing to do before you fly', tagUnsure: 'unverified', tagSecondary: d => `${d}: secondhand source`, tagCond: 'conditions',
  tagLater: 'free after 3 years',
  concl: (c, stay, o) => o.uvBase ? `Two sources differ; counted the stricter way: ${lc(c)}. (Wikipedia says ${lc(o.maybe)}, ${o.x ? 'the older dataset says a visa is required' : 'the reason for the doubt is below'}.)`
      : o.maybe ? `By the ${o.P.a}-passport rule: ${lc(c)}. A waiver with ${o.dn || 'a green card'} (${lc(o.maybe)}) is claimed but unverified, so it is not counted here.`
      : o.later ? `Visa-free only once the green card is 3 years old.`
      : o.gc && o.doc === 'vs' ? `This is thanks to the US visa. What the visa must satisfy is listed below.${o.secondary ? ' Secondary sources only.' : ''}`
      : o.gc ? `This is thanks to the green card. Carry the physical card.${o.secondary ? ' Secondary sources only.' : ''}`
      : o.lim ? o.lim[0].toUpperCase() + o.lim.slice(1) + '.' : '', // the line above already gives the answer and the stay
  found: 'Search results (ignoring region and filters)', same: 'No difference', partOf: (a, n) => `${a} is part of ${n}`, outside: r => `in ${r}`,
  noneQ: q => `Nothing found for "${q}". Try the name of a country or region, or tap the map.`,
  cov: { region: 'Region', n: 'Places', official: 'Helps: official or consulate reply', secondary: 'Helps: secondary only', unsure: 'Sources disagree', none: 'Checked: no concession', free: 'Already visa-free', unchecked: 'Not checked separately', diff: 'Passport row differs from 2025 dataset', total: 'Total' },
  docDiff: (gc, up, down) => { const l = a => a.length > 4 ? a.slice(0, 3).join(', ') + ` and ${a.length - 3} more` : a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
    return `Compared with "${gc}": ` + [up.length ? `easier in ${up.length} ${up.length > 1 ? 'places' : 'place'} (${l(up)})` : '', down.length ? `harder in ${down.length}${up.length ? '' : down.length > 1 ? ' places' : ' place'} (${l(down)})` : ''].filter(Boolean).join('; ') + '.'; },
  sumOne: (n, P, doc, yrs) => `With ${/^[AEIO]/.test(P.a) ? 'an' : 'a'} ${P.a} passport${doc ? ` and ${doc}${yrs ? ` (${yrs})` : ''} in hand` : ''}, in <b>${n.easy}</b> places you can fly in or apply online: ${n.free} visa-free, ${n.voa} with a visa bought at the airport, ${n.eta} with an online form (eVisa or ETA).`,
  sumCmp: (a, b, g, l, m, lt) => `Easier with "${b}": <b>${g.total}</b> places (${g.free === g.total ? 'all visa-free' : g.free + ' of them visa-free'}). Easier with "${a}": <b>${l}</b>${lt ? `. ${lt} more only after 3 years with the card` : ''}${m ? `. ${m} unverified, not counted` : ''}.`,
  regions: { all: 'All', na: 'North & Central America', carib: 'Caribbean', sa: 'South America', eu: 'Europe', as: 'Asia', me: 'West Asia', af: 'Africa', oc: 'Oceania' },
  search: 'Search a country or region', none: 'Nothing matches this filter.', count: n => `${n} places (home not counted)`, back: '← Back to the list', stay: 'Stay',
  days: n => `${n} day${n == 1 ? "" : "s"}`, months: n => `${n} month${n == 1 ? "" : "s"}`, weeks: n => `${n} week${n == 1 ? "" : "s"}`, years: n => `${n} year${n == 1 ? "" : "s"}`, upto: 'up to ',
  notes: 'Notes from Wikipedia',
  uvNote: (a, b) => `Wikipedia says "${a}"; the Passport Index dataset (frozen January 2025) says "${b}". Sources draw the line between an eVisa and a visa differently, so until verified this page counts it as a visa in advance, not as "fly in or apply online".`,
  chk: d => `Checked ${d}`,
  conf: {
      official: 'Official source', firsthand: 'Written reply from a consulate', secondary: 'Secondary sources only', unsure: 'Unverified, sources disagree', wiki: 'Secondary: Wikipedia'
    },
  confLong: {
      official: 'I read the official page below on the check date.',
      firsthand: 'Based on a consulate\'s written reply to the site owner; the official web page says otherwise.',
      secondary: 'No official text could be read, only secondary sources. Confirm with the embassy before you go.',
      unsure: 'Sources disagree or do not mention green cards. The map counts it as no concession and marks it with stripes.',
      wiki: 'This row comes from Wikipedia\'s visa-requirements table (mostly citing Timatic, the rule database airlines check at check-in). Not an official source.'
    },
  xNote: (a, b) => `Two sources disagree: Wikipedia says "${a}"; the Passport Index dataset (frozen January 2025) says "${b}". The page colours by the newer Wikipedia entry; the rule may simply have changed.`,
  inh: p => `The source table has no separate row for this territory, so it is shown as its parent state (${p}). This may be wrong.`,
  viaSchengen: 'No visa of its own, but reachable only through the Schengen area, so a Schengen visa is needed in practice.',
  viaAgency: 'Wikipedia calls this a "conditional eVisa": applicants living in mainland China must go through an accredited travel agency. This page files it under visa in advance.',
  homeOn: P => `Home, on ${lc(an(P.n))}.`, homeHere: 'Home.', homeGc: 'Where a green-card holder lives.', seeBelow: ' There is one more thing to know; see below.', four: 'With other documents', wikiRow: 'Source wording',
  warn: 'Rules change. Before you travel, go by the destination\'s embassy and your airline.',
  warnTop: 'The passport rules here rest on one secondary source, Wikipedia. Rules change: go by the embassy and your airline before you travel.', warnMore: 'About the data', share: 'Copy link',
  copied: 'Copied', save: 'Save image', zoomIn: 'Zoom in', zoomOut: 'Zoom out', zoomHome: 'Whole map',
  mapLabel: 'World map coloured by entry requirement. Drag, zoom, and tap a country or region for details.', legendHatch: 'Stripes or dashed ring: unverified, counted the stricter way',
  loading: 'Loading data…', loadErr: 'The data did not load. Please refresh.', docName: { gc: 'a US green card', vs: 'a US visa' }, docShort: { gc: 'Green card', vs: 'US visa' },
  yNote: it => (it.length === 1 ? `Only ${it[0].name} currently depends on how long you have held the card (${it[0].years} years for ${it[0].cat.toLowerCase()} entry).` : `Only ${it.slice(0, -1).map(i => `${i.name} (${i.years} years)`).join(', ')} and ${it[it.length - 1].name} (${it[it.length - 1].years} years) currently depend on how long you have held the card.`) + ' Elsewhere both options are the same.',
  preNote: (id, guessed) => guessed ? `Showing ${id}, a guess from your browser's language. Change it above if it is not yours.` : `Shown first: ${id}. Pick yours above.`,
  vsNote: 'Assumes a valid US visa in the passport. Countries differ on visa class, multiple entry, prior use and remaining validity; each place\'s panel lists what it asks for.',
  docApplies: n => `With ${n}`,
  dk: (n, k) => ({ none: `With ${n}: checked, no concession`, info: `With ${n}: no concession, but note`, free: `With ${n}: nothing to add`, unchecked: `With ${n}: not checked separately` }[k] || `With ${n}`),
  dkFreeLong: (n, P) => `${an(P.n)} is already visa-free here, so ${n} adds nothing.`,
  dkUncheckedLong: (doc, P) => doc === 'vs'
      ? `Not checked separately. The Wikipedia row for ${P.a} passports does not mention a US visa, so the passport rule is shown. If you know a US visa is accepted here, go by the embassy.`
      : `Not checked separately. The Wikipedia row for ${P.a} passports does not mention US residence, so the passport rule is shown. If you know of a green-card concession here, go by the embassy.`,
  need: { cls: 'Visa class', multi: 'Multiple entry', used: 'Used before', valid: 'Validity left' }, needH: 'What this place asks of the US visa', tagUntil: u => `until ${u}`,
  legendHome: 'Home, or where you live', legendOut: 'Blank: outside the current filter', countFound: n => `${n} found`, sameAs: l => `No difference · both ${lc(l)}`,
  schengenLine: P => `The Schengen area is handled as one, from the EU regulation: ${lc(an(P.n))} needs a Schengen visa, with or without a US visa or green card. Below are the Schengen states and the microstates reachable only through them.`, schengenFree: P => `Below are the Schengen states and the microstates reachable only through them. ${an(P.n)} needs no Schengen visa for a short visit.`,
  details: 'Data details (source wording, cross-check, notes)', stricter: 'Two sources differ; this page counts the stricter one.', warnShort: 'Only source: Wikipedia. Confirm with the embassy.',
  legendDot: 'Dot: a place too small to see', legendDotS: 'Dot: too small to see', legendUnsureS: 'Unverified', legendOutS: 'Filtered out', lgOpen: 'Key', lgClose: 'Hide key', inHand: 'Visa in hand', saved: 'Saved',
  keyOld: 'What the Wikipedia row says (may be the older wording; the official source above prevails)', yrsS: 'Held for', y0S: '< 3 yrs', y3S: '3+ yrs', sharing: 'Share sheet open', shared: 'Shared',
  pageTitle: 'Where can this passport go?',
  pageDesc: Ps => `${Ps.map(P => P.a).join(', ')} passports, with or without a US visa or a US green card: where you can go without arranging a visa first, and what changes, with sources.`,
  qEasySub: 'visa-free, visa at the airport, or an online form', qWalkSub: 'visa-free, or a visa bought at the airport', gainVisa: 'no entry → visa possible', gainVisaS: 'Visa possible', laterS: 'After 3 yrs', lossAll: 'any kind, one colour', zero: ': none',
  cmpHead: (a, b) => `Each row: ${a} → ${b}`, capital: (kind, n) => kind === 'seat' ? 'Seat of government' : n > 1 ? 'Capitals' : 'Capital', cityState: 'city-state', cmpL: 'Compare with',
  regL: 'Region', yInfo: 'Which places depend on the years', mapsLead: 'More maps: ', mapTrip: 'Where we\'ve been', mapVlogs: 'Vlog map', byPlace: 'Rules by destination', inEnglish: '',
  autoLang: 'The language follows the passport you picked.',
  shareX: 'Post on X', paren: x => ` (${x})`, madeBy: 'Made by', report: 'This rule changed?', thanksLine: names => `Thanks to the readers who reported a change: ${names.join(', ')}.`,
  feedback: 'Feedback', fbLine: 'Something wrong or missing?', fbWhere: 'Visa map', fbSays: 'This page says: ', fbUnsure: 'Not sure', fbChk: d => ` (checked ${d})`,
  xOne: (id, easy, free, voa, eta, reg) => `${id}${reg ? ' in ' + reg : ''}: in ${easy} places you can fly in or apply online (${free} visa-free, ${voa} visa at the airport, ${eta} online form).`,
  xCmp: (a, b, g, l, reg) => `${reg ? reg + ': ' : ''}Compared with "${a}", "${b}" makes ${g} places easier to enter${+l ? ` and ${l} harder` : ''}.`,
  xPlace: (place, id, cat, stay) => `${place} · ${id}: ${cat}${stay ? ', stay ' + stay : ''}.`, reportTitle: (place, id) => `Data check: ${place} · ${id}`,
  reportHead: (place, code, id, status, url) => `**Place**: ${place} (${code})\n**Identity**: ${id}\n**The page now shows**: ${status}\n**Page**: ${url}\n\nWhat the page says (filled in automatically):\n`,
  reportTail: `\n---\n**What I know** (which country, which document, when):\n\n\n**Basis** (an official web page, an embassy reply, my own border crossing, anything):\n\n`,
  saveTitle: 'Where can this passport go?', saveVs: (a, b) => `${b}, compared with ${a}`,
  aboutHtml: A => `
<h2>What this is</h2>
<p>One map for one question: with a given document, which places can you visit without arranging a visa first? Pick a passport (${A.passes.join(', ')}), then say whether you also hold a US visa or a US green card. Any two can be compared.</p>
<p>It was built for a concrete case: a Chinese passport plus a newly issued US green card. Many countries give green-card holders a concession, often with conditions, and the lists online contradict each other.</p>
<h2>Where the data comes from</h2>
<ul>
<li><b>The passports themselves</b>: Wikipedia's visa-requirements tables, one per passport, with the check date on every entry. They are secondary sources, mostly citing Timatic, the rule database airlines check at check-in. Each entry was compared with the Passport Index dataset (frozen January 2025); where the two differ, the detail panel says so. Where Wikipedia says eVisa and the older dataset says visa required, the page counts the stricter one until verified, and stripes it.</li>
<li><b>What a US green card adds</b>: not every country was checked. I took the list in Wikipedia's green-card article plus every note in the passport tables that mentions a US visa or residence permit, and looked each of those up on the immigration, foreign-ministry or embassy site. These rules often name nationalities, so ${A.docPasses.join(', ')} passports were checked separately, and a rule counts only where its text covers that nationality. "Official source" means I read the page; "secondary only" means I could not; "unverified" means sources disagree, and the map counts it as no concession. Everywhere else was not checked separately: the passport rule is shown and the panel says so. The Schengen area is handled as one, from the EU regulation.</li>
<li><b>What a US visa adds</b>: done the same way as the green-card column, assuming a valid US visa in the passport. Countries ask for different things (tourist visas only or any class, multiple entry, prior use, validity left), so every rule spells out those four, and says "not stated" where the source is silent. The Americas, the Caribbean and East Asia were checked most closely; elsewhere most places read "not checked separately".</li>
<li><b>Guatemala</b> is a first-hand case: the embassy's page says a green card is enough; the Consulate General in New York corrected that in writing on 2026-10-05: a Chinese passport needs 3 continuous years of legal US residence. Hence the "under / over 3 years" switch.</li>
<li><b>Capitals</b>: open a place and its capital is named on the card and marked on the map. The data comes from the "where we have been" map (<a href="https://github.com/yizhouyu/scratch-map" target="_blank" rel="noopener noreferrer">the data on GitHub</a>): coordinates are from Natural Earth 1:10m populated places (public domain); which cities count as capitals is written by hand (MIT licence). Where the work is split between cities, each is marked and its role named; Israel shows Jerusalem, as Natural Earth and most atlases do, marked "disputed"; Palestine and Nauru show only the seat of government; territories say "Capital" for their own seat. Hong Kong, Macao, Taiwan and places with no capital of their own (Western Sahara and a few others) show none.</li>
</ul>
<h2>How sure, region by region</h2>
<p>The two tables count the "${A.gc}" and "${A.vs}" columns and are computed from the data by the page (${A.total} places, home and residence included). The passports' own rules rest on secondary sources only (Wikipedia); the last column counts those that differ in category from the January 2025 dataset.</p>
<h3>${A.gc}</h3>
<div id="cov-gc"></div>
<h3>${A.vs}</h3>
<div id="cov-vs"></div>
<h2>What the five colours mean</h2>
<ul>
<li><b>Visa-free</b>: show your passport and walk in; nothing to arrange.</li>
<li><b>Visa on arrival</b>: bought at the airport or border when you land, usually for a fee, sometimes with a queue or a photo.</li>
<li><b>eVisa or ETA</b>: a form filled in online before you fly; done entirely online, no passport handed in, no interview, normally decided within two weeks. Some come in minutes, some take days, so plan ahead. Applications filed online but processed like a consular visa (Ecuador for Chinese passports, for one) go in the next class.</li>
<li><b>Visa in advance</b>: papers go to an embassy or visa centre, often in person; think in weeks.</li>
<li><b>Not possible or unclear</b>: no admission, visas suspended, or nothing in the sources.</li>
</ul>
<p>"Fly in or apply online" is the first three together; "nothing to do before you fly" is the first two.</p>
<h2>What this page cannot do for you</h2>
<ul>
<li>Rules change, often quickly. <b>Before you travel, go by the destination's embassy and your airline.</b></li>
<li>Short tourist stays only; no transit, work or study.</li>
<li>Airline check-in systems often judge by passport nationality alone and ignore a green card. Carry the physical card and use a staffed desk.</li>
<li>Visa-free is not a guarantee: border officers decide, and may check passport validity, return tickets and funds.</li>
<li>Hong Kong, Macao, Taiwan and overseas territories are handled unevenly in the source tables; the detail panel explains.</li>
<li>The base map is Natural Earth; its boundaries are its own and do not express a position of this site.</li>
</ul>
<h2>Sources</h2>
<p class="src">Visa-requirements tables: ${A.wiki.map(w => `<a href="${w.url}" rel="noopener">${w.name}</a> (checked ${w.chk})`).join(', ')} (Wikipedia, CC BY-SA 4.0, adapted); <a href="https://github.com/ilyankou/passport-index-dataset" rel="noopener">Passport Index dataset</a>; map <a href="https://www.naturalearthdata.com/" rel="noopener">Natural Earth</a> via <a href="https://github.com/topojson/world-atlas" rel="noopener">world-atlas</a>; place names Unicode CLDR. Links to each country's official pages are in its detail panel.</p>
<p class="src">On a first visit the page guesses which passport to show from your browser's language setting; it does not look up where you are. The passport you pick is remembered only in your own browser.</p>
<p class="src">This page counts visits and which features are used, anonymously. It does not record any personal information.</p>
<p class="src">The page and its data are public on GitHub: <a class="gh" href="https://github.com/yizhouyu/yizhouyu.github.io/tree/master/demo/visa" target="_blank" rel="noopener noreferrer">yizhouyu/yizhouyu.github.io</a>. To report a mistake, use "This rule changed?" at the bottom of a place card.</p>
<p class="src maps">More maps: <a href="/trip/">Where we've been</a> · <a href="/vlogs/">Vlog map</a>. Other small projects: <a href="/demo/">all demos</a>.</p>
<p class="src">Places checked for the US visa and green card also have pages of their own: ${A.hubs.map(h => `<a href="${h.url}">${h.name}</a>`).join(', ')}.</p>`,
};
