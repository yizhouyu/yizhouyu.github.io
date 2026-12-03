// All interface text, Chinese and English. Place names come from data/places.json and data/us-states.json.
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const T = {
  zh: {
    title: '我们去过的地方', other: "Where we've been",
    about: '说明', share: '复制链接', copied: '已复制', lang: 'EN', themeLabel: '浅色 / 深色',
    kicker: '旅行地图',
    tabs: { world: '世界', us: '美国', cn: '中国' }, tabsLabel: '选一张地图',
    unit: { world: '个国家和地区', us: '/ 50 个州', cn: '/ 34 个省级行政区' },
    who: { both: '两人都去过', me: '只有我', wife: '只有太太' }, whoLabel: '看谁去过的地方',
    allTime: '所有时间', yearLabel: '看哪一年', inYear: y => `${y} 年：`,
    source: '做一张自己的',
    sub: {
      world: (s, who, yr) => who !== 'both' ? `只有${who === 'me' ? '我' : '太太'}去过的国家：${s.n} 个。`
        : `我和太太都去过 ${s.n} 个国家` + (s.together ? `，其中 ${s.together} 个是两人一起去的` : '') + '。' + (yr ? '' : `占联合国 193 个会员国的 ${s.pct}%，约占全球陆地面积的 ${s.land}%。`),
      us: (s, who, yr) => (who !== 'both' ? `只有${who === 'me' ? '我' : '太太'}去过的州：${s.n} 个。`
        : `我和太太都去过 ${s.n} 个州` + (yr ? '' : `（50 个州的 ${s.pct}%）`) + (s.together ? `，其中 ${s.together} 个是两人一起去的` : '') + '。') + (s.extra.length ? `另外还有${s.extra.join('、')}。` : ''),
      cn: (s, who, yr) => who !== 'both' ? `只有${who === 'me' ? '我' : '太太'}去过的省级行政区：${s.n} 个。`
        : `我和太太都去过 ${s.n} 个省级行政区` + (yr ? '' : `（34 个里的 ${s.pct}%）`) + (s.together ? `，其中 ${s.together} 个是两人一起去的` : '') + '。',
    },
    legend: { lit: '去过', foil: '还没去过' },
    replay: '再放一遍', zoomIn: '放大', zoomOut: '缩小', zoomHome: '看全图',
    mapLabel: { world: '世界地图：去过的国家和地区是彩色的，其余是金色。旁边有完整名单。', us: '美国地图：去过的州是彩色的，其余是金色。旁边有完整名单。', cn: '中国地图：去过的省级行政区是彩色的，其余是金色。旁边有完整名单。' },
    listLabel: '去过的地方',
    tag: { home: '老家', tog: '两人一起', each: '各自去过', both: '各自去过', me: '我去过', wife: '太太去过', terr: '美国领地' },
    notYet: '还没去过', notHere: '不在现在选的范围里（换一个「谁去过」或年份能看到）',
    close: '关闭',
    times: n => `${n} 次`,
    trips: n => `${n} 趟旅行`,
    usSummary: (n, dc) => `去过 ${n} 个州` + (dc ? '和华盛顿特区' : ''),
    cnSummary: n => `去过 ${n} 个省级行政区`,
    open: { us: '看美国各州地图 →', cn: '看中国各省地图 →' },
    vlog: '看 vlog', showAll: n => `展开全部 ${n} 趟`,
    empty: '这张图上还没有去过的地方。',
    loading: '地图加载中…', failed: '地图没加载出来，刷新一下试试。',
    ym: (y, m) => m ? `${y}年${m}月` : `${y}年`,
    range: (y1, m1, y2, m2) => y1 === y2 ? `${y1}年${m1}月–${m2}月` : `${y1}年${m1}月–${y2}年${m2}月`,
    sep: '、',
    aboutHtml: `
<h2>这张图怎么算</h2>
<p>整张图先是金色的，去过一个地方，那里就变成彩色。</p>
<ul>
<li><b>去过</b>指真的到过那里。订了没去、还在计划中、只在机场转机的，都不算。</li>
<li><b>「我们」</b>是我和太太。默认显示两个人都去过的地方，不管是一起去的还是各自去的；也可以只看只有我去过的，或只有太太去过的。点开一个地方，每一趟都标着是两人一起、各自去过、我去过，还是太太去过。</li>
<li>可以只看某一年：那一年去过的地方才是彩色的。</li>
<li><b>世界</b>按国家算，百分比的分母是联合国 193 个会员国，面积不含南极洲。波多黎各和美属维尔京群岛算在美国里，中国香港、中国澳门、中国台湾算在中国里，法国只算欧洲本土。</li>
<li><b>美国</b>按州算，分母是 50 个州；华盛顿特区和美国领地单独列出。点一个州，地图上会标出它的首府。</li>
<li><b>中国</b>按 34 个省级行政区算。点一个省，地图上会标出它的省会。</li>
<li>颜色只为区分相邻的地方，没有别的含义。</li>
</ul>
<p>底图：<a href="https://www.naturalearthdata.com/" rel="noopener">Natural Earth</a>、<a href="https://github.com/topojson/world-atlas" rel="noopener">world-atlas</a>；国旗：<a href="https://github.com/lipis/flag-icons" rel="noopener">flag-icons</a>。</p>`,
  },
  en: {
    title: "Where we've been", other: '我们去过的地方',
    about: 'About', share: 'Copy link', copied: 'Copied', lang: '中文', themeLabel: 'Light / dark',
    kicker: 'Travel map',
    tabs: { world: 'World', us: 'USA', cn: 'China' }, tabsLabel: 'Choose a map',
    unit: { world: 'countries & territories', us: '/ 50 states', cn: '/ 34 provinces' },
    who: { both: 'Both of us', me: 'Only me', wife: 'Only my wife' }, whoLabel: 'Whose places to show',
    allTime: 'All time', yearLabel: 'Year', inYear: y => `In ${y}: `,
    source: 'Make your own map',
    sub: {
      world: (s, who, yr) => who !== 'both' ? `Countries only ${who === 'me' ? 'I have' : 'my wife has'} been to: ${s.n}.`
        : `Countries my wife and I have both been to: ${s.n}` + (s.together ? `, ${s.together} of them together` : '') + '.' + (yr ? '' : ` That is ${s.pct}% of the 193 UN member states and about ${s.land}% of the world's land.`),
      us: (s, who, yr) => (who !== 'both' ? `States only ${who === 'me' ? 'I have' : 'my wife has'} been to: ${s.n}.`
        : `States my wife and I have both been to: ${s.n}` + (yr ? '' : ` (${s.pct}% of the 50)`) + (s.together ? `, ${s.together} of them together` : '') + '.') + (s.extra.length ? ` Also ${s.extra.join(', ')}.` : ''),
      cn: (s, who, yr) => who !== 'both' ? `Province-level divisions only ${who === 'me' ? 'I have' : 'my wife has'} been to: ${s.n}.`
        : `Province-level divisions my wife and I have both been to: ${s.n}` + (yr ? '' : ` (${s.pct}% of the 34)`) + (s.together ? `, ${s.together} of them together` : '') + '.',
    },
    legend: { lit: 'Been there', foil: 'Not been to yet' },
    replay: 'Play again', zoomIn: 'Zoom in', zoomOut: 'Zoom out', zoomHome: 'Whole map',
    mapLabel: { world: 'World map: countries and territories we have been to are in colour, the rest is gold. The full list is next to the map.', us: 'Map of the United States: states we have been to are in colour, the rest is gold. The full list is next to the map.', cn: 'Map of China: provinces we have been to are in colour, the rest is gold. The full list is next to the map.' },
    listLabel: 'Places we have been',
    tag: { home: 'Home', tog: 'Together', each: 'Separately', both: 'Separately', me: 'I went', wife: 'My wife went', terr: 'US territory' },
    notYet: 'Not been to yet', notHere: 'Not in the current view (try another "who" or year)',
    close: 'Close',
    times: n => `${n} visits`,
    trips: n => `${n} trips`,
    usSummary: (n, dc) => `${n} states` + (dc ? ' and Washington DC' : ''),
    cnSummary: n => `${n} province-level divisions`,
    open: { us: 'See the map of US states →', cn: 'See the map of Chinese provinces →' },
    vlog: 'Watch the vlog', showAll: n => `Show all ${n} trips`,
    empty: 'No places on this map yet.',
    loading: 'Loading the map…', failed: 'The map did not load. Try refreshing.',
    ym: (y, m) => m ? `${MON[m - 1]} ${y}` : `${y}`,
    range: (y1, m1, y2, m2) => y1 === y2 ? `${MON[m1 - 1]}–${MON[m2 - 1]} ${y1}` : `${MON[m1 - 1]} ${y1}–${MON[m2 - 1]} ${y2}`,
    sep: ', ',
    aboutHtml: `
<h2>How this map counts</h2>
<p>The whole map starts out gold; a place turns to colour once we have been there.</p>
<ul>
<li><b>Been there</b> means we really set foot in it. A booking, a plan or an airport transfer does not count.</li>
<li><b>We</b> is my wife and me. The map starts with the places both of us have been to, together or on separate trips; you can switch to the places only I have been to, or only my wife. Open a place and every visit says whether we went together, separately, I went, or my wife went.</li>
<li>You can look at one year: only the places visited that year are in colour.</li>
<li><b>World</b> counts countries; the percentage is out of the 193 UN member states, and the area leaves out Antarctica. Puerto Rico and the US Virgin Islands count as part of the United States; Hong Kong, Macao and Taiwan as part of China; France is the part in Europe.</li>
<li><b>US</b> counts states out of 50; Washington DC and US territories are listed separately. Select a state and the map marks its capital.</li>
<li><b>China</b> counts its 34 province-level divisions. Select one and the map marks its capital.</li>
<li>The colours only tell neighbouring places apart; they mean nothing else.</li>
</ul>
<p>Base maps: <a href="https://www.naturalearthdata.com/" rel="noopener">Natural Earth</a>, <a href="https://github.com/topojson/world-atlas" rel="noopener">world-atlas</a>. Flags: <a href="https://github.com/lipis/flag-icons" rel="noopener">flag-icons</a>.</p>`,
  },
};
