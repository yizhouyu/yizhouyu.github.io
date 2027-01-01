// /demo/flood-map/: "Would your New York apartment flood?" The address box first, then Manhattan south of 26th Street on the 1865 map
// against Sandy's measured flood. The search and the sentences are the full demo's own (lookup.js, places.js: the city's layers on a 20 m grid).
// What is typed never goes into the address bar, the counts or a log; a full address goes only to the city's GeoSearch, once, on submit.
import { Lookup, utm } from '/demo/flood/lookup.js?v=2bc277ff';
import { X0, Y0, S as SPAN, BORO, sx } from '/demo/flood/places.js?v=2bc277ff';
import { start, track, first } from '/demo/flood/track.js?v=2bc277ff';
const $ = s => document.querySelector(s), root = document.documentElement;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ls = { get: k => { try { return localStorage.getItem('flood.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('flood.' + k, v); } catch { } } };
const pickLang = () => { const q = new URLSearchParams(location.search).get('lang'); if (q === 'en' || q === 'zh') return q; const s = ls.get('lang'); if (s === 'en' || s === 'zh') return s; return (navigator.language || 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en'; };
const pc = v => Math.round(v * 100) + '%';

const T = {
  en: {
    title: 'Would your New York apartment flood?', home: '← All demos', lang: '中文', theme: 'Light or dark',
    q: 'Would your New York apartment flood?', sub: 'Type an address in any of the five boroughs.', ph: 'e.g. 1 Centre St, Manhattan', aria: 'Address, street corner, ZIP code or neighborhood', go: 'Check',
    tryl: 'Try:', tries: ['21 Peck Slip, Manhattan', '200 Eastern Pkwy, Brooklyn', '600 Father Capodanno Blvd, Staten Island', '40-10 Main St, Queens', '890 Grand Concourse, Bronx'],
    priv: 'An address is sent only to the city’s own address search, to find it. This page does not keep, count or link what you type.',
    addr: q => `Look up the address “${q}”`, addrn: 'sent to the city’s address search', busy: 'Looking…', notyet: 'Loading the city’s maps…',
    none: 'Not found. Did you mean:', none2: 'Not recognised. Try a house number and street (250 Water St), a corner (Canal St & Broadway), a ZIP code (11231) or a neighborhood. Or start from a borough:',
    out: 'That is outside New York City; these maps cover only the five boroughs:', water: 'That spot is in the water. Nearby neighborhoods:', fail: 'That address was not found (or you are offline). The whole street instead:',
    alt: 'Or did you mean:', inexact: q => `“${q}” was not found exactly. The closest addresses the city’s search knows:`, watch: 'What to watch for', sandy: 'Sandy, 2012', y1865: 'In 1865', high: 'Height', evac: 'Evacuation', rain: 'Heavy rain',
    cls: ['', '', 'dry land.', 'land already filled in.', 'marsh or a pond.', 'river, filled in later.'],
    off: 'The 1865 map below covers only Manhattan south of 26th Street.', seepin: 'See it on the 1865 map', seepin2: 'it is the black pin.',
    basis: (area) => area ? `This is what the city’s maps show for the whole ${area}: Sandy’s measured flood, evacuation zones, the rain flood map, FEMA’s 2007 map and ground height. It is not a prediction for one building.` : 'This is what the city’s maps show within about 160 ft of this spot: Sandy’s measured flood, evacuation zones, the rain flood map, FEMA’s 2007 map and ground height. It is not a prediction for your building: your floor, a basement and the drains matter too.',
    act: ['See your evacuation zone', 'See it on the city’s rain flood map', 'Flood risk of your building'], mleg: ['Sandy flooded (2012)', 'Ponds in heavy rain (city map)', 'The 160 ft around the spot that the answer looks at'],
    figh: 'What Sandy flooded was mostly old water and filled-in land', t88: 'of the land Hurricane Sandy flooded south of 26th Street was water, marsh or filled-in land on the 1865 map.', t4: 'Only this much of the land that was already dry in 1865 flooded.',
    sheet: ['See the 1865 map itself', 'Back to the simple colours'], leg65: ['Viele’s map: blue is water, the shore', 'Pink: made land (filled in)', 'Green: marsh', 'Pale: dry land (“meadow”)', 'Inside the red line: Sandy flooded it in 2012'],
    leg: ['Strong colour, inside the red line: Sandy flooded it in 2012. Pale: Sandy did not reach it.', 'Water or marsh in 1865 (filled in later)', 'Land already filled in by 1865', 'Dry land in 1865', 'Not counted: north of 26th St, other boroughs'],
    how: (k) => `Counted on a 5 m grid: the city’s measured Sandy flood (${k} km² of Manhattan south of 26th St) laid over Egbert Viele’s 1865 map of the island’s old water and filled land.`,
    lab: { hudson: 'Hudson\nRiver', east: 'East\nRiver', brooklyn: 'Brooklyn', bpc: 'Battery Park City', les: 'Lower East Side', village: 'Greenwich Village', fidi: 'Financial District', st26: '26th St' },
    full: 'Pour water on a street yourself: the full demo →', abs: 'How this was made, and the sources',
    about: `<p>The look-up uses the city’s own maps on a 20 m grid: NYC Emergency Management <a href="https://data.cityofnewyork.us/d/epne-qv9x" target="_blank" rel="noopener">evacuation zones</a>, the <a href="https://data.cityofnewyork.us/d/5xsi-dfpx" target="_blank" rel="noopener">Sandy Inundation Zone</a> (field-verified), DEP’s <a href="https://data.cityofnewyork.us/d/9i7c-xyvv" target="_blank" rel="noopener">stormwater flood map</a> (2.13 inches an hour, today’s sea level), FEMA’s <a href="https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer" target="_blank" rel="noopener">flood insurance map</a> (effective 2007) and USGS 3DEP ground height. “The sea at high tide” is the mean higher high water at the Battery. A spot is judged by the ground within about 160 ft (50 m); neighborhoods and ZIP codes by their whole area. Full addresses are found with the city’s <a href="https://geosearch.planninglabs.nyc/" target="_blank" rel="noopener">GeoSearch</a>.</p><p>The 1865 map is Egbert L. Viele’s “Sanitary & Topographical Map of the City and Island of New York” (<a href="https://www.loc.gov/item/2006629795/" target="_blank" rel="noopener">Library of Congress</a>), which marks the old shore, marsh, ponds, streams and made land. We laid it over today’s streets (typically within 30–60 ft) and counted, in 5 m squares, the Manhattan land south of 26th Street that the Sandy Inundation Zone covers: ${'{n88}'} of it is water, marsh, ponds or filled land on that map; of the land the map shows as dry, ${'{n4}'} flooded. A strip along the Hudson from about 14th to 26th Street, west of our copy of the map, is left out of both numbers. The reverse is not true: not all filled land flooded.</p><p>Not counted: sewers backing up, waves, and anything about one building (floors, basements, doors). Anonymous counts of how the page is used, never what you type; see the full demo’s notes.</p>`,
  },
  zh: {
    title: '你在纽约的公寓会淹吗？', home: '← 全部 demo', lang: 'EN', theme: '浅色或深色',
    q: '你在纽约的公寓会淹吗？', sub: '输入地址，纽约五个区都能查。', ph: '例如 1 Centre St, Manhattan', aria: '地址、路口、邮编或街区', go: '查',
    tryl: '试试：', tries: ['21 Peck Slip, Manhattan', '200 Eastern Pkwy, Brooklyn', '600 Father Capodanno Blvd, Staten Island', '40-10 Main St, Queens', '890 Grand Concourse, Bronx'],
    priv: '地址只发给纽约市政府自己的地址搜索，用来找到位置。本页不保存、不统计、不放进链接。',
    addr: q => `查地址「${q}」`, addrn: '会发给市政府的地址搜索', busy: '正在查……', notyet: '正在载入市政府的地图……',
    none: '没找到。是不是想查：', none2: '没认出来。试试门牌加街名（250 Water St）、路口（Canal St & Broadway）、邮编（11231）或街区名。也可以先选一个区：',
    out: '这里不在纽约市，这些地图只覆盖五个区：', water: '这一点在水面上。附近的街区：', fail: '这个门牌没查到（或者没联网）。先告诉你整条街：',
    alt: '也可能是：', inexact: q => `没找到完全一样的「${q}」。市政府地址搜索里最接近的是：`, watch: '要防什么', sandy: '2012 年桑迪', y1865: '1865 年', high: '地面高度', evac: '撤离区', rain: '暴雨',
    cls: ['', '', '这里是干地。', '这里已经是填出来的地。', '这里是沼泽或池塘。', '这里是河面，后来才填成陆地。'],
    off: '下面的 1865 年地图只画了曼哈顿 26 街以南。', seepin: '在 1865 年的地图上看', seepin2: '黑色图钉就是这里。',
    basis: (area) => area ? `这是市政府的地图对整个${area}的说法：桑迪实测淹没区、撤离区、雨洪图、联邦 2007 年洪水保险图和地面高度。这不是对某一栋楼的预测。` : '这是市政府的地图在这一点周围约 50 米内的说法：桑迪实测淹没区、撤离区、雨洪图、联邦 2007 年洪水保险图和地面高度。这不是对你那栋楼的预测：住几楼、有没有地下室、下水道，都会有影响。',
    act: ['看你的撤离区', '在市政府雨洪图上看这里', '查你那栋楼的洪水风险'], mleg: ['桑迪淹到（2012）', '大雨会积水（市政府雨洪图）', '回答看的是这一圈，约 50 米'],
    figh: '桑迪淹的，多半是从前的水和填出来的地', t88: '26 街以南被桑迪淹的曼哈顿陆地，在 1865 年的地图上是水面、沼泽或填出来的地。', t4: '1865 年就已经是干地的地方，只有这么多被淹。',
    sheet: ['看 1865 年的原图', '回到简化的颜色'], leg65: ['Viele 的原图：蓝色是水面、岸边', '粉色：填出来的地', '绿色：沼泽', '浅色：干地（原图写 meadow，草地）', '红线以内：2012 年桑迪淹到了'],
    leg: ['颜色深、在红线以内：2012 年桑迪淹到了。颜色浅：没淹到。', '1865 年是水面或沼泽（后来填平）', '1865 年已经填出来的地', '1865 年就是干地', '不算在内：26 街以北、其他区'],
    how: (k) => `按 5 米一格计算：把市政府实测的桑迪淹没区（曼哈顿 26 街以南共 ${k} 平方公里）叠在 Egbert Viele 1865 年画的老水面和填地图上。`,
    lab: { hudson: '哈德逊河', east: '东河', brooklyn: '布鲁克林', bpc: '炮台公园城', les: '下东区', village: '格林威治村', fidi: '金融区', st26: '26 街' },
    full: '自己往街上倒水试试：完整的 demo →', abs: '怎么做的，数据来源',
    about: `<p>查询用的是市政府自己的地图，化成 20 米一格：纽约市应急管理局<a href="https://data.cityofnewyork.us/d/epne-qv9x" target="_blank" rel="noopener">撤离区</a>、<a href="https://data.cityofnewyork.us/d/5xsi-dfpx" target="_blank" rel="noopener">桑迪淹没区</a>（实测）、环保局<a href="https://data.cityofnewyork.us/d/9i7c-xyvv" target="_blank" rel="noopener">雨洪图</a>（1 小时 2.13 英寸、现在的海平面）、联邦<a href="https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer" target="_blank" rel="noopener">洪水保险图</a>（2007 年生效）、USGS 3DEP 地面高度。「涨潮时的海面」是炮台公园的平均大潮高潮。一个点看周围约 50 米的地面；街区和邮编按整块算。完整地址用市政府的 <a href="https://geosearch.planninglabs.nyc/" target="_blank" rel="noopener">GeoSearch</a> 找位置。</p><p>1865 年的地图是 Egbert L. Viele 的《纽约市与曼哈顿岛卫生与地形图》（<a href="https://www.loc.gov/item/2006629795/" target="_blank" rel="noopener">美国国会图书馆</a>），画出了当年的岸线、沼泽、池塘、溪流和填出来的地。我们把它对齐到今天的街道（误差一般 10–20 米），按 5 米一格数曼哈顿 26 街以南、桑迪淹没区盖住的陆地：其中 ${'{n88}'} 在这张图上是水面、沼泽、池塘或填地；图上是干地的地方，${'{n4}'} 被淹。哈德逊河边 14 街到 26 街之间有一窄条在我们这份地图之外，两个数都没算它。反过来不成立：填出来的地，并不都淹了。</p><p>没算：下水道倒灌、风浪，以及跟某一栋楼有关的一切（楼层、地下室、门）。本页匿名统计使用情况，从不记录你输入的内容；详见完整 demo 的说明。</p>`,
  },
};
let lang = pickLang(), t = T[lang];

// ---------- the look-up (the full demo's Lookup, with its own canvas unused: this page draws its own small map)
const lk = new Lookup(document.createElement('canvas'));
let ready = null; const load = () => ready ||= lk.load().then(() => { lk.extra(); return lk; });
load().catch(e => console.warn(e));
let shown = null, gen = 0;

function words() {
  t = T[lang]; root.lang = lang === 'zh' ? 'zh-CN' : 'en'; document.title = t.title;
  $('#home').textContent = t.home; $('#lang').textContent = t.lang; $('#theme').setAttribute('aria-label', t.theme); $('#theme').title = t.theme;
  $('#q').innerHTML = esc(t.q).replace('公寓', '公寓<wbr>'); $('#sub').textContent = t.sub; $('#in').placeholder = t.ph; $('#in').setAttribute('aria-label', t.aria); $('#go').textContent = t.go;
  $('#try').innerHTML = `<span>${t.tryl}</span>` + t.tries.map((x, i) => `<button type="button" data-i="${i}">${esc(x)}</button>`).join('');
  document.querySelectorAll('#try button').forEach(b => b.onclick = () => { $('#in').value = t.tries[+b.dataset.i]; go($('#in').value, 'example'); });
  $('#priv').textContent = t.priv; $('#figh').textContent = t.figh; $('#t88').textContent = t.t88; $('#t4').textContent = t.t4;
  $('#full').textContent = t.full; $('#abs').textContent = t.abs; figWords();
  if (shown) shown(); else $('#res').innerHTML = '';
}
function figWords() {
  if (!FIG) return; const n88 = pc(FIG.n88), n4 = pc(FIG.n4); $('#n88').textContent = n88; $('#n4').textContent = n4;
  $('#abt').innerHTML = t.about.replace('{n88}', n88).replace('{n4}', n4); $('#how').textContent = t.how(FIG.km2.toFixed(1));
  const sw = SHEET ? ['s0', 's1', 's2', 's3', 'fl0'] : ['fl', 'c5', 'c3', 'c2', 'c1']; $('#legend').innerHTML = (SHEET ? t.leg65 : t.leg).map((x, i) => `<li><i class="${sw[i][0] === 'f' ? 'edge' : ''}${sw[i][0] === 'c' && sw[i] !== 'c1' ? ' two' : ''}" data-c="${sw[i]}"></i><span>${x}</span></li>`).join('');
  $('#sheet').textContent = t.sheet[SHEET ? 1 : 0]; $('#sheet').setAttribute('aria-pressed', String(SHEET));
  paintLegend(); placeLabels();
}

// ---------- search
function suggest() {
  const q = $('#in').value, U = $('#sug'); U.innerHTML = ''; if (!q.trim() || !lk.P) return; const r = lk.P.search(q, lang, 6);
  const add = (h, fn) => { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.innerHTML = h; b.onclick = fn; li.append(b); U.append(li); };
  if (r.address) add(esc(t.addr(q.trim())) + `<small>${t.addrn}</small>`, () => addr(q, gen));
  for (const x of r.filter(x => x.score < 4.2).slice(0, 5)) add(esc(lk.P.name(x, lang)), () => tell(x, r));
}
const OUT = /\b(hoboken|jersey city|newark|yonkers|weehawken|union city|bayonne|fort lee|new rochelle|mount vernon|great neck|hempstead|nassau|long beach|white plains|stamford|boston|philadelphia|los angeles|chicago|london|beijing|shanghai|new jersey|nj|ct|ma|pa|ca)\b|霍博肯|泽西|新泽西|纽瓦克|扬克斯|波士顿|芝加哥|北京|上海|长滩市/i;
const STATE = /,[^,]*?\b(al|ak|az|ar|ca|co|ct|de|dc|d\.c|fl|ga|hi|id|il|in|ia|ks|ky|la|me|md|ma|mi|mn|ms|mo|mt|ne|nv|nh|nj|nm|nc|nd|oh|ok|or|pa|ri|sc|sd|tn|tx|ut|vt|va|wa|wv|wi|wy|pr|washington|district of columbia)\.?\s*(\d{5}(-\d{4})?)?(,?\s*(usa|us|united states))?\s*$/i;
async function go(q, how) {
  q = q.trim(); if (!q) return; $('#sug').innerHTML = ''; const my = ++gen; first('look');
  if (!lk.P) { busy(t.notyet); try { await load(); } catch (e) { console.error(e); return; } if (my !== gen) return; }
  const P = lk.P, r = P.search(q, lang, 7), tail = q.split(',').slice(1).join(',');
  if ((r.outside && !(r[0] && r[0].score < 1)) || OUT.test(tail) || STATE.test(q) || (OUT.test(q) && !(r[0] && r[0].score < .4))) return miss(t.out, P.p.filter(p => p.kind === 'b').map(p => P.wrap(p)), 'outside');
  if (r.address && !(r[0] && r[0].score < .4)) return addr(q, my);
  if (!r.length || r[0].score > 4.2) { if (r.length) return miss(t.none, r.slice(0, 6), 'none'); return miss(t.none2, P.p.filter(p => p.kind === 'b').map(p => P.wrap(p)), 'none'); }
  tell(r[0], r, '', how);
}
// GeoSearch ranks by the street alone ("1 Bay St, Staten Island" comes back as the Bronx's first): the borough and the house number typed come first
const WANT = [[/\b(staten island|richmond)\b|史坦顿岛|斯塔滕岛/i, 5], [/\bbronx\b|布朗克斯/i, 2], [/\bbrooklyn\b|布鲁克林/i, 3], [/\bqueens\b|皇后区/i, 4], [/\bmanhattan\b|曼哈顿|new york,?\s*ny\b/i, 1]];
const want = q => (WANT.find(([re]) => re.test(q)) || [0, 0])[1], numOf = q => (/^\s*(\d+(?:-\d+)?)/.exec(q) || [])[1];
function exact(q, x) { const b = want(q), n = numOf(q); return (!b || x.b === b) && (!n || new RegExp('^' + n + '\\b').test(x.label || '')); }
export function rank(q, list) { const b = (WANT.find(([re]) => re.test(q)) || [0, 0])[1], num = (/^\s*(\d+(?:-\d+)?)/.exec(q) || [])[1]; const sc = x => (b && x.b !== b ? 2 : 0) + (num && !new RegExp('^' + num + '\\b').test(x.label || '') ? 1 : 0); return list.map((x, i) => [sc(x), i, x]).sort((a, c) => a[0] - c[0] || a[1] - c[1]).map(v => v[2]); }
async function addr(q, my) {
  busy(t.busy); let r = []; try { r = rank(q, await lk.address(q)); } catch { } if (my !== gen) return;
  if (r.length && exact(q, r[0])) return tell(r[0], [], '', 'address');
  if (r.length) { track('look_up_place', { how: 'address', found: 'inexact' }, ['address', 'inexact']); pin(null); shown = () => { $('#res').innerHTML = `<p class="msg">${esc(t.inexact(q))}</p>${chips(r.slice(0, 5))}`; bind(r.slice(0, 5)); }; return shown(); }
  const l = lk.P.search(q, lang, 6).filter(x => x.score < 4); if (l.length) return tell(l[0], l, t.fail, 'name');
  miss(t.none2, lk.P.p.filter(p => p.kind === 'b').map(p => lk.P.wrap(p)), 'none');
}
function busy(m) { shown = null; $('#res').innerHTML = `<p class="busy">${esc(m)}</p>`; }
const chips = (l, cls = 'chips', lab = '') => l.length ? `<p class="${cls}">${lab ? `<small>${esc(lab)}</small>` : ''}${l.map((x, i) => `<button type="button" data-i="${i}">${esc(lk.P.name(x, lang))}</button>`).join('')}</p>` : '';
const bind = l => document.querySelectorAll('#res .chips button').forEach(b => b.onclick = () => tell(l[+b.dataset.i], l, '', 'name'));
function miss(msg, l, why) {
  track('look_up_place', { how: 'miss', found: why }, ['miss', why]); pin(null);
  shown = () => { $('#res').innerHTML = `<p class="msg">${esc(msg)}</p>${chips(l)}`; bind(l); }; shown();
}

// ---------- the answer
function tell(x, list, note, how = 'name') {
  const P = lk.P, A = P.say(x, lang), F = P.facts(x);
  track('look_up_place', { how: x.type === 'g' ? 'address' : how === 'example' ? 'example' : 'name', found: A ? 'yes' : 'water' }, [x.type === 'g' ? 'address' : how === 'example' ? 'example' : 'name']); /* how it was looked up, never where */
  if (!A) return miss(t.water, P.nearest(x.x, x.y, 'n').slice(0, 4).map(p => P.wrap(p)), 'water');
  const c65 = F && !F.area ? cls1865(x.x, x.y) : 0; pin(c65 ? [x.x, x.y] : null);
  const alt = (list || []).filter(y => y.id !== x.id && y.score < 2.2).slice(0, 4);
  shown = () => {
    const A = P.say(x, lang), nm = P.name(x, lang), zh = lang === 'zh', parts = zh ? A.one.replace(/。$/, '').split('；') : A.one.replace(/\.$/, '').split(/\.\s+/);
    const cap = s => s ? (zh ? s : s[0].toUpperCase() + s.slice(1)) : '', end = zh ? '。' : '.';
    const li = (k, v) => v ? `<li><b>${k}${zh ? '：' : ': '}</b>${esc(cap(v))}${/[.。]$/.test(v) ? '' : end}</li>` : '';
    const area = F.area ? (x.type === 'z' ? (zh ? '邮编区' : 'ZIP code') : x.type === 'b' ? (zh ? '区' : 'borough') : x.type === 't' ? (zh ? '条街' : 'street') : (zh ? '街区' : 'neighborhood')) : '';
    const ln = A.sea ? ['https://finder.nyc.gov/hurricane', t.act[0]] : A.rn ? ['https://www.nyc.gov/stormwater-map', t.act[1]] : ['https://www.floodhelpny.org/en', t.act[2]];
    const y65 = c65 ? t.cls[c65] : F.area ? '' : t.off;
    const two = zh ? A.two.replace('飓风艾达', '飓风艾达（2021 年）') : A.two.replace('Ida’s', 'Hurricane Ida’s (2021)'), sa = zh ? parts[1].replace('最近的水停在', '最近的淹水处在') : parts[1];
    $('#res').innerHTML = `${note ? `<p class="basis">${esc(note)}</p>` : ''}<h3>${esc(nm)}</h3><p class="ver">${esc(cap(sa))}${end}</p><p class="watch">${esc(A.verdict)}</p>
      <ul>${c65 ? `<li><b>${t.y1865}${zh ? '：' : ': '}</b>${esc(t.cls[c65])} <button type="button" class="seepin">${t.seepin} ↓</button></li>` : ''}${li(t.evac, parts[2])}${li(t.rain, two.replace(/[.。]$/, ''))}${li(t.high, parts[0])}<li>${esc(A.fema)}${end}</li></ul>
      ${A.over ? `<p class="basis">${esc(A.over)}</p>` : ''}
      <div class="mini"><canvas id="mini" aria-hidden="true"></canvas></div><p class="mleg"><span><i style="background:${MINI().s}"></i>${t.mleg[0]}</span><span><i style="background:${MINI().r}"></i>${t.mleg[1]}</span>${F.area ? '' : `<span><i class="ring"></i>${t.mleg[2]}</span>`}</p>
      <p class="adv">${esc(A.bas)}</p><p class="basis">${esc(t.basis(area))}</p>
      <p class="acts"><a href="${ln[0]}" target="_blank" rel="noopener">${ln[1]} →</a></p>${chips(alt, 'chips', t.alt)}`;
    bind(alt); const sp = $('#res .seepin'); if (sp) sp.onclick = () => $('#map').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    mini(x, F);
  };
  shown(); $('#in').blur();
  if (innerWidth <= 900) requestAnimationFrame(() => $('#res').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' }));
}

// the small map under an answer: the city's Sandy and rain layers (painted by lookup.js), the streets, one pin
const dark = () => { const m = root.dataset.theme; return m ? m === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches; };
const MINI = () => dark() ? { s: 'rgb(214,98,72)', r: 'rgb(160,132,236)', S: [214, 98, 72], R: [160, 132, 236], land: [64, 66, 68], sea: [22, 30, 35] } : { s: 'rgb(226,120,96)', r: 'rgb(122,96,200)', S: [226, 120, 96], R: [122, 96, 200], land: [241, 239, 233], sea: [196, 205, 208] };
let MIMG = null, MDARK = null;
function paintMini() { // the whole city once per theme, 2400 x 2400: lookup.js paint() with this page's colours
  const d0 = dark(); if (MIMG && MDARK === d0) return MIMG; MDARK = d0; const P = lk.P, N = 2400, C = MINI(), im = new ImageData(N, N), d = im.data, H = P.H, hh = (i, j) => { const a = H[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))]; return Number.isNaN(a) ? 0 : a; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, o = k * 4; d[o + 3] = 255; if (!P.B[k]) { d[o] = C.sea[0]; d[o + 1] = C.sea[1]; d[o + 2] = C.sea[2]; continue; } const sh = Math.max(-34, Math.min(26, (hh(i + 1, j) - hh(i - 1, j)) * -3.4 + (hh(i, j - 1) - hh(i, j + 1)) * -3.4)); let p = C.land.map(v => v + sh); const v = P.L[k]; if (v & 8) p = p.map((a, n) => a * .22 + C.S[n] * .78); if ((v >> 6) >= 2) p = p.map((a, n) => a * .08 + C.R[n] * .92); d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; }
  const c = document.createElement('canvas'); c.width = c.height = N; c.getContext('2d').putImageData(im, 0, 0); return MIMG = c; }
function mini(x, F) {
  const cv = $('#mini'); if (!cv) return; const P = lk.P, r = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight; cv.width = Math.round(W * r); cv.height = Math.round(H * r);
  const img = paintMini(); const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0);
  const rad = F && F.area && !F.street && F.st ? Math.sqrt(F.st[0] * 400 / Math.PI) : 0, w = Math.max(1600, rad * 3.2), k = W / w, px = (X, Y) => [W / 2 + (X - x.x) * k, H / 2 - (Y - x.y) * k];
  g.fillStyle = dark() ? '#161e23' : '#c4cdd0'; g.fillRect(0, 0, W, H); const o = px(X0, Y0 + SPAN); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(img, o[0], o[1], SPAN * k, SPAN * k);
  const q = lk.net; if (q) { const ox = px(X0, Y0), pad = w; g.strokeStyle = dark() ? 'rgba(255,255,255,.28)' : 'rgba(40,44,48,.28)'; g.lineWidth = Math.max(.6, Math.min(1.6, 5 * k)); g.beginPath(); for (let i = 0; i < q.n; i++) { const X = q.x[i] + X0, Y = q.y[i] + Y0; if (Math.abs(X - x.x) > pad || Math.abs(Y - x.y) > pad) continue; g.moveTo(ox[0] + q.x[i] * k, ox[1] - q.y[i] * k); g.lineTo(ox[0] + (q.x[i] + q.dx[i]) * k, ox[1] - (q.y[i] + q.dy[i]) * k); } g.stroke(); }
  else lk.more && lk.more.then(() => { if ($('#mini') === cv) mini(x, F); });
  const ink = getComputedStyle(root).getPropertyValue('--ink').trim(), bg = getComputedStyle(root).getPropertyValue('--bg').trim();
  const ring = rad || (F && !F.area ? 50 : 0); if (ring * k > 8) { g.strokeStyle = ink; g.setLineDash([5, 4]); g.lineWidth = 1.5; g.beginPath(); g.arc(W / 2, H / 2, ring * k, 0, 7); g.stroke(); g.setLineDash([]); }
  g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2, H / 2); g.lineTo(W / 2, H / 2 - 28); g.stroke(); g.fillStyle = ink; g.beginPath(); g.arc(W / 2, H / 2 - 28, 7, 0, 7); g.fill(); g.strokeStyle = bg; g.stroke();
}

// ---------- the figure: fig.png holds one code per 5 m cell (build/floodmap.py): 0 water, 1 other land, 2 dry in 1865, 3 made land, 4 marsh/pond, 5 river; +8 Sandy
let FIG = null, CODE = null;
const COL = () => dark()
  ? { 0: [24, 31, 36], 1: [48, 51, 54], shore: [150, 156, 160], 2: [176, 166, 128], 3: [230, 146, 88], 5: [92, 146, 224], edge: [255, 106, 74], paper: [40, 43, 46], k: .34 }
  : { 0: [190, 202, 207], 1: [214, 214, 209], shore: [96, 104, 110], 2: [203, 193, 160], 3: [236, 160, 104], 5: [86, 136, 206], edge: [194, 51, 28], paper: [246, 244, 238], k: .32 };
const paleOf = (C, p) => p.map((v, i) => v * C.k + C.paper[i] * (1 - C.k));
function uvOf(X, Y) { const f = FIG.frame, a = f.ang * Math.PI / 180, de = X - f.P0[0], dn = Y - f.P0[1]; return [de * Math.cos(a) - dn * Math.sin(a), de * Math.sin(a) + dn * Math.cos(a)]; }
function figPx(X, Y) { const [u, v] = uvOf(X, Y); return [(u - FIG.frame.U0) / FIG.m - FIG.i0, FIG.j1 - (v - FIG.frame.V0) / FIG.m]; }
function cls1865(X, Y) { if (!CODE) return 0; const [i, j] = figPx(X, Y).map(Math.floor); if (i < 0 || j < 0 || i >= FIG.w || j >= FIG.h) return 0; const c = CODE[j * FIG.w + i] & 7; return c >= 2 && c <= 5 ? c : 0; }
async function loadFig() {
  const [j, im] = await Promise.all([fetch('/demo/flood-map/fig.json?v=ceafedfd').then(r => r.json()), new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = '/demo/flood-map/fig.png?v=0f6d6089'; })]);
  FIG = j; const c = document.createElement('canvas'); c.width = j.w; c.height = j.h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, j.w, j.h).data;
  CODE = new Uint8Array(j.w * j.h); for (let k = 0; k < CODE.length; k++) CODE[k] = Math.round(d[k * 4] / 17);
  $('#map').style.setProperty('--ar', (j.w / j.h).toFixed(4)); figWords(); drawFig();
}
let pinAt = null, SHEET = false, IMG65 = null;
async function toggleSheet() {
  SHEET = !SHEET; track('switch_view', { to: SHEET ? 'sheet1865' : 'colours' }, [SHEET ? 'sheet1865' : 'colours']);
  if (SHEET && !IMG65) { $('#sheet').disabled = true; try { IMG65 = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = '/demo/flood-map/fig1865.webp?v=6c7476d8'; }); } catch (e) { console.warn(e); SHEET = false; } $('#sheet').disabled = false; }
  figWords(); drawFig();
}
function pin(p) { pinAt = p; placeLabels(); }
function drawFig() {
  if (!FIG) return; const cv = $('#cv'), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return; const r = Math.min(devicePixelRatio || 1, 2);
  const s = Math.min(W / FIG.w, H / FIG.h), w = FIG.w, h = FIG.h, C = COL(), n = w * h, im = new ImageData(w, h), d = im.data;
  // the red line: flooded cells next to land Sandy did not reach, widened inwards so it stays about 2 px on screen
  const e = new Uint8Array(n); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i, c = CODE[k]; if (c < 8) continue; for (const q of [k - 1, k + 1, k - w, k + w]) { if (q < 0 || q >= n) continue; const b = CODE[q]; if (b >= 1 && b < 8) { e[k] = 1; break; } } }
  const reach = Math.max(1, Math.round(2 / s) - 1); for (let it = 0; it < reach; it++) { const e2 = e.slice(); for (let k = 0; k < n; k++) { if (e[k] || CODE[k] < 8) continue; if ((k % w && e[k - 1]) || ((k + 1) % w && e[k + 1]) || (k >= w && e[k - w]) || (k + w < n && e[k + w])) e2[k] = 1; } e.set(e2); }
  const sheet = SHEET && IMG65; for (let k = 0; k < n; k++) { const c = CODE[k], b = c & 7, base = C[b === 4 ? 5 : b] || C[1]; let p = base; if (c >= 8) { if (e[k]) p = C.edge; } else if (b >= 2) p = paleOf(C, base); if (b >= 1 && !(c >= 8 && e[k]) && ((k % w && CODE[k - 1] === 0) || ((k + 1) % w && CODE[k + 1] === 0) || (k >= w && CODE[k - w] === 0) || (k + w < n && CODE[k + w] === 0))) p = C.shore; const o = k * 4; d[o] = p[0]; d[o + 1] = p[1]; d[o + 2] = p[2]; d[o + 3] = sheet ? (c >= 8 && e[k] ? 255 : 0) : 255; }
  const off = document.createElement('canvas'); off.width = w; off.height = h; off.getContext('2d').putImageData(im, 0, 0);
  cv.width = Math.round(W * r); cv.height = Math.round(H * r); const g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H);
  const ox = (W - w * s) / 2, oy = (H - h * s) / 2; FIG.view = { ox, oy, s }; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; if (sheet) { g.drawImage(IMG65, ox, oy, w * s, h * s); if (dark()) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(ox, oy, w * s, h * s); } } g.drawImage(off, ox, oy, w * s, h * s);
  // 26th Street
  const [a, b] = FIG.st26; g.strokeStyle = getComputedStyle(root).getPropertyValue('--ink').trim(); g.lineWidth = 1.5; g.save(); g.beginPath(); g.rect(ox, oy, w * s, h * s); g.clip(); g.beginPath(); g.moveTo(ox + a[0] * s, oy + a[1] * s); g.lineTo(ox + b[0] * s, oy + b[1] * s); g.stroke(); g.restore();
  placeLabels();
}
const VIELE = { s0: [86, 128, 196], s1: [240, 200, 190], s2: [70, 156, 126], s3: [214, 239, 232] };   // colours of the re-inked sheet, picked from fig1865.webp
function paintLegend() { const C = COL(), rgb = p => `rgb(${p.map(Math.round).join(',')})`; document.querySelectorAll('#legend i').forEach(i => { const c = i.dataset.c; i.style.background = c === 'fl0' ? 'transparent' : c === 'fl' ? `linear-gradient(90deg,${rgb(C[3])} 50%,${rgb(paleOf(C, C[3]))} 50%)` : c[0] === 's' ? rgb(VIELE[c]) : c === 'c1' ? rgb(C[1]) : `linear-gradient(90deg,${rgb(C[+c[1]])} 50%,${rgb(paleOf(C, C[+c[1]]))} 50%)`; }); }
function placeLabels() {
  const L = $('#labels'); if (!FIG || !FIG.view) return; const { ox, oy, s } = FIG.view, at = ([x, y]) => `left:${(ox + x * s).toFixed(1)}px;top:${(oy + y * s).toFixed(1)}px`;
  const water = new Set(['hudson', 'east']); let h = SHEET ? '' : Object.entries(FIG.labels).map(([k, p]) => `<span class="${water.has(k) ? 'w' : ''}" style="${at(p)}">${esc(t.lab[k]).replace('\n', '<br>')}</span>`).join('');
  const [a, b] = FIG.st26, x0 = 6 / s, y0 = a[1] + (b[1] - a[1]) * (x0 - a[0]) / (b[0] - a[0]); h += `<span class="st" style="${at([x0, y0 - 2 / s])}">${esc(t.lab.st26)}</span>`;
  if (pinAt) { const p = figPx(...pinAt); h += `<i class="pin" style="${at(p)}"></i>`; }
  const na = -FIG.frame.ang; h += `<span class="north" style="left:${(ox + FIG.w * s - 22).toFixed(1)}px;top:${(oy + 60).toFixed(1)}px"><i style="transform:rotate(${na}deg)">↑</i>N</span>`;
  L.innerHTML = h;
  // keep names inside the picture and off the pin
  const W = $('#cv').clientWidth, pr = L.querySelector('.pin') && L.querySelector('.pin').getBoundingClientRect();
  for (const e of L.querySelectorAll('span:not(.st):not(.north)')) { const r = e.getBoundingClientRect(), lr = L.getBoundingClientRect(), half = r.width / 2, x = r.left - lr.left + half; if (x - half < 2) e.style.left = (half + 2) + 'px'; else if (x + half > W - 2) e.style.left = (W - half - 2) + 'px';
    if (pr) { const q = e.getBoundingClientRect(); if (q.right > pr.left - 14 && q.left < pr.right + 14 && q.bottom > pr.top - 44 && q.top < pr.bottom + 4) e.hidden = true; } }
}

