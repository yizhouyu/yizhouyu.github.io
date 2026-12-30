// Where we have been: the only file to edit when the map needs a new place.
//
// One row per trip. To add a trip, copy a row and change it:
//
//   { when: '2027-04', where: ['JPN'], zh: '东京、京都', en: 'Tokyo, Kyoto' },
//
//   One trip that covered several places: give each place its own words, so that opening a state or a country
//   shows only what we saw there (never Portland under Washington):
//
//   { when: '2023-09', where: {
//       'US-WA': { zh: '西雅图、雷尼尔山', en: 'Seattle, Mount Rainier' },
//       'US-OR': { zh: '波特兰', en: 'Portland', vlog: 'https://…' } } },
//
//   when    'YYYY-MM' the month the trip started. 'YYYY' if only the year is known. '' if unknown: then no date is shown
//           (never a placeholder). If you know it only in words, add about: { zh: '中学时', en: 'In middle school' }.
//   to      optional 'YYYY-MM', only when the trip ran into another month.
//   where   every place the trip lights up: a list when there is one place (or one text fits all of them),
//           or { code: { zh, en, vlog } } when the trip covered several places.
//             countries: ISO 3166-1 alpha-3, as in data/places.json ('MEX', 'JPN', 'CAN')
//             US states: 'US-' + postal code ('US-NY', 'US-CA', 'US-DC'); Puerto Rico 'PRI', US Virgin Islands 'VIR'
//             Chinese provinces: 'CN-' + two letters, as in data/cn-provinces.json ('CN-SH', 'CN-JS', 'CN-XJ')
//           A state, a province or a US territory also lights up its country on the world map.
//           For the United States and China always use the state or province code when it is known.
//   zh, en  what we saw, in a few words ('' when all we know is that one of us has been). Name only sights that are inside that place: check the state or the side
//           of the border (Lake Tahoe, the Columbia River Gorge, Death Valley) before writing it down.
//   vlog    optional link to the video or playlist of that trip.
//   who     leave out when the two of us went together.
//           'both' when each of us has been but not (or not known to be) on the same trip.
//           'me' or 'wife' when one of us went (shown as "I went" / "my wife went").
//           The map starts with the places both of us have been to; "only me" and "only my wife" are the other two views.
//   home    true for a place we grew up in (no date needed; add who: 'me' or 'wife' if only one of us did).
//           It lights the place but is not a trip together.
//
// Rules: only places we really set foot in. A booking, a plan or an airport transfer does not count.
// Nothing else needs updating: counts, percentages, colours and both maps are worked out from these rows.

const yt = id => 'https://www.youtube.com/watch?v=' + id;
const list = id => 'https://www.youtube.com/playlist?list=' + id;
const from = (video, playlist) => yt(video) + '&list=' + playlist.split('list=')[1]; // a regional playlist, opened at this place's first video
const PL = {
  east: list('PLRiAfpSsHcGg'), california: list('PLDGc-ufziWLg'), florida: list('PLeM_dltYVHw8'), southwest: list('PLQ2mgRpDUmrY'),
  alaska: list('PLH614kb8gz2I'), northwest: list('PLcz_DpnqfB9o'), caribbean: list('PLONyvYxU0_O0'), newMexico: list('PLEGANIJ4IkFc'),
  colorado: list('PLEA312DsdaQM'), texas: list('PLDANEe7N_dAs'), hawaii: list('PLI-LeDQoTS1E'), mexico: list('PLXLQByaYUN2Y'), china: list('PLKzEOy0WNb3o'),
  guatemalaBelize: list('PLF-wsfoWAFfU'),
};

// The country we live in. On the world map, the list of years offers a year only if we went somewhere else that year.
export const HOME = 'USA';

