const lc = x => /^eVisa/.test(x) ? x : x.charAt(0).toLowerCase() + x.slice(1);
export const T = {
  zh: {
    title: '护照和绿卡能去哪儿',
    home: '← yizhouyu.dev', about: '说明', theme: '浅色 / 深色', lang: 'EN',
    h: '这本护照，能去哪儿？',
    ids: { cn: '中国护照', gc: '中国护照 + 美国绿卡', us: '美国护照', sg: '新加坡护照' },
    idShort: { cn: '中国护照', gc: '中国护照+绿卡', us: '美国护照', sg: '新加坡护照' },
    yrs: '绿卡拿了多久', y0: '不满 3 年', y3: '满 3 年',
    cmp: '和谁比', cmpNone: '不比较', cmpFrom: f => `比 ${f} 多出什么`,
    presets: { 'cn>gc': '加了绿卡多出哪些', 'gc>us': '换成美国护照差多少', 'us>sg': '新加坡护照和美国护照比' },
    cat: { free: '免签', voa: '落地签', eta: '电子签或电子许可', visa: '要提前办签证', no: '去不了或不明', home: '本国或居住地' },
    catShort: { free: '免签', voa: '落地签', eta: '电子签', visa: '要签证', no: '去不了', home: '本国' },
    maybe: '可能可以，未核实', later: '绿卡满 3 年以后才有',
    better: x => `「${x}」更方便`,
    qEasy: '不用提前跑使领馆', qWalk: '拿着证件直接走',
    tagUnsure: '未核实', tagSecondary: '二手来源', tagCond: '有条件', tagLater: '满 3 年才免签', tagDiff: '与旧数据不同', tagNote: '有说明',
    concl: (c, stay, o) => o.uvBase ? `按保守算：${c}。维基百科写的是${o.maybe}，旧数据集写的是要签证，没有核实。`
      : o.maybe ? `按中国护照本身的规定：${c}。有说法称凭绿卡可以${o.maybe}，但没有核实，这里不算。`
      : o.later ? `现在：${c}。绿卡满 3 年以后才免签。`
      : o.gc ? `凭绿卡：${c}${stay ? '，可停留 ' + stay : ''}。带绿卡原件。${o.secondary ? '这一条只有二手来源。' : ''}`
      : `${c}${stay ? '，可停留 ' + stay : ''}${o.lim ? '（' + o.lim + '）' : ''}。`,
    gk: { none: '凭美国绿卡：查过，没有优待', free: '凭美国绿卡：不再加什么', unchecked: '凭美国绿卡：没有单独核实' },
    gkFreeLong: '中国护照本来就免签，绿卡在这里不再多给什么。',
    gkUncheckedLong: '没有单独核实。维基百科中国护照这一行没有提到美国居留，所以这里按护照本身的规定算。如果你知道这里对绿卡有优待，以该国使领馆的说法为准。',
    tagLim: '限期', more: '更多比较', found: '搜索结果（不受地区和筛选限制）', same: '没有差别',
    partOf: (a, n) => `${a}属于${n}`, outside: r => `在「${r}」`,
    noneQ: q => `没找到「${q}」。试试国家或地区的名字，或者直接在地图上点。`,
    cov: { region: '地区', n: '地方数', official: '绿卡有优待：官方或领馆答复', secondary: '有优待：只有二手来源', unsure: '说法不一，未核实', none: '查过，没有优待', free: '护照本来就免签', unchecked: '没有单独核实', diff: '护照底表与旧数据集不同', total: '合计' },
    sumOne: (n) => `不用提前跑使领馆的有 <b>${n.easy}</b> 个：免签 ${n.free}、落地签 ${n.voa}、电子签 ${n.eta}。`,
    sumCmp: (a, b, g, l, m, lt) => `「${b}」更方便的有 <b>${g.total}</b> 个（${g.free === g.total ? '都是免签' : '其中 ' + g.free + ' 个是免签'}），「${a}」更方便的有 <b>${l}</b> 个${lt ? `；另有 ${lt} 个要等绿卡满 3 年` : ''}${m ? `；${m} 个未核实，不算在内` : ''}。`,
    regions: { all: '全部', na: '北美、中美', carib: '加勒比', sa: '南美', eu: '欧洲', as: '亚洲', me: '西亚、中东', af: '非洲', oc: '大洋洲' },
    search: '搜国家或地区', none: '这个筛选下没有结果。', count: n => `${n} 个国家或地区`,
    back: '← 回到名单', stay: '可停留', days: n => `${n} 天`, months: n => `${n} 个月`, weeks: n => `${n} 周`, years: n => `${n} 年`, upto: '最多 ',
    cond: '条件和提醒', notes: '维基百科原文备注（英文）', keyPts: '要点（据同一行维基百科备注整理）',
    uvNote: (a, b) => `维基百科写「${a}」，Passport Index 数据集（停更于 2025 年 1 月）写「${b}」。电子签和要签证之间的界线各家画法不同，没有核实之前，本页按要提前办签证算，不计入「不用提前跑使领馆」。`, srcs: '出处', chk: d => `核对日期 ${d}`,
    conf: {
      official: '官方来源', firsthand: '领馆书面答复', secondary: '只有二手来源', unsure: '未核实，说法不一', wiki: '二手来源：维基百科'
    },
    confLong: {
      official: '我在核对日期当天读过下面的官方页面。',
      firsthand: '依据是领馆给本站作者的书面答复，官方网页上的说法与它不同。',
      secondary: '没能读到官方原文，只有二手来源。出发前请自己向使领馆确认。',
      unsure: '来源之间说法不一，或者没有提到绿卡。地图上按没有优待来算，用斜纹标出。',
      wiki: '这一行来自维基百科的签证要求表（它多数引自航空公司用的 IATA Timatic）。不是官方来源。'
    },
    xNote: (a, b) => `两处来源不一致：维基百科写「${a}」；Passport Index 数据集（停更于 2025 年 1 月）写「${b}」。本页按较新的维基百科上色，可能是规则后来变了。`,
    inh: p => `来源表里没有单列这个地区，这里按所属国（${p}）显示，可能不准。`,
    viaSchengen: '当地不设签证，但只能经申根国家进入，实际上要有申根签证。',
    viaAgency: '维基百科写的是「有条件的电子签」：住在中国大陆的申请人要经指定旅行社代办。本页把它归为要提前办签证。',
    homeCn: '持中国护照回中国。', homeUs: '本国。', homeSg: '本国。', homeGc: '绿卡持有人的居住地。',
    gcNoRule: '没有查到这个地方对美国绿卡持有人的优待，按中国护照本身的规定。',
    gcApplies: '凭美国绿卡', seeBelow: '住在美国的人另有限制，见下。',
    four: '四种身份对比', wikiRow: '原表写法',
    warn: '规则会变。出发前以该国使领馆和航空公司的说法为准。',
    warnTop: '三本护照本身的规定只有维基百科这一个二手来源，没有逐国核对官方。规则会变，出发前以该国使领馆和航空公司为准。', warnMore: '数据怎么来的',
    share: '复制链接', copied: '已复制', save: '存图',
    zoomIn: '放大', zoomOut: '缩小', zoomHome: '看全图',
    mapLabel: '世界地图，按入境方式上色。可拖动、缩放，点一个国家或地区看详情。',
    legendHatch: '斜纹：未核实，按保守算',
    ghost: '没有差别', loading: '正在读数据…', loadErr: '数据没读出来，请刷新再试。',
    // ---- five identities, document layers (later keys override the earlier ones above)
    ids: { cn: '中国护照', vs: '中国护照 + 美国签证', gc: '中国护照 + 美国绿卡', us: '美国护照', sg: '新加坡护照' },
    idShort: { cn: '中国护照', vs: '中国护照+美签', gc: '中国护照+绿卡', us: '美国护照', sg: '新加坡护照' },
    idTiny: { cn: '中国护照', vs: '＋美签', gc: '＋绿卡', us: '美国护照', sg: '新加坡护照' },
    docName: { gc: '美国绿卡', vs: '美国签证' }, docShort: { gc: '绿卡', vs: '美签' },
    cmp: '和谁比：', cmpFrom: f => `和「${f}」比`,
    // which places depend on how long the card was held: read from the data (items: [{ name, years, cat }]), never written out by hand
    yNote: it => (it.length === 1 ? `目前只有${it[0].name}按持卡年限区分（满 ${it[0].years} 年才${it[0].cat}）。` : `目前只有${it.map(i => `${i.name}（满 ${i.years} 年）`).join('、')}按持卡年限区分。`) + '其他国家两档一样。',
    preNote: '先显示的是「中国护照 + 美国绿卡」。在上面点一下，换成你的情况。',
    vsNote: '按贴在护照上的有效美国签证算。各国对签证类别、是否多次入境、是否用过、剩余有效期的要求不同，写在每个地方的面板里。',
    docApplies: n => `凭${n}`,
    dk: (n, k) => ({ none: `凭${n}：查过，没有优待`, info: `凭${n}：没有优待，另有说明`, free: `凭${n}：不再加什么`, unchecked: `凭${n}：没有单独核实` }[k] || `凭${n}`),
    dkFreeLong: n => `中国护照本来就免签，${n}在这里不再多给什么。`,
    dkUncheckedLong: id => id === 'vs'
      ? '没有单独核实。维基百科中国护照这一行没有提到美国签证，所以这里按护照本身的规定算。如果你知道这里认美签，以该国使领馆的说法为准。'
      : '没有单独核实。维基百科中国护照这一行没有提到美国居留，所以这里按护照本身的规定算。如果你知道这里对绿卡有优待，以该国使领馆的说法为准。',
    need: { cls: '签证类别', multi: '多次入境', used: '须已使用过', valid: '剩余有效期' }, needH: '这里对美国签证的四项要求',
    concl: (c, stay, o) => o.uvBase ? `两个来源说法不同，这里按更严的算：${c}。（维基百科写${o.maybe}，旧数据集写要签证。）`
      : o.maybe ? `按中国护照本身的规定：${c}。有说法称凭${o.dn || '绿卡'}可以${o.maybe}，但没有核实，这里不算。`
      : o.later ? `现在：${c}。绿卡满 3 年以后才免签。`
      : o.gc && o.doc === 'vs' ? `凭美国签证：${c}${stay ? '，可停留 ' + stay : ''}。对签证的要求见下。${o.secondary ? '这一条只有二手来源。' : ''}`
      : o.gc ? `凭绿卡：${c}${stay ? '，可停留 ' + stay : ''}。带绿卡原件。${o.secondary ? '这一条只有二手来源。' : ''}`
      : `${c}${stay ? '，可停留 ' + stay : ''}${o.lim ? '（' + o.lim + '）' : ''}。`,
    seeBelow: '另有一条要紧的说明，见下。',
    four: '五种身份对比',
    tagSecondary: d => `${d}：二手来源`, tagUntil: u => `到 ${u}`,
    legendHatch: '斜纹或虚线圈：未核实，按更严的算', legendHome: '本国或居住地', legendOut: '空白：不在当前筛选里',
    count: n => `${n} 个地方（不含本国和居住地）`, countFound: n => `找到 ${n} 个`,
    sameAs: l => `没有差别 · 都是${l}`,
    schengenLine: '申根区按欧盟条例统一处理：中国护照要办申根签证，加上美国签证或绿卡也一样。下面是申根各国和只能经申根进入的小国。',
    details: '数据细节（原表写法、来源比对、英文备注）', stricter: '两个来源说法不同，这里按更严的算。',
    copyPlace: '复制这个地方的链接',
    warnShort: '只有维基百科一个来源，出发前以使领馆为准。', legendDot: '圆点：小地方', legendDotS: '小地方', legendUnsureS: '未核实', legendOutS: '空白：筛掉的', cmpNone: '不比较', lgOpen: '图例', lgClose: '收起图例', inHand: '已有签证', saved: '已保存', keyOld: '维基百科这一行的写法（可能是旧说法，以上面的官方来源为准）',
    sharing: '已打开分享', shared: '已分享', pageTitle: '护照、美签和绿卡能去哪儿', pageDesc: '中国护照、加美国签证、加美国绿卡、美国护照、新加坡护照：哪些地方不用提前办签证，差别在哪，每条有出处。',
    qEasySub: '含电子签', qWalkSub: '只算免签和落地签', legendHatchShort: '斜纹、红圈：未核实',
    gainVisa: '去不了 → 能办签证', gainVisaS: '能办签证了', laterS: '满 3 年后', lossAll: '各类合计', zero: '：0 个', from: '从', to: '到',
    cmpHead: (a, b) => `每行：${a} → ${b}`,
    capital: (kind, n) => kind === 'terr' ? '首府' : kind === 'seat' ? '政府所在地' : '首都', cityState: '城邦',
    cmpL: '和谁比', regL: '地区', yInfo: '哪些地方看持卡年限',
    mapsLead: '更多地图：', mapTrip: '我们去过的地方', mapVlogs: '旅行视频地图', byPlace: '按目的地看规定', byPlaceUrl: '/demo/visa/zh/cn/',
    shareX: '发到 X', paren: x => `（${x}）`, madeBy: '做的人', report: '这条规则变了？', thanksLine: names => `感谢报告规则变化的读者：${names.join('、')}。`, feedback: '反馈', fbLine: '哪里不对或缺了什么？', fbWhere: '护照地图', fbSays: '页面现在写的：', fbUnsure: '不确定', fbChk: d => `（${d} 核对）`,
    xOne: (id, easy, free, voa, eta, reg) => `${id}${reg ? '，' + reg : ''}：不用提前跑使领馆的有 ${easy} 个（免签 ${free}、落地签 ${voa}、电子签 ${eta}）。`,
    xCmp: (a, b, g, l, reg) => `${reg ? reg + '，' : ''}和「${a}」比，「${b}」多了 ${g} 个更方便的地方${+l ? `，也有 ${l} 个更不方便` : ''}。`,
    xPlace: (place, id, cat, stay) => `${place}：${id}，${cat}${stay ? '，可停留 ' + stay : ''}。`,
    reportTitle: (place, id) => `数据有误？${place} · ${id}`,
    reportHead: (place, code, id, status, url) => `**地方**：${place}（${code}）\n**身份**：${id}\n**页面现在显示**：${status}\n**页面**：${url}\n\n页面上写的（自动带入）：\n`,
    reportTail: `\n---\n**我知道的情况**（哪个国家、什么证件、什么时候）：\n\n\n**依据**（官方网页链接、使领馆回复、自己的入境经历都行）：\n\n`,
    saveTitle: '护照、美签和绿卡能去哪儿', saveVs: (a, b) => `${b}，对比 ${a}`,
    cov: { region: '地区', n: '地方数', official: '有优待：官方或领馆答复', secondary: '有优待：只有二手来源', unsure: '说法不一，未核实', none: '查过，没有优待', free: '护照本来就免签', unchecked: '没有单独核实', diff: '护照底表与旧数据集不同', total: '合计' },
    aboutHtml: `
<h2>这页是什么</h2>
<p>一张地图，回答一个问题：拿着某种证件，哪些地方不用提前办签证。五种身份可以切换，也可以两两比较：中国护照、中国护照加美国签证、中国护照加美国绿卡、美国护照、新加坡护照。</p>
<p>它最初是为一个具体情况做的：中国护照加一张刚拿到的美国绿卡。很多国家对绿卡持有人有优待，但常常带条件，网上的名单又互相矛盾。</p>
<h2>数据从哪来</h2>
<ul>
<li><b>三本护照本身的规定</b>：来自维基百科的三张签证要求表（中国、美国、新加坡），核对日期见每一条。它们是二手来源，多数引自航空公司用的 IATA Timatic。每一条都和 Passport Index 数据集（2025 年 1 月停更）比过，两处归类不同的地方在详情里写明。其中维基百科写电子签、旧数据集写要签证的，没有核实之前按要签证算，并画斜纹。</li>
<li><b>美国绿卡带来的优待</b>：不是每个国家都查过。我做的是：拿维基百科「绿卡」条目里的名单，加上中国护照签证表里所有提到美国签证或居留许可的备注，把这些国家逐个去查该国移民局、外交部或使领馆的页面。读到官方原文的标「官方来源」；读不到的标「只有二手来源」；说法不一的标「未核实」，地图上按没有优待算。其余的地方没有单独核实，按护照本身的规定算，面板里会直接写「没有单独核实」。申根区按欧盟条例一并处理。</li>
<li><b>美国签证带来的优待</b>：做法和绿卡那一栏一样，按「贴在护照上的有效美国签证」算。各国要求不同（只认旅游签还是所有类别、是否要多次入境、是否必须用过、还剩多久有效期），每条规则都把这四项写出来，来源没写的就写「来源没写」。美洲、加勒比和东亚查得最细，其余地区多数是「没有单独核实」。</li>
<li><b>危地马拉</b>是一个亲历的例子：使馆网页写绿卡免签，纽约总领馆 2026-10-05 书面更正为：中国护照要在美国连续合法居住满 3 年才免签。所以这页上有「不满 3 年 / 满 3 年」的开关。</li>
<li><b>首都</b>：点开一个地方，卡片和地图上会标出它的首都。数据来自「我们去过的地方」那张地图（<a href="https://github.com/yizhouyu/scratch-map" target="_blank" rel="noopener noreferrer">GitHub 上的数据文件</a>）：坐标来自 Natural Earth 1:10m 的城市数据（公有领域）；哪些城市算首都、中文名是手写的（MIT 许可）。一个国家的工作分在几座城市时，每座都标出来并写明职能；以色列按 Natural Earth 和多数地图册标耶路撒冷并注明「有争议」；巴勒斯坦和瑙鲁只写政府所在地；领地写「首府」。中国香港、中国澳门、中国台湾，以及没有自己首都的地方（西撒哈拉等），不显示首都。</li>
</ul>
<h2>各地区的把握程度</h2>
<p>下面两张表分别统计「中国护照 + 美国绿卡」和「中国护照 + 美国签证」这两栏，数字由页面从数据里现算（共 244 个地方，含本国和居住地）。三本护照本身的规定全部只有二手来源（维基百科），最右一列是其中和 2025 年 1 月的旧数据集归类不同的个数。</p>
<h3>中国护照 + 美国绿卡</h3>
<div id="cov-gc"></div>
<h3>中国护照 + 美国签证</h3>
<div id="cov-vs"></div>
<h2>五种颜色各是什么意思</h2>
<ul>
<li><b>免签</b>：带着证件直接去，入境时不用另办手续。</li>
<li><b>落地签</b>：到了口岸再办，通常要交费，偶尔要排队或带照片。</li>
<li><b>电子签或电子许可</b>：全程在网上办，不用交护照原件，不用面谈，通常两周内出结果。有的几分钟批，有的要几天，所以也要提前。网上递交但按领事签证审批的（比如厄瓜多尔对中国护照），归到下一类。</li>
<li><b>要提前办签证</b>：要向使领馆或签证中心递材料，常常要本人去，按周算时间。</li>
<li><b>去不了或不明</b>：对方不接待、暂停发签，或来源里查不到。</li>
</ul>
<p>「不用提前跑使领馆」是前三类之和；「拿着证件直接走」是前两类之和。</p>
<h2>这页不能替你做什么</h2>
<ul>
<li>规则会变，而且变得很快。<b>出发前以该国使领馆和航空公司的说法为准。</b></li>
<li>只看旅游短期停留，不含过境、工作、学习。</li>
<li>航空公司的值机系统常常只按护照国籍判断，不认绿卡。带上绿卡原件，走人工柜台。</li>
<li>免签不等于一定放行：边检有最终决定权，护照有效期、回程票、资金证明都可能被查。</li>
<li>港澳台和法国海外属地等地方，来源表的写法不统一，详情里有说明。</li>
<li>地图底图来自 Natural Earth，边界画法是它的，不代表本站立场。</li>
</ul>
<h2>出处</h2>
<p class="src"><a href="https://en.wikipedia.org/wiki/Visa_requirements_for_Chinese_citizens" rel="noopener">Visa requirements for Chinese citizens</a>、<a href="https://en.wikipedia.org/wiki/Visa_requirements_for_United_States_citizens" rel="noopener">United States citizens</a>、<a href="https://en.wikipedia.org/wiki/Visa_requirements_for_Singapore_citizens" rel="noopener">Singapore citizens</a>（维基百科，CC BY-SA 4.0，本页有改写）；<a href="https://github.com/ilyankou/passport-index-dataset" rel="noopener">Passport Index dataset</a>；地图 <a href="https://www.naturalearthdata.com/" rel="noopener">Natural Earth</a> 经 <a href="https://github.com/topojson/world-atlas" rel="noopener">world-atlas</a>；地名 Unicode CLDR。各国官方页面的链接在每个国家的详情里。</p>
<p class="src">数据核对日期：2026-12-02。</p>
<p class="src">这个页面会匿名统计访问次数和点了哪些功能，不记录个人信息。</p>
<p class="src">页面和数据都在 GitHub 上公开：<a class="gh" href="https://github.com/yizhouyu/yizhouyu.github.io/tree/master/demo/visa" target="_blank" rel="noopener noreferrer">yizhouyu/yizhouyu.github.io</a>。发现错误，在地方卡片的底部点「发现错误？告诉我」。</p>
<p class="src maps">更多地图：<a href="/trip/">我们去过的地方</a> · <a href="/vlogs/">旅行视频地图</a>。其他小作品：<a href="/demo/">全部小作品</a>。</p>
<p class="src">查过美签和绿卡的地方，每个都有单独的页面：<a href="/demo/visa/zh/cn/">按目的地看规定</a>。</p>`
  },
  en: {
    title: 'Where can this passport go?',
    home: '← yizhouyu.dev', about: 'About', theme: 'Light / dark', lang: '中文',
    h: 'Where can this passport go?',
    ids: { cn: 'Chinese passport', gc: 'Chinese passport + US green card', us: 'US passport', sg: 'Singapore passport' },
    idShort: { cn: 'Chinese passport', gc: 'Chinese + green card', us: 'US passport', sg: 'Singapore passport' },
    yrs: 'Green card held for', y0: 'under 3 years', y3: '3 years or more',
    cmp: 'Compare with', cmpNone: 'No comparison', cmpFrom: f => `What it adds over: ${f}`,
    presets: { 'cn>gc': 'What the green card adds', 'gc>us': 'Green card vs US passport', 'us>sg': 'US vs Singapore passport' },
    cat: { free: 'Visa-free', voa: 'Visa on arrival', eta: 'eVisa or e-authorisation', visa: 'Visa in advance', no: 'Not possible or unclear', home: 'Home or residence' },
    catShort: { free: 'Visa-free', voa: 'On arrival', eta: 'eVisa', visa: 'Visa', no: 'No entry', home: 'Home' },
    maybe: 'Possibly, unverified', later: 'Only after 3 years with the card',
    better: x => `Easier with: ${x}`,
    qEasy: 'No consulate visit', qWalk: 'Just turn up',
    tagUnsure: 'unverified', tagSecondary: 'secondary source', tagCond: 'conditions', tagLater: 'free after 3 years', tagDiff: 'differs from 2025 data', tagNote: 'note',
    concl: (c, stay, o) => o.uvBase ? `Counted the stricter way: ${lc(c)}. Wikipedia says ${lc(o.maybe)}, the older dataset says a visa is required; not verified.`
      : o.maybe ? `By the Chinese-passport rule: ${lc(c)}. A green-card waiver (${lc(o.maybe)}) is claimed but unverified, so it is not counted here.`
      : o.later ? `For now: ${lc(c)}. Visa-free only once the green card is 3 years old.`
      : o.gc ? `With the green card: ${lc(c)}${stay ? ', stay ' + stay : ''}. Carry the physical card.${o.secondary ? ' Secondary sources only.' : ''}`
      : `${c}${stay ? ', stay ' + stay : ''}${o.lim ? ' (' + o.lim + ')' : ''}.`,
    gk: { none: 'With a US green card: checked, no concession', free: 'With a US green card: nothing to add', unchecked: 'With a US green card: not checked separately' },
    gkFreeLong: 'A Chinese passport is already visa-free here, so the green card adds nothing.',
    gkUncheckedLong: 'Not checked separately. The Wikipedia row for Chinese passports does not mention US residence, so the passport rule is shown. If you know of a green-card concession here, go by the embassy.',
    tagLim: 'time-limited', more: 'More comparisons', found: 'Search results (ignoring region and filters)', same: 'No difference',
    partOf: (a, n) => `${a} is part of ${n}`, outside: r => `in ${r}`,
    noneQ: q => `Nothing found for "${q}". Try the name of a country or region, or tap the map.`,
    cov: { region: 'Region', n: 'Places', official: 'Green card helps: official or consulate reply', secondary: 'Helps: secondary only', unsure: 'Sources disagree', none: 'Checked: no concession', free: 'Already visa-free', unchecked: 'Not checked separately', diff: 'Passport row differs from 2025 dataset', total: 'Total' },
    sumOne: (n) => `<b>${n.easy}</b> places need no consulate visit first: ${n.free} visa-free, ${n.voa} on arrival, ${n.eta} eVisa.`,
    sumCmp: (a, b, g, l, m, lt) => `Easier with "${b}": <b>${g.total}</b> places (${g.free === g.total ? 'all visa-free' : g.free + ' of them visa-free'}). Easier with "${a}": <b>${l}</b>${lt ? `. ${lt} more only after 3 years with the card` : ''}${m ? `. ${m} unverified, not counted` : ''}.`,
    regions: { all: 'All', na: 'North & Central America', carib: 'Caribbean', sa: 'South America', eu: 'Europe', as: 'Asia', me: 'West Asia', af: 'Africa', oc: 'Oceania' },
    search: 'Search a country or region', none: 'Nothing matches this filter.', count: n => `${n} countries and regions`,
    back: '← Back to the list', stay: 'Stay', days: n => `${n} day${n == 1 ? "" : "s"}`, months: n => `${n} month${n == 1 ? "" : "s"}`, weeks: n => `${n} week${n == 1 ? "" : "s"}`, years: n => `${n} year${n == 1 ? "" : "s"}`, upto: 'up to ',
    cond: 'Conditions and cautions', notes: 'Notes from Wikipedia', keyPts: 'Key points',
    uvNote: (a, b) => `Wikipedia says "${a}"; the Passport Index dataset (frozen January 2025) says "${b}". Sources draw the line between an eVisa and a visa differently, so until verified this page counts it as a visa in advance, not as "no consulate visit".`, srcs: 'Sources', chk: d => `Checked ${d}`,
    conf: {
      official: 'Official source', firsthand: 'Written reply from a consulate', secondary: 'Secondary sources only', unsure: 'Unverified, sources disagree', wiki: 'Secondary: Wikipedia'
    },
    confLong: {
      official: 'I read the official page below on the check date.',
      firsthand: 'Based on a consulate\'s written reply to the site owner; the official web page says otherwise.',
      secondary: 'No official text could be read, only secondary sources. Confirm with the consulate before you go.',
      unsure: 'Sources disagree or do not mention green cards. The map counts it as no concession and marks it with stripes.',
      wiki: 'This row comes from Wikipedia\'s visa-requirements table (mostly citing IATA Timatic, the airlines\' database). Not an official source.'
    },
    xNote: (a, b) => `Two sources disagree: Wikipedia says "${a}"; the Passport Index dataset (frozen January 2025) says "${b}". The page colours by the newer Wikipedia entry; the rule may simply have changed.`,
    inh: p => `The source table has no separate row for this territory, so it is shown as its parent state (${p}). This may be wrong.`,
    viaSchengen: 'No visa of its own, but reachable only through the Schengen area, so a Schengen visa is needed in practice.',
    viaAgency: 'Wikipedia calls this a "conditional eVisa": applicants living in mainland China must go through an accredited travel agency. This page files it under visa in advance.',
    homeCn: 'Home, on a Chinese passport.', homeUs: 'Home.', homeSg: 'Home.', homeGc: 'Where a green-card holder lives.',
    gcNoRule: 'No green-card concession found for this place; the Chinese-passport rule applies.',
    gcApplies: 'With a US green card', seeBelow: ' People living in the US face a further restriction; see below.',
    four: 'All four side by side', wikiRow: 'Source wording',
    warn: 'Rules change. Before you travel, go by the destination\'s embassy and your airline.',
    warnTop: 'The passport rules here rest on one secondary source, Wikipedia. Rules change: go by the embassy and your airline before you travel.', warnMore: 'About the data',
    share: 'Copy link', copied: 'Copied', save: 'Save image',
    zoomIn: 'Zoom in', zoomOut: 'Zoom out', zoomHome: 'Whole map',
    mapLabel: 'World map coloured by entry requirement. Drag, zoom, and tap a country or region for details.',
    legendHatch: 'Stripes: unverified, counted the stricter way',
    ghost: 'No difference', loading: 'Loading data…', loadErr: 'The data did not load. Please refresh.',
    // ---- five identities, document layers (later keys override the earlier ones above)
    ids: { cn: 'Chinese passport', vs: 'Chinese passport + US visa', gc: 'Chinese passport + US green card', us: 'US passport', sg: 'Singapore passport' },
    idShort: { cn: 'Chinese passport', vs: 'Chinese + US visa', gc: 'Chinese + green card', us: 'US passport', sg: 'Singapore passport' },
    idTiny: { cn: 'Chinese', vs: '+ US visa', gc: '+ green card', us: 'US', sg: 'Singapore' },
    docName: { gc: 'a US green card', vs: 'a US visa' }, docShort: { gc: 'Green card', vs: 'US visa' },
    cmp: 'Compare with:', cmpFrom: f => `Compare with: ${f}`,
    yNote: it => (it.length === 1 ? `Only ${it[0].name} currently depends on how long you have held the card (${it[0].years} years for ${it[0].cat.toLowerCase()} entry).` : `Only ${it.slice(0, -1).map(i => `${i.name} (${i.years} years)`).join(', ')} and ${it[it.length - 1].name} (${it[it.length - 1].years} years) currently depend on how long you have held the card.`) + ' Elsewhere both options are the same.',
    preNote: 'Shown first: a Chinese passport with a US green card. Tap above to pick yours.',
    vsNote: 'Assumes a valid US visa in the passport. Countries differ on visa class, multiple entry, prior use and remaining validity; each place\'s panel lists what it asks for.',
    docApplies: n => `With ${n}`,
    dk: (n, k) => ({ none: `With ${n}: checked, no concession`, info: `With ${n}: no concession, but note`, free: `With ${n}: nothing to add`, unchecked: `With ${n}: not checked separately` }[k] || `With ${n}`),
    dkFreeLong: n => `A Chinese passport is already visa-free here, so ${n} adds nothing.`,
    dkUncheckedLong: id => id === 'vs'
      ? 'Not checked separately. The Wikipedia row for Chinese passports does not mention a US visa, so the passport rule is shown. If you know a US visa is accepted here, go by the embassy.'
      : 'Not checked separately. The Wikipedia row for Chinese passports does not mention US residence, so the passport rule is shown. If you know of a green-card concession here, go by the embassy.',
    need: { cls: 'Visa class', multi: 'Multiple entry', used: 'Used before', valid: 'Validity left' }, needH: 'What this place asks of the US visa',
    concl: (c, stay, o) => o.uvBase ? `Two sources differ; counted the stricter way: ${lc(c)}. (Wikipedia says ${lc(o.maybe)}, the older dataset says a visa is required.)`
      : o.maybe ? `By the Chinese-passport rule: ${lc(c)}. A waiver with ${o.dn || 'a green card'} (${lc(o.maybe)}) is claimed but unverified, so it is not counted here.`
      : o.later ? `For now: ${lc(c)}. Visa-free only once the green card is 3 years old.`
      : o.gc && o.doc === 'vs' ? `With the US visa: ${lc(c)}${stay ? ', stay ' + stay : ''}. What the visa must satisfy is listed below.${o.secondary ? ' Secondary sources only.' : ''}`
      : o.gc ? `With the green card: ${lc(c)}${stay ? ', stay ' + stay : ''}. Carry the physical card.${o.secondary ? ' Secondary sources only.' : ''}`
      : `${c}${stay ? ', stay ' + stay : ''}${o.lim ? ' (' + o.lim + ')' : ''}.`,
    seeBelow: ' There is one more thing to know; see below.',
    four: 'All five side by side',
    tagSecondary: d => `${d}: secondary source`, tagUntil: u => `until ${u}`,
    legendHatch: 'Stripes or dashed ring: unverified, counted the stricter way', legendHome: 'Home or residence', legendOut: 'Blank: outside the current filter',
    count: n => `${n} places (home not counted)`, countFound: n => `${n} found`,
    sameAs: l => `No difference · both ${lc(l)}`,
    schengenLine: 'The Schengen area is handled as one, from the EU regulation: a Chinese passport needs a Schengen visa, with or without a US visa or green card. Below are the Schengen states and the microstates reachable only through them.',
    details: 'Data details (source wording, cross-check, notes)', stricter: 'Two sources differ; this page counts the stricter one.',
    copyPlace: 'Copy a link to this place',
    warnShort: 'Only source: Wikipedia. Confirm with the embassy.', legendDot: 'Dot: a small place', legendDotS: 'Small place', legendUnsureS: 'Unverified', legendOutS: 'Filtered out', cmpNone: 'None', lgOpen: 'Key', lgClose: 'Hide key', inHand: 'Visa in hand', saved: 'Saved', keyOld: 'What the Wikipedia row says (may be the older wording; the official source above prevails)',
    yrsS: 'Held for', y0S: '< 3 yrs', y3S: '3+ yrs', idsS: { cn: 'Chinese passport', vs: 'Chinese + US visa', gc: 'Chinese + green card', us: 'US passport', sg: 'Singapore passport' },
    sharing: 'Share sheet open', shared: 'Shared', pageTitle: 'Where can this passport go?', pageDesc: 'A Chinese passport, the same with a US visa or a green card, a US passport, a Singapore passport: where each can go without arranging a visa first, and what changes between them, with sources.',
    qEasySub: 'eVisa included', qWalkSub: 'visa-free and on arrival only', legendHatchShort: 'Stripes, ring: unverified',
    gainVisa: 'no entry → visa possible', gainVisaS: 'Visa possible', laterS: 'After 3 yrs', lossAll: 'all classes', zero: ': none', from: 'from', to: 'to',
    cmpHead: (a, b) => `Each row: ${a} → ${b}`,
    capital: (kind, n) => kind === 'seat' ? 'Seat of government' : n > 1 ? 'Capitals' : 'Capital', cityState: 'city-state',
    cmpL: 'Compare with', regL: 'Region', yInfo: 'Which places depend on the years',
    mapsLead: 'More maps: ', mapTrip: 'Where we\'ve been', mapVlogs: 'Vlog map', byPlace: 'Rules by destination', byPlaceUrl: '/demo/visa/cn/',
    shareX: 'Post on X', paren: x => ` (${x})`, madeBy: 'Made by', report: 'This rule changed?', thanksLine: names => `Thanks to the readers who reported a change: ${names.join(', ')}.`, feedback: 'Feedback', fbLine: 'Something wrong or missing?', fbWhere: 'Visa map', fbSays: 'This page says: ', fbUnsure: 'Not sure', fbChk: d => ` (checked ${d})`,
    xOne: (id, easy, free, voa, eta, reg) => `${id}${reg ? ' in ' + reg : ''}: ${easy} places need no consulate visit first (${free} visa-free, ${voa} on arrival, ${eta} eVisa).`,
    xCmp: (a, b, g, l, reg) => `${reg ? reg + ': ' : ''}Compared with "${a}", "${b}" makes ${g} places easier to enter${+l ? ` and ${l} harder` : ''}.`,
    xPlace: (place, id, cat, stay) => `${place} · ${id}: ${cat}${stay ? ', stay ' + stay : ''}.`,
    reportTitle: (place, id) => `Data check: ${place} · ${id}`,
    reportHead: (place, code, id, status, url) => `**Place**: ${place} (${code})\n**Identity**: ${id}\n**The page now shows**: ${status}\n**Page**: ${url}\n\nWhat the page says (filled in automatically):\n`,
    reportTail: `\n---\n**What I know** (which country, which document, when):\n\n\n**Basis** (an official web page, an embassy reply, my own border crossing, anything):\n\n`,
    saveTitle: 'Where can this passport go?', saveVs: (a, b) => `${b}, compared with ${a}`,
    cov: { region: 'Region', n: 'Places', official: 'Helps: official or consulate reply', secondary: 'Helps: secondary only', unsure: 'Sources disagree', none: 'Checked: no concession', free: 'Already visa-free', unchecked: 'Not checked separately', diff: 'Passport row differs from 2025 dataset', total: 'Total' },
    aboutHtml: `
<h2>What this is</h2>
<p>One map for one question: with a given document, which places can you visit without arranging a visa first? Switch between five identities, or compare any two: a Chinese passport, the same with a US visa, the same with a US green card, a US passport, a Singapore passport.</p>
<p>It was built for a concrete case: a Chinese passport plus a newly issued US green card. Many countries give green-card holders a concession, often with conditions, and the lists online contradict each other.</p>
<h2>Where the data comes from</h2>
<ul>
<li><b>The three passports themselves</b>: Wikipedia's visa-requirements tables for Chinese, US and Singapore citizens, with the check date on every entry. They are secondary sources, mostly citing IATA Timatic. Each entry was compared with the Passport Index dataset (frozen January 2025); where the two differ, the detail panel says so. Where Wikipedia says eVisa and the older dataset says visa required, the page counts the stricter one until verified, and stripes it.</li>
<li><b>What a US green card adds</b>: not every country was checked. I took the list in Wikipedia's green-card article plus every note in the Chinese-passport table that mentions a US visa or residence permit, and looked each of those up on the immigration, foreign-ministry or embassy site. "Official source" means I read the page; "secondary only" means I could not; "unverified" means sources disagree, and the map counts it as no concession. Everywhere else was not checked separately: the passport rule is shown and the panel says so. The Schengen area is handled as one, from the EU regulation.</li>
<li><b>What a US visa adds</b>: done the same way as the green-card column, assuming a valid US visa in the passport. Countries ask for different things (tourist visas only or any class, multiple entry, prior use, validity left), so every rule spells out those four, and says "not stated" where the source is silent. The Americas, the Caribbean and East Asia were checked most closely; elsewhere most places read "not checked separately".</li>
<li><b>Guatemala</b> is a first-hand case: the embassy's page says a green card is enough; the Consulate General in New York corrected that in writing on 2026-10-05: a Chinese passport needs 3 continuous years of legal US residence. Hence the "under / over 3 years" switch.</li>
<li><b>Capitals</b>: open a place and its capital is named on the card and marked on the map. The data comes from the "where we have been" map (<a href="https://github.com/yizhouyu/scratch-map" target="_blank" rel="noopener noreferrer">the data on GitHub</a>): coordinates are from Natural Earth 1:10m populated places (public domain); which cities count as capitals is written by hand (MIT licence). Where the work is split between cities, each is marked and its role named; Israel shows Jerusalem, as Natural Earth and most atlases do, marked "disputed"; Palestine and Nauru show only the seat of government; territories say "Capital" for their own seat. Hong Kong, Macao, Taiwan and places with no capital of their own (Western Sahara and a few others) show none.</li>
</ul>
<h2>How sure, region by region</h2>
<p>The two tables count the "Chinese passport + US green card" and "Chinese passport + US visa" columns and are computed from the data by the page (244 places, home and residence included). The three passports' own rules rest on secondary sources only (Wikipedia); the last column counts those that differ in category from the January 2025 dataset.</p>
<h3>Chinese passport + US green card</h3>
<div id="cov-gc"></div>
<h3>Chinese passport + US visa</h3>
<div id="cov-vs"></div>
<h2>What the five colours mean</h2>
<ul>
<li><b>Visa-free</b>: turn up with your documents; nothing to arrange.</li>
<li><b>Visa on arrival</b>: issued at the border, usually for a fee, sometimes with a queue or a photo.</li>
<li><b>eVisa or e-authorisation</b>: done entirely online, no passport handed in, no interview, normally decided within two weeks. Some come in minutes, some take days, so plan ahead. Applications filed online but processed like a consular visa (Ecuador for Chinese passports, for one) go in the next class.</li>
<li><b>Visa in advance</b>: papers go to a consulate or visa centre, often in person; think in weeks.</li>
<li><b>Not possible or unclear</b>: no admission, visas suspended, or nothing in the sources.</li>
</ul>
<p>"No consulate visit" is the first three together; "just turn up" is the first two.</p>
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
<p class="src"><a href="https://en.wikipedia.org/wiki/Visa_requirements_for_Chinese_citizens" rel="noopener">Visa requirements for Chinese citizens</a>, <a href="https://en.wikipedia.org/wiki/Visa_requirements_for_United_States_citizens" rel="noopener">United States citizens</a>, <a href="https://en.wikipedia.org/wiki/Visa_requirements_for_Singapore_citizens" rel="noopener">Singapore citizens</a> (Wikipedia, CC BY-SA 4.0, adapted); <a href="https://github.com/ilyankou/passport-index-dataset" rel="noopener">Passport Index dataset</a>; map <a href="https://www.naturalearthdata.com/" rel="noopener">Natural Earth</a> via <a href="https://github.com/topojson/world-atlas" rel="noopener">world-atlas</a>; place names Unicode CLDR. Links to each country's official pages are in its detail panel.</p>
<p class="src">Data checked on 2026-12-02.</p>
<p class="src">This page counts visits and which features are used, anonymously. It does not record any personal information.</p>
<p class="src">The page and its data are public on GitHub: <a class="gh" href="https://github.com/yizhouyu/yizhouyu.github.io/tree/master/demo/visa" target="_blank" rel="noopener noreferrer">yizhouyu/yizhouyu.github.io</a>. To report a mistake, use "Spot a mistake? Tell me" at the bottom of a place card.</p>
<p class="src maps">More maps: <a href="/trip/">Where we've been</a> · <a href="/vlogs/">Vlog map</a>. Other small projects: <a href="/demo/">all demos</a>.</p>
<p class="src">Every place checked for the US visa and green card also has a page of its own: <a href="/demo/visa/cn/">rules by destination</a>.</p>`
  }
};
