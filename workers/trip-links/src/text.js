// The words of a link preview (the title and the line under it in a chat app or on X), from the viewer's point of view:
// "Ann & Bo's travel map · 23 countries & territories" / 「Ann 和 Bo 去过的地方 · 23 个国家和地区」.
// The names were already checked and cleaned (validate.js); they are only ever put into the page as text, never as markup.
import { LISTS, VERSION } from '../../../trip/mine.js';

const L = LISTS[VERSION];

// How many places of each map are marked, counted as the map page counts them (US: the 50 states, not DC or the territories)
export function counts(marks) {
  const n = list => list.filter(id => marks.has(id)).length;
  return {
    world: n(L.w),
    us: L.u.filter(id => /^US-/.test(id) && id !== 'US-DC' && marks.has(id)).length,
    cn: n(L.c),
  };
}

const UNIT = {
  en: { world: ['country or territory', 'countries & territories'], us: ['US state', 'US states'], cn: ['Chinese province', 'Chinese provinces'] },
  zh: { world: '个国家和地区', us: '个美国州', cn: '个中国省级行政区' },
};
const amount = (lang, view, n) => (lang === 'zh' ? `${n} ${UNIT.zh[view]}` : `${n} ${UNIT.en[view][n === 1 ? 0 : 1]}`);

// Whose map it is. Two people: both names, one name, or none. One person: the name, or none.
function whose(map, lang) {
  const a = map.a, b = map.duo ? map.b : '';
  if (lang === 'zh') {
    if (!map.duo) return a ? `${a} 去过的地方` : '一张旅行地图';
    if (a && b) return `${a} 和 ${b} 去过的地方`;
    if (a || b) return `${a || b} 和 Ta 去过的地方`;
    return '两个人的旅行地图';
  }
  if (!map.duo) return a ? `${a}'s travel map` : 'A travel map';
  if (a && b) return `${a} & ${b}'s travel map`;
  if (a || b) return `${a || b}'s travel map for two`;
  return 'A travel map for two';
}

// map: { duo, a, b, marks }, view: world | us | cn, lang: en | zh -> { title, description, alt }
export function preview(map, view, lang) {
  const c = counts(map.marks);
  const title = `${whose(map, lang)} · ${amount(lang, view, c[view])}`;
  // the line under the title: all three maps, the one the link opens on first
  const order = [view, ...['world', 'us', 'cn'].filter(v => v !== view)].filter(v => c[v] > 0);
  const tally = order.map(v => amount(lang, v, c[v])).join(' · ');
  const more = lang === 'zh' ? '点开看地图，或者做一张你自己的。' : 'Open the map, or make one of your own.';
  const description = tally ? `${tally}${lang === 'zh' ? '。' : '. '}${more}` : more;
  const alt = lang === 'zh' ? `地图：${title}` : `Map: ${title}`;
  return { title, description, alt };
}