export const TRIPS = [
  // home
  { home: true, where: ['CHN'], zh: '我们俩都在这里长大', en: 'Where we both grew up' },
  { home: true, where: ['CN-SH'], who: 'me', zh: '我在这里长大', en: 'Where I grew up' },
  // China, by province: each of us has been (never on the same trip), only me, only my wife
  { when: '', where: ['CN-JS'], who: 'both', zh: '南京、苏州', en: 'Nanjing, Suzhou' },
  { when: '', where: ['CN-SH', 'CN-ZJ', 'CN-GS', 'CN-SC', 'CN-YN', 'CN-HI', 'CN-BJ', 'CN-HK', 'CN-MO'], who: 'both', zh: '', en: '' },
  { when: '', where: ['CN-XJ', 'CN-GZ'], who: 'me', zh: '', en: '' },
  { when: '', where: ['CN-QH', 'CN-HL', 'CN-CQ', 'CN-SN', 'CN-GX', 'CN-GD', 'CN-HN', 'CN-HB', 'CN-JX', 'CN-AH', 'CN-FJ', 'CN-SD', 'CN-LN'], who: 'wife', zh: '', en: '' },
  // other countries without dates
  { when: '', where: ['CAN', 'CHE', 'ITA', 'AUT', 'VAT'], who: 'both', zh: '', en: '' },
  { when: '', where: ['IDN', 'THA', 'LIE'], who: 'me', zh: '', en: '' },
  { when: '', where: ['JPN', 'AUS', 'NZL', 'GBR', 'DEU', 'NLD', 'HUN', 'ESP', 'PRT', 'EST', 'FIN', 'SVK', 'FRA'], who: 'wife', zh: '', en: '' },
  { when: '', where: ['CZE'], who: 'wife', zh: '布拉格', en: 'Prague' },

  // 2022
  { when: '2022-01', where: ['US-NY'], who: 'me', zh: 'Belleayre 滑雪（卡茨基尔山）', en: 'Snowboarding at Belleayre Mountain in the Catskills', vlog: yt('4eufAVqVWKE') },
  { when: '2022-09', where: ['US-NY'], zh: '长岛', en: 'Long Island' },
  { when: '2022-10', where: ['US-MA'], zh: '波士顿，自由之路 16 站走完', en: 'Boston, all 16 stops of the Freedom Trail', vlog: yt('pXDhKdXyaj8') },
  { when: '2022-11', where: ['US-FL'], zh: '坐 28 小时火车卧铺到迈阿密，第一次玩尾波滑水（wakeboarding）', en: 'Miami by the 28-hour Amtrak sleeper, first try at wakeboarding', vlog: PL.florida },
  { when: '2022-12', to: '2023-01', where: ['US-VT'], zh: '在 Stowe 和 Killington 滑雪', en: 'Snowboarding at Stowe and Killington', vlog: yt('aWYfldx7ioI') },

  // 2023
  { when: '2023-02', where: ['US-NY'], zh: 'Beacon 的 Dia 美术馆', en: 'Dia Beacon, in Beacon', vlog: yt('0Jnd890paRQ') },
  { when: '2023-04', where: {
    'US-SC': { zh: '查尔斯顿（彩虹街、Magnolia 庄园）', en: 'Charleston (Rainbow Row, Magnolia Plantation)', vlog: yt('iZZLKs8CVtY') },
    'US-GA': { zh: '萨凡纳（老城、Mrs. Wilkes 餐厅）', en: "Savannah (the old town, lunch at Mrs. Wilkes')", vlog: yt('Qb1phR891Zc') } } },
  { when: '2023-04', where: ['US-NY'], zh: '回伊萨卡（康奈尔、瀑布、酒庄）', en: 'Back to Ithaca (Cornell, waterfalls, wineries)', vlog: yt('5LdfM2CWLG0') },
  { when: '2023-06', where: ['US-CA'], zh: '硅谷和湾区、金门大桥、太浩湖加州一侧（Palisades 滑雪、Tahoe City）', en: 'Silicon Valley and the Bay Area, the Golden Gate, the California side of Lake Tahoe (skiing at Palisades, Tahoe City)', vlog: yt('QeF9sSZg6yg') },
  { when: '2023-09', where: {
    'US-WA': { zh: '西雅图、圣胡安岛看虎鲸、雷尼尔山', en: 'Seattle, orcas off San Juan Island, Mount Rainier', vlog: from('nL7GjsUOoYU', PL.northwest) },
    'US-OR': { zh: '波特兰、马特诺玛瀑布、胡德山', en: 'Portland, Multnomah Falls, Mount Hood', vlog: from('Zouw1EQqEWU', PL.northwest) } } },
  { when: '2023-10', where: {
    'US-DC': { zh: '乔治城大学、白宫、林肯纪念堂', en: 'Georgetown University, the White House, the Lincoln Memorial', vlog: yt('k052TcU95oI') },
    'US-VA': { zh: '仙纳度国家公园、卢雷岩洞', en: 'Shenandoah National Park, Luray Caverns', vlog: yt('exe-rPi04Vs') } } },
  { when: '2023-11', where: ['US-MA'], zh: '波士顿', en: 'Boston' },
  { when: '2023-12', where: ['US-FL'], zh: '好莱坞和劳德代尔堡（吉他酒店）', en: 'Hollywood and Fort Lauderdale (the Guitar Hotel)', vlog: yt('JSwMvNbGVtk') },

  // 2024
  { when: '2024-03', where: ['US-TX'], zh: '达拉斯、沃斯堡、圣安东尼奥、奥斯汀', en: 'Dallas, Fort Worth, San Antonio, Austin', vlog: PL.texas },
  { when: '2024-07', where: ['US-NY'], zh: '阿迪朗达克（普莱西德湖、Indian Head、哈德逊河漂流）', en: 'Adirondacks (Lake Placid, Indian Head, rafting the Hudson)', vlog: yt('T60tq9GbsSQ') },
  { when: '2024-10', where: ['US-CT'], zh: '纽黑文的耶鲁', en: 'Yale, in New Haven', vlog: yt('m2_gSdYiEFw') },
  { when: '2024-11', to: '2024-12', where: ['PRI'], zh: '圣胡安老城、El Yunque 雨林、库莱布拉岛、别克斯岛荧光海', en: 'Old San Juan, El Yunque, Culebra, the bioluminescent bay on Vieques', vlog: PL.caribbean },
  { when: '2024-12', to: '2025-01', where: ['US-AZ'], zh: '塞多纳跨年、羚羊峡谷、陨石坑、图森', en: 'New Year in Sedona, Antelope Canyon, Meteor Crater, Tucson', vlog: PL.southwest },

  // 2025
  { when: '2025-04', where: {
    'US-UT': { zh: '拱门、峡谷地、布莱斯峡谷、锡安四个国家公园', en: 'Arches, Canyonlands, Bryce Canyon and Zion national parks', vlog: from('6axgAbD-ihA', PL.southwest) },
    'US-NV': { zh: '拉斯维加斯', en: 'Las Vegas', vlog: from('7gRTSGXDnuw', PL.southwest) } } },
  { when: '2025-06', where: ['US-NY'], zh: '康奈尔校友返校（伊萨卡）', en: 'Cornell reunion in Ithaca' },
  { when: '2025-07', where: ['US-CO'], zh: '落基山国家公园、派克峰', en: 'Rocky Mountain National Park, Pikes Peak', vlog: PL.colorado },
  { when: '2025-08', to: '2025-09', where: ['US-AK'], zh: '直升机上冰川、Brooks Falls 看熊、Seward 钓大比目鱼', en: 'A glacier by helicopter, bears at Brooks Falls, halibut out of Seward', vlog: PL.alaska },
  { when: '2025-10', where: ['US-NJ'], zh: '普林斯顿和狼犬农场', en: 'Princeton and a wolfdog farm', vlog: yt('qorUBMpWgAk') },
  { when: '2025-11', where: ['US-FL'], zh: '坦帕、Crystal River 看海牛、萨拉索塔', en: 'Tampa, manatees at Crystal River, Sarasota', vlog: PL.florida },
  { when: '2025-12', where: ['US-NM'], zh: '圣菲、查科峡谷、白沙、卡尔斯巴德洞窟、罗斯威尔', en: 'Santa Fe, Chaco Canyon, White Sands, Carlsbad Caverns, Roswell', vlog: PL.newMexico },
  { when: '2025-12', where: ['US-CA'], zh: '约书亚树过圣诞、拉霍亚、马里布', en: 'Christmas in Joshua Tree, La Jolla, Malibu', vlog: PL.california },

  // 2026
  { when: '2026-03', where: ['VIR'], zh: '圣约翰岛和海龟浮潜、圣托马斯、圣克罗伊', en: 'St. John (snorkelling with sea turtles), St. Thomas, St. Croix', vlog: from('IY2jiy3MTCY', PL.caribbean) },
  { when: '2026-05', where: ['US-HI'], zh: '大岛、茂宜、可爱岛、欧胡', en: "The Big Island, Maui, Kauai, O'ahu", vlog: PL.hawaii },
  { when: '2026-05', to: '2026-07', where: ['US-CA'], zh: '在旧金山住了一个多月（恶魔岛、Point Reyes、Muir Woods）', en: 'Just over a month in San Francisco (Alcatraz, Point Reyes, Muir Woods)', vlog: yt('Fl9JNqZG5ho') },
  { when: '2026-07', where: ['US-CA'], zh: '红杉和国王峡谷国家公园', en: 'Sequoia and Kings Canyon', vlog: yt('FykPeJM-hCA') },
  { when: '2026-09', where: ['MEX'], zh: '墨西哥城（宪法广场、人类学博物馆）、特奥蒂瓦坎', en: 'Mexico City (the Zócalo, the Anthropology Museum), Teotihuacan', vlog: PL.mexico },
  { when: '2026-10', where: {
    'US-CA': { zh: '橙县、死亡谷（恶水盆地）', en: 'Orange County, Death Valley (Badwater Basin)', vlog: yt('ZylshBCYz2w') },
    'US-NV': { zh: '拉斯维加斯', en: 'Las Vegas', vlog: yt('ZylshBCYz2w') } } },
  { when: '2026-10', to: '2026-11', who: 'me', where: {
    'CN-SH': { zh: '南京路、外滩', en: 'Nanjing Road, the Bund', vlog: PL.china },
    'CN-ZJ': { zh: '杭州', en: 'Hangzhou', vlog: yt('T3kvUaB5mac') } } },
  { when: '2026-11', where: ['GTM'], zh: '安提瓜、阿卡特南戈火山（山上过夜）、弗洛雷斯、蒂卡尔', en: 'Antigua, a night on Acatenango volcano, Flores, Tikal', vlog: from('BAY8S_454bY', PL.guatemalaBelize) },
  { when: '2026-11', to: '2026-12', where: ['BLZ'], zh: '圣伊格纳西奥、ATM 洞穴、苏南图尼奇玛雅遗址、飞越大蓝洞', en: 'San Ignacio, the ATM cave, Xunantunich, a flight over the Great Blue Hole', vlog: from('cK8zgxPUNjA', PL.guatemalaBelize) },

  // only one of us (when: '' = no date written yet)
  { when: '', about: { zh: '中学时', en: 'In middle school' }, where: ['FRA'], who: 'me', zh: '学校组织的旅行；另外和父母去过一次', en: 'A school trip; another time with my parents' },
  { when: '', where: ['US-OH'], who: 'me', zh: '在这里考的驾照', en: 'Where I got my driving licence' },
  { when: '', where: ['US-IL'], who: 'me', zh: '芝加哥', en: 'Chicago' },
  { when: '', where: ['US-IL'], who: 'wife', zh: '', en: '' },
  { when: '', where: ['US-PA'], who: 'me', zh: '费城', en: 'Philadelphia' },
  { when: '2022-06', where: ['US-LA'], who: 'wife', zh: '新奥尔良', en: 'New Orleans' },
  { when: '2015-07', to: '2015-08', where: ['US-MI'], who: 'me', zh: '在安娜堡的密歇根大学读夏校', en: 'Summer school at the University of Michigan in Ann Arbor' },
  { when: '', where: ['US-MD', 'US-WY', 'US-ID', 'US-MT', 'US-RI'], who: 'me', zh: '', en: '' },
  { when: '', where: ['US-ME', 'US-MD', 'US-PA'], who: 'wife', zh: '', en: '' },
  { when: '2024-08', where: ['CHN'], who: 'wife', zh: '回国', en: 'A trip back' },
];