// ---------- start
words();
start('flood-map', { lang });
$('#f').onsubmit = e => { e.preventDefault(); const on = $('#sug button.on'); on ? on.click() : go($('#in').value, 'typed'); };
{ const i = $('#in'); let tm; i.oninput = () => { clearTimeout(tm); tm = setTimeout(() => load().then(suggest), 90); };
  i.onkeydown = e => { const li = [...document.querySelectorAll('#sug button')], at = li.findIndex(b => b.classList.contains('on')); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = Math.max(0, Math.min(li.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1))); li.forEach((b, j) => b.classList.toggle('on', j === n)); } else if (e.key === 'Escape') $('#sug').innerHTML = ''; }; }
$('#lang').onclick = () => { lang = lang === 'en' ? 'zh' : 'en'; track('switch_lang', { to: lang }, [lang]); ls.set('lang', lang); words(); suggest(); };
const themed = () => { $('#tc').content = dark() ? '#131517' : '#e6e6e4'; drawFig(); paintLegend(); if (shown) shown(); };
$('#theme').onclick = () => { root.dataset.theme = dark() ? 'light' : 'dark'; ls.set('theme', root.dataset.theme); themed(); };
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', themed);
$('#about').addEventListener('toggle', () => { if ($('#about').open) track('open_about', {}, []); });
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { drawFig(); if (shown && $('#mini')) shown(); }, 120); });
$('#sheet').onclick = toggleSheet;
loadFig().catch(e => console.error(e));
window.__fm = { lk, go, get fig() { return FIG; }, cls1865, T };   // for the tests
