// All interface text, Chinese and English. Place names come from data/places.json and data/us-states.json.
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const T = {
  zh: {
    title: '我们去过的地方', other: "Where we've been",
    desc: '我们去过的国家、美国各州和中国各省，每个地方是哪年哪月去的。',
    about: '说明', share: '复制链接', copied: '已复制', lang: 'EN', themeLabel: '浅色 / 深色',
    kicker: '旅行地图',
    tabs: { world: '世界', us: '美国', cn: '中国' }, tabsLabel: '选一张地图',
    unit: { world: '个国家和地区', us: '/ 50 个州', cn: '/ 34 个省级行政区' },
    person: { me: '我', wife: '太太' }, whoLabel: '看谁去过的地方',
    allTime: '所有时间', yearLabel: '看哪一年', inYear: y => `${y} 年：`,
    source: '做一张自己的',
    sub: (v, s, yr, short) => { // short: a phone with a short screen (the head must fit in two lines)
      const u = { world: '个国家', us: '个州', cn: '个省级行政区' }[v], noun = u.slice(1);
      const head = {
        all: `${short ? '合起来去过' : '我和太太合起来去过'} ${s.n} ${u}` + (k => k.length ? '：' + k.join('，') : '')([s.both && `两人都去过 ${s.both} 个`, s.me && `只有我 ${s.me} 个`, s.wife && `只有太太 ${s.wife} 个`].filter(Boolean)) + '。', // a kind with nothing in it is left out
        mine: `我去过 ${s.n} ${u}` + (s.shownBoth ? `，其中 ${s.shownBoth} 个太太也去过` : '') + '。', // nothing is said about a count of 0
        hers: `太太去过 ${s.n} ${u}` + (s.shownBoth ? `，其中 ${s.shownBoth} 个我也去过` : '') + '。',
        both: `我和太太都去过 ${s.n} ${u}` + (s.n && s.together === s.n ? '，都是两人一起去的' : s.together ? `，其中 ${s.together} 个是两人一起去的` : '') + '。',
        me: `只有我去过的${noun}：${s.n} 个。`, wife: `只有太太去过的${noun}：${s.n} 个。`,
      }[s.view];
      const tail = yr || !s.n || short ? '' : v === 'world' ? `占联合国 193 个会员国的 ${s.pct}%，约占全球陆地面积的 ${s.land}%。` : v === 'us' ? `占 50 个州的 ${s.pct}%。` : `占 34 个省级行政区的 ${s.pct}%。`;
      return head + tail + (v === 'us' && s.extra.length ? `另外还有${s.extra.join('、')}。` : '');
    },
    summary: (v, b, m, w, dc) => [b ? `两人都去过 ${b} 个${v === 'us' ? '州' : '省级行政区'}` : '', m ? `只有我 ${m} 个` : '', w ? `只有太太 ${w} 个` : ''].filter(Boolean).join('，') + (dc ? '；另有华盛顿特区' : ''),
    capital: (v, kind) => v === 'us' ? '首府' : v === 'cn' ? '省会' : kind === 'terr' ? '首府' : kind === 'seat' ? '政府所在地' : '首都',
    cityState: '城邦',
    legend: { both: '都去过', me: '只有我', wife: '只有太太', foil: '还没去过' },
    eachNote: '两人都去过，不是同一趟', hint: '点一个地方，看去过几次、哪年哪月',
    replay: '再放一遍', zoomIn: '放大', zoomOut: '缩小', zoomHome: '看全图',
    mapLabel: { world: '世界地图：去过的国家和地区是彩色的，其余是金色。旁边有完整名单。', us: '美国地图：去过的州是彩色的，其余是金色。旁边有完整名单。', cn: '中国地图：去过的省级行政区是彩色的，其余是金色。旁边有完整名单。' },
    listLabel: '去过的地方',
    tag: { home: '老家', tog: '两人一起', each: '各自去过', both: '各自去过', me: '我去过', wife: '太太去过', terr: '美国领地' },
    notYet: '还没去过', notHere: '不在现在选的范围里（换一下上面的人或年份能看到）',
    close: '关闭', expand: '展开', collapse: '收起',
    times: n => `${n} 次`,
    trips: n => `${n} 趟旅行`,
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
<li><b>「我们」</b>是我和太太。粉色是两人都去过的地方，蓝色只有我去过，黄色只有太太去过。上面的两个人像可以分别关掉；点图例里的一项，只看那一种。点开一个地方，每一趟都标着是谁去的。</li>
<li>可以只看某一年：那一年去过的地方才是彩色的。</li>
<li><b>世界</b>按国家算，百分比的分母是联合国 193 个会员国，面积不含南极洲。波多黎各和美属维尔京群岛算在美国里，中国香港、中国澳门、中国台湾算在中国里，法国只算欧洲本土。点一个国家，地图上用星号标出它的首都；有的国家不止一个首都，就分别标出。</li>
<li><b>美国</b>按州算，分母是 50 个州；华盛顿特区和美国领地单独列出。点一个州，地图上用星号标出它的首府。</li>
<li><b>中国</b>按 34 个省级行政区算。点一个省，地图上用星号标出它的省会。</li>
</ul>
<p>底图：<a href="https://www.naturalearthdata.com/" rel="noopener">Natural Earth</a>、<a href="https://github.com/topojson/world-atlas" rel="noopener">world-atlas</a>；国旗：<a href="https://github.com/lipis/flag-icons" rel="noopener">flag-icons</a>。</p>`,
  },
  en: {
    title: "Where we've been", other: '我们去过的地方',
    desc: 'A map of the countries, US states and Chinese provinces we have been to, with the month of every visit.',
    about: 'About', share: 'Copy link', copied: 'Copied', lang: '中文', themeLabel: 'Light / dark',
    kicker: 'Travel map',
    tabs: { world: 'World', us: 'USA', cn: 'China' }, tabsLabel: 'Choose a map',
    unit: { world: 'countries & territories', us: '/ 50 states', cn: '/ 34 provinces' },
    person: { me: 'Me', wife: 'My wife' }, whoLabel: 'Whose places to show',
    allTime: 'All time', yearLabel: 'Year', inYear: y => `In ${y}: `,
    source: 'Make your own map',
    sub: (v, s, yr, short) => {
      const u = { world: ['country', 'countries'], us: ['state', 'states'], cn: ['province-level division', 'province-level divisions'] }[v], n = k => k + ' ' + u[k === 1 ? 0 : 1];
      const head = {
        all: `${short ? 'We have been to' : 'Between the two of us, my wife and I have been to'} ${n(s.n)}` + (k => k.length ? ': ' + k.join(', ') : '')([s.both && `both of us ${s.both}`, s.me && `only me ${s.me}`, s.wife && `only my wife ${s.wife}`].filter(Boolean)) + '.', // a kind with nothing in it is left out
        mine: `I have been to ${n(s.n)}` + (s.shownBoth ? `; my wife has been to ${s.shownBoth} of them too` : '') + '.',
        hers: `My wife has been to ${n(s.n)}` + (s.shownBoth ? `; I have been to ${s.shownBoth} of them too` : '') + '.',
        both: `My wife and I have both been to ${n(s.n)}` + (s.n && s.together === s.n ? ', all of them together' : s.together ? `, ${s.together} of them together` : '') + '.',
        me: `Only I have been to: ${n(s.n)}.`, wife: `Only my wife has been to: ${n(s.n)}.`,
      }[s.view];
      const tail = yr || !s.n || short ? '' : v === 'world' ? ` That is ${s.pct}% of the 193 UN member states and about ${s.land}% of the world's land.` : v === 'us' ? ` That is ${s.pct}% of the 50 states.` : ` That is ${s.pct}% of the 34.`;
      return head + tail + (v === 'us' && s.extra.length ? ` Also ${s.extra.join(', ')}.` : '');
    },
    summary: (v, b, m, w, dc) => [b ? `both of us ${b} ${v === 'us' ? 'states' : 'divisions'}` : '', m ? `only me ${m}` : '', w ? `only my wife ${w}` : ''].filter(Boolean).join(', ').replace(/^b/, 'B').replace(/^o/, 'O') + (dc ? '; also Washington DC' : ''),
    capital: (v, kind, n) => kind === 'seat' ? 'Seat of government' : n > 1 ? 'Capitals' : 'Capital',
    cityState: 'city-state',
    legend: { both: 'Both of us', me: 'Only me', wife: 'Only my wife', foil: 'Not been to yet' },
    legendShort: { both: 'Both', me: 'Me only', wife: 'Wife only', foil: 'Not yet' }, // on a phone
    eachNote: 'Both been, on separate trips', hint: 'Tap a place to see when we went',
    replay: 'Play again', zoomIn: 'Zoom in', zoomOut: 'Zoom out', zoomHome: 'Whole map',
    mapLabel: { world: 'World map: countries and territories we have been to are in colour, the rest is gold. The full list is next to the map.', us: 'Map of the United States: states we have been to are in colour, the rest is gold. The full list is next to the map.', cn: 'Map of China: provinces we have been to are in colour, the rest is gold. The full list is next to the map.' },
    listLabel: 'Places we have been',
    tag: { home: 'Home', tog: 'Together', each: 'Separately', both: 'Separately', me: 'I went', wife: 'My wife went', terr: 'US territory' },
    notYet: 'Not been to yet', notHere: 'Not in the current view (change the person or the year above)',
    close: 'Close', expand: 'Expand', collapse: 'Collapse',
    times: n => `${n} visits`,
    trips: n => `${n} trips`,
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
<li><b>We</b> is my wife and me. Pink is where both of us have been, blue only me, yellow only my wife. The two people above can be switched off one at a time; tap an item in the key to see only that kind. Open a place and every visit says who went.</li>
<li>You can look at one year: only the places visited that year are in colour.</li>
<li><b>World</b> counts countries; the percentage is out of the 193 UN member states, and the area leaves out Antarctica. Puerto Rico and the US Virgin Islands count as part of the United States; Hong Kong, Macao and Taiwan as part of China; France is the part in Europe. Select a country and a star marks its capital; a country with more than one gets a star for each.</li>
<li><b>US</b> counts states out of 50; Washington DC and US territories are listed separately. Select a state and a star marks its capital.</li>
<li><b>China</b> counts its 34 province-level divisions. Select one and a star marks its capital.</li>
</ul>
<p>Base maps: <a href="https://www.naturalearthdata.com/" rel="noopener">Natural Earth</a>, <a href="https://github.com/topojson/world-atlas" rel="noopener">world-atlas</a>. Flags: <a href="https://github.com/lipis/flag-icons" rel="noopener">flag-icons</a>.</p>`,
  },
};
