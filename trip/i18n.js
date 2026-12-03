// All interface text, Chinese and English. Place names come from data/places.json and data/us-states.json.
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const T = {
  zh: {
    title: '我们去过的地方', other: "Where we've been",
    about: '说明', share: '复制链接', copied: '已复制', lang: 'EN', themeLabel: '浅色 / 深色',
    kicker: '旅行地图',
    tabs: { world: '世界', us: '美国', cn: '中国' }, tabsLabel: '选一张地图',
    unit: { world: '个国家和地区', us: '/ 50 个州', cn: '/ 34 个省级行政区' }, unitTog: ' · 一起去过',
    sub: {
      world: (s, tog) => tog ? `我和太太一起去过 ${s.n} 个国家（联合国 193 个会员国的 ${s.pct}%，约占全球陆地面积的 ${s.land}%）。算上不是一起去的，一共 ${s.all} 个。`
        : `我和太太至少一人去过 ${s.n} 个国家` + (s.together ? `，其中 ${s.together} 个是两人一起去的` : '') + `。占联合国 193 个会员国的 ${s.pct}%，约占全球陆地面积的 ${s.land}%。`,
      us: (s, tog) => (tog ? `我和太太一起去过 ${s.n} 个州（50 个州的 ${s.pct}%）。算上不是一起去的，一共 ${s.all} 个。`
        : `我和太太至少一人去过 ${s.n} 个州（50 个州的 ${s.pct}%）` + (s.together ? `，其中 ${s.together} 个是两人一起去的` : '') + '。') + (s.extra.length ? `另外去过${s.extra.join('、')}。` : ''),
      cn: (s, tog) => tog ? `我和太太一起去过 ${s.n} 个省级行政区。算上不是一起去的，一共 ${s.all} 个。`
        : `我和太太至少一人去过 ${s.n} 个省级行政区（34 个里的 ${s.pct}%）` + (s.together ? `，其中 ${s.together} 个是两人一起去的` : '') + '。',
    },
    only: '只看两人一起去过的',
    source: '想做一张自己的？代码在 GitHub',
    legend: { lit: '去过', foil: '还没去过' },
    replay: '再放一遍', zoomIn: '放大', zoomOut: '缩小', zoomHome: '看全图',
    mapLabel: { world: '世界地图：去过的国家和地区是彩色的，其余是金色。旁边有完整名单。', us: '美国地图：去过的州是彩色的，其余是金色。旁边有完整名单。', cn: '中国地图：去过的省级行政区是彩色的，其余是金色。旁边有完整名单。' },
    listLabel: '去过的地方',
    tag: { home: '老家', tog: '两人一起', each: '各自去过', both: '各自去过', me: '我去过', wife: '太太去过', terr: '美国领地' },
    notYet: '还没去过', notTogether: '还没有一起去过（关掉名单下面的开关能看到）',
    close: '关闭',
    times: n => `${n} 次`,
    trips: n => `${n} 趟旅行`,
    usSummary: (n, dc) => `去过 ${n} 个州` + (dc ? '和华盛顿特区' : ''),
    cnSummary: n => `去过 ${n} 个省级行政区`,
    open: { us: '看美国各州地图 →', cn: '看中国各省地图 →' },
    vlog: '看 vlog',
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
<li><b>「我们」</b>是我和太太。两个人里任何一人去过的地方都算去过；点开一个地方，每一趟都标着是两人一起去的、各自去过（两人都去过，但不是同一趟）、我去的，还是太太去的。名单下面的开关可以只看两人一起去过的。</li>
<li>数字分开给：至少一人去过的，和两人一起去的。颜色只为区分相邻的地方，没有别的含义。</li>
<li>每个地方都列出去的年份和月份，去过几次就列几次；有 vlog 的那一趟带链接。时间来自我们自己的旅行记录，2022 年以前的记录不全。</li>
<li><b>世界</b>按国家和地区算，百分比的分母是联合国 193 个会员国。波多黎各和美属维尔京群岛算在美国里。面积按地图上的多边形在球面上计算，不含南极洲。</li>
<li><b>美国</b>按州算，分母是 50 个州；华盛顿特区和美国领地单独列出。阿拉斯加、夏威夷和加勒比海的两块领地挪到了小框里，大小不按比例。</li>
<li><b>中国</b>按 34 个省级行政区算。</li>
</ul>
<h2>地图数据</h2>
<p>海岸线和国界来自 <a href="https://www.naturalearthdata.com/" rel="noopener">Natural Earth</a> 1:5000 万（世界图经 <a href="https://github.com/topojson/world-atlas" rel="noopener">world-atlas</a> 整理，州界用 Natural Earth 的一级行政区），均为公有领域数据。世界图用 Natural Earth 投影，美国图和中国图用 Albers 等积圆锥投影。中国图用的是 Natural Earth 的中国视角版本：轮廓按中国的画法，省界来自它的一级行政区数据；它不是经过审图的官方地图。法国只算欧洲本土，海外省不算。地图只用来标记去过哪里。</p>
<p>这一页是纯静态的，不收集任何输入。</p>`,
  },
  en: {
    title: "Where we've been", other: '我们去过的地方',
    about: 'About', share: 'Copy link', copied: 'Copied', lang: '中文', themeLabel: 'Light / dark',
    kicker: 'Travel map',
    tabs: { world: 'World', us: 'USA', cn: 'China' }, tabsLabel: 'Choose a map',
    unit: { world: 'countries & territories', us: '/ 50 states', cn: '/ 34 provinces' }, unitTog: ' · together',
    sub: {
      world: (s, tog) => tog ? `Countries my wife and I have been to together: ${s.n} (${s.pct}% of the 193 UN member states, about ${s.land}% of the world's land). Counting the ones not together: ${s.all}.`
        : `Countries my wife or I have been to: ${s.n}` + (s.together ? `, ${s.together} of them together` : '') + `. That is ${s.pct}% of the 193 UN member states and about ${s.land}% of the world's land.`,
      us: (s, tog) => (tog ? `States my wife and I have been to together: ${s.n} (${s.pct}% of the 50). Counting the ones not together: ${s.all}.`
        : `States my wife or I have been to: ${s.n} (${s.pct}% of the 50)` + (s.together ? `, ${s.together} of them together` : '') + '.') + (s.extra.length ? ` Also ${s.extra.join(', ')}.` : ''),
      cn: (s, tog) => tog ? `Province-level divisions my wife and I have been to together: ${s.n}. Counting the ones not together: ${s.all}.`
        : `Province-level divisions my wife or I have been to: ${s.n} (${s.pct}% of the 34)` + (s.together ? `, ${s.together} of them together` : '') + '.',
    },
    only: 'Only places we have been to together',
    source: 'Make your own: the code is on GitHub',
    legend: { lit: 'Been there', foil: 'Not been to yet' },
    replay: 'Play again', zoomIn: 'Zoom in', zoomOut: 'Zoom out', zoomHome: 'Whole map',
    mapLabel: { world: 'World map: countries and territories we have been to are in colour, the rest is gold. The full list is next to the map.', us: 'Map of the United States: states we have been to are in colour, the rest is gold. The full list is next to the map.', cn: 'Map of China: provinces we have been to are in colour, the rest is gold. The full list is next to the map.' },
    listLabel: 'Places we have been',
    tag: { home: 'Home', tog: 'Together', each: 'Separately', both: 'Separately', me: 'I went', wife: 'My wife went', terr: 'US territory' },
    notYet: 'Not been to yet', notTogether: 'Not together yet (switch off the option under the list to see it)',
    close: 'Close',
    times: n => `${n} visits`,
    trips: n => `${n} trips`,
    usSummary: (n, dc) => `${n} states` + (dc ? ' and Washington DC' : ''),
    cnSummary: n => `${n} province-level divisions`,
    open: { us: 'See the map of US states →', cn: 'See the map of Chinese provinces →' },
    vlog: 'Watch the vlog',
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
<li><b>We</b> is my wife and me. A place counts if either of us has been there; open it and every visit says whether we went together, separately (both of us have been, on different trips), I went, or my wife went. The switch under the list keeps only the places we have been to together.</li>
<li>The numbers are given separately: at least one of us, and the two of us together. The colours only tell neighbouring places apart; they mean nothing else.</li>
<li>Every place lists the year and month of each visit, with a link when that trip has a vlog. Dates come from our own travel records, which are incomplete before 2022.</li>
<li><b>World</b> counts countries and territories; the percentage is out of the 193 UN member states. Puerto Rico and the US Virgin Islands count as part of the United States. Area is measured on the sphere from the map's polygons, without Antarctica.</li>
<li><b>US</b> counts states out of 50; Washington DC and US territories are listed separately. Alaska, Hawaii and the two Caribbean territories sit in inset boxes and are not to scale.</li>
<li><b>China</b> counts its 34 province-level divisions.</li>
</ul>
<h2>Map data</h2>
<p>Coastlines and borders are from <a href="https://www.naturalearthdata.com/" rel="noopener">Natural Earth</a> at 1:50m (the world map through <a href="https://github.com/topojson/world-atlas" rel="noopener">world-atlas</a>, the states from Natural Earth admin-1), all public domain. The world map uses the Natural Earth projection, the US and China maps an Albers equal-area conic. The China map uses the edition of Natural Earth drawn from China's point of view: the outline is the way China draws it, and the lines between provinces come from its admin-1 data; it is not an officially reviewed map. France means the part in Europe; its overseas departments are not counted. The maps only mark where we have been.</p>
<p>This page is static and collects no input.</p>`,
  },
};
