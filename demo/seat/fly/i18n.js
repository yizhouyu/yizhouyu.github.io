// Words of the interactive version shared by every airport; the airport's own words are in its scene.json (airports/fly.json 'text').
// Budget (owner, 2026-12-31): what a chapter shows before any click, task and explanation, stays within 25 English words.
export const T = {
  en: {
    lang: '中文', all: '← All demos', ports: 'Airports', land: 'Landing at', off: 'Taking off from', title: 'Landing at {ap}: which side of the plane?', load: 'Loading the view…', err: 'The view could not load. The answer is on the airport page:', noGL: 'This browser cannot draw the 3D view. The answer:',
    seatL: 'Left', seatR: 'Right', seatLs: 'seat A', seatRs: 'seat F or K', shOpen: 'Pull up the shade', shClose: 'Pull it down',
    toLand: '{t} to landing', sinceOff: '{t} since take-off', landed: 'Landed', skipLand: 'Skip to landing', skip: 'Skip to the answer', ch: 'Chapter {n} of 3',
    c1ok: '{side} side. The city stayed in this window for about {t}.', sideL: 'Left', sideR: 'Right', c1no: 'Not this time: the city was in the other window. Both shades are up now.',
    again: 'Watch again', n1: 'Next: other places', n1w: 'Next: other winds', n1m: 'Next: other months', neither: 'Neither side: {n}%', aboutB: '{months} are drawn with a real landing from another month: the sample has none of those months that misses the city. The percentages are not affected.', c2m: 'Slide along the year. Which month do you land?', c2mlab: 'Month of landing', c3m: 'Any month. Book a seat for 100 real landings.',
    c2p: 'Drag the plane round the ring. Where do you come from?', c2lab: 'Coming from', c2w: 'Turn the wind round the ring. Where is it from?', c2wlab: 'Wind from', c3w: 'Any day, any wind. Book a seat for 100 real landings.', n2: 'Next: book a seat', noFlights: 'No flights from here',
    c3p: 'You fly in from anywhere. Book a seat for 100 real landings.', c3r: 'The better view on {n} of 100. Left {L}, right {R}, the same {B}.', c3ok: 'Good pick.', c3no: 'The other side wins here.', c3even: 'Nearly a tie.', c2both: 'Both sides happen here. Watch each flight.',
    n3: 'See the answer', retry: 'Try again: taking off', c3d: 'Taking off from {city}: pick a seat for 100 real take-offs.',
    save: 'Save image', link: 'Copy link', copied: 'Link copied', change: 'Change airport', numbers: 'Read the numbers →', more: 'More', watch: 'Watch a whole landing', how: 'How this was worked out', sun: 'Which side has the sun? →', restart: 'Start over',
    fly: 'Fly it', pick: 'Which airport?', other: 'Numbers only (no 3D yet)', ny: 'New York', nyx: 'Newark, JFK, LaGuardia', close: 'Close',
    north: 'N', ten: '10 km', min: '{n} min', sec: '{n} s', card: 'Which side of the plane',
    about: ['This is {city}: the ground, the water and the hills to scale ({src}). The landmarks have their published sizes, not enlarged.', 'The flights are real ones, recorded by the receivers of adsb.lol on {days} days spread over a year. The numbers are those of the airport page: {n} landings and take-offs, how often each side had the better view.', 'Counted anonymously: which chapter you reach, your guess right or wrong, the place you pick in chapter 2, the seat you book, the buttons. Never anything typed, your position or a month.'],
    aboutH: 'How this was worked out', desc: 'Two airliner windows. Out of them, {city} as you land.'
  },
  zh: {
    lang: 'EN', all: '← 全部 demo', ports: '机场', land: '降落在', off: '起飞离开', title: '降落{ap}：坐飞机哪一边？', load: '正在加载窗外的景色…', err: '景色没能加载。答案在机场页上：', noGL: '这个浏览器画不出 3D。答案：',
    seatL: '左边', seatR: '右边', seatLs: 'A 座', seatRs: 'F 或 K 座', shOpen: '拉起遮光板', shClose: '放下遮光板',
    toLand: '离落地还有 {t}', sinceOff: '起飞后 {t}', landed: '落地了', skipLand: '直接到落地', skip: '直接看答案', ch: '第 {n} 章，共 3 章',
    c1ok: '对，{side}。城市在这扇窗外停留了约 {t}。', sideL: '左边', sideR: '右边', c1no: '这次没猜中：城市在另一扇窗外。两扇遮光板都拉起来了。',
    again: '再看一遍', n1: '下一步：换个地方飞来', n1w: '下一步：换个风向', n1m: '下一步：换个月份', neither: '两边都看不到 {n}%', aboutB: '{months}的样本里没有两边都看不到城市的降落，3D 用的是别的月份的真实航班；百分比不受影响。', c2m: '沿着一年滑过去：你哪个月降落？', c2mlab: '降落的月份', c3m: '不管哪个月。为 100 次真实降落订一个座位。',
    c2p: '拖着小飞机绕圈走：你从哪里飞来？', c2lab: '从这里飞来', c2w: '拖着风绕圈走：风从哪边来？', c2wlab: '风从这边来', c3w: '不管哪天、刮什么风。为 100 次真实降落订一个座位。', n2: '下一步：订座位', noFlights: '这边没有航班',
    c3p: '不管从哪飞来。为 100 次真实降落订一个座位。', c3r: '100 次里有 {n} 次你这边看得更好。左 {L}，右 {R}，一样 {B}。', c3ok: '选得好。', c3no: '这里是另一边赢。', c3even: '两边差不多。', c2both: '这里两边都常见，两条都看看。',
    n3: '看答案', retry: '再试一次：起飞', c3d: '从{city}起飞：为 100 次真实起飞订一个座位。',
    save: '存图', link: '复制链接', copied: '已复制', change: '换机场', numbers: '看数字 →', more: '更多', watch: '看一趟完整的降落', how: '这是怎么算的', sun: '哪边晒太阳？→', restart: '从头再来',
    fly: '飞一趟', pick: '去哪个机场？', other: '只有数字（还没有 3D）', ny: '纽约', nyx: '纽瓦克、肯尼迪、拉瓜迪亚', close: '关闭',
    north: '北', ten: '10 公里', min: '{n} 分钟', sec: '{n} 秒', card: '坐飞机哪一边',
    about: ['这是{city}：地面、水面和山都按真实比例（{src}）。地标按公开的尺寸做，没有放大。', '航班是真的，来自 adsb.lol 的接收站，一年里分散的 {days} 天。数字和机场页一样：{n} 次降落和起飞里，每一边有多少次看得更好。', '匿名统计：走到第几章、猜对还是猜错、第 2 章选了哪个地方、订了哪一边、点了哪些按钮。从不记录打的字、你的位置或月份。'],
    aboutH: '这是怎么算的', desc: '两扇飞机窗。窗外是降落时的{city}。'
  }
};
export const fmt = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
