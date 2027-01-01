// Every number the page shows comes from here (or from data.js, written by the lab programs). Sources: About / SOURCES.md.
export const F = 2.45e9, C0 = 299792458, LAMBDA = C0 / F * 1000; // mm: 122.4
export const LIGHT = [0.0004, 0.0007]; // mm: visible light, 400 to 700 nm
// relative permittivity e' and loss factor e'' at 2.45 GHz
export const FOODS = {
  rice: { e1: 49.6, e2: 15.5, t: 20, src: 'auksornsri' },   // cooked jasmine rice, 20 C (Auksornsri et al. 2018; their Dp 8.98 mm)
  beef: { e1: 52.5, e2: 17.5, t: 5, src: 'to1974' },        // raw beef, +5 C (To et al. 1974, in Jha et al. 2011, table 4)
  frozen: { e1: 4, e2: 1, t: -20, src: 'bengtsson' },       // frozen beef, -20 C (Bengtsson & Risman 1971, 2.8 GHz, in Jha et al. 2011)
  water: { e1: 78.6, e2: 10.6, t: 20, src: 'itu' },         // water, 20 C (ITU-R P.527-6 model)
  ice: { e1: 3.17, e2: 0.0002, t: -20, src: 'itu' },        // pure ice, -20 C (ITU-R P.527-6)
  plate: { e1: 6, e2: 0.03, t: 20, src: 'fenske' },        // glazed ceramic (glass-ceramic, tan d 0.005; Fenske & Misra)
};
// power penetration depth (mm): where the power has fallen to 1/e (37 %) of its value at the surface, plane wave into a deep layer
export function dp(e1, e2) { const tan = e2 / e1, q = tan * tan / (Math.sqrt(1 + tan * tan) + 1); return LAMBDA / (2 * Math.PI * Math.sqrt(2 * e1)) / Math.sqrt(q); } // sqrt(1+x2)-1 written so it stays exact for tiny losses
// depth (mm) by which a share f of the waves' power has been absorbed
export const depthFor = (D, f) => -D * Math.log(1 - f);
// heat in food (water content matters): density kg/m3, heat capacity J/(kg K), conductivity W/(m K)
export const THERM = { rice: { rho: 950, cp: 3100, k: .45 }, beef: { rho: 1050, cp: 3500, k: .47 }, water: { rho: 1000, cp: 4180, k: .6 }, plate: { rho: 2400, cp: 850, k: 1.5 } };
export const alpha = (m) => m.k / (m.rho * m.cp); // m2/s
// step 1: masses (g) of what is in the oven and its share of the power (computed: lab/cavity.c, averaged over three turns of the tray)
export const STEP1 = { secs: 60, watts: 800, t0: 20, items: { bowl: { g: 310, cp: 3100 }, mug: { g: 250, cp: 4180 }, plate: { g: 260, cp: 850 } } };
export const cToF = (c) => c * 9 / 5 + 32;
export const mmToIn = (mm) => mm / 25.4;
