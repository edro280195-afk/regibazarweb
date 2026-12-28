/**
 * Biblioteca artesanal Navidad Rosa Mágica — Regi Bazar (100% Vector & Canvas, cero emojis).
 * Contiene: gradientes SVG compartidos, guirnalda C9 pastel interactiva, copetes de nieve,
 * catálogo de íconos vectoriales, marcadores y estilos navideños para Google Maps,
 * ceremonia 3D en Canvas del regalito, motor de nieve ambiental, celebración vectorial
 * y sonido mágico navideño con Web Audio API.
 */

const BULB_COLORS = ['#ff5fa2', '#ffd452', '#c084fc', '#4ee0b8', '#ff82a9'] as const;

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 1831565813) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f1 = (n: number): string => (+n).toFixed(1);

function hex2rgb(h: string): [number, number, number] {
  return [
    parseInt(h.slice(1, 3), 16),
    parseInt(h.slice(3, 5), 16),
    parseInt(h.slice(5, 7), 16)
  ];
}

function mixColor(a: string, b: string, t: number): string {
  const A = hex2rgb(a);
  const B = hex2rgb(b);
  return (
    '#' +
    A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')
  );
}

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

export function easeOutCubic(x: number): number {
  const c = clamp01(x);
  return 1 - Math.pow(1 - c, 3);
}

export function easeOutBack(x: number): number {
  const c = clamp01(x);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

/** Gradientes compartidos inyectados en el <svg><defs> raíz de OrderView. */
export function buildPinkXmasDefsSvg(): string {
  let s = '<svg width="0" height="0" style="position:absolute;pointer-events:none" aria-hidden="true"><defs>';
  BULB_COLORS.forEach((c, i) => {
    s += `<radialGradient id="rb-bl${i}"><stop offset="0" stop-color="${c}" stop-opacity=".95"/><stop offset=".35" stop-color="${c}" stop-opacity=".42"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
    s += `<radialGradient id="rb-gb${i}" cx=".45" cy=".58" r=".66"><stop offset="0" stop-color="${mixColor(c, '#ffffff', 0.92)}"/><stop offset=".32" stop-color="${mixColor(c, '#ffffff', 0.42)}"/><stop offset=".72" stop-color="${c}"/><stop offset="1" stop-color="${mixColor(c, '#8b1448', 0.35)}"/></radialGradient>`;
  });
  s += '<linearGradient id="rb-snow-grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".65" stop-color="#fff4fa"/><stop offset="1" stop-color="#f7d6e8"/></linearGradient>';
  s += '<linearGradient id="rb-icicle-grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".96"/><stop offset=".55" stop-color="#ffe0f2" stop-opacity=".85"/><stop offset="1" stop-color="#e5c8ff" stop-opacity=".55"/></linearGradient>';
  s += '<linearGradient id="rb-pink-satin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9ece"/><stop offset=".48" stop-color="#ff4d94"/><stop offset="1" stop-color="#c91868"/></linearGradient>';
  s += '<linearGradient id="rb-gold-satin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff5cc"/><stop offset=".5" stop-color="#ffd25a"/><stop offset="1" stop-color="#de911d"/></linearGradient>';
  s += '<linearGradient id="rb-lilac-satin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9d5ff"/><stop offset=".5" stop-color="#c084fc"/><stop offset="1" stop-color="#8b3fd8"/></linearGradient>';
  s += '<linearGradient id="rb-mint-satin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b8f8e5"/><stop offset=".5" stop-color="#3cd9b0"/><stop offset="1" stop-color="#149678"/></linearGradient>';
  s += '</defs></svg>';
  return s;
}

function bulbMarkup(
  x: number,
  y: number,
  rot: number,
  colorIdx: number,
  delay: number,
  flicker: number,
  scale = 0.68
): string {
  return (
    `<g class="xm-blb xm-f${flicker}" data-bulb-idx="${colorIdx}" transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(rot)}) scale(${scale.toFixed(3)})" style="--d:${delay.toFixed(2)}s">` +
    `<circle class="xm-bloom" cx="0" cy="17" r="30" fill="url(#rb-bl${colorIdx})"/>` +
    `<rect x="-3.8" y="-1" width="7.6" height="8.5" rx="2" fill="#d996b5"/>` +
    `<path d="M-3.8 2.2H3.8M-3.8 4.8H3.8" stroke="#fff3c9" stroke-width=".9" opacity=".75"/>` +
    `<path class="xm-glass" d="M-6.4 7.5C-8.2 16.5-4 25.5 0 27.4C4 25.5 8.2 16.5 6.4 7.5Z" fill="url(#rb-gb${colorIdx})"/>` +
    `<ellipse class="xm-core" cx="0" cy="16.8" rx="2.2" ry="5" fill="#fff" opacity=".88"/>` +
    `<path d="M-3.8 11Q-4.8 16.5-2.8 21" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.3" stroke-linecap="round"/>` +
    `</g>`
  );
}

/** Guirnalda superior de foquitos C9 pastel interactivos. */
export function buildLightStringSvg(width = 430): string {
  const w = Math.max(320, Math.round(width));
  const n = Math.max(4, Math.round(w / 92));
  const sw = w / n;
  const rnd = rng(25);
  const y0 = 18;
  const sag = 11;
  const seq = [0, 1, 2, 3, 4, 1, 0, 2, 4, 3];
  let wire = `M-6 ${y0}`;
  let bulbs = '';
  let q = 0;

  for (let i = 0; i < n; i++) {
    const x0 = i * sw;
    const x1 = x0 + sw;
    const xm = (x0 + x1) / 2;
    wire += ` Q${f1(xm)} ${f1(y0 + sag * 2)} ${f1(x1)} ${f1(y0)}`;
    for (const t of [0.27, 0.73]) {
      const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * xm + t * t * x1;
      const y = y0 + 2 * t * (1 - t) * sag * 2;
      bulbs += bulbMarkup(x, y, (rnd() - 0.5) * 9, seq[q++ % seq.length], rnd() * 2.8, i % 3, 0.66);
    }
  }

  return (
    `<svg class="rb-garland-svg" viewBox="0 0 ${w} 68" preserveAspectRatio="none" aria-hidden="true">` +
    `<path d="${wire}" fill="none" stroke="#d489ad" stroke-width="2.3" stroke-linecap="round"/>` +
    `<path d="${wire}" fill="none" stroke="#fff2cf" stroke-opacity=".75" stroke-width=".9" transform="translate(0 -.8)"/>` +
    `<g>${bulbs}</g></svg>`
  );
}

/** Copete de nieve suave con carámbanos cristalinos para coronar tarjetas. */
export function buildSnowCapSvg(w = 340, seed = 42, icicles = true): string {
  const rnd = rng(seed);
  const L = 14;
  const R = w - 14;
  const y = 12;
  let up = `M${L - 6} ${y + 8}Q${L - 4} ${y - 4} ${L + 10} ${y - 4}`;
  for (let x = L + 10; x < R - 10;) {
    const nx = Math.min(x + 18 + rnd() * 10, R - 10);
    up += ` Q${f1((x + nx) / 2)} ${f1(y - 6 - rnd() * 4)} ${f1(nx)} ${f1(y - 3 - rnd() * 2)}`;
    x = nx;
  }
  up += ` Q${R + 4} ${y - 4} ${R + 6} ${y + 8}`;
  let down = ` L${R + 6} ${y + 7}`;
  const lows: [number, number][] = [];
  for (let x = R + 6; x > L - 6;) {
    const nx = Math.max(L - 6, x - 14 - rnd() * 10);
    const dd = 3 + rnd() * 5.5;
    down += ` Q${f1((x + nx) / 2)} ${f1(y + 3 + dd)} ${f1(nx)} ${f1(y + 2.5 + rnd() * 2)}`;
    lows.push([(x + nx) / 2, y + 3 + dd * 0.55]);
    x = nx;
  }
  down += ` L${L - 6} ${y + 8}Z`;
  const d = up + down;
  let ice = '';
  if (icicles) {
    lows.forEach(([x, yy], i) => {
      if (i % 3 !== 1 || x < 34 || x > w - 34) return;
      const len = 5 + rnd() * 7;
      ice += `<path d="M${f1(x - 2.3)} ${f1(yy)}L${f1(x + 2.3)} ${f1(yy)}Q${f1(x + 0.9)} ${f1(yy + len * 0.6)} ${f1(x + 0.2)} ${f1(yy + len)}Q${f1(x - 0.8)} ${f1(yy + len * 0.6)} ${f1(x - 2.3)} ${f1(yy)}Z" fill="url(#rb-icicle-grad)" stroke="#f5c6e0" stroke-width=".5"/>`;
    });
  }
  return (
    `<svg class="rb-snow-cap" viewBox="0 0 ${w} 30" preserveAspectRatio="none" aria-hidden="true">` +
    `<path d="${d}" fill="#e29dc1" opacity=".22" transform="translate(0 2.5)"/>` +
    `<path d="${d}" fill="url(#rb-snow-grad)" stroke="#f6cee4" stroke-width=".8"/>` +
    `${ice}</svg>`
  );
}

