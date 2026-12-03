// Where we have been: the only file to edit when the map at /been/ needs a new place.
//
// One row per trip. To add a trip, copy a row and change it:
//
//   { when: '2027-04', where: ['JPN'], zh: '东京、京都', en: 'Tokyo, Kyoto' },
//
//   when    'YYYY-MM' the month the trip started. 'YYYY' if only the year is known, '' if unknown
//           (then say what is known in `about`, e.g. about: { zh: '2022 年以前', en: 'before 2022' }).
//   to      optional 'YYYY-MM', only when the trip ran into another month.
//   where   every place the trip lights up.
//             countries and territories: ISO 3166-1 alpha-3, as in been/data/places.json ('MEX', 'JPN', 'PRI')
//             US states: 'US-' + postal code ('US-NY', 'US-CA', 'US-DC'). A state also lights up the United States.
//   zh, en  what we saw, in a few words.
//   vlog    optional link to the video or playlist of that trip.
//   who     leave out when the two of us went together.
//           'me' or 'wife' when only one of us went: shown only after "also places only one of us has been" is switched on.
//   home    true for a place we live in or grew up in (no date needed).
//
// Rules: only places we really set foot in. A booking, a plan or an airport transfer does not count.
// Nothing else needs updating: counts, percentages, colours and both maps are worked out from these rows.

const yt = id => 'https://www.youtube.com/watch?v=' + id;
const list = id => 'https://www.youtube.com/playlist?list=' + id;
const PL = {
  east: list('PLRiAfpSsHcGg'), california: list('PLDGc-ufziWLg'), florida: list('PLeM_dltYVHw8'), southwest: list('PLQ2mgRpDUmrY'),
  alaska: list('PLH614kb8gz2I'), northwest: list('PLcz_DpnqfB9o'), caribbean: list('PLONyvYxU0_O0'), newMexico: list('PLEGANIJ4IkFc'),
  colorado: list('PLEA312DsdaQM'), texas: list('PLDANEe7N_dAs'), hawaii: list('PLI-LeDQoTS1E'), mexico: list('PLXLQByaYUN2Y'), china: list('PLKzEOy0WNb3o'),
};

