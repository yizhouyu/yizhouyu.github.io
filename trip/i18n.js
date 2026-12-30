// All interface text, Chinese and English. Place names come from data/places.json and data/us-states.json.
// The words for the three colours that say who has been (--w-both, --w-me and --w-wife in style.css): change them with the colours.
const HUE = { zh: { both: '绿色', me: '蓝色', wife: '橙色' }, en: { both: 'Green', me: 'blue', wife: 'orange' } };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const T = {
  zh: {
    title: '我们去过的地方', other: "Where we've been",
    desc: '我们去过的国家、美国各州和中国各省，每个地方是哪年哪月去的。',
    // "Make your own map": a visitor's own map. A and B are the two names (A alone for one person); `def` = no names given.
    mine: {
      kickerMake: '做一张自己的', kickerView: '别人分享的地图',
      me: '我', other: 'Ta',
      // a shared map is read by somebody else: no "我" there. One name typed: the other is Ta; no names at all: 甲 and 乙
      viewOther: 'Ta', viewA: '甲', viewB: '乙',
      // before the first question is answered: the map has nobody's name yet
      untitled: '做一张自己的地图',
      // the title. o: { A, B (the names as they show), a, b (typed?), duo, view (a shared map) }
      title: o => !o.duo ? (o.a ? `${o.A}去过的地方` : o.view ? 'Ta去过的地方' : '我去过的地方')
        : o.a || o.b ? `${o.A}和${o.B}去过的地方` : o.view ? '两个人去过的地方' : '我们去过的地方',
      // ONE set of words for who has been, the same in the card, the list, the key, the note after a choice and the picture:
      // the two names (我 / Ta, or what was typed), 都去过, 去过 (one person), 还没去过
      word: { both: '都去过', solo: '去过', none: '还没去过' },
      sub: (v, s, duo) => {
        const head = (duo ? '合起来去过 ' : '去过 ') + s.n + ' ' + { world: '个国家和地区', us: '个州', cn: '个省级行政区' }[v] + '，';
        return head + (v === 'world' ? `占联合国 193 个会员国的 ${s.pct}%，${s.land === '<1' ? '不到全球陆地面积的 1%' : `约占全球陆地面积的 ${s.land}%`}。` : v === 'us' ? `占 50 个州的 ${s.pct}%。` + (s.extra.length ? `另外还有${s.extra.join('、')}。` : '') : `占 34 个省级行政区的 ${s.pct}%。`);
      },
      start: duo => duo ? '点地图上的地方，标上谁去过。' : '点地图上去过的地方，标上。',
      // the first question (in the panel, and in the card over the map until it is answered); the same two words are the switch after it
      ask: '就你一个，还是两个人？', solo1: '就我一个', duo2: '我们两个',
      // the card over the map: its question, then the choices (the words above)
      who: '谁去过？', cant: '这个地方不能单独标。', popLabel: n => n + '：谁去过',
      viewHint: '点一个地方，看谁去过',
      peopleLabel: '几个人', nameA: '你的名字（可不填）', nameB: 'Ta 的名字（可不填）',
      find: '找一个地方', findLabel: '在名单里找一个地方', noMatch: '没有找到这个地方。',
      copy: '复制链接', copied: '已复制', image: '存图', post: '发到 X', make: '做一张自己的', remix: '复制一份来改',
      // the share buttons before anything is marked (they are switched off until then)
      empty: '先在地图上标一个地方，再分享。',
      remixed: '已换成刚才那张图。', claimedAside: '这台设备上原来的图已放到一边。', restore: '恢复我原来的', clear: '清空重来', clearSure: '再点一次就清空',
      back: '原来的地图', dev: '会写代码？在 GitHub 上复制这个模板', template: 'GitHub 模板',
      privacy: '不上传，链接就是整张图。',
      // short links (only when site.js has shortLinks): one button, 获取链接, in place of 复制链接; it gives the short link
      privacyShort: '获取链接会把这张图、你填的名字和一张预览图存到本站。不要账号，不记 IP，随时可以删。',
      canEdit: '✓ 这个浏览器可以修改这条链接。', saveEdit: '存好你的私人编辑链接，换手机也能改、能删：', editCopy: '复制编辑链接', editSend: '发给自己',
      inApp: '你是在 App 里打开的：只有这个 App 能修改这条链接。',
      mailSubject: '我的旅行地图：私人编辑链接',
      mailBody: (edit, link) => `打开这条链接，就能修改或删除我的旅行地图（别发给别人）：\n${edit}\n\n分享用的链接：\n${link}`,
      claimed: '这个浏览器现在可以修改这条链接了。', keyBad: '这条编辑链接对这张图无效。', keyFail: '没能验证你的编辑链接。', keyRetry: '重试',
      nameHint: '名字会出现在链接预览里，可以不填。', madeThis: '这是你做的？打开你的私人编辑链接，就能改这一张。',
      shortGet: '获取链接', shortCopy: '复制链接', shortMaking: '正在生成…', shortLine: '之后的修改会自动更新它',
      shortSaving: '正在保存…', shortRetry: '没保存上，重试', shortDelete: '删除', shortDeleteSure: '再点一次就删除',
      shortDeleted: '短链接已删除。', shortGone: '这个短链接已经不在了。', editOwn: '编辑这张图',
      shortBad: '没能生成短链接：名字不能像网址，也不能有特殊字符。已复制完整链接。', shortFallback: '没能生成短链接，已复制完整链接。', fullLink: '改为复制完整链接（不上传）', shortDeleteFail: '没能删除链接，过一会儿再试。',
      // "发到 X": one short line, a blank line and "你也做一张：" before the address of the maker (the picture shows the map);
      // on a computer, the box on the page before X opens: the picture copied (or downloaded) and how to put it in the post
      xLine: duo => (duo ? '我做了一张地图，标出我们俩去过的地方。' : '我做了一张地图，标出我去过的地方。') + '\n\n你也做一张：',
      xCopied: key => `图片已复制，到 X 里按 ${key} 粘贴进帖子`, xSaved: '图片已下载，到 X 里添加图片', xTitle: '发到 X', xOpen: '打开 X', xShare: '分享图片', xReady: '图片已准备好',
      file: '旅行地图.png',
      coverTitle: '做一张你们俩的\n旅行地图',
      aboutHtml: (A, B, duo, short) => `
<h2>这张图怎么用</h2>
<ul>
<li>点地图上的一个地方，再选${duo ? `谁去过（${A}、${B}或「都去过」）` : '「去过」'}；点外面就关掉，什么都不标。再选一次同一项，或者点「还没去过」，就取消。小地方点不准，用名单找。</li>
<li>${duo ? `${HUE.zh.both}是两人都去过，${HUE.zh.me}只有${A}，${HUE.zh.wife}只有${B}。` : `去过的地方是${HUE.zh.me}的。`}标了一个州或省，世界图上的美国或中国也会一起标上。</li>
<li><b>世界</b>按国家算，百分比的分母是联合国 193 个会员国。中国香港、中国澳门、中国台湾算在中国里；波多黎各和美属维尔京群岛算在美国里。<b>美国</b>按 50 个州算，<b>中国</b>按 34 个省级行政区算。</li>
<li>${short ? '这张图存在你的浏览器里，不用登录。按「获取链接」会把它存到本站服务器上（这张图、你填的名字和一张预览图；不要账号，不记 IP），得到一个短链接：拿到链接的人都能看到这张图。只有这个浏览器，或者拿着你的私人编辑链接的人，能改它、删它，所以编辑链接别发给别人。「存图」什么都不上传。' : '这张图只存在网址和你的浏览器里：什么都不上传，不用登录。分享出去的链接里就是整张图，拿到链接的人都能看到。'}</li>
</ul>
<p>底图：<a href="https://www.naturalearthdata.com/" rel="noopener">Natural Earth</a>、<a href="https://github.com/topojson/world-atlas" rel="noopener">world-atlas</a>；国旗：<a href="https://github.com/lipis/flag-icons" rel="noopener">flag-icons</a>。</p>
<p><a href="https://github.com/yizhouyu/scratch-map" target="_blank" rel="noopener">会写代码？在 GitHub 上复制这个模板 ↗</a></p>`,
    },
    about: '说明', share: '复制链接', copied: '已复制', lang: 'EN', themeLabel: '浅色 / 深色', moreMaps: '更多地图',
    feedback: '反馈', fbLine: '哪里不对或缺了什么？', fbWhere: { own: '我们去过的地方', make: '自己做地图', view: '别人做的地图' }, fbMap: { world: '世界', us: '美国', cn: '中国' },
    kicker: '旅行地图',
    tabs: { world: '世界', us: '美国', cn: '中国' }, tabsLabel: '选一张地图',
    unit: { world: '个国家和地区', us: '/ 50 个州', cn: '/ 34 个省级行政区' },
    person: { me: '我', wife: '太太' }, whoLabel: '看谁去过的地方', lastOn: '至少留一个人',
    allTime: '所有时间', yearLabel: '看哪一年', inYear: y => `${y} 年：`,
    source: '做一张自己的', sourceGoOn: '接着做你的图',
    sub: (v, s, yr, short) => { // short: a phone with a short screen (the head must fit in two lines)
      const u = { world: '个国家', us: '个州', cn: '个省级行政区' }[v], noun = u.slice(1);
      const head = {
        all: `${short ? '合起来去过' : '我和太太合起来去过'} ${s.n} ${u}` + (k => k.length ? '：' + k.join('，') : '')([s.both && `两人都去过 ${s.both} 个`, s.me && `只有我 ${s.me} 个`, s.wife && `只有太太 ${s.wife} 个`].filter(Boolean)) + '。', // a kind with nothing in it is left out
        mine: `我去过 ${s.n} ${u}` + (s.shownBoth ? `，其中 ${s.shownBoth} 个太太也去过` : '') + '。', // nothing is said about a count of 0
        hers: `太太去过 ${s.n} ${u}` + (s.shownBoth ? `，其中 ${s.shownBoth} 个我也去过` : '') + '。',
        both: `我和太太都去过 ${s.n} ${u}` + (s.n && s.together === s.n ? '，都是两人一起去的' : s.together ? `，其中 ${s.together} 个是两人一起去的` : '') + '。',
        me: `只有我去过的${noun}：${s.n} 个。`, wife: `只有太太去过的${noun}：${s.n} 个。`,
      }[s.view];
      const tail = yr || !s.n || short ? '' : v === 'world' ? `占联合国 193 个会员国的 ${s.pct}%，${s.land === '<1' ? '不到全球陆地面积的 1%' : `约占全球陆地面积的 ${s.land}%`}。` : v === 'us' ? `占 50 个州的 ${s.pct}%。` : `占 34 个省级行政区的 ${s.pct}%。`;
      return head + tail + (v === 'us' && s.extra.length ? `另外还有${s.extra.join('、')}。` : '');
    },
    summary: (v, b, m, w, dc) => [b ? `两人都去过 ${b} 个${v === 'us' ? '州' : '省级行政区'}` : '', m ? `只有我 ${m} 个` : '', w ? `只有太太 ${w} 个` : ''].filter(Boolean).join('，') + (dc ? '；另有华盛顿特区' : ''),
    shareX: '发到 X', madeBy: '做的人', aboutStats: '<p>这个页面会匿名统计访问次数和点了哪些功能，不记录个人信息。</p>',
    // the sentence that "Post on X" puts in the compose box: the numbers of the map as it is now
    xText: (v, s, yr) => {
      const u = { world: '个国家', us: '个州', cn: '个省级行政区' }[v], n = s.n;
      const body = { all: `我们合起来去过 ${n} ${u}` + (s.both ? `，两人都去过 ${s.both} 个` : '') + '。', mine: `我去过 ${n} ${u}。`, hers: `太太去过 ${n} ${u}。`, both: `我们俩都去过 ${n} ${u}。`, me: `只有我去过 ${n} ${u}。`, wife: `只有太太去过 ${n} ${u}。` }[s.view];
      return (yr ? `${yr} 年：` : '') + body;
    },
    capital: (v, kind) => v === 'us' ? '首府' : v === 'cn' ? '省会' : kind === 'terr' ? '首府' : kind === 'seat' ? '政府所在地' : '首都',
    cityState: '城邦',
    legend: { both: '都去过', me: '只有我', wife: '只有太太', foil: '还没去过' },
    eachNote: '两人都去过，不是同一趟', eachToo: '两人都去过', hint: '点一个地方，看去过几次、哪年哪月',
    // the search box over the map: it finds the places of the map that is showing (countries, states or provinces)
    search: { ph: { world: '搜国家或地区', us: '搜州', cn: '搜省级行政区' }, open: '搜索', clear: '清除', none: '没有找到这个地方。', outside: '当前筛选之外' },
    makeCta: '做一张自己的', makeGoOn: n => '接着做你的图' + (n ? ' · ' + n : ''), makeGoOnShort: n => '你的图' + (n ? ' · ' + n : ''), // a map started in this browser (n places marked); short: a phone, beside the tabs
    replay: '再放一遍', zoomIn: '放大', zoomOut: '缩小', zoomHome: '看全图',
    mapLabel: { world: '世界地图：去过的国家和地区是彩色的，其余是金色。旁边有完整名单。', us: '美国地图：去过的州是彩色的，其余是金色。旁边有完整名单。', cn: '中国地图：去过的省级行政区是彩色的，其余是金色。旁边有完整名单。' },
    listLabel: '去过的地方',
    tag: { home: '老家', tog: '两人一起', each: '各自去过', both: '各自去过', me: '我去过', wife: '太太去过', terr: '美国领地' },
    notYet: '还没去过', notHere: '不在现在选的范围里（换一下上面的人或年份能看到）',
    close: '关闭', expand: '展开', collapse: '收起',
    times: n => `${n} 次`,
    trips: n => `${n} 趟旅行`,
    open: { us: '看美国各州地图 →', cn: '看中国各省地图 →' },
    vlog: '看 vlog', vlogs: '看 vlog：', vlogN: n => `第 ${n} 集`, vlogMore: n => `还有 ${n} 集`, showAll: n => `展开全部 ${n} 趟`,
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
<li><b>「我们」</b>是我和太太。${HUE.zh.both}是两人都去过的地方，${HUE.zh.me}只有我去过，${HUE.zh.wife}只有太太去过。上面的两个人像可以分别关掉；点图例里的一项，只看那一种。点开一个地方，每一趟都标着是谁去的。</li>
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
    mine: {
      kickerMake: 'Make your own', kickerView: 'A shared map',
      me: 'Me', other: 'My +1',
      // a shared map is read by somebody else: no "me" or "my" there. One name typed: the other is "their +1"; no names: Person A and B
      viewOther: 'Their +1', viewA: 'Person A', viewB: 'Person B',
      untitled: 'Make your own map',
      // (\u00A0: "+1" never starts a line of its own)
      title: o => !o.duo ? (o.a ? `Where ${o.A} has been` : o.view ? "Where they've been" : "Where I've been")
        : o.a && o.b ? `Where ${o.A} & ${o.B} have been` : o.a ? `Where ${o.A} & ${o.view ? 'their' : 'my'}\u00A0+1 have been` : o.b ? (o.view ? `Where ${o.B} & their\u00A0+1 have been` : `Where ${o.B} & I have been`) : o.view ? 'Where two people have been' : "Where we've been",
      // ONE set of words for who has been (see zh): the two names (Me / My +1, or what was typed), Both, Been (one person), Not yet
      word: { both: 'Both', solo: 'Been', none: 'Not yet' },
      sub: (v, s, duo) => {
        const u = { world: ['country or territory', 'countries and territories'], us: ['state', 'states'], cn: ['province-level division', 'province-level divisions'] }[v];
        const head = (duo ? 'Together, ' : '') + s.n + ' ' + u[s.n === 1 ? 0 : 1] + ': ';
        return head + (v === 'world' ? `${s.pct}% of the 193 UN member states and ${s.land === '<1' ? 'under 1%' : `about ${s.land}%`} of the world's land.` : v === 'us' ? `${s.pct}% of the 50.` + (s.extra.length ? ` Also ${s.extra.join(', ')}.` : '') : `${s.pct}% of the 34.`);
      },
      start: duo => duo ? "Tap a place on the map to mark who's been." : 'Tap a place on the map to mark it.',
      ask: 'Is it just you, or two of you?', solo1: 'Just me', duo2: 'Two of us',
      who: 'Who has been?', cant: "This one can't be marked on its own.", popLabel: n => n + ': who has been',
      viewHint: 'Tap a place to see who has been',
      peopleLabel: 'How many people', nameA: 'Your name (optional)', nameB: 'Their name (optional)',
      find: 'Find a place', findLabel: 'Find a place in the list', noMatch: 'No place by that name.',
      copy: 'Copy link', copied: 'Copied', image: 'Save image', post: 'Post to X', make: 'Make your own', remix: 'Copy & edit',
      empty: 'Mark a place on the map first, then share it.',
      remixed: 'This is now your map to edit.', claimedAside: 'The map you had here was put aside.', restore: 'Bring back mine', clear: 'Start over', clearSure: 'Tap again to clear',
      back: 'Original map', dev: 'Write code? Copy this template on GitHub', template: 'Template on GitHub',
      privacy: 'Nothing is uploaded: the link is the whole map.',
      // short links (only when site.js has shortLinks): one button, "Get your link", in place of "Copy link"; it gives the short link
      privacyShort: 'Get your link saves this map, the names you typed and a preview picture on this site. No account, no IP kept. Delete any time.',
      canEdit: '✓ This browser can edit this link.', saveEdit: 'Save your private edit link so you can edit or delete it from any device:', editCopy: 'Copy edit link', editSend: 'Send to myself',
      inApp: "You're in an app's browser: only this app can edit this link.",
      mailSubject: 'My travel map: private edit link',
      mailBody: (edit, link) => `Open this to change or delete my travel map (keep it private):\n${edit}\n\nThe link to share:\n${link}`,
      claimed: 'This browser can now edit this link.', keyBad: "This edit link doesn't work for this map.", keyFail: "Couldn't check your edit link.", keyRetry: 'Retry',
      nameHint: 'Names appear in the preview. You can leave them blank.', madeThis: 'Made this? Open your private edit link to change this one.',
      shortGet: 'Get your link', shortCopy: 'Copy link', shortMaking: 'Making…', shortLine: 'Updates as you edit',
      shortSaving: 'Saving…', shortRetry: 'Not saved. Retry', shortDelete: 'Delete', shortDeleteSure: 'Tap again to delete',
      shortDeleted: 'The short link was deleted.', shortGone: 'That short link no longer exists.', editOwn: 'Edit this map',
      shortBad: "No short link: a name can't look like a web address or have unusual characters. The full link was copied.", shortFallback: "Couldn't make a short link, so the full link was copied.", fullLink: 'Copy the full link instead (uploads nothing)', shortDeleteFail: "Couldn't delete the link. Try again later.",
      xLine: duo => (duo ? 'I made a map of the places the two of us have been.' : "I made a map of the places I've been.") + '\n\nMake yours:',
      xCopied: key => `Picture copied — in X, press ${key} to paste it into your post`, xSaved: 'Picture downloaded — attach it in X', xTitle: 'Post to X', xOpen: 'Open X', xShare: 'Share picture', xReady: 'Picture ready',
      file: 'travel-map.png',
      coverTitle: 'Make a map for the two of you',
      aboutHtml: (A, B, duo, short) => `
<h2>How it works</h2>
<ul>
<li>Tap a place on the map, then choose ${duo ? `who has been (${A}, ${B} or Both)` : '“Been”'}; tap outside to close it without marking anything. Choose the same again, or “Not yet”, to undo. Small places are easier to find in the list.</li>
<li>${duo ? `${HUE.en.both} is where both have been, ${HUE.en.me} only ${A}, ${HUE.en.wife} only ${B}.` : `The places you have been are ${HUE.en.me}.`} Marking a state or a province marks the United States or China on the world map too.</li>
<li><b>World</b> counts countries; the percentage is out of the 193 UN member states. Hong Kong, Macao and Taiwan count as part of China; Puerto Rico and the US Virgin Islands as part of the United States. <b>US</b> counts the 50 states, <b>China</b> its 34 province-level divisions.</li>
<li>${short ? 'This map is kept in your browser; there is no sign-in. “Get your link” stores it on this site’s server (the map, the names you typed and a preview picture; no account, no IP) and gives you a short link: anyone with it can see the map. Only this browser, or anyone with your private edit link, can change or delete it, so keep the edit link to yourself. “Save image” uploads nothing.' : 'This map lives only in its link and in your browser: nothing is uploaded and there is no sign-in. The link you share holds the whole map, so anyone with it can see it.'}</li>
</ul>
<p>Base maps: <a href="https://www.naturalearthdata.com/" rel="noopener">Natural Earth</a>, <a href="https://github.com/topojson/world-atlas" rel="noopener">world-atlas</a>. Flags: <a href="https://github.com/lipis/flag-icons" rel="noopener">flag-icons</a>.</p>
<p><a href="https://github.com/yizhouyu/scratch-map" target="_blank" rel="noopener">Write code? Copy this template on GitHub ↗</a></p>`,
    },
    about: 'About', share: 'Copy link', copied: 'Copied', lang: '中文', themeLabel: 'Light / dark', moreMaps: 'More maps',
    feedback: 'Feedback', fbLine: 'Something wrong or missing?', fbWhere: { own: "Where we've been", make: 'Making a map', view: 'A shared map' }, fbMap: { world: 'World', us: 'US', cn: 'China' },
    kicker: 'Travel map',
    tabs: { world: 'World', us: 'USA', cn: 'China' }, tabsLabel: 'Choose a map',
    unit: { world: 'countries & territories', us: '/ 50 states', cn: '/ 34 provinces' },
    unit1: { world: 'country or territory' }, // the big count of exactly one (the others read "1 / 50 states", which is right)
    person: { me: 'Me', wife: 'My wife' }, whoLabel: 'Whose places to show', lastOn: 'At least one of us stays on',
    allTime: 'All time', yearLabel: 'Year', inYear: y => `In ${y}: `,
    source: 'Make your own map', sourceGoOn: 'Continue your map',
    sub: (v, s, yr, short) => {
      const u = { world: ['country', 'countries'], us: ['state', 'states'], cn: ['province-level division', 'province-level divisions'] }[v], n = k => k + ' ' + u[k === 1 ? 0 : 1];
      const head = {
        all: `${short ? 'We have been to' : 'Between the two of us, my wife and I have been to'} ${n(s.n)}` + (k => k.length ? ': ' + k.join(', ') : '')([s.both && `both of us ${s.both}`, s.me && `only me ${s.me}`, s.wife && `only my wife ${s.wife}`].filter(Boolean)) + '.', // a kind with nothing in it is left out
        mine: `I have been to ${n(s.n)}` + (s.shownBoth ? `; my wife has been to ${s.shownBoth} of them too` : '') + '.',
        hers: `My wife has been to ${n(s.n)}` + (s.shownBoth ? `; I have been to ${s.shownBoth} of them too` : '') + '.',
        both: `My wife and I have both been to ${n(s.n)}` + (s.n && s.together === s.n ? ', all of them together' : s.together ? `, ${s.together} of them together` : '') + '.',
        me: `Only I have been to: ${n(s.n)}.`, wife: `Only my wife has been to: ${n(s.n)}.`,
      }[s.view];
      const tail = yr || !s.n || short ? '' : v === 'world' ? ` That is ${s.pct}% of the 193 UN member states and ${s.land === '<1' ? 'under 1%' : `about ${s.land}%`} of the world's land.` : v === 'us' ? ` That is ${s.pct}% of the 50 states.` : ` That is ${s.pct}% of the 34.`;
      return head + tail + (v === 'us' && s.extra.length ? ` Also ${s.extra.join(', ')}.` : '');
    },
    summary: (v, b, m, w, dc) => [b ? `both of us ${b} ${v === 'us' ? (b === 1 ? 'state' : 'states') : (b === 1 ? 'division' : 'divisions')}` : '', m ? `only me ${m}` : '', w ? `only my wife ${w}` : ''].filter(Boolean).join(', ').replace(/^b/, 'B').replace(/^o/, 'O') + (dc ? '; also Washington DC' : ''),
    shareX: 'Post on X', madeBy: 'Made by', aboutStats: '<p>This page counts visits and which features are used, anonymously. It does not record any personal information.</p>',
    xText: (v, s, yr) => {
      const u = { world: ['country', 'countries'], us: ['state', 'states'], cn: ['province-level division', 'province-level divisions'] }[v], n = k => k + ' ' + u[k === 1 ? 0 : 1];
      const body = { all: `Between us we have been to ${n(s.n)}` + (s.both ? `; both of us have been to ${s.both}` : '') + '.', mine: `I have been to ${n(s.n)}.`, hers: `My wife has been to ${n(s.n)}.`, both: `Both of us have been to ${n(s.n)}.`, me: `Only I have been to ${n(s.n)}.`, wife: `Only my wife has been to ${n(s.n)}.` }[s.view];
      return (yr ? `In ${yr}: ` : '') + body;
    },
    capital: (v, kind, n) => kind === 'seat' ? 'Seat of government' : n > 1 ? 'Capitals' : 'Capital',
    cityState: 'city-state',
    legend: { both: 'Both of us', me: 'Only me', wife: 'Only my wife', foil: 'Not been to yet' },
    legendShort: { both: 'Both', me: 'Me only', wife: 'Wife only', foil: 'Not yet' }, // on a phone
    eachNote: 'Both been, on separate trips', eachToo: 'both of us have been', hint: 'Tap a place to see when we went',
    search: { ph: { world: 'Search countries and territories', us: 'Search states', cn: 'Search provinces' }, open: 'Search', clear: 'Clear', none: 'No place by that name.', outside: 'Outside the current filter' },
    makeCta: 'Make your own', makeGoOn: n => 'Continue your map' + (n ? ' · ' + n : ''), makeGoOnShort: n => 'Your map' + (n ? ' · ' + n : ''),
    replay: 'Play again', zoomIn: 'Zoom in', zoomOut: 'Zoom out', zoomHome: 'Whole map',
    mapLabel: { world: 'World map: countries and territories we have been to are in colour, the rest is gold. The full list is next to the map.', us: 'Map of the United States: states we have been to are in colour, the rest is gold. The full list is next to the map.', cn: 'Map of China: provinces we have been to are in colour, the rest is gold. The full list is next to the map.' },
    listLabel: 'Places we have been',
    tag: { home: 'Home', tog: 'Together', each: 'Separately', both: 'Separately', me: 'I went', wife: 'My wife went', terr: 'US territory' },
    notYet: 'Not been to yet', notHere: 'Not in the current view (change the person or the year above)',
    close: 'Close', expand: 'Expand', collapse: 'Collapse',
    times: n => `${n} visits`,
    trips: n => `${n} trips`,
    open: { us: 'See the map of US states →', cn: 'See the map of Chinese provinces →' },
    vlog: 'Watch the vlog', vlogs: 'Watch the vlogs: ', vlogN: n => `Part ${n}`, vlogMore: n => `${n} more`, showAll: n => `Show all ${n} trips`,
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
<li><b>We</b> is my wife and me. ${HUE.en.both} is where both of us have been, ${HUE.en.me} only me, ${HUE.en.wife} only my wife. The two people above can be switched off one at a time; tap an item in the key to see only that kind. Open a place and every visit says who went.</li>
<li>You can look at one year: only the places visited that year are in colour.</li>
<li><b>World</b> counts countries; the percentage is out of the 193 UN member states, and the area leaves out Antarctica. Puerto Rico and the US Virgin Islands count as part of the United States; Hong Kong, Macao and Taiwan as part of China; France is the part in Europe. Select a country and a star marks its capital; a country with more than one gets a star for each.</li>
<li><b>US</b> counts states out of 50; Washington DC and US territories are listed separately. Select a state and a star marks its capital.</li>
<li><b>China</b> counts its 34 province-level divisions. Select one and a star marks its capital.</li>
</ul>
<p>Base maps: <a href="https://www.naturalearthdata.com/" rel="noopener">Natural Earth</a>, <a href="https://github.com/topojson/world-atlas" rel="noopener">world-atlas</a>. Flags: <a href="https://github.com/lipis/flag-icons" rel="noopener">flag-icons</a>.</p>`,
  },
};
