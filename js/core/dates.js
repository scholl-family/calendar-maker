import { DIM, uid } from './util.js';

export const nthW = (y, m, wd, n) => 1 + (wd - new Date(y, m, 1).getDay() + 7) % 7 + (n - 1) * 7;

export const lastW = (y, m, wd) => {
  const l = new Date(y, m + 1, 0);
  return l.getDate() - (l.getDay() - wd + 7) % 7;
};

export function easter(y) {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mo = Math.floor((h + l - 7 * m + 114) / 31);
  const da = (h + l - 7 * m + 114) % 31 + 1;
  return new Date(y, mo - 1, da);
}

// First day of each season (Meeus, Astronomical Algorithms ch. 27), as a date in US Central time.
export function season(y, k) {
  const Y = (y - 2000) / 1000;
  const J0 = [
    [2451623.80984, 365242.37404,  .05169, -.00411, -.00057],
    [2451716.56767, 365241.62603,  .00325,  .00888, -.00030],
    [2451810.21715, 365242.01767, -.11575,  .00337,  .00078],
    [2451900.05952, 365242.74049, -.06223, -.00823,  .00032]
  ][k];
  const jde0 = J0[0] + J0[1] * Y + J0[2] * Y * Y + J0[3] * Y ** 3 + J0[4] * Y ** 4;
  const T = (jde0 - 2451545) / 36525;
  const r = Math.PI / 180;
  const W = (35999.373 * T - 2.47) * r;
  const dl = 1 + .0334 * Math.cos(W) + .0007 * Math.cos(2 * W);
  const A = [
    [485, 324.96, 1934.136], [203, 337.23, 32964.467], [199, 342.08, 20.186],
    [182, 27.85, 445267.112], [156, 73.14, 45036.886], [136, 171.52, 22518.443],
    [77, 222.54, 65928.934], [74, 296.72, 3034.906], [70, 243.58, 9037.513],
    [58, 119.81, 33718.147], [52, 297.17, 150.678], [50, 21.02, 2281.226],
    [45, 247.54, 29929.562], [44, 325.15, 31555.956], [29, 60.93, 4443.417],
    [18, 155.12, 67555.328], [17, 288.79, 4562.452], [16, 198.04, 62894.029],
    [14, 199.76, 31436.921], [12, 95.39, 14577.848], [12, 287.11, 31931.756],
    [12, 320.81, 34777.259], [9, 227.73, 1222.114], [8, 15.45, 16859.074]
  ];
  const S0 = A.reduce((acc, [a1, b, c]) => acc + a1 * Math.cos((b + c * T) * r), 0);
  const jd = jde0 + .00001 * S0 / dl - 69 / 86400;
  const t = new Date((jd - 2440587.5) * 86400000);
  try {
    const p = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Chicago',
      month: 'numeric',
      day: 'numeric'
    }).formatToParts(t);
    return new Date(
      y,
      +p.find((x) => x.type === 'month').value - 1,
      +p.find((x) => x.type === 'day').value
    );
  } catch (e) {
    return new Date(t.getFullYear(), t.getMonth(), t.getDate());
  }
}

export const HOLS = [
  ['us',     'National holidays and special days'],
  ['church', 'Church calendar (Easter, Advent)'],
  ['season', 'First day of each season'],
  ['dst',    'Clock changes']
];

// Shorter wording for the day squares; the long label stays the holiday's id.
export const SHORT = {
  'Daylight saving time begins 2am': 'Clocks go forward',
  'Daylight saving time ends 2am': 'Clocks go back',
  'Martin Luther King Jr. Day': 'Martin Luther King Day',
  'Christmas Eve · Christ candle': 'Christmas Eve',
  'Advent begins · 1. Hope': 'Advent: Hope',
  '2. Peace': 'Advent: Peace',
  '3. Joy': 'Advent: Joy',
  '4. Love': 'Advent: Love'
};

export const holLabel = (label, style) => (style && style.short && SHORT[label]) || label;

const CH = new Set(['Easter', 'Palm Sunday', 'Good Friday', 'Christmas Eve · Christ candle']);

