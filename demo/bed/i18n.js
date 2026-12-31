// Every word of the page, English and Chinese. in(ches) and cm are formatted in app.js.
export const T = {
  en: {
    title: 'Bed size comparison with people, dogs and cats in 3D', home: '← All demos', about: 'About', copy: 'Copy link', copied: 'Copied', lang: '中文',
    h1: 'How big is a bed, with everyone in it?',
    beds: { twin: 'Twin', txl: 'Twin XL', full: 'Full', queen: 'Queen', king: 'King', cal: 'Cal King', tw2: 'Two twins', tx2: 'Two twin XLs' },
    who: { p0: 'You', p1: 'Partner', p2: 'Third', k0: 'Kid', k1: 'Kid 2', c0: 'Cat', c1: 'Cat 2', d0: 'Dog', d1: 'Dog 2' },
    add: { p: 'Person', k: 'Kid', c: 'Cat', d: 'Dog' }, addA: 'Add: ', remove: 'Remove', height: 'Height', dogs: { s: 'Small', m: 'Medium', l: 'Large', xl: 'Giant' }, dogsE: { s: 'French bulldog', m: 'Beagle', l: 'Labrador', xl: 'Great Dane' },
    each: 'each', forYou: 'for you', night: 'Sleep one night', again: 'Another night', replay: 'Watch this night', skip: 'Skip', save: 'Save picture', back: 'Back to the bed',
    cmp: 'Compare with', room: 'Put it in a room', none: 'none', noroom: 'no room', over: 'On top', sideby: 'Side by side', turn: 'Turn the bed', unit: { in: 'in', cm: 'cm' },
    size: (n, d) => `${n} · ${d}`,
    v: { twin: () => 'As much as a twin bed of your own', less: x => `${x} less than a twin bed of your own`, crib: c => `About as wide as a crib mattress (${c})`, tight: c => `Narrower than a crib mattress (${c})`, none: c => `Narrower than your shoulders (${c})`, full: 'More sleepers than bed. Everyone is squeezed' },
    solo: (w, t) => t ? 'More than a twin bed' : 'A bed of your own', feet: (h, x) => x >= 0 ? `At ${h}, only ${x} of length to spare` : `At ${h}, you are taller than this bed is long`,
    vs: (a, b) => `${a} vs ${b}`, same: 'Same width', vsv: (a, x, b, y) => `${a}: ${x} each. ${b}: ${y} each.`, vsv1: (a, x, b, y) => `${a}: ${x} wide. ${b}: ${y} wide.`, longer: x => `, ${x} longer`, shorter: x => `, ${x} shorter`,
    side: 'each side', rv: { no: r => `Does not fit in ${r}`, tight: g => `Tight. ${g} to walk is the usual advice`, ok: g => `Room to walk (${g} or more)`, foot: x => `${x} at the foot` },
    cap: { catfoot: 'The cat arrives', catacross: 'The cat goes sideways', catlane: 'The cat takes the middle', catpillow: 'The cat takes the pillows', catbelly: 'Belly up', catslant: 'Diagonal cat', catcurl: 'The cat curls up',
      dogfoot: 'The dog starts at your feet', doglane: 'The dog moves up', dogacross: 'The dog goes sideways', dogslant: 'The dog stretches out', dogbelly: 'Belly up', dogcurl: 'The dog curls up', steal: { p0: 'You pull the blanket over', p1: 'Your partner takes the blanket', p2: 'Number three takes the blanket' }, kick: { p0: 'You kick the blanket down', p1: 'Your partner kicks the blanket down', p2: 'Number three kicks the blanket down' }, bed: 'Lights out', up: 'Morning' },
    res: { more: (a, b) => `${a} got more bed than ${b}.`, got: (a, p) => `${a} got ${p}% of the bed.`, felt: (a, p) => `${a} got ${p}% of the bed. It felt like more.`, won: (a, p) => `${a} won the night: ${p}% of the bed.`, draw: 'A tie. Nobody will believe it.', solo: 'The whole bed. Lucky.', peak: (a, p, h) => `At ${h}, ${a.toLowerCase()} had ${p}% of the bed.`, low: (a, p, h) => `At ${h}, ${a === 'You' ? 'you were' : a.toLowerCase() + ' was'} down to ${p}% of the bed.` },
    the: { p0: 'You', p1: 'Your partner', p2: 'Number three', k0: 'The kid', k1: 'Kid 2', c0: 'The cat', c1: 'Cat 2', d0: 'The dog', d1: 'Dog 2' }, obj: { p0: 'you', p1: 'your partner', p2: 'number three' },
    turned: n => `Turned over ${n} times`, resnote: 'A simulated night. Bodies and beds are to scale and people turn as often as in a sleep study; the rest is luck.', bed: 'bed',
    drag: 'Drag to look around', am: (h, m) => { const x = (23 + h) % 24; return `${x % 12 || 12}:${String(m).padStart(2, '0')} ${x < 12 ? 'AM' : 'PM'}`; },
    aboutH: 'How it is worked out', nogl: 'The 3D picture needs WebGL. The numbers still work.',
    aboutB: `<p>Everything is drawn to scale: the mattress, the people at the height you set, the animals.</p>
<h3>Bed sizes</h3><p>Standard US sizes from the <a href="https://bettersleep.org/mattress-education/mattress-sizes/" rel="noopener">Better Sleep Council</a>, the consumer side of the mattress makers' association. It lists a full as 53 inches wide; most stores say <a href="https://www.sleepfoundation.org/mattress-sizes" rel="noopener">54</a>, which is used here. Real mattresses can be half an inch or more off.</p>
<h3>Width for each</h3><p>Kids and animals take the strip they need lying straight; the adults share the rest evenly. A dog or cat flat on its side with its legs out takes a strip as wide as it is tall at the shoulder, so that is the number used: French bulldog 12, beagle 14, Labrador 23, Great Dane 30 inches (middle of the <a href="https://www.akc.org/dog-breeds/" rel="noopener">AKC</a> ranges), cat 10 (<a href="https://en.wikipedia.org/wiki/Cat#Size" rel="noopener">Wikipedia</a>). Shoulder widths come from the <a href="https://www.openlab.psu.edu/ansur2/" rel="noopener">ANSUR II</a> body survey of 6,068 people; the starting heights are the <a href="https://www.cdc.gov/nchs/fastats/body-measurements.htm" rel="noopener">US averages</a>.</p>
<h3>The night</h3><p>A simulation, not a recording. Sleepers change position about 1.6 times an hour and spend a bit over half the night on their side, as measured in a <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5677378/" rel="noopener">study of 664 people</a>. Who goes where, and what the animals do, is chance. Every spot on the bed counts for whoever is nearest, checked every 10 minutes. Animals curl up and lie at the foot for part of the night, so their share is usually smaller than the strip they take stretched out.</p>
<h3>Could fall off</h3><p>A sleeper gets the mark when three things hold: they are within 4 inches of an edge, nobody lies further out beside them, and the width they have (the number on the ruler) is less than they need to turn over, 1.2 times their shoulder width for a person or child, or their height at the shoulder for a cat or dog. The same rule is used for the bed as you set it up, for every moment of the night and for the morning. It is an estimate from the drawing, not safety advice.</p>
<h3>Room</h3><p>The headboard stands in the middle of one wall. 24 inches to walk is the advice of the <a href="https://www.sleepfoundation.org/mattress-sizes" rel="noopener">Sleep Foundation</a>. Doors, closets and the bed frame are not counted; a frame adds a few inches.</p>
<h3>Babies</h3><p>Not shown on purpose: the American Academy of Pediatrics says <a href="https://www.healthychildren.org/English/ages-stages/baby/sleep/Pages/a-parents-guide-to-safe-sleep.aspx" rel="noopener">never share a bed with a baby</a> under one.</p>
<p class="mut">This page counts visits and which features are used, without personal data. Made by <a href="https://x.com/yizhou_yu" rel="noopener">@yizhou_yu</a>. 3D library: three.js (MIT). The adults' faces start from Blender Studio's <a href="https://studio.blender.org/training/human-base-meshes/" rel="noopener">Human Base Meshes</a> (CC0, free for any use); the rest of the bodies, the hair, the children, cats, dogs, the bed and its fabrics are drawn by this page's own code.</p>`,
    fall: { person: a => `${a} could roll off`, kid: a => `${a} could roll off`, cat: a => `${a} could slip off`, dog: a => `${a} could slip off` }, fallS: { person: 'Could roll off', kid: 'Could roll off', cat: 'Could slip off', dog: 'Could slip off' },
    edgeS: t => `${t} close to falling off`, dur: h => { const m = Math.round(h * 6) * 10, a = Math.floor(m / 60), b = m % 60; return (a ? a + ' h' : '') + (a && b ? ' ' : '') + (b ? b + ' min' : ''); }, dimW: x => `${x} wide`, dimL: x => `${x} long`,
    more1: 'Mattress sizes', thBed: 'Size', thIn: 'Inches (width × length)', thCm: 'Centimeters (width × length)', thFt: 'Feet', thTwo: 'Two people get', q: 'Questions people ask', qnote: '', foot: 'Mattress only; a frame adds a few inches. Sources are in About.',
  },
  zh: {
    title: '床有多大：两个人、孩子、猫狗一起睡，3D 看', home: '← 全部 demo', about: '说明', copy: '复制链接', copied: '已复制', lang: '英文',
    h1: '一家人睡上去，床到底有多大？',
    beds: { twin: 'Twin', txl: 'Twin XL', full: 'Full', queen: 'Queen', king: 'King', cal: 'Cal King', tw2: '两张 Twin', tx2: '两张 Twin XL' },
    who: { p0: '你', p1: '另一半', p2: '第三人', k0: '孩子', k1: '老二', c0: '猫', c1: '猫 2', d0: '狗', d1: '狗 2' },
    add: { p: '人', k: '孩子', c: '猫', d: '狗' }, addA: '加：', remove: '移走', height: '身高', dogs: { s: '小型', m: '中型', l: '大型', xl: '巨型' }, dogsE: { s: '法斗', m: '比格', l: '拉布拉多', xl: '大丹' },
    each: '每人', forYou: '你一个人有', night: '睡一晚看看', again: '再睡一晚', replay: '看这一晚', skip: '跳过', save: '存图', back: '回到床上',
    cmp: '和哪张比', room: '放进卧室', none: '不比', noroom: '不放', over: '叠着看', sideby: '并排看', turn: '床转个方向', unit: { in: '英寸', cm: '厘米' },
    size: (n, d) => `${n} · ${d}`,
    v: { twin: () => '相当于每人一张 Twin 单人床', less: x => `比一张 Twin 单人床窄 ${x}`, crib: c => `差不多是一张婴儿床垫的宽度（${c}）`, tight: c => `比婴儿床垫还窄（${c}）`, none: c => `比你的肩膀还窄（${c}）`, full: '人和动物太多，床不够宽，大家都被挤窄了' },
    solo: (w, t) => t ? '比 Twin 单人床还宽' : '一个人睡一张床', feet: (h, x) => x >= 0 ? `身高 ${h}，长度只剩 ${x}` : `身高 ${h}，比床还长`,
    vs: (a, b) => `${a} 和 ${b}`, same: '一样宽', vsv: (a, x, b, y) => `${a} 每人 ${x}，${b} 每人 ${y}`, vsv1: (a, x, b, y) => `${a} 宽 ${x}，${b} 宽 ${y}`, longer: x => `，长 ${x}`, shorter: x => `，短 ${x}`,
    side: '两边各剩', rv: { no: r => `${r} 的房间放不下`, tight: g => `偏挤，通常建议留 ${g} 走路`, ok: g => `走得开（不少于 ${g}）`, foot: x => `床尾剩 ${x}` },
    cap: { catfoot: '猫来了', catacross: '猫横过来了', catlane: '猫占了中间', catpillow: '猫占了枕头', catbelly: '猫翻肚皮', catslant: '猫斜着睡', catcurl: '猫蜷成一团',
      dogfoot: '狗先睡在脚边', doglane: '狗挪上来了', dogacross: '狗横过来了', dogslant: '狗伸了个懒腰', dogbelly: '狗翻肚皮', dogcurl: '狗蜷起来了', steal: { p0: '你把被子扯过去了', p1: '另一半抢走了被子', p2: '第三人抢走了被子' }, kick: { p0: '你把被子踢下去了', p1: '另一半踢了被子', p2: '第三人踢了被子' }, bed: '关灯', up: '天亮了' },
    res: { more: (a, b) => `${a}占的床比${b}还多。`, got: (a, p) => `${a}占了 ${p}% 的床。`, felt: (a, p) => `${a}占了 ${p}% 的床，感觉不止。`, won: (a, p) => `${a}赢了：占了 ${p}% 的床。`, draw: '平手。说出去没人信。', solo: '整张床都是你的。', peak: (a, p, h) => `${h}，${a}占了 ${p}% 的床。`, low: (a, p, h) => `${h}，${a}只剩 ${p}% 的床。` },
    the: { p0: '你', p1: '另一半', p2: '第三人', k0: '孩子', k1: '老二', c0: '猫', c1: '猫 2', d0: '狗', d1: '狗 2' }, obj: { p0: '你', p1: '另一半', p2: '第三人' },
    turned: n => `翻身 ${n} 次`, resnote: '这一晚是模拟的：身体和床按真实尺寸，翻身次数按睡眠研究，其余靠运气。', bed: '床',
    drag: '拖动可以换角度', am: (h, m) => { const x = (23 + h) % 24; return `${x < 6 ? '凌晨' : x < 12 ? '早上' : '晚上'} ${x % 12 || 12}:${String(m).padStart(2, '0')}`; },
    aboutH: '怎么算的', nogl: '3D 画面需要 WebGL，数字仍然能用。',
    aboutB: `<p>画面全部按真实比例：床垫、按你设的身高画的人、猫和狗。</p>
<h3>床的尺寸</h3><p>美国标准尺寸，来自床垫行业协会面向消费者的 <a href="https://bettersleep.org/mattress-education/mattress-sizes/" rel="noopener">Better Sleep Council</a>。它写 Full 宽 53 英寸，多数商家写 <a href="https://www.sleepfoundation.org/mattress-sizes" rel="noopener">54</a>，这里用 54。实物可能差半英寸或更多。</p>
<h3>每人多宽</h3><p>孩子和动物按躺直需要的宽度算，剩下的由大人平分。猫狗侧躺、腿伸直时，占的宽度就是肩高，所以用肩高：法斗 12、比格 14、拉布拉多 23、大丹 30 英寸（<a href="https://www.akc.org/dog-breeds/" rel="noopener">AKC</a> 范围的中间值），猫 10 英寸（<a href="https://en.wikipedia.org/wiki/Cat#Size" rel="noopener">维基百科</a>）。肩宽来自 6,068 人的 <a href="https://www.openlab.psu.edu/ansur2/" rel="noopener">ANSUR II</a> 人体测量；开始时的身高是<a href="https://www.cdc.gov/nchs/fastats/body-measurements.htm" rel="noopener">美国平均身高</a>。</p>
<h3>这一晚</h3><p>是模拟，不是录像。人每小时大约换 1.6 次姿势，一半多的时间侧睡，来自一项 <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5677378/" rel="noopener">664 人的研究</a>。谁挪到哪里、猫狗做什么，是随机的。床上每一处算给离它最近的那位，每 10 分钟数一次。</p>
<h3>可能掉下床</h3><p>同时满足三条就会标出来：离床边不到 4 英寸，外侧没有别人挡着，能用的宽度（尺子上的数字）不够翻身：人和孩子是肩宽的 1.2 倍，猫狗是肩高。摆好的床、夜里每一刻、早上的结果都用同一条规则。这是按画面估算的，不是安全建议。</p>
<h3>卧室</h3><p>床头靠一面墙的正中。留 24 英寸走路是 <a href="https://www.sleepfoundation.org/mattress-sizes" rel="noopener">Sleep Foundation</a> 的建议。没有算门、衣柜和床架；床架会再宽几英寸。</p>
<h3>婴儿</h3><p>故意没放：美国儿科学会建议<a href="https://www.healthychildren.org/English/ages-stages/baby/sleep/Pages/a-parents-guide-to-safe-sleep.aspx" rel="noopener">不要和一岁以下的婴儿同床</a>。</p>
<p class="mut">本页匿名统计访问次数和用了哪些功能，不记录个人信息。作者 <a href="https://x.com/yizhou_yu" rel="noopener">@yizhou_yu</a>。3D 库：three.js（MIT）。大人的脸以 Blender Studio 的 <a href="https://studio.blender.org/training/human-base-meshes/" rel="noopener">Human Base Meshes</a>（CC0，可自由使用）为底；其余身体、头发、孩子、猫狗、床和布料都由本页自己的代码生成。</p>`,
    fall: { person: a => `${a}可能滚下床`, kid: a => `${a}可能滚下床`, cat: a => `${a}可能掉下床`, dog: a => `${a}可能掉下床` }, fallS: { person: '可能掉下床', kid: '可能掉下床', cat: '可能掉下床', dog: '可能掉下床' },
    edgeS: t => `${t}差点掉下床`, dur: h => { const m = Math.round(h * 6) * 10, a = Math.floor(m / 60), b = m % 60; return (a ? a + ' 小时' : '') + (a && b ? ' ' : '') + (b ? b + ' 分钟' : ''); }, dimW: x => `宽 ${x}`, dimL: x => `长 ${x}`,
    more1: '床垫尺寸', thBed: '规格', thIn: '英寸（宽 × 长）', thCm: '厘米（宽 × 长）', thFt: '英尺', thTwo: '两人各得', q: '大家常问的', qnote: '（英文页面）', foot: '只算床垫，床架会再宽几英寸。出处在「说明」里。',
  },
};
