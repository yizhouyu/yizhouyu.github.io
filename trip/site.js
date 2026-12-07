// The settings of the author's own copy of the map (yizhouyu.dev/trip/). tools/sync_trip.py puts this file in place of the template's
// site.js, so the public template repository carries none of it. What the settings mean: site.js in https://github.com/yizhouyu/scratch-map
// and docs/analytics.md there.
export const SITE = {
  analytics: { host: 'yizhouyu.dev', goatcounter: 'https://yizhouyu.goatcounter.com/count', ga: 'G-T39LJ72QFL', cloudflare: '8502e35b873b4becad641200564f6c41' },
  credit: { handle: 'yizhou_yu', url: 'https://x.com/yizhou_yu' },
  shareX: false, // no "Post on X" in the top bar (his call, 2026-12-05); the template keeps true
  // the maker's one link button, "Get your link" (a short link, with a private edit link): workers/trip-links (yizhouyu.dev/m/*).
  // fullLink: the quiet line "Copy the full link instead (uploads nothing)" under it; false removes the line (his call pending, 2026-12-07)
  shortLinks: { endpoint: '/m', fullLink: true },
  feedback: { module: '/assets/feedback.js' }, // "Feedback / 反馈": the shared dialog, sent to workers/site-feedback (yizhouyu.dev/api/feedback*)
  moreMaps: [{ en: 'Visa map', zh: '护照地图', href: '/demo/visa/' }, { en: 'Vlog map', zh: '旅行视频地图', href: '/vlogs/' }], // end of About and the line under the list
};