export function autoEvents(y, holPrefs = {}) {
  const H = holPrefs || {};
  const ev = {};
  const add = (dt, label, ic) => {
    const cat = /^First day of/.test(label)
      ? 'season'
      : /Daylight saving/.test(label)
        ? 'dst'
        : (CH.has(label) || /Advent|Hope|Peace|Joy|Love/.test(label))
          ? 'church'
          : 'us';
    if (H[cat] === 0) return;
    const k = `${dt.getMonth()}-${dt.getDate()}`;
    (ev[k] = ev[k] || []).push({ label, ic });
  };

  const D = (m, d) => new Date(y, m, d);
  add(D(0, 1), "New Year's Day");
  add(D(0, nthW(y, 0, 1, 3)), 'Martin Luther King Jr. Day');
  add(D(1, 14), "Valentine's Day", 'heart');
  add(D(1, nthW(y, 1, 1, 3)), "Presidents' Day");
  add(D(2, nthW(y, 2, 0, 2)), 'Daylight saving time begins 2am');
  add(D(2, 17), "St. Patrick's Day");
  add(season(y, 0), 'First day of spring');

  const e = easter(y);
  add(e, 'Easter', 'cross');
  add(new Date(y, e.getMonth(), e.getDate() - 7), 'Palm Sunday');
  add(new Date(y, e.getMonth(), e.getDate() - 2), 'Good Friday');

  add(D(4, nthW(y, 4, 0, 2)), "Mother's Day", 'flower');
  add(D(4, lastW(y, 4, 1)), 'Memorial Day', 'flag');
  add(D(5, nthW(y, 5, 0, 3)), "Father's Day");
  add(D(5, 19), 'Juneteenth');
  add(season(y, 1), 'First day of summer');
  add(D(6, 4), 'Independence Day', 'flag');
  add(D(8, nthW(y, 8, 1, 1)), 'Labor Day');
  add(season(y, 2), 'First day of fall');
  add(D(9, 31), 'Halloween');
  add(D(10, nthW(y, 10, 0, 1)), 'Daylight saving time ends 2am');
  add(D(10, 11), 'Veterans Day', 'flag');
  add(D(10, nthW(y, 10, 4, 4)), 'Thanksgiving Day', 'leaf');

  const xd = new Date(y, 11, 25).getDay();
  const a4 = 25 - (xd === 0 ? 7 : xd);
  [['1. Hope', 'candle'], ['2. Peace', 'candle'], ['3. Joy', 'pink'], ['4. Love', 'candle']].forEach(([l, ic], i) => {
    add(new Date(y, 11, a4 - 21 + i * 7), (i === 0 ? 'Advent begins · ' : '') + l, ic);
  });

  add(season(y, 3), 'First day of winter');
  add(D(11, 24), 'Christmas Eve · Christ candle', 'white');
  add(D(11, 25), 'Christmas', 'star');
  add(D(11, 31), "New Year's Eve");

  return ev;
}

const EVENT = /\b(play|concert|recital|game|match|tournament|party|trip|vacation|reunion|appointment|appt|doctor|dentist|school|class|camp|show|performance|meeting|picnic|ceremony|retreat|cruise|visit)s?\b/i;

export function parseList(txt) {
  const MN3 = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const out = [];
  const bad = [];
  out.bad = bad;
  for (const line of txt.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let m = null, d = null, y = null, t;
    if ((t = line.match(/(\d{1,2})\s*[\/\-.]\s*(\d{1,2})(?:\s*[\/\-.]\s*(\d{2,4}))?/))) {
      m = +t[1] - 1;
      d = +t[2];
      y = t[3] ? +t[3] : null;
    } else if ((t = line.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*,?\s*(\d{4}))?/i))) {
      m = MN3.indexOf(t[1].toLowerCase().slice(0, 3));
      d = +t[2];
      y = t[3] ? +t[3] : null;
    }
    if (m == null || m < 0 || m > 11 || !d || d > DIM[m]) {
      bad.push(line.trim());
      continue;
    }
    if (y != null && y < 100) y += y > 30 ? 1900 : 2000;
    let rest = line.replace(t[0], ' ');
    const kind = /anniv/i.test(rest) ? 'a' : /graduat/i.test(rest) ? 'g' : /birthday|bday/i.test(rest) ? 'b' : EVENT.test(rest) ? 'e' : 'b';
    rest = rest
      .replace(/anniversary|birthday|bday|graduation/ig, ' ')
      .replace(/[\t,;|]+/g, ' ')
      .replace(/\s[-–—]+\s/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^[-–—:]+|[-–—:]+$/g, '')
      .trim();
    if (rest) out.push({ id: uid(), name: rest, kind, m, d, y, img: null });
    else bad.push(line.trim());
  }
  return out;
}
