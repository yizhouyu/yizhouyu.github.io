// 中文界面的全部文字。加一种语言：照这个文件写一份 lang/<代码>.js，在 i18n.js 的 LANGS 里加一行（缺的键会退回英文）。
// P = 一本护照的名字 { n: 中国护照, a: 形容词, c: 国名 }，来自 build/passports.json。
export default {
  // the two steps of the identity: the passport, then what the holder has from the US
  passL: '护照', docL: '美国证件', docPick: { '': '没有', vs: '有美签', gc: '有绿卡' }, close: '关闭', sp: '',
  noDocs: { free: '这本护照去大多数地方本来就免签，所以没有列美签和绿卡。', us: '美国公民用不上美签和绿卡，所以没有这一项。' },
  idFull: (P, doc) => doc ? `${P.n} + ${doc === 'gc' ? '美国绿卡' : '美国签证'}` : P.n, idBrief: (P, doc) => doc ? `${P.n}+${doc === 'gc' ? '绿卡' : '美签'}` : P.n, idTag: (P, doc) => doc ? `＋${doc === 'gc' ? '绿卡' : '美签'}` : P.n,
  home: '← yizhouyu.dev', about: '说明', theme: '浅色 / 深色', h: '这本护照，能去哪儿？', yrs: '绿卡拿了多久', y0: '不满 3 年', y3: '满 3 年', heldY: y => y >= 3 ? '拿绿卡满 3 年' : '拿绿卡不满 3 年', yrsS: '绿卡拿了多久', y0S: '不满 3 年', y3S: '满 3 年', cmpNone: '不比较',
  // 图例每个颜色下面一行：旅客要做什么（手机上用 catDoS）
  catDo: { free: '出示护照就能入境', voa: '落地后在机场买签证', eta: '出发前在网上填表', visa: '提前几周去使馆办' },
  catDoS: { free: '出示护照就进', voa: '落地在机场买', eta: '出发前网上填表', visa: '提前几周去使馆' },
  cat: { free: '免签', voa: '落地签', eta: '电子签或电子许可', visa: '要提前办签证', no: '去不了或不明', home: '本国或居住地' }, catShort: { free: '免签', voa: '落地签', eta: '电子签/电子许可', visa: '要签证', no: '去不了', home: '本国' },
  ek: { ev: '电子签', ea: '电子许可（ETA）' }, ekS: { ev: '电子签', ea: '电子许可' }, maybe: '可能可以，未核实',
  gloss: () => ({ voa: ['落地签：', '到了机场或口岸当场办的签证，常要交费。'], ev: ['电子签：', '在网上申请、网上拿到的签证，不用跑使馆，入境时边检仍会查验。'], ea: ['电子许可（ETA、eTA、ESTA 等）：', '出发前要在网上申请的许可，不是签证，多半是给免签的人办的。'] }),
  later: '绿卡满 3 年以后才有', better: x => `「${x}」更方便`, qEasy: '不用跑使馆', qWalk: '出发前什么都不用办', tagUnsure: '未核实', tagSecondary: d => `${d}这条只有二手来源`, tagCond: '有条件', tagLater: '满 3 年才免签',
  concl: (c, stay, o) => o.uvBase ? `两个来源说法不同，这里按更严的算：${c}。（维基百科写${o.maybe}，${o.x ? '旧数据集写要签证' : '存疑的原因见下'}。）`
      : o.maybe ? `按${o.P.n}本身的规定：${c}。有说法称凭${o.dn || '绿卡'}可以${o.maybe}，但没有核实，这里不算。`
      : o.later ? `绿卡满 3 年以后才免签。`
      : o.gc && o.doc === 'vs' ? `这是凭美国签证得到的优待。对签证的要求见下。${o.secondary ? '这一条只有二手来源。' : ''}`
      : o.gc ? `这是凭绿卡得到的优待。带绿卡原件。${o.secondary ? '这一条只有二手来源。' : ''}`
      : o.lim ? o.lim + '。' : '', // 上面一行已经写了结果和停留天数
  found: '搜索结果（不受地区和筛选限制）', same: '没有差别', partOf: (a, n) => `${a}属于${n}`, outside: r => `在「${r}」`, noneQ: q => `没找到「${q}」。试试国家或地区的名字，或者直接在地图上点。`,
  cov: { region: '地区', n: '地方数', official: '有优待：官方或领馆答复', secondary: '有优待：只有二手来源', unsure: '说法不一，未核实', none: '查过，没有优待', free: '护照本来就免签', unchecked: '没有单独核实', diff: '护照底表与旧数据集不同', total: '合计' },
  docDiff: (gc, up, down) => { const l = a => a.length > 4 ? a.slice(0, 3).join('、') + '等' : a.join('、');
    return `和「${gc}」比：` + [up.length ? `${up.length} 个地方更方便（${l(up)}）` : '', down.length ? `${down.length} 个更难（${l(down)}）` : ''].filter(Boolean).join('，') + '。'; },
  sumOne: (n, P, doc, yrs) => `持${P.n}${doc ? `、带着${doc}${yrs ? `（${yrs}）` : ''}` : ''}，不用跑使馆的有 <b>${n.easy}</b> 个地方：免签 ${n.free} 个，落地后在机场买签证 ${n.voa} 个，出发前网上填表（电子签或电子许可）${n.eta} 个。`,
  sumCmp: (a, b, g, l, m, lt) => `「${b}」更方便的有 <b>${g.total}</b> 个（${g.free === g.total ? '都是免签' : '其中 ' + g.free + ' 个是免签'}），「${a}」更方便的有 <b>${l}</b> 个${lt ? `；另有 ${lt} 个要等绿卡满 3 年` : ''}${m ? `；${m} 个未核实，不算在内` : ''}。`,
  regions: { all: '全部', na: '北美、中美', carib: '加勒比', sa: '南美', eu: '欧洲', as: '亚洲', me: '西亚、中东', af: '非洲', oc: '大洋洲' }, search: '搜国家或地区', none: '这个筛选下没有结果。', count: n => `${n} 个地方（不含本国和居住地）`,
  back: '← 回到名单', stay: '可停留', days: n => `${n} 天`, months: n => `${n} 个月`, weeks: n => `${n} 周`, years: n => `${n} 年`, upto: '最多 ', notes: '维基百科原文备注（英文）',
  uvNote: (a, b) => `维基百科写「${a}」，Passport Index 数据集（停更于 2025 年 1 月）写「${b}」。电子签和要签证之间的界线各家画法不同，没有核实之前，本页按要提前办签证算，不计入「不用跑使馆」。`, chk: d => `核对日期 ${d}`,
  conf: {
      official: '官方来源', firsthand: '领馆书面答复', secondary: '只有二手来源', unsure: '未核实，说法不一', wiki: '二手来源：维基百科'
    },
  confLong: {
      official: '我在核对日期当天读过下面的官方页面。',
      firsthand: '依据是领馆给本站作者的书面答复，官方网页上的说法与它不同。',
      secondary: '没能读到官方原文，只有二手来源。出发前请自己向使领馆确认。',
      unsure: '来源之间说法不一，或者没有提到绿卡。地图上按没有优待来算，用斜纹标出。',
      wiki: '这一行来自维基百科的签证要求表（它多数引自航空公司值机时查的规定库 Timatic）。不是官方来源。'
    },
  xNote: (a, b) => `两处来源不一致：维基百科写「${a}」；Passport Index 数据集（停更于 2025 年 1 月）写「${b}」。本页按较新的维基百科上色，可能是规则后来变了。`, inh: p => `来源表里没有单列这个地区，这里按所属国（${p}）显示，可能不准。`, viaSchengen: '当地不设签证，但只能经申根国家进入，实际上要有申根签证。',
  viaAgency: '维基百科写的是「有条件的电子签」：住在中国大陆的申请人要经指定旅行社代办。本页把它归为要提前办签证。', homeOn: P => `持${P.n}回${P.c}。`, homeHere: '本国。', homeGc: '绿卡持有人的居住地。', seeBelow: '另有一条要紧的说明，见下。', four: '换个身份看', wikiRow: '原表写法', warn: '规则会变。出发前以该国使领馆和航空公司的说法为准。',
  warnTop: '护照本身的规定只有维基百科这一个二手来源，没有逐国核对官方。规则会变，出发前以该国使领馆和航空公司为准。', warnMore: '数据怎么来的', share: '复制链接', copied: '已复制', save: '存图', zoomIn: '放大', zoomOut: '缩小', zoomHome: '看全图',
  mapLabel: '世界地图，按入境方式上色。可拖动、缩放，点一个国家或地区看详情。', legendHatch: '斜纹或虚线圈：未核实，按更严的算', loading: '正在读数据…', loadErr: '数据没读出来，请刷新再试。', docName: { gc: '美国绿卡', vs: '美国签证' }, docShort: { gc: '绿卡', vs: '美签' },
  yNote: it => (it.length === 1 ? `目前只有${it[0].name}按持卡年限区分（满 ${it[0].years} 年才${it[0].cat}）。` : `目前只有${it.map(i => `${i.name}（满 ${i.years} 年）`).join('、')}按持卡年限区分。`) + '其他国家两档一样。',
  preNote: (id, guessed) => guessed ? `先显示「${id}」，是按浏览器语言猜的。不对就在上面换。` : `先显示的是「${id}」。在上面换成你的情况。`, vsNote: '按贴在护照上的有效美国签证算。各国对签证类别、是否多次入境、是否用过、剩余有效期的要求不同，写在每个地方的面板里。', docApplies: n => `凭${n}`,
  dk: (n, k) => ({ none: `凭${n}：查过，没有优待`, info: `凭${n}：没有优待，另有说明`, free: `凭${n}：不再加什么`, unchecked: `凭${n}：没有单独核实` }[k] || `凭${n}`), dkFreeLong: (n, P) => `${P.n}本来就免签，${n}在这里不再多给什么。`,
  dkUncheckedLong: (doc, P) => doc === 'vs'
      ? `没有单独核实。维基百科${P.n}这一行没有提到美国签证，所以这里按护照本身的规定算。如果你知道这里认美签，以该国使领馆的说法为准。`
      : `没有单独核实。维基百科${P.n}这一行没有提到美国居留，所以这里按护照本身的规定算。如果你知道这里对绿卡有优待，以该国使领馆的说法为准。`,
  need: { cls: '签证类别', multi: '多次入境', used: '须已使用过', valid: '剩余有效期' }, needH: '这里对美国签证的四项要求', tagUntil: u => `到 ${u}`, legendHome: '本国或居住地', legendOut: '空白：不在当前筛选里', countFound: n => `找到 ${n} 个`,
  sameAs: l => `没有差别 · 都是${l}`, schengenLine: P => `申根区按欧盟条例统一处理：${P.n}要办申根签证，加上美国签证或绿卡也一样。下面是申根各国和只能经申根进入的小国。`, schengenFree: P => `下面是申根各国和只能经申根进入的小国。${P.n}短期去不用申根签证。`, details: '数据细节（原表写法、来源比对、英文备注）', stricter: '两个来源说法不同，这里按更严的算。',
  warnShort: '只有维基百科一个来源，出发前以使领馆为准。', legendDot: '圆点：太小看不见的地方', legendDotS: '圆点：太小看不见的地方', legendUnsureS: '未核实', legendOutS: '空白：筛掉的', lgOpen: '图例', lgClose: '收起图例', inHand: '已有签证', saved: '已保存',
  keyOld: '维基百科这一行的写法（可能是旧说法，以上面的官方来源为准）', sharing: '已打开分享', shared: '已分享', pageTitle: '护照、美签和绿卡能去哪儿', pageDesc: Ps => `${Ps.map(P => P.c).join('、')}护照，单独用或加上美国签证、美国绿卡：哪些地方不用提前办签证，差别在哪，每条有出处。`, qEasySub: '免签、落地签，或网上填表',
  qWalkSub: '免签，或落地后在机场买签证', gainVisa: '去不了 → 能办签证', gainVisaS: '能办签证了', laterS: '满 3 年后', lossAll: '不分哪种，一个颜色', zero: '：0 个', cmpHead: (a, b) => `每行：${a} → ${b}`,
  capital: (kind, n) => kind === 'terr' ? '首府' : kind === 'seat' ? '政府所在地' : '首都', cityState: '城邦', cmpL: '和谁比', regL: '地区', yInfo: '哪些地方看持卡年限', mapsLead: '更多地图：', mapTrip: '我们去过的地方',
  mapVlogs: '旅行视频地图', byPlace: '按目的地看规定', inEnglish: '（英文）', autoLang: '已按护照换了语言。', shareX: '发到 X', paren: x => `（${x}）`, madeBy: '做的人', report: '这条规则变了？', thanksLine: names => `感谢报告规则变化的读者：${names.join('、')}。`,
  feedback: '反馈', fbLine: '哪里不对或缺了什么？', fbWhere: '护照地图', fbSays: '页面现在写的：', fbUnsure: '不确定', fbChk: d => `（${d} 核对）`,
  xOne: (id, easy, free, voa, eta, reg) => `${id}${reg ? '，' + reg : ''}：不用跑使馆的有 ${easy} 个（免签 ${free}、落地签 ${voa}、网上填表 ${eta}）。`,
  xCmp: (a, b, g, l, reg) => `${reg ? reg + '，' : ''}和「${a}」比，「${b}」多了 ${g} 个更方便的地方${+l ? `，也有 ${l} 个更不方便` : ''}。`,
  xPlace: (place, id, cat, stay) => `${place}：${id}，${cat}${stay ? '，可停留 ' + stay : ''}。`, reportTitle: (place, id) => `数据有误？${place} · ${id}`,
  reportHead: (place, code, id, status, url) => `**地方**：${place}（${code}）\n**身份**：${id}\n**页面现在显示**：${status}\n**页面**：${url}\n\n页面上写的（自动带入）：\n`,
  reportTail: `\n---\n**我知道的情况**（哪个国家、什么证件、什么时候）：\n\n\n**依据**（官方网页链接、使领馆回复、自己的入境经历都行）：\n\n`, saveTitle: '护照、美签和绿卡能去哪儿', saveVs: (a, b) => `${b}，对比 ${a}`,
  aboutHtml: A => `
<h2>这页是什么</h2>
<p>一张地图，回答一个问题：拿着某种证件，哪些地方不用提前办签证。先选护照（${A.passes.join('、')}），再选有没有美国签证或绿卡，也可以两两比较。</p>
<p>它最初是为一个具体情况做的：中国护照加一张刚拿到的美国绿卡。很多国家对绿卡持有人有优待，但常常带条件，网上的名单又互相矛盾。</p>
<h2>数据从哪来</h2>
<ul>
<li><b>护照本身的规定</b>：来自维基百科的签证要求表（每本护照一张），核对日期见每一条。它们是二手来源，多数引自航空公司值机时查的规定库（Timatic）。每一条都和 Passport Index 数据集（2025 年 1 月停更）比过，两处归类不同的地方在详情里写明。其中维基百科写电子签、旧数据集写要签证的，没有核实之前按要签证算，并画斜纹。</li>
<li><b>美国绿卡带来的优待</b>：不是每个国家都查过。我做的是：拿维基百科「绿卡」条目里的名单，加上签证表里所有提到美国签证或居留许可的备注，把这些国家逐个去查该国移民局、外交部或使领馆的页面。各国的条文常常点名国籍，所以${A.docPasses.join('、')}分开查，一条规则要确认对这个国籍也成立才算。读到官方原文的标「官方来源」；读不到的标「只有二手来源」；说法不一的标「未核实」，地图上按没有优待算。其余的地方没有单独核实，按护照本身的规定算，面板里会直接写「没有单独核实」。申根区按欧盟条例一并处理。</li>
<li><b>美国签证带来的优待</b>：做法和绿卡那一栏一样，按「贴在护照上的有效美国签证」算。各国要求不同（只认旅游签还是所有类别、是否要多次入境、是否必须用过、还剩多久有效期），每条规则都把这四项写出来，来源没写的就写「来源没写」。美洲、加勒比和东亚查得最细，其余地区多数是「没有单独核实」。</li>
<li><b>危地马拉</b>是一个亲历的例子：使馆网页写绿卡免签，纽约总领馆 2026-10-05 书面更正为：中国护照要在美国连续合法居住满 3 年才免签。所以这页上有「不满 3 年 / 满 3 年」的开关。</li>
<li><b>首都</b>：点开一个地方，卡片和地图上会标出它的首都。数据来自「我们去过的地方」那张地图（<a href="https://github.com/yizhouyu/scratch-map" target="_blank" rel="noopener noreferrer">GitHub 上的数据文件</a>）：坐标来自 Natural Earth 1:10m 的城市数据（公有领域）；哪些城市算首都、中文名是手写的（MIT 许可）。一个国家的工作分在几座城市时，每座都标出来并写明职能；以色列按 Natural Earth 和多数地图册标耶路撒冷并注明「有争议」；巴勒斯坦和瑙鲁只写政府所在地；领地写「首府」。中国香港、中国澳门、中国台湾，以及没有自己首都的地方（西撒哈拉等），不显示首都。</li>
</ul>
<h2>各地区的把握程度</h2>
<p>下面两张表分别统计「${A.gc}」和「${A.vs}」这两栏，数字由页面从数据里现算（共 ${A.total} 个地方，含本国和居住地）。护照本身的规定全部只有二手来源（维基百科），最右一列是其中和 2025 年 1 月的旧数据集归类不同的个数。</p>
<h3>${A.gc}</h3>
<div id="cov-gc"></div>
<h3>${A.vs}</h3>
<div id="cov-vs"></div>
<h2>五种颜色各是什么意思</h2>
<ul>
<li><b>免签</b>：出示护照就能入境，不用另办手续。</li>
<li><b>落地签</b>：落地后在机场或口岸买，通常要交费，偶尔要排队或带照片。</li>
<li><b>电子签或电子许可</b>：出发前在网上填表，全程在网上办，不用交护照原件，不用面谈，通常两周内出结果。有的几分钟批，有的要几天，所以也要提前。网上递交但按领事签证审批的（比如厄瓜多尔对中国护照），归到下一类。</li>
<li><b>要提前办签证</b>：要向使馆或签证中心递材料，常常要本人去，按周算时间。</li>
<li><b>去不了或不明</b>：对方不接待、暂停发签，或来源里查不到。</li>
</ul>
<p>「不用跑使馆」是前三类之和；「出发前什么都不用办」是前两类之和。</p>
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
<p class="src">签证要求表：${A.wiki.map(w => `<a href="${w.url}" rel="noopener">${w.name}</a>（${w.chk} 核对）`).join('、')}（维基百科，英文，CC BY-SA 4.0，本页有改写）；<a href="https://github.com/ilyankou/passport-index-dataset" rel="noopener">Passport Index dataset</a>；地图 <a href="https://www.naturalearthdata.com/" rel="noopener">Natural Earth</a> 经 <a href="https://github.com/topojson/world-atlas" rel="noopener">world-atlas</a>；地名 Unicode CLDR。各国官方页面的链接在每个国家的详情里。</p>
<p class="src">第一次打开时，页面按浏览器的语言设置猜先显示哪本护照，不查你的位置；你选过的护照只记在你自己的浏览器里。</p>
<p class="src">这个页面会匿名统计访问次数和点了哪些功能，不记录个人信息。</p>
<p class="src">页面和数据都在 GitHub 上公开：<a class="gh" href="https://github.com/yizhouyu/yizhouyu.github.io/tree/master/demo/visa" target="_blank" rel="noopener noreferrer">yizhouyu/yizhouyu.github.io</a>。发现错误，在地方卡片的底部点「这条规则变了？」。</p>
<p class="src maps">更多地图：<a href="/trip/">我们去过的地方</a> · <a href="/vlogs/">旅行视频地图</a>。其他小作品：<a href="/demo/">全部小作品</a>。</p>
<p class="src">查过美签和绿卡的地方，每个都有单独的页面：${A.hubs.map(h => `<a href="${h.url}">${h.name}</a>${h.other ? '（英文）' : ''}`).join('、')}。</p>`,
};