/** Catálogo artesanal de íconos SVG (cero emojis). */
export const PINK_XMAS_ICONS = {
  sparklePink: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 1.5L14.6 9.4L22.5 12L14.6 14.6L12 22.5L9.4 14.6L1.5 12L9.4 9.4Z" fill="#ff4d94"/></svg>',
  sparkleLilac: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 1.5L14.6 9.4L22.5 12L14.6 14.6L12 22.5L9.4 14.6L1.5 12L9.4 9.4Z" fill="#c084fc"/></svg>',
  sparkleGold: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 1.5L14.6 9.4L22.5 12L14.6 14.6L12 22.5L9.4 14.6L1.5 12L9.4 9.4Z" fill="#ffd452"/></svg>',
  sparkleCream: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 1.5L14.6 9.4L22.5 12L14.6 14.6L12 22.5L9.4 14.6L1.5 12L9.4 9.4Z" fill="#fff5cc"/></svg>',
  snowflakeLg: '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ff4d94" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17"/><path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5M4.5 10.5L7.5 9.5l-1-3M19.5 13.5l-3 1 1 3M19.5 10.5l-3-1 1-3M4.5 13.5l3 1-1 3" stroke-width="1.4"/><circle cx="12" cy="12" r="2.1" fill="#fff" stroke="#ff4d94" stroke-width="1.4"/></svg>',
  snowflakeMd: '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ec3b87" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17"/><path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5M4.5 10.5L7.5 9.5l-1-3M19.5 13.5l-3 1 1 3M19.5 10.5l-3-1 1-3M4.5 13.5l3 1-1 3" stroke-width="1.4"/><circle cx="12" cy="12" r="2.1" fill="#fff" stroke="#ec3b87" stroke-width="1.4"/></svg>',
  snowflakeSmPink: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ff8ec2" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17"/><circle cx="12" cy="12" r="2.2" fill="#fff" stroke="#ff8ec2" stroke-width="1.5"/></svg>',
  snowflakeSmLilac: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#c084fc" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17"/><circle cx="12" cy="12" r="2.2" fill="#fff" stroke="#c084fc" stroke-width="1.5"/></svg>',
  bowHero: '<svg width="44" height="44" viewBox="0 0 64 56" fill="none" aria-hidden="true"><path d="M27 31L14 52l9-3 4 5 7-21z" fill="#d91c70"/><path d="M37 31L50 52l-9-3-4 5-7-21z" fill="#c41463"/><path d="M32 26C22 8 4 6 5 21C6 34 22 36 32 29Z" fill="url(#rb-pink-satin)" stroke="#fff" stroke-width="1.5"/><path d="M32 26C42 8 60 6 59 21C58 34 42 36 32 29Z" fill="url(#rb-pink-satin)" stroke="#fff" stroke-width="1.5"/><path d="M12 18c4-5 11-3 16 6M52 18c-4-5-11-3-16 6" stroke="#ffd8ec" stroke-width="2.2" stroke-linecap="round"/><rect x="25.5" y="20" width="13" height="14" rx="5.5" fill="url(#rb-gold-satin)" stroke="#fff" stroke-width="1.5"/><path d="M32 23.5l1.1 2.4 2.4 1.1-2.4 1.1-1.1 2.4-1.1-2.4-2.4-1.1 2.4-1.1z" fill="#fff"/></svg>',
  bowPin: '<svg width="32" height="32" viewBox="0 0 64 56" fill="none" aria-hidden="true"><path d="M27 31L14 52l9-3 4 5 7-21z" fill="#c41463"/><path d="M37 31L50 52l-9-3-4 5-7-21z" fill="#a81557"/><path d="M32 26C22 8 4 6 5 21C6 34 22 36 32 29Z" fill="#fff" opacity=".95"/><path d="M32 26C42 8 60 6 59 21C58 34 42 36 32 29Z" fill="#fff" opacity=".95"/><rect x="25.5" y="20" width="13" height="14" rx="5.5" fill="#ffd452"/></svg>',
  gemPoints: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6.5 4h11l4 5.5L12 21 2.5 9.5 6.5 4z" fill="url(#rb-pink-satin)" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/><path d="M2.5 9.5h19M12 21L8.5 9.5 11 4M12 21l3.5-11.5L13 4" stroke="#ffe1f0" stroke-width="1.1" stroke-linecap="round"/></svg>',
  calendarRibbon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="4.5" fill="#fff" stroke="#ec3b87" stroke-width="1.8"/><path d="M3 10.5h18" stroke="#ec3b87" stroke-width="1.6"/><path d="M8 3v4M16 3v4" stroke="#ffcf56" stroke-width="2.2" stroke-linecap="round"/><circle cx="9" cy="14.8" r="1.4" fill="#ff5fa2"/><circle cx="15" cy="14.8" r="1.4" fill="#c084fc"/></svg>',
  clockSpark: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#fff5fa" stroke="#c084fc" stroke-width="1.9"/><path d="M12 7v5l3.2 2" stroke="#ec3b87" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  walletGift: '<svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true"><rect x="4" y="10" width="20" height="14" rx="4" fill="#fff"/><rect x="3" y="7" width="22" height="5" rx="2.5" fill="#fff7d6"/><path d="M14 7v17M4 16h20" stroke="#ff4d94" stroke-width="2.4"/><path d="M14 7c-2.8-3.8-7.5-3.2-6.5-.2.7 2 4.5 1.8 6.5.2ZM14 7c2.8-3.8 7.5-3.2 6.5-.2-.7 2-4.5 1.8-6.5.2Z" fill="#ffd452"/></svg>',
  bagTab: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8h12l1.4 12.2a2 2 0 0 1-2 2.3H6.6a2 2 0 0 1-2-2.3L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/><path d="M12 13.5l1.2 1.8-1.2 1.8-1.2-1.8 1.2-1.8Z" fill="currentColor" stroke="none"/></svg>',
  cardTab: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="3.5"/><path d="M2.5 10h19"/><path d="M6.5 15h4"/></svg>',
  routeTab: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15h16l-1.5-5.5A2.5 2.5 0 0 0 16.1 7.8H8.9a2.5 2.5 0 0 0-2.4 1.7L5 15"/><circle cx="7.5" cy="17.2" r="2"/><circle cx="16.5" cy="17.2" r="2"/><path d="M10.5 7.8c.5-2.8 3.2-4 5.5-2.5" stroke-width="1.6"/></svg>',
  homeTab: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 11.2L12 4l8.5 7.2"/><path d="M6 10.5v9a1.5 1.5 0 0 0 1.5 1.5h9a1.5 1.5 0 0 0 1.5-1.5v-9"/><path d="M10 21v-5.5a2 2 0 0 1 4 0V21"/></svg>',
  ticketScroll: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 4h14a1.5 1.5 0 0 1 1.5 1.5v3.2a2.3 2.3 0 0 0 0 4.6v3.2A1.5 1.5 0 0 1 19 18v2l-2.3-1.4L14.4 20 12 18.6 9.6 20l-2.3-1.4L5 20v-2a1.5 1.5 0 0 1-1.5-1.5v-3.2a2.3 2.3 0 0 0 0-4.6V5.5A1.5 1.5 0 0 1 5 4Z" fill="#ffe5f2" stroke="#ec3b87" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.5 9h7M8.5 12.8h5" stroke="#b81962" stroke-width="1.7" stroke-linecap="round"/></svg>',
  scooterSleigh: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 16c2 2.5 5 3 8 3h8c2 0 3.2-1 3.5-2.6" stroke="#f5a623" stroke-width="2" stroke-linecap="round"/><path d="M5 10h9l3 5H5.8A2 2 0 0 1 4 13.2V11a1 1 0 0 1 1-1Z" fill="#ff5fa2"/><rect x="7" y="6" width="5" height="4" rx="1" fill="#ffd452"/></svg>',
  pinLocation: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21.5s-7-6.3-7-11.7a7 7 0 1 1 14 0c0 5.4-7 11.7-7 11.7Z" fill="url(#rb-pink-satin)"/><circle cx="12" cy="9.8" r="2.7" fill="#fff"/></svg>',
  pencilSpark: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ec3b87" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.5 4.5l4 4L9 19l-5 1 1-5 10.5-10.5Z"/><path d="M13 7l4 4"/></svg>',
  cameraFlash: '<svg width="34" height="34" viewBox="0 0 28 28" fill="none" aria-hidden="true"><rect x="3" y="8" width="22" height="15" rx="4.5" fill="rgba(255,255,255,.22)" stroke="#fff" stroke-width="1.8"/><path d="M9.5 8l1.6-2.5h5.8L18.5 8" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/><circle cx="14" cy="15.5" r="4.2" fill="#ffe6f2" stroke="#fff" stroke-width="1.6"/><circle cx="20.6" cy="11.6" r="1.2" fill="#ffd452"/></svg>',
  checkWreath: '<svg width="24" height="24" viewBox="0 0 32 32" fill="none" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="url(#rb-mint-satin)" stroke="#fff" stroke-width="2"/><path d="M10.5 16.5l3.6 3.7 7.6-8.2" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24.5" cy="7.5" r="2.5" fill="#ffd452"/></svg>',
  hourglassFrost: '<svg width="22" height="22" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M7 4h14M7 24h14" stroke="#f5a623" stroke-width="2.3" stroke-linecap="round"/><path d="M8.5 4.5v3.2c0 2.7 3.3 4.8 5.5 6.3 2.2-1.5 5.5-3.6 5.5-6.3V4.5H8.5Z" fill="#ffe6a3" stroke="#d98714" stroke-width="1.6"/><path d="M8.5 23.5v-3.2c0-2.7 3.3-4.8 5.5-6.3 2.2 1.5 5.5 3.6 5.5 6.3v3.2H8.5Z" fill="#ffc6df" stroke="#ec3b87" stroke-width="1.6"/></svg>',
  hourglassLg: '<svg width="38" height="38" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M7 4h14M7 24h14" stroke="#f5a623" stroke-width="2.3" stroke-linecap="round"/><path d="M8.5 4.5v3.2c0 2.7 3.3 4.8 5.5 6.3 2.2-1.5 5.5-3.6 5.5-6.3V4.5H8.5Z" fill="#ffe6a3" stroke="#d98714" stroke-width="1.6"/><path d="M8.5 23.5v-3.2c0-2.7 3.3-4.8 5.5-6.3 2.2 1.5 5.5 3.6 5.5 6.3v3.2H8.5Z" fill="#ffc6df" stroke="#ec3b87" stroke-width="1.6"/></svg>',
  bellAlert: '<svg width="22" height="22" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M14 4.5a6.5 6.5 0 0 0-6.5 6.5v4.3l-2 2.7h17l-2-2.7V11A6.5 6.5 0 0 0 14 4.5Z" fill="url(#rb-pink-satin)" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><circle cx="14" cy="21" r="2.4" fill="#ffcf56"/><path d="M14 9v4" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="14" cy="15.5" r="1.1" fill="#fff"/></svg>',
  bellAlertLg: '<svg width="36" height="36" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M14 4.5a6.5 6.5 0 0 0-6.5 6.5v4.3l-2 2.7h17l-2-2.7V11A6.5 6.5 0 0 0 14 4.5Z" fill="url(#rb-pink-satin)" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><circle cx="14" cy="21" r="2.4" fill="#ffcf56"/><path d="M14 9v4" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="14" cy="15.5" r="1.1" fill="#fff"/></svg>',
  bankColumns: '<svg width="22" height="22" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M4 10.5L14 4.5l10 6H4Z" fill="url(#rb-lilac-satin)"/><path d="M6.5 12v8M11.5 12v8M16.5 12v8M21.5 12v8" stroke="#8b3fd8" stroke-width="2.2" stroke-linecap="round"/><rect x="3.5" y="20.5" width="21" height="3" rx="1.5" fill="#c084fc"/></svg>',
  bankSm: '<svg width="16" height="16" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M4 10.5L14 4.5l10 6H4Z" fill="currentColor" opacity=".85"/><path d="M6.5 12v8M11.5 12v8M16.5 12v8M21.5 12v8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><rect x="3.5" y="20.5" width="21" height="3" rx="1.5" fill="currentColor"/></svg>',
  storeOxxo: '<svg width="22" height="22" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M4 11l2-6h16l2 6H4Z" fill="#ff7b72"/><path d="M9 5l-1 6M14 5v6M19 5l1 6" stroke="#fff5d6" stroke-width="2"/><rect x="5.5" y="11" width="17" height="12" rx="2.5" fill="#fff" stroke="#ff7b72" stroke-width="1.8"/><rect x="11" y="15.5" width="6" height="7.5" rx="1.2" fill="#ffd452"/></svg>',
  storeSm: '<svg width="16" height="16" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M4 11l2-6h16l2 6H4Z" fill="currentColor" opacity=".85"/><rect x="5.5" y="11" width="17" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><rect x="11" y="15.5" width="6" height="7.5" rx="1.2" fill="currentColor"/></svg>',
  cashRibbon: '<svg width="40" height="40" viewBox="0 0 28 28" fill="none" aria-hidden="true"><rect x="3" y="7" width="22" height="14" rx="4" fill="url(#rb-mint-satin)" stroke="#fff" stroke-width="1.5"/><circle cx="14" cy="14" r="3.6" fill="#fff" opacity=".92"/><path d="M14 11.8v4.4M12.6 13.1h2.8" stroke="#0f6b56" stroke-width="1.4" stroke-linecap="round"/><circle cx="7.2" cy="14" r="1.2" fill="#fff"/><circle cx="20.8" cy="14" r="1.2" fill="#fff"/></svg>',
  cashSm: '<svg width="16" height="16" viewBox="0 0 28 28" fill="none" aria-hidden="true"><rect x="3" y="7" width="22" height="14" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="14" cy="14" r="3" fill="currentColor"/></svg>',
  cardGlossy: '<svg width="22" height="22" viewBox="0 0 28 28" fill="none" aria-hidden="true"><rect x="3" y="6" width="22" height="16" rx="4" fill="url(#rb-pink-satin)" stroke="#fff" stroke-width="1.5"/><rect x="3" y="10.5" width="22" height="3.2" fill="#ffd452"/><rect x="6.5" y="16.2" width="6.5" height="2.4" rx="1.2" fill="#fff" opacity=".88"/></svg>',
  lockShield: '<svg width="13" height="13" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 2l6.5 2.6v4.8c0 4.2-2.8 7.2-6.5 8.6-3.7-1.4-6.5-4.4-6.5-8.6V4.6L10 2Z" fill="#f3e6ff" stroke="#a855f7" stroke-width="1.5"/><path d="M7.5 10l1.8 1.8 3.4-3.6" stroke="#ec3b87" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  chatBubble: '<svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M5 13.2C5 8.5 9 5 14 5s9 3.5 9 8.2-4 8.2-9 8.2c-1.4 0-2.7-.3-3.9-.8L5.5 23l1.1-4.1C5.6 17.3 5 15.3 5 13.2Z" fill="#fff"/><circle cx="10.4" cy="13.2" r="1.4" fill="#ec3b87"/><circle cx="14" cy="13.2" r="1.4" fill="#c084fc"/><circle cx="17.6" cy="13.2" r="1.4" fill="#ffcf56"/></svg>',
  chatBubblePink: '<svg width="42" height="42" viewBox="0 0 28 28" fill="none" aria-hidden="true"><path d="M5 13.2C5 8.5 9 5 14 5s9 3.5 9 8.2-4 8.2-9 8.2c-1.4 0-2.7-.3-3.9-.8L5.5 23l1.1-4.1C5.6 17.3 5 15.3 5 13.2Z" fill="#ff7eb6"/><circle cx="10.4" cy="13.2" r="1.4" fill="#fff"/><circle cx="14" cy="13.2" r="1.4" fill="#fff5cc"/><circle cx="17.6" cy="13.2" r="1.4" fill="#fff"/></svg>',
  sendStar: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3.5 11.4L20.5 4l-4.2 16-4.5-5.3-8.3-3.3Z" fill="#fff"/><path d="M11.8 14.7L20.5 4" stroke="#ffd452" stroke-width="1.8" stroke-linecap="round"/></svg>',
  photoFrame: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ec3b87" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3.5" fill="#fff5fa"/><circle cx="9" cy="10" r="1.7" fill="#ffcf56" stroke="none"/><path d="M4.5 17.5l4.8-4.5 3.6 3.2 3-2.6 3.6 3.9"/></svg>',
  signatureNib: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#b81962" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19c3-1 5-4 8-4s2.5 3 5 2 3-2 3-2"/><path d="M15.5 4.5l4 4-8.5 8.5-4.5.8.8-4.5 8.2-8.8Z" fill="#ffe3f0"/></svg>',
  cloudGentle: '<svg width="54" height="48" viewBox="0 0 64 56" fill="none" aria-hidden="true"><path d="M17 44h31a11 11 0 0 0 2-21.8A14.5 14.5 0 0 0 22 18a12 12 0 0 0-5 26Z" fill="#fff" stroke="#f5a3c8" stroke-width="2.5"/><path d="M26 30c1.4-1.6 3.4-1.6 4.8 0M36 30c1.4-1.6 3.4-1.6 4.8 0" stroke="#9e5c85" stroke-width="2" stroke-linecap="round"/><path d="M29 37c2-1.8 6-1.8 8 0" stroke="#ec3b87" stroke-width="2" stroke-linecap="round"/><path d="M43 13l1.6 3.6 3.6 1.6-3.6 1.6L43 23.4l-1.6-3.6-3.6-1.6 3.6-1.6Z" fill="#ffd452"/></svg>',
  celebrateWreath: '<svg width="56" height="56" viewBox="0 0 68 68" fill="none" aria-hidden="true"><circle cx="34" cy="34" r="24" stroke="url(#rb-mint-satin)" stroke-width="7" stroke-dasharray="9 4.5" stroke-linecap="round"/><circle cx="34" cy="34" r="20" stroke="#ffe1f0" stroke-width="1.6" stroke-dasharray="3 7"/><circle cx="34" cy="34" r="16" fill="url(#rb-pink-satin)"/><path d="M27.5 34.5l4.4 4.5 9-9.5" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="55" cy="24" r="3" fill="#ffcf56"/><circle cx="13" cy="24" r="3" fill="#c084fc"/><circle cx="51" cy="50" r="3" fill="#ff7eb6"/><circle cx="17" cy="50" r="3" fill="#ffcf56"/><path d="M34 6l2 4.5L40.5 12 36 13.8 34 18.5 32 13.8 27.5 12 32 10.5Z" fill="#ffd452" stroke="#fff" stroke-width="1"/></svg>',
  snowGlobeExpired: '<svg width="68" height="68" viewBox="0 0 72 72" fill="none" aria-hidden="true"><circle cx="36" cy="31" r="22" fill="url(#rb-lilac-satin)" fill-opacity=".22" stroke="#fff" stroke-width="2.5"/><path d="M20 42c6-4 12-1 17-3s9 1 15 3c-3 6-9 10-16 10s-13-4-16-10Z" fill="#fff"/><path d="M36 19v13M29 25l14 0M31 20.5l10 9M41 20.5l-10 9" stroke="#ec3b87" stroke-width="1.6" stroke-linecap="round" opacity=".65"/><path d="M21 51h30l4 10H17l4-10Z" fill="url(#rb-pink-satin)" stroke="#fff" stroke-width="1.6"/><rect x="27" y="54" width="18" height="4.5" rx="2.2" fill="#ffd452"/><path d="M22 22a16 16 0 0 1 8-8" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/></svg>',
  magnifierStar: '<svg width="64" height="64" viewBox="0 0 72 72" fill="none" aria-hidden="true"><circle cx="31" cy="31" r="18" fill="#fff" stroke="url(#rb-pink-satin)" stroke-width="4.5"/><path d="M44.5 44.5L59 59" stroke="#c91868" stroke-width="6.5" stroke-linecap="round"/><path d="M44.5 44.5L59 59" stroke="#ff9ece" stroke-width="2" stroke-linecap="round"/><path d="M31 21l2.4 6.6L40 30l-6.6 2.4L31 39l-2.4-6.6L22 30l6.6-2.4Z" fill="#ffd452"/></svg>',
  messenger: '<svg width="18" height="18" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M12 1C5.9 1 1 5.6 1 11.2c0 3.2 1.6 6.1 4.1 8V23l3.7-2c1 .3 2.1.4 3.2.4 6.1 0 11-4.6 11-10.2S18.1 1 12 1Zm1.1 13.7-2.8-3-5.4 3 6-6.3 2.8 3 5.4-3-6 6.3Z"/></svg>',
  facebook: '<svg width="20" height="20" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M14 9h3V5.5h-3c-2.5 0-4.2 1.6-4.2 4.2V12H7v3.4h2.8V22h3.6v-6.6h3l.5-3.4h-3.5V9.8c0-.5.2-.8.6-.8Z"/></svg>',
  instagram: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1.1" fill="#fff" stroke="none"/></svg>',
  closeX: '<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg>',
  heartWhite: '<svg width="17" height="17" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M12 20.5S4 15.2 4 9.3A4.7 4.7 0 0 1 12 6a4.7 4.7 0 0 1 8 3.3c0 5.9-8 11.2-8 11.2Z"/></svg>',
  tlPending: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4.5" y="4" width="15" height="16" rx="3.5" fill="#fff0f7" stroke="#ec3b87" stroke-width="1.8"/><path d="M8.5 9.5h7M8.5 13h5" stroke="#b81962" stroke-width="1.7" stroke-linecap="round"/><circle cx="17.5" cy="6.5" r="2.5" fill="#ffd452"/></svg>',
  tlConfirmed: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 20S4.5 15 4.5 9.5A4.4 4.4 0 0 1 12 6.6a4.4 4.4 0 0 1 7.5 2.9C19.5 15 12 20 12 20Z" fill="url(#rb-pink-satin)"/><path d="M9.5 11.5l1.8 1.9 3.6-3.9" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  tlShipped: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="9" width="16" height="11" rx="3" fill="#ffe0f0" stroke="#ec3b87" stroke-width="1.7"/><rect x="3" y="6.5" width="18" height="3.8" rx="1.6" fill="#ff7eb6"/><path d="M12 6.5V20" stroke="#ffd452" stroke-width="2.4"/><path d="M12 6.5c-2-3-5.2-2.4-4.5-.2.5 1.4 3.2 1.2 4.5.2ZM12 6.5c2-3 5.2-2.4 4.5-.2-.5 1.4-3.2 1.2-4.5.2Z" fill="#ffd452"/></svg>',
  tlInRoute: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3.5 15.5h17l-1.5-5a2.2 2.2 0 0 0-2.1-1.5H8.2a2.2 2.2 0 0 0-2.1 1.5l-1.6 5Z" fill="url(#rb-pink-satin)"/><circle cx="7.5" cy="17" r="2.2" fill="#581845" stroke="#fff" stroke-width="1.2"/><circle cx="16.5" cy="17" r="2.2" fill="#581845" stroke="#fff" stroke-width="1.2"/><path d="M9.2 9C10 5.5 14 4.8 16.2 7.2" fill="#ff4d94" stroke="#fff" stroke-width="1.2"/><circle cx="17" cy="7.2" r="1.4" fill="#fff"/></svg>',
  tlDelivered: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="url(#rb-mint-satin)"/><path d="M8.5 12.2l2.4 2.5 4.8-5.2" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  tlFailed: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#ffe3ec" stroke="#e03a6c" stroke-width="1.8"/><path d="M12 7.8v5" stroke="#c91868" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="15.8" r="1.2" fill="#c91868"/></svg>',
  tlPostponed: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="3.5" fill="#f3e6ff" stroke="#a855f7" stroke-width="1.8"/><path d="M4 10h16M8.5 3v3.5M15.5 3v3.5" stroke="#a855f7" stroke-width="1.8" stroke-linecap="round"/><path d="M12 12.5v4.5M9.8 14.8h4.4" stroke="#ec3b87" stroke-width="1.7" stroke-linecap="round"/></svg>'
} as const;

export type PinkXmasIconKey = keyof typeof PINK_XMAS_ICONS;

/** Estilos pastel Navidad Rosa para Google Maps real. */
export function getPinkChristmasMapStyles(): any[] {
  return [
    { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#fff6fb' }] },
    { featureType: 'landscape.man_made', elementType: 'geometry', stylers: [{ color: '#ffe8f3' }] },
    { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#f7c5e3' }] },
    { featureType: 'road', elementType: 'geometry.fill', stylers: [{ color: '#ffffff' }] },
    { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#f4c2db' }] },
    { featureType: 'road.arterial', elementType: 'geometry.fill', stylers: [{ color: '#fffafc' }] },
    { featureType: 'road.highway', elementType: 'geometry.fill', stylers: [{ color: '#ffe3f1' }] },
    { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#e6fbf4' }] },
    { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
    { featureType: 'transit', stylers: [{ visibility: 'off' }] },
    { featureType: 'administrative', elementType: 'labels.text.fill', stylers: [{ color: '#8f255f' }] },
    { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#b83d7b' }] }
  ];
}

/** Marcador SVG del carrito repartidor con gorro de Santa rosa para Google Maps. */
export function buildDriverSantaCarMarkerUrl(): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52" viewBox="0 0 52 52">` +
    `<circle cx="26" cy="26" r="22" fill="#ffffff" stroke="#ff4d94" stroke-width="3.2"/>` +
    `<rect x="13" y="25" width="26" height="10" rx="4.5" fill="#ec3b87"/>` +
    `<path d="M17 25l2.5-7.5a3 3 0 0 1 2.8-2h8.2a3 3 0 0 1 2.8 2L35.5 25Z" fill="#ff9ece"/>` +
    `<rect x="20.5" y="18.2" width="10.5" height="4.8" rx="2" fill="#fff9fc"/>` +
    `<circle cx="19" cy="36" r="3.6" fill="#581845" stroke="#fff" stroke-width="1.3"/>` +
    `<circle cx="33" cy="36" r="3.6" fill="#581845" stroke="#fff" stroke-width="1.3"/>` +
    `<path d="M21 15.5C23 7.5 32 7 37.5 12.5L31.5 15.5Z" fill="#ff4d94"/>` +
    `<rect x="19" y="14" width="14" height="3.6" rx="1.8" fill="#ffffff"/>` +
    `<circle cx="38" cy="12.5" r="2.8" fill="#ffffff"/>` +
    `</svg>`;
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

/** Marcador SVG del hogar de la clienta con corazón blanco para Google Maps. */
export function buildPinkHomeMarkerUrl(): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="52" viewBox="0 0 44 52">` +
    `<path d="M22 49C22 49 5 35.5 5 20.5A17 17 0 1 1 39 20.5C39 35.5 22 49 22 49Z" fill="#ff4d94" stroke="#ffffff" stroke-width="3"/>` +
    `<path d="M22 29.5S13.5 24 13.5 18.2A4.8 4.8 0 0 1 22 15.2a4.8 4.8 0 0 1 8.5 3C30.5 24 22 29.5 22 29.5Z" fill="#ffffff"/>` +
    `</svg>`;
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
}

/* =========================================================================
   PRIMITIVAS CANVAS 2D (copos, estrellas, corazones, moño 3D, caramelo)
   ========================================================================= */

function drawSnowflake(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha = 1,
  lw?: number
): void {
  g.save();
  g.translate(x, y);
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = lw ?? Math.max(1, r * 0.12);
  g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    g.save();
    g.rotate((i * Math.PI) / 3);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -r);
    g.moveTo(0, -r * 0.52);
    g.lineTo(-r * 0.28, -r * 0.74);
    g.moveTo(0, -r * 0.52);
    g.lineTo(r * 0.28, -r * 0.74);
    g.stroke();
    g.restore();
  }
  g.fillStyle = color;
  g.beginPath();
  g.arc(0, 0, r * 0.16, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawSparkle4(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha = 1
): void {
  g.save();
  g.translate(x, y);
  g.globalAlpha *= alpha;
  const inn = r * 0.24;
  g.beginPath();
  g.moveTo(0, -r);
  g.lineTo(inn, -inn);
  g.lineTo(r, 0);
  g.lineTo(inn, inn);
  g.lineTo(0, r);
  g.lineTo(-inn, inn);
  g.lineTo(-r, 0);
  g.lineTo(-inn, -inn);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.restore();
}

function drawHeart(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha = 1
): void {
  g.save();
  g.translate(x, y);
  g.scale(size / 16, size / 16);
  g.globalAlpha *= alpha;
  g.beginPath();
  g.moveTo(0, 6);
  g.bezierCurveTo(-9, -1, -10, -10, -4.5, -10);
  g.bezierCurveTo(-1.5, -10, 0, -7, 0, -5.5);
  g.bezierCurveTo(0, -7, 1.5, -10, 4.5, -10);
  g.bezierCurveTo(10, -10, 9, -1, 0, 6);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.restore();
}

function drawMiniBowParticle(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha = 1
): void {
  g.save();
  g.translate(x, y);
  g.scale(size / 14, size / 14);
  g.globalAlpha *= alpha;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(-6, -8, -12, -3, -10, 3);
  g.bezierCurveTo(-8, 7, -3, 4, 0, 1);
  g.moveTo(0, 0);
  g.bezierCurveTo(6, -8, 12, -3, 10, 3);
  g.bezierCurveTo(8, 7, 3, 4, 0, 1);
  g.fill();
  g.fillStyle = '#fff5cc';
  g.beginPath();
  g.arc(0, 0.5, 2.3, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawPinkCandyCane(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  sc: number,
  rot: number
): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(sc, sc);
  g.lineCap = 'round';
  const cane = new Path2D('M0 44 L0 8 C0 -10 24 -10 24 6');
  g.save();
  g.shadowColor = 'rgba(158, 21, 84, .22)';
  g.shadowBlur = 8;
  g.shadowOffsetY = 4;
  g.strokeStyle = '#ffffff';
  g.lineWidth = 12;
  g.stroke(cane);
  g.restore();
  g.strokeStyle = '#ff4d94';
  g.lineWidth = 10.2;
  g.setLineDash([7, 7]);
  g.stroke(cane);
  g.setLineDash([]);
  g.strokeStyle = 'rgba(255,255,255,.55)';
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(-2.5, 42);
  g.lineTo(-2.5, 8);
  g.quadraticCurveTo(-2.5, -4, 9, -4);
  g.stroke();
  g.restore();
}

function drawPastelBauble(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.save();
  g.translate(x, y);
  g.fillStyle = '#ffd25a';
  g.beginPath();
  g.roundRect(-r * 0.28, -r - 4.5, r * 0.56, 6, 2);
  g.fill();
  g.strokeStyle = '#ffeeb0';
  g.lineWidth = 1.4;
  g.beginPath();
  g.arc(0, -r - 6, 3.2, 0, Math.PI * 2);
  g.stroke();
  g.shadowColor = 'rgba(139, 63, 216, .28)';
  g.shadowBlur = 8;
  g.shadowOffsetY = 4;
  const bg = g.createRadialGradient(-r * 0.35, -r * 0.38, r * 0.12, 0, 0, r);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(0.28, '#e9d5ff');
  bg.addColorStop(0.7, '#c084fc');
  bg.addColorStop(1, '#8332d6');
  g.fillStyle = bg;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.shadowColor = 'transparent';
  g.fillStyle = 'rgba(255,255,255,.65)';
  g.beginPath();
  g.ellipse(-r * 0.36, -r * 0.36, r * 0.28, r * 0.15, -0.65, 0, Math.PI * 2);
  g.fill();
  drawSparkle4(g, r * 0.25, r * 0.22, r * 0.28, '#fff7cc', 0.9);
  g.restore();
}

function drawPastelHolly(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  sc: number,
  rot: number
): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(sc, sc);
  const leaf = (ang: number, len: number) => {
    g.save();
    g.rotate(ang);
    g.scale(len, len);
    const p = new Path2D(
      'M0 0C5 -3 7 -10 12 -8C16 -13 21 -8 25 -11C26 -5 32 -7 35 -1C37 1 36 2 38 2C32 4 32 9 27 8C23 13 18 8 14 11C10 6 6 9 0 0Z'
    );
    const gr = g.createLinearGradient(0, -10, 35, 10);
    gr.addColorStop(0, '#9bf7df');
    gr.addColorStop(0.55, '#36d6ad');
    gr.addColorStop(1, '#128a6e');
    g.fillStyle = gr;
    g.fill(p);
    g.strokeStyle = 'rgba(255,255,255,.65)';
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(2, 0);
    g.quadraticCurveTo(18, -1.5, 34, 1);
    g.stroke();
    g.restore();
  };
  leaf(-2.6, 0.95);
  leaf(-0.45, 0.95);
  leaf(1.65, 0.65);
  const berries: [number, number, number][] = [
    [-3.8, 2.5, 4.6],
    [4.6, 1.4, 4.4],
    [0.5, -4.6, 4.3]
  ];
  berries.forEach(([bx, by, br]) => {
    const gr = g.createRadialGradient(bx - 1.4, by - 1.5, 0.4, bx, by, br);
    gr.addColorStop(0, '#ffe1f0');
    gr.addColorStop(0.35, '#ff4d94');
    gr.addColorStop(1, '#a81557');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(bx, by, br, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(bx - 1.4, by - 1.4, 1.1, 0, Math.PI * 2);
    g.fill();
  });
  g.restore();
}

function drawCoquetteBow3D(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  sc: number,
  untie = 0,
  flutter = 0
): void {
  if (sc <= 0.01) return;
  g.save();
  g.translate(cx, cy);
  g.scale(sc, sc);
  const spread = 1 + untie * 0.42;

  [-1, 1].forEach((dir) => {
    g.save();
    g.rotate(dir * (0.14 + untie * 0.32) + Math.sin(flutter + dir) * 0.045);
    g.shadowColor = 'rgba(158, 21, 84, .25)';
    g.shadowBlur = 9;
    g.shadowOffsetY = 4;
    const tg = g.createLinearGradient(0, 0, dir * 32, 54);
    tg.addColorStop(0, '#ffeaa7');
    tg.addColorStop(0.5, '#ffca47');
    tg.addColorStop(1, '#d98a16');
    g.fillStyle = tg;
    g.beginPath();
    g.moveTo(dir * 4, 4);
    g.bezierCurveTo(dir * 16, 18, dir * 24, 34, dir * 34, 48);
    g.lineTo(dir * 22, 42);
    g.lineTo(dir * 16, 52);
    g.bezierCurveTo(dir * 10, 34, dir * 5, 20, dir * 0.5, 6);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = 1.2;
    g.stroke();
    g.restore();
  });

  [-1, 1].forEach((dir) => {
    g.save();
    g.translate(dir * untie * 3, -untie * 2);
    g.rotate(dir * (-0.06 + untie * 0.16) + Math.sin(flutter * 1.1 + dir) * 0.035);
    g.shadowColor = 'rgba(158, 21, 84, .28)';
    g.shadowBlur = 12;
    g.shadowOffsetY = 5;

    const lg = g.createLinearGradient(0, -34, dir * 56, 18);
    lg.addColorStop(0, '#fff7d6');
    lg.addColorStop(0.35, '#ffd76a');
    lg.addColorStop(0.75, '#f2a629');
    lg.addColorStop(1, '#c97b0c');
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(0, 2);
    g.bezierCurveTo(dir * 16 * spread, -38, dir * 60 * spread, -34, dir * 56 * spread, -4);
    g.bezierCurveTo(dir * 52 * spread, 20, dir * 22 * spread, 16, 0, 5);
    g.closePath();
    g.fill();

    g.shadowColor = 'transparent';
    const inner = g.createLinearGradient(dir * 4, -12, dir * 40, 8);
    inner.addColorStop(0, 'rgba(168, 86, 6, .42)');
    inner.addColorStop(1, 'rgba(255, 215, 110, .06)');
    g.fillStyle = inner;
    g.beginPath();
    g.moveTo(dir * 5, 2);
    g.bezierCurveTo(dir * 18, -16, dir * 40, -14, dir * 39, -1);
    g.bezierCurveTo(dir * 32, 9, dir * 16, 8, dir * 5, 4);
    g.closePath();
    g.fill();

    g.strokeStyle = 'rgba(255, 255, 255, .82)';
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(dir * 12, -14);
    g.quadraticCurveTo(dir * 34, -27, dir * 47, -12);
    g.stroke();

    g.strokeStyle = 'rgba(255, 232, 244, .75)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(dir * 6, -4);
    g.bezierCurveTo(dir * 20, -34, dir * 55, -31, dir * 52, -4);
    g.stroke();
    g.restore();
  });

  g.save();
  g.shadowColor = 'rgba(158, 21, 84, .32)';
  g.shadowBlur = 8;
  g.shadowOffsetY = 3;
  const kg = g.createRadialGradient(-3, -4, 1.5, 0, 1, 14);
  kg.addColorStop(0, '#fff9df');
  kg.addColorStop(0.45, '#ffd452');
  kg.addColorStop(1, '#d48715');
  g.fillStyle = kg;
  g.beginPath();
  g.roundRect(-11, -9, 22, 19, 8);
  g.fill();
  g.shadowColor = 'transparent';
  g.strokeStyle = '#ffffff';
  g.lineWidth = 1.3;
  g.stroke();
  drawSparkle4(g, 0, 0.5, 6.2, '#ffffff', 0.96);
  g.restore();
  g.restore();
}

function drawGiftTag(
  g: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  swingRad: number,
  clientName: string
): void {
  g.save();
  g.translate(anchorX, anchorY);
  g.rotate(swingRad);

  g.lineCap = 'round';
  g.strokeStyle = '#ffffff';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(8, 12, 11, 24);
  g.stroke();
  g.strokeStyle = '#ff4d94';
  g.lineWidth = 2.6;
  g.setLineDash([4, 4]);
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(8, 12, 11, 24);
  g.stroke();
  g.setLineDash([]);

  g.translate(12, 22);
  g.rotate(0.16);

  const w = 86;
  const h = 52;
  const bev = 12;
  const p = new Path2D();
  p.moveTo(-w / 2 + bev, 0);
  p.lineTo(w / 2 - bev, 0);
  p.lineTo(w / 2, bev);
  p.lineTo(w / 2, h - 7);
  p.quadraticCurveTo(w / 2, h, w / 2 - 7, h);
  p.lineTo(-w / 2 + 7, h);
  p.quadraticCurveTo(-w / 2, h, -w / 2, h - 7);
  p.lineTo(-w / 2, bev);
  p.closePath();

  g.save();
  g.shadowColor = 'rgba(132, 24, 79, .26)';
  g.shadowBlur = 10;
  g.shadowOffsetY = 4;
  const tg = g.createLinearGradient(0, 0, 0, h);
  tg.addColorStop(0, '#ffffff');
  tg.addColorStop(0.6, '#fff4fa');
  tg.addColorStop(1, '#ffe2f0');
  g.fillStyle = tg;
  g.fill(p);
  g.restore();

  g.save();
  g.clip(p);
  g.strokeStyle = 'rgba(236, 59, 135, .36)';
  g.lineWidth = 1.2;
  g.strokeRect(-w / 2 + 5, 13, w - 10, h - 18);
  drawSnowflake(g, w / 2 - 12, h - 11, 6.5, '#ff8ec2', 0.42, 0.9);
  g.restore();

  g.strokeStyle = '#f5a8ce';
  g.lineWidth = 1.4;
  g.stroke(p);

  g.fillStyle = '#ffd25a';
  g.beginPath();
  g.arc(0, 7, 4.2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffedf6';
  g.beginPath();
  g.arc(0, 7, 2, 0, Math.PI * 2);
  g.fill();

  const shortName = (clientName || 'Ti').trim().split(/\s+/)[0].slice(0, 11);
  g.textAlign = 'center';
  g.fillStyle = '#c91868';
  g.font = '800 7.5px Quicksand, sans-serif';
  g.fillText('PARA', 0, 22);
  g.fillStyle = '#581845';
  g.font = '700 13px Alice, Georgia, serif';
  g.fillText(shortName, 0, 35.5);
  g.fillStyle = '#ec3b87';
  g.font = '800 6.5px Quicksand, sans-serif';
  g.fillText('REGI BAZAR', 0, 45.5);
  g.restore();
}

interface BurstParticle {
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  kind: 'flake' | 'spark' | 'heart' | 'bow' | 'ribbon';
  color: string;
  delay: number;
}

const BURST_PARTICLES: BurstParticle[] = (() => {
  const R = rng(2026);
  const cols = ['#ff4d94', '#ff9ece', '#ffd452', '#c084fc', '#4ee0b8', '#ffffff', '#ff6ea8'];
  const kinds: BurstParticle['kind'][] = ['flake', 'spark', 'heart', 'bow', 'ribbon'];
  const arr: BurstParticle[] = [];
  for (let i = 0; i < 76; i++) {
    const spreadAngle = -Math.PI / 2 + (R() - 0.5) * Math.PI * 1.45;
    const speed = 120 + R() * 260;
    arr.push({
      vx: Math.cos(spreadAngle) * speed,
      vy: Math.sin(spreadAngle) * speed - 65,
      size: 5 + R() * 7.5,
      rot: R() * Math.PI * 2,
      vrot: (R() - 0.5) * 9.5,
      kind: kinds[i % kinds.length],
      color: cols[i % cols.length],
      delay: R() * 0.08
    });
  }
  return arr;
})();

/** Ceremonia del Regalito Mágico 3D en 12 capas (Canvas 2D). */
export function drawGiftBoxScene(
  g: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  p: number,
  clientName = 'Ti'
): void {
  g.clearRect(0, 0, W, H);

  // 1. Aurora rosa-lila y pueblito navideño de fondo
  const aur = g.createRadialGradient(W * 0.5, H * 0.24, 20, W * 0.5, H * 0.34, W * 0.78);
  aur.addColorStop(0, 'rgba(255, 255, 255, .95)');
  aur.addColorStop(0.45, 'rgba(255, 206, 232, .42)');
  aur.addColorStop(0.85, 'rgba(214, 184, 255, .28)');
  aur.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = aur;
  g.fillRect(0, 0, W, H);

  const hillY = H * 0.62;
  g.fillStyle = 'rgba(244, 212, 240, .62)';
  g.beginPath();
  g.moveTo(0, H);
  g.lineTo(0, hillY + 14);
  g.quadraticCurveTo(W * 0.28, hillY - 26, W * 0.62, hillY + 8);
  g.quadraticCurveTo(W * 0.85, hillY + 26, W, hillY - 12);
  g.lineTo(W, H);
  g.closePath();
  g.fill();

  const miniPine = (px: number, py: number, ph: number, col: string, hasStar: boolean) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(px, py - ph);
    g.lineTo(px + ph * 0.36, py - ph * 0.42);
    g.lineTo(px + ph * 0.2, py - ph * 0.44);
    g.lineTo(px + ph * 0.44, py);
    g.lineTo(px - ph * 0.44, py);
    g.lineTo(px - ph * 0.2, py - ph * 0.44);
    g.lineTo(px - ph * 0.36, py - ph * 0.42);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.beginPath();
    g.moveTo(px, py - ph);
    g.lineTo(px + ph * 0.16, py - ph * 0.68);
    g.lineTo(px, py - ph * 0.74);
    g.lineTo(px - ph * 0.16, py - ph * 0.68);
    g.closePath();
    g.fill();
    if (hasStar) drawSparkle4(g, px, py - ph - 3, 4.5, '#ffd452', 0.95);
  };

  miniPine(W * 0.1, hillY + 14, 56, '#f29bc6', true);
  miniPine(W * 0.21, hillY + 18, 40, '#d2a2f7', false);
  miniPine(W * 0.81, hillY + 16, 48, '#d2a2f7', false);
  miniPine(W * 0.91, hillY + 10, 62, '#f29bc6', true);

  [
    [W * 0.3, hillY + 18],
    [W * 0.7, hillY + 20]
  ].forEach(([hx, hy]) => {
    const glow = g.createRadialGradient(hx + 7, hy - 7, 2, hx + 7, hy - 7, 20);
    glow.addColorStop(0, 'rgba(255, 224, 130, .72)');
    glow.addColorStop(1, 'rgba(255, 224, 130, 0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(hx + 7, hy - 7, 20, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e868a2';
    g.fillRect(hx, hy - 12, 14, 12);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(hx - 2.5, hy - 12);
    g.lineTo(hx + 7, hy - 20);
    g.lineTo(hx + 16.5, hy - 12);
    g.closePath();
    g.fill();
    g.fillStyle = '#fff0a6';
    g.fillRect(hx + 4.5, hy - 9, 5, 5);
  });

  const snowHillG = g.createLinearGradient(0, hillY + 10, 0, H);
  snowHillG.addColorStop(0, 'rgba(255, 250, 253, .92)');
  snowHillG.addColorStop(0.55, 'rgba(255, 232, 245, .86)');
  snowHillG.addColorStop(1, 'rgba(242, 222, 255, .90)');
  g.fillStyle = snowHillG;
  g.beginPath();
  g.moveTo(0, H);
  g.lineTo(0, hillY + 34);
  g.quadraticCurveTo(W * 0.34, hillY + 8, W * 0.68, hillY + 32);
  g.quadraticCurveTo(W * 0.88, hillY + 42, W, hillY + 24);
  g.lineTo(W, H);
  g.closePath();
  g.fill();

  const glintR = rng(99);
  for (let gi = 0; gi < 14; gi++) {
    const gx = W * (0.08 + glintR() * 0.84);
    const gy = hillY + 42 + glintR() * Math.max(20, H - hillY - 64);
    const tw = 0.25 + 0.75 * Math.abs(Math.sin(t * 2.1 + gi * 1.1));
    drawSparkle4(g, gx, gy, 3.2 + glintR() * 2.8, gi % 2 ? '#ffffff' : '#ffcf56', tw * 0.75);
  }

  const cx = W * 0.5;
  const baseY = H * 0.445;
  const scale = Math.min(W / 375, H / 720, 1.12);

  const pIdle = p <= 0.001;
  const pAntic = clamp01(p / 0.22);
  const pOpen = clamp01((p - 0.22) / 0.32);
  const pBurst = clamp01((p - 0.36) / 0.64);
  const pFade = clamp01((p - 0.8) / 0.2);

  const idleFloat = pIdle ? Math.sin(t * 2.4) * 6 : 0;
  const shakeX = !pIdle && p < 0.24 ? Math.sin(pAntic * Math.PI * 10) * (3 + 8 * pAntic) : 0;
  const shakeRot =
    !pIdle && p < 0.24
      ? Math.sin(pAntic * Math.PI * 10) * 0.055 * pAntic
      : pIdle
        ? Math.sin(t * 1.4) * 0.015
        : 0;
  const squashY =
    !pIdle && p < 0.26
      ? 1 - 0.1 * Math.sin(pAntic * Math.PI)
      : 1 + 0.09 * Math.sin(easeOutCubic(clamp01((p - 0.22) / 0.22)) * Math.PI);
  const squashX = 2 - squashY;

  const boxW = 148;
  const boxH = 114;
  const lidH = 34;

  g.save();
  g.translate(cx + shakeX, baseY + idleFloat);
  g.scale(scale, scale);

  // 2. Halo mágico
  const haloPower = pIdle
    ? 0.45 + 0.15 * Math.sin(t * 2.8)
    : 0.55 + 0.45 * easeOutCubic(pAntic) + 0.5 * Math.sin(pOpen * Math.PI);
  const haloR = (118 + pOpen * 75) * (1 - pFade * 0.2);
  const halo = g.createRadialGradient(0, -boxH * 0.55, 16, 0, -boxH * 0.55, haloR);
  halo.addColorStop(0, `rgba(255, 240, 175, ${(0.78 * haloPower * (1 - pFade)).toFixed(3)})`);
  halo.addColorStop(0.45, `rgba(255, 130, 190, ${(0.42 * haloPower * (1 - pFade)).toFixed(3)})`);
  halo.addColorStop(0.75, `rgba(192, 132, 252, ${(0.18 * haloPower * (1 - pFade)).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = halo;
  g.beginPath();
  g.arc(0, -boxH * 0.55, haloR, 0, Math.PI * 2);
  g.fill();

  // 3. Rayos volumétricos de luz
  const rayStrength =
    p < 0.14
      ? 0
      : p < 0.22
        ? ((p - 0.14) / 0.08) * 0.4
        : Math.sin(clamp01((p - 0.2) / 0.66) * Math.PI);
  if (rayStrength > 0.01) {
    g.save();
    g.translate(0, -boxH + 14);
    g.globalAlpha = rayStrength * 0.85 * (1 - pFade);
    for (let i = 0; i < 9; i++) {
      const ang = -Math.PI + 0.25 + (i / 8) * (Math.PI - 0.5) + Math.sin(t * 1.5 + i) * 0.04;
      const len = 135 + (i % 2) * 48 + pOpen * 65;
      const halfW = 0.09 + (i % 3) * 0.025;
      const rg = g.createLinearGradient(0, 0, Math.cos(ang) * len, Math.sin(ang) * len);
      rg.addColorStop(0, i % 2 === 0 ? 'rgba(255, 248, 200, .95)' : 'rgba(255, 192, 228, .85)');
      rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = rg;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(ang - halfW) * len, Math.sin(ang - halfW) * len);
      g.lineTo(Math.cos(ang + halfW) * len, Math.sin(ang + halfW) * len);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  // 4. Sombra de piso
  const shadowScale = (1 - idleFloat / 48) * (1 - pFade);
  g.fillStyle = `rgba(158, 21, 84, ${(0.2 * shadowScale).toFixed(3)})`;
  g.beginPath();
  g.ellipse(0, 12, boxW * 0.54 * shadowScale, 12 * shadowScale, 0, 0, Math.PI * 2);
  g.fill();

  // Grupo principal de la caja
  g.save();
  g.globalAlpha = 1 - pFade;
  g.rotate(shakeRot);
  g.scale(squashX, squashY);

  const bx = -boxW / 2;
  const by = -boxH;

  if (p > 0.14) {
    const innerGlow = g.createLinearGradient(0, by, 0, by + 24);
    innerGlow.addColorStop(0, '#fff7cc');
    innerGlow.addColorStop(1, '#ff99c8');
    g.fillStyle = innerGlow;
    g.beginPath();
    g.roundRect(bx + 4, by + 6, boxW - 8, 22, 8);
    g.fill();
  }

  const bodyPath = new Path2D();
  bodyPath.roundRect(bx, by + 16, boxW, boxH - 16, [8, 8, 20, 20]);
  const bodyGrad = g.createLinearGradient(bx, by + 16, bx + boxW, by + boxH);
  bodyGrad.addColorStop(0, '#ffa4cf');
  bodyGrad.addColorStop(0.32, '#ff5ca3');
  bodyGrad.addColorStop(0.76, '#e52b7e');
  bodyGrad.addColorStop(1, '#b5145d');
  g.fillStyle = bodyGrad;
  g.fill(bodyPath);

  g.save();
  g.clip(bodyPath);

  g.strokeStyle = 'rgba(255, 232, 244, .18)';
  g.lineWidth = 9;
  for (let sx = -boxH; sx < boxW + boxH; sx += 24) {
    g.beginPath();
    g.moveTo(bx + sx, by + 10);
    g.lineTo(bx + sx + boxH, by + boxH + 10);
    g.stroke();
  }

  drawSnowflake(g, bx + 26, by + 56, 12, '#ffffff', 0.34, 1.3);
  drawSnowflake(g, bx + boxW - 26, by + 52, 10.5, '#fff4cc', 0.34, 1.2);
  drawSnowflake(g, bx + 32, by + boxH - 22, 8.5, '#ffe5f2', 0.3, 1.1);
  drawSnowflake(g, bx + boxW - 30, by + boxH - 20, 11, '#ffffff', 0.32, 1.2);

  const sideHi = g.createLinearGradient(bx, 0, bx + 38, 0);
  sideHi.addColorStop(0, 'rgba(255,255,255,.36)');
  sideHi.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sideHi;
  g.fillRect(bx, by + 16, 38, boxH - 16);

  const lidShadowA = 0.24 * (1 - easeOutCubic(pOpen));
  if (lidShadowA > 0.01) {
    g.fillStyle = `rgba(110, 10, 56, ${lidShadowA.toFixed(3)})`;
    g.fillRect(bx, by + 26, boxW, 11);
  }

  // Listones satinados
  const untieRib = easeOutCubic(clamp01((p - 0.22) / 0.24));
  const ribH = 21;
  const ribCY = by + 66;
  if (1 - untieRib * 0.45 > 0.05) {
    g.save();
    g.globalAlpha = 1 - untieRib * 0.85;
    const grH = g.createLinearGradient(0, ribCY - ribH / 2, 0, ribCY + ribH / 2);
    grH.addColorStop(0, '#d88b16');
    grH.addColorStop(0.26, '#fff3c4');
    grH.addColorStop(0.62, '#ffd052');
    grH.addColorStop(1, '#c97b0c');
    g.fillStyle = grH;
    g.fillRect(bx, ribCY - ribH / 2, boxW, ribH);
    g.fillStyle = 'rgba(255,255,255,.72)';
    g.fillRect(bx, ribCY - ribH / 2 + 2.5, boxW, 1.5);
    g.fillRect(bx, ribCY + ribH / 2 - 4, boxW, 1.5);
    g.restore();
  }

  const ribVW = 24;
  g.save();
  g.globalAlpha = 1 - untieRib * 0.72;
  const grV = g.createLinearGradient(-ribVW / 2, 0, ribVW / 2, 0);
  grV.addColorStop(0, '#c97b0c');
  grV.addColorStop(0.3, '#fff5cc');
  grV.addColorStop(0.68, '#ffd25a');
  grV.addColorStop(1, '#c97b0c');
  g.fillStyle = grV;
  g.fillRect(-ribVW / 2, by + 16, ribVW, boxH - 16);
  g.fillStyle = 'rgba(255,255,255,.78)';
  g.fillRect(-ribVW / 2 + 3, by + 16, 1.5, boxH - 16);
  g.fillRect(ribVW / 2 - 4.5, by + 16, 1.5, boxH - 16);

  const shineY = by + ((t * 58) % (boxH + 40)) - 20;
  const shg = g.createLinearGradient(0, shineY - 18, 0, shineY + 18);
  shg.addColorStop(0, 'rgba(255,255,255,0)');
  shg.addColorStop(0.5, 'rgba(255,255,255,.55)');
  shg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = shg;
  g.fillRect(-ribVW / 2, by + 16, ribVW, boxH - 16);
  g.restore();

  g.restore();

  g.strokeStyle = 'rgba(255, 255, 255, .65)';
  g.lineWidth = 1.6;
  g.stroke(bodyPath);

  // Tapa + adornos + moño 3D + etiqueta personalizada
  const peekLift = !pIdle && p < 0.24 ? Math.sin(clamp01((p - 0.08) / 0.16) * Math.PI) * 11 : 0;
  const flyU = easeOutCubic(pOpen);
  const lidDX = flyU * 62;
  const lidDY = -peekLift - flyU * 138 + flyU * flyU * 22;
  const lidRot = !pIdle && p < 0.24 ? Math.sin(pAntic * Math.PI * 6) * 0.05 : flyU * 0.46;
  const lidAlpha = 1 - clamp01((p - 0.58) / 0.22);

  if (lidAlpha > 0.01) {
    g.save();
    g.globalAlpha *= lidAlpha;
    g.translate(lidDX, by + lidDY);
    g.rotate(lidRot);

    drawPinkCandyCane(g, 42, -46, 0.76, 0.36 + flyU * 0.24);
    drawPastelBauble(g, -46, -18, 15);

    const lx = -boxW / 2 - 10;
    const lw = boxW + 20;
    const lidPath = new Path2D();
    lidPath.roundRect(lx, -2, lw, lidH, 12);

    g.save();
    g.shadowColor = 'rgba(158, 21, 84, .28)';
    g.shadowBlur = 10;
    g.shadowOffsetY = 5;
    const lidGrad = g.createLinearGradient(lx, -2, lx, lidH);
    lidGrad.addColorStop(0, '#ffb6da');
    lidGrad.addColorStop(0.55, '#ff68ac');
    lidGrad.addColorStop(1, '#da2377');
    g.fillStyle = lidGrad;
    g.fill(lidPath);
    g.restore();

    g.save();
    g.clip(lidPath);
    g.fillStyle = 'rgba(255,255,255,.38)';
    g.fillRect(lx, -2, lw, 6);
    const grV2 = g.createLinearGradient(-12, 0, 12, 0);
    grV2.addColorStop(0, '#c97b0c');
    grV2.addColorStop(0.32, '#fff5cc');
    grV2.addColorStop(0.68, '#ffd25a');
    grV2.addColorStop(1, '#c97b0c');
    g.fillStyle = grV2;
    g.fillRect(-12, -2, 24, lidH);
    g.fillStyle = 'rgba(255,255,255,.8)';
    g.fillRect(-9, -2, 1.5, lidH);
    g.fillRect(7.5, -2, 1.5, lidH);
    g.restore();

    g.strokeStyle = 'rgba(255,255,255,.78)';
    g.lineWidth = 1.6;
    g.stroke(lidPath);

    // Copo esponjoso de nieve en esquina izquierda
    g.save();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(lx + 4, 4);
    g.quadraticCurveTo(lx + 10, -8, lx + 24, -5);
    g.quadraticCurveTo(lx + 36, -9, lx + 46, -2);
    g.quadraticCurveTo(lx + 52, 5, lx + 42, 9);
    g.quadraticCurveTo(lx + 26, 6, lx + 14, 12);
    g.quadraticCurveTo(lx + 2, 12, lx + 4, 4);
    g.closePath();
    g.fill();
    g.strokeStyle = '#f6d0e5';
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();

    drawPastelHolly(g, 19, -2, 0.56, -0.18);

    const bowLift = easeOutCubic(clamp01((p - 0.2) / 0.25));
    drawCoquetteBow3D(g, 0, -4 - bowLift * 10, 1 + bowLift * 0.12, bowLift, t * 2.5);

    const tagSwing = pIdle
      ? Math.sin(t * 2.1 - 0.6) * 0.11
      : Math.sin(t * 14) * 0.22 * (1 - flyU) - flyU * 0.45;
    drawGiftTag(g, 14, 6, tagSwing, clientName);

    g.restore();
  }

  g.restore();

  // Estrellitas orbitales en reposo
  if (p < 0.35) {
    const orbitAlpha = 1 - clamp01((p - 0.2) / 0.15);
    const orbitPts: [number, number, number, string, number][] = [
      [-96, -118, 7.5, '#ffd452', 0],
      [94, -104, 6.5, '#ffffff', 1.4],
      [-104, -36, 5.5, '#c084fc', 2.8],
      [104, -26, 7.0, '#ff5fa2', 4.1],
      [-64, -162, 5.0, '#4ee0b8', 5.0],
      [66, -158, 6.2, '#ffd452', 0.9]
    ];
    orbitPts.forEach(([ox, oy, sz, col, ph]) => {
      const tw = 0.45 + 0.55 * Math.sin(t * 3.1 + ph);
      const dy = Math.sin(t * 1.9 + ph) * 5;
      drawSparkle4(g, ox, oy + dy, sz * (0.75 + 0.35 * tw), col, tw * orbitAlpha);
    });
  }

  // Explosión vectorial de partículas
  if (pBurst > 0.005) {
    const dt = pBurst * 1.25;
    BURST_PARTICLES.forEach((pt) => {
      const age = dt - pt.delay;
      if (age <= 0) return;
      const lifeAlpha = clamp01(1 - Math.max(0, (age - 0.72) / 0.52));
      if (lifeAlpha <= 0.01) return;
      const px = pt.vx * age;
      const py = -boxH * 0.78 + pt.vy * age + 240 * age * age;
      g.save();
      g.translate(px, py);
      g.rotate(pt.rot + pt.vrot * age);
      const scPop = easeOutBack(clamp01(age / 0.14));
      g.scale(scPop, scPop);
      if (pt.kind === 'flake') {
        drawSnowflake(g, 0, 0, pt.size * 0.85, '#ffffff', lifeAlpha, 1.3);
      } else if (pt.kind === 'spark') {
        drawSparkle4(g, 0, 0, pt.size * 0.9, pt.color, lifeAlpha);
      } else if (pt.kind === 'heart') {
        drawHeart(g, 0, 0, pt.size * 1.05, pt.color, lifeAlpha);
      } else if (pt.kind === 'bow') {
        drawMiniBowParticle(g, 0, 0, pt.size * 0.95, pt.color, lifeAlpha);
      } else {
        g.globalAlpha = lifeAlpha;
        g.fillStyle = pt.color;
        g.beginPath();
        g.roundRect(-pt.size * 0.75, -pt.size * 0.25, pt.size * 1.5, pt.size * 0.5, 2);
        g.fill();
      }
      g.restore();
    });
  }

  g.restore();
}

/** Controlador de nieve cristalina ambiental (pausa automática en pestaña oculta y reduced-motion). */
export class PinkSnowfieldController {
  private ctx: CanvasRenderingContext2D | null;
  private rafId: number | null = null;
  private lastTime = 0;
  private W = 390;
  private H = 844;
  private destroyed = false;
  private flakes: {
    x: number;
    y: number;
    r: number;
    vy: number;
    vx: number;
    phase: number;
    rot: number;
    vrot: number;
    crystal: boolean;
    tint: string;
    alpha: number;
  }[];

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d');
    const R = rng(777);
    this.flakes = Array.from({ length: 42 }, (_, i) => ({
      x: R(),
      y: R(),
      r: i % 4 === 0 ? 4.5 + R() * 4.5 : 1.6 + R() * 2.8,
      vy: 14 + R() * 22,
      vx: (R() - 0.5) * 10,
      phase: R() * Math.PI * 2,
      rot: R() * Math.PI * 2,
      vrot: (R() - 0.5) * 0.8,
      crystal: i % 4 === 0,
      tint: i % 5 === 0 ? '#ffd452' : i % 3 === 0 ? '#ffc7e4' : '#ffffff',
      alpha: 0.34 + R() * 0.5
    }));
    this.resize();
  }

  resize(): void {
    if (!this.ctx || typeof window === 'undefined') return;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = rect.width;
    this.H = rect.height;
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  start(): void {
    if (this.destroyed || this.rafId !== null || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      if (this.destroyed) return;
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      if (this.ctx && !document.hidden) {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.W, this.H);
        const R = Math.random;
        for (const f of this.flakes) {
          f.y += (f.vy * dt) / this.H;
          f.x += ((f.vx + Math.sin(now * 0.001 + f.phase) * 14) * dt) / this.W;
          f.rot += f.vrot * dt;
          if (f.y > 1.04) {
            f.y = -0.04;
            f.x = R();
          }
          if (f.x < -0.04) f.x = 1.04;
          if (f.x > 1.04) f.x = -0.04;
          const px = f.x * this.W;
          const py = f.y * this.H;
          if (f.crystal) {
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(f.rot);
            drawSnowflake(ctx, 0, 0, f.r, f.tint, f.alpha, 1.05);
            ctx.restore();
          } else {
            ctx.save();
            ctx.globalAlpha = f.alpha;
            ctx.fillStyle = f.tint;
            ctx.beginPath();
            ctx.arc(px, py, f.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}

interface LiveParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  kind: 'heart' | 'flake' | 'spark' | 'bow' | 'ribbon';
  color: string;
  age: number;
  life: number;
}

/** Motor de celebración 100% vectorial (reemplaza confeti con emojis). */
export class VectorCelebrationController {
  private ctx: CanvasRenderingContext2D | null;
  private rafId: number | null = null;
  private lastTime = 0;
  private W = 390;
  private H = 844;
  private particles: LiveParticle[] = [];
  private destroyed = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d');
    this.resize();
  }

  resize(): void {
    if (!this.ctx || typeof window === 'undefined') return;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = rect.width;
    this.H = rect.height;
    this.canvas.width = Math.round(this.W * dpr);
    this.canvas.height = Math.round(this.H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  burst(xNorm = 0.5, yNorm = 0.5, count = 48): void {
    if (this.destroyed || typeof window === 'undefined') return;
    const cols = ['#ff4d94', '#ff9ece', '#ffd452', '#c084fc', '#4ee0b8', '#ffffff'];
    const kinds: LiveParticle['kind'][] = ['heart', 'flake', 'spark', 'bow', 'ribbon'];
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.6;
      const spd = 115 + Math.random() * 255;
      this.particles.push({
        x: xNorm * this.W,
        y: yNorm * this.H,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 65,
        size: 5 + Math.random() * 6.5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
        kind: kinds[i % kinds.length],
        color: cols[i % cols.length],
        age: 0,
        life: 1.2 + Math.random() * 0.7
      });
    }
    this.ensureRunning();
  }

  private ensureRunning(): void {
    if (this.rafId !== null || this.destroyed) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      if (this.destroyed) return;
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      if (this.ctx) {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.W, this.H);
        for (let i = this.particles.length - 1; i >= 0; i--) {
          const p = this.particles[i];
          p.age += dt;
          if (p.age >= p.life) {
            this.particles.splice(i, 1);
            continue;
          }
          p.vy += 320 * dt;
          p.vx *= 0.985;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;
          const alpha = clamp01(1 - Math.max(0, (p.age - p.life * 0.55) / (p.life * 0.45)));
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          if (p.kind === 'heart') drawHeart(ctx, 0, 0, p.size, p.color, alpha);
          else if (p.kind === 'flake') drawSnowflake(ctx, 0, 0, p.size * 0.78, '#ffffff', alpha, 1.2);
          else if (p.kind === 'spark') drawSparkle4(ctx, 0, 0, p.size * 0.85, p.color, alpha);
          else if (p.kind === 'bow') drawMiniBowParticle(ctx, 0, 0, p.size * 0.9, p.color, alpha);
          else {
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.roundRect(-p.size * 0.7, -p.size * 0.25, p.size * 1.4, p.size * 0.5, 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }
      if (this.particles.length > 0) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy(): void {
    this.destroyed = true;
    this.particles = [];
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}

/** Sonido mágico de cajita musical navideña (Web Audio API). */
export function playMagicChristmasChime(): void {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((freq, idx) => {
      const t0 = ctx.currentTime + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.11, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.7);
    });
  } catch {
    // Audio opcional; ignorar silenciosamente si el navegador bloquea autoplay.
  }
}