export const TRIPS = [
  // home
  { home: true, where: ['CHN'], zh: '老家，我们俩都在这里长大', en: 'Where we both grew up' },
  { home: true, where: ['US-NY'], zh: '家在纽约市', en: 'Home: New York City' },

  // 2022
  { when: '2022-09', where: ['US-NY'], zh: '长岛', en: 'Long Island' },
  { when: '2022-10', where: ['US-MA'], zh: '波士顿：自由之路 16 站', en: 'Boston: all 16 stops of the Freedom Trail', vlog: yt('pXDhKdXyaj8') },
  { when: '2022-11', where: ['US-FL'], zh: '迈阿密：28 小时火车卧铺南下，第一次尾波冲浪', en: 'Miami: the 28-hour Amtrak sleeper down, first try at wakeboarding', vlog: PL.florida },
  { when: '2022-12', to: '2023-01', where: ['US-VT'], zh: '佛蒙特滑雪：Stowe 和 Killington', en: 'Vermont snowboarding: Stowe and Killington', vlog: yt('aWYfldx7ioI') },

  // 2023
  { when: '2023-02', where: ['US-NY'], zh: 'Beacon：Dia 美术馆', en: 'Beacon: Dia Beacon', vlog: yt('0Jnd890paRQ') },
  { when: '2023-04', where: ['US-SC', 'US-GA'], zh: '查尔斯顿和萨凡纳', en: 'Charleston and Savannah', vlog: yt('iZZLKs8CVtY') },
  { when: '2023-04', where: ['US-NY'], zh: '回伊萨卡：康奈尔、瀑布、酒庄', en: 'Back to Ithaca: Cornell, waterfalls, wineries', vlog: yt('5LdfM2CWLG0') },
  { when: '2023-06', where: ['US-CA'], zh: '湾区、太浩湖、金门大桥', en: 'Bay Area, Lake Tahoe, the Golden Gate', vlog: yt('QeF9sSZg6yg') },
  { when: '2023-09', where: ['US-WA', 'US-OR'], zh: '西雅图和波特兰：圣胡安岛看虎鲸、雷尼尔山', en: 'Seattle and Portland: orcas off San Juan Island, Mount Rainier', vlog: PL.northwest },
  { when: '2023-10', where: ['US-DC', 'US-VA'], zh: '华盛顿特区、仙纳度国家公园、卢雷岩洞', en: 'Washington DC, Shenandoah, Luray Caverns', vlog: yt('k052TcU95oI') },
  { when: '2023-11', where: ['US-MA'], zh: '波士顿', en: 'Boston' },
  { when: '2023-12', where: ['US-FL'], zh: '好莱坞和劳德代尔堡：吉他酒店', en: 'Hollywood and Fort Lauderdale: the Guitar Hotel', vlog: yt('JSwMvNbGVtk') },

  // 2024
  { when: '2024-03', where: ['US-TX'], zh: '达拉斯、沃斯堡、圣安东尼奥、奥斯汀', en: 'Dallas, Fort Worth, San Antonio, Austin', vlog: PL.texas },
  { when: '2024-07', where: ['US-NY'], zh: '阿迪朗达克：普莱西德湖、Indian Head、哈德逊河漂流', en: 'Adirondacks: Lake Placid, Indian Head, rafting the Hudson', vlog: yt('T60tq9GbsSQ') },
  { when: '2024-10', where: ['US-CT'], zh: '纽黑文：耶鲁', en: 'New Haven: Yale', vlog: yt('m2_gSdYiEFw') },
  { when: '2024-11', where: ['PRI'], zh: '圣胡安老城、El Yunque 雨林、库莱布拉岛、别克斯岛荧光海', en: 'Old San Juan, El Yunque, Culebra, the bioluminescent bay on Vieques', vlog: PL.caribbean },
  { when: '2024-12', to: '2025-01', where: ['US-AZ'], zh: '亚利桑那：塞多纳跨年、羚羊峡谷、陨石坑、图森', en: 'Arizona: New Year in Sedona, Antelope Canyon, Meteor Crater, Tucson', vlog: PL.southwest },

  // 2025
  { when: '2025-04', where: ['US-UT', 'US-NV'], zh: '犹他四个国家公园（拱门、峡谷地、布莱斯、锡安），拉斯维加斯收尾', en: 'Utah: Arches, Canyonlands, Bryce and Zion, ending in Las Vegas', vlog: PL.southwest },
  { when: '2025-07', where: ['US-CO'], zh: '科罗拉多：落基山国家公园、派克峰', en: 'Colorado: Rocky Mountain National Park, Pikes Peak', vlog: PL.colorado },
  { when: '2025-08', where: ['US-AK'], zh: '阿拉斯加：直升机上冰川、Brooks Falls 看熊、Seward 钓大比目鱼', en: 'Alaska: a glacier by helicopter, bears at Brooks Falls, halibut out of Seward', vlog: PL.alaska },
  { when: '2025-10', where: ['US-NJ'], zh: '普林斯顿和狼犬农场', en: 'Princeton and a wolfdog farm', vlog: yt('qorUBMpWgAk') },
  { when: '2025-11', where: ['US-FL'], zh: '坦帕：Crystal River 看海牛、萨拉索塔', en: 'Tampa: manatees at Crystal River, Sarasota', vlog: PL.florida },
  { when: '2025-12', where: ['US-NM'], zh: '新墨西哥：圣菲、查科峡谷、白沙、卡尔斯巴德洞窟、罗斯威尔', en: 'New Mexico: Santa Fe, Chaco Canyon, White Sands, Carlsbad Caverns, Roswell', vlog: PL.newMexico },
  { when: '2025-12', where: ['US-CA'], zh: '南加州：约书亚树过圣诞、拉霍亚、马里布', en: 'Southern California: Christmas in Joshua Tree, La Jolla, Malibu', vlog: PL.california },

  // 2026
  { when: '2026-03', where: ['VIR'], zh: '圣约翰岛和海龟浮潜、圣托马斯、圣克罗伊', en: 'St. John (snorkelling with sea turtles), St. Thomas, St. Croix', vlog: PL.caribbean },
  { when: '2026-05', where: ['US-HI'], zh: '夏威夷：大岛、茂宜、可爱岛、欧胡', en: "Hawaii: the Big Island, Maui, Kauai, O'ahu", vlog: PL.hawaii },
  { when: '2026-06', to: '2026-07', where: ['US-CA'], zh: '旧金山住了一个月：恶魔岛、Point Reyes、Muir Woods', en: 'A month in San Francisco: Alcatraz, Point Reyes, Muir Woods', vlog: yt('Fl9JNqZG5ho') },
  { when: '2026-07', where: ['US-CA'], zh: '红杉和国王峡谷国家公园', en: 'Sequoia and Kings Canyon', vlog: yt('FykPeJM-hCA') },
  { when: '2026-09', where: ['MEX'], zh: '墨西哥城：宪法广场、特奥蒂瓦坎、人类学博物馆', en: 'Mexico City: the Zócalo, Teotihuacan, the Anthropology Museum', vlog: PL.mexico },
  { when: '2026-10', where: ['US-CA', 'US-NV'], zh: '橙县、死亡谷、拉斯维加斯', en: 'Orange County, Death Valley, Las Vegas', vlog: yt('ZylshBCYz2w') },
  { when: '2026-10', to: '2026-11', where: ['CHN'], who: 'me', zh: '上海、杭州', en: 'Shanghai, Hangzhou', vlog: PL.china },
  { when: '2026-11', where: ['GTM'], zh: '安提瓜、阿卡特南戈火山（山上过夜）、弗洛雷斯、蒂卡尔', en: 'Antigua, a night on Acatenango volcano, Flores, Tikal' },
  { when: '2026-11', to: '2026-12', where: ['BLZ'], zh: '圣伊格纳西奥、ATM 洞穴', en: 'San Ignacio, the ATM cave' },

  // only one of us (dates still to be filled in)
  { when: '', about: { zh: '年份待补', en: 'year to be filled in' }, where: ['FRA'], who: 'me', zh: '去过两次：一次和父母，一次是学校组织', en: 'Twice: once with my parents, once on a school trip' },
  { when: '', about: { zh: '约 2017–2018 年', en: 'around 2017–2018' }, where: ['US-OH'], who: 'me', zh: '在这里考的驾照', en: 'Where I got my driving licence' },
  { when: '', about: { zh: '2022 年以前', en: 'before 2022' }, where: ['US-IL'], who: 'me', zh: '芝加哥', en: 'Chicago' },
  { when: '', about: { zh: '2022 年以前', en: 'before 2022' }, where: ['US-PA'], who: 'me', zh: '费城', en: 'Philadelphia' },
  { when: '', about: { zh: '时间待补', en: 'date to be filled in' }, where: ['US-LA'], who: 'wife', zh: '新奥尔良', en: 'New Orleans' },
];
