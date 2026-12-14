import { svgURI } from './util.js';

function scene(p, w = 900, h = 600) {
  return svgURI(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient></defs>` +
    `<rect width="${w}" height="${h}" fill="url(#g)"/>` +
    `<circle cx="${w * .72}" cy="${h * .28}" r="${h * .11}" fill="${p[2]}"/>` +
    `<path d="M0 ${h * .62} Q${w * .25} ${h * .42} ${w * .5} ${h * .6} T${w} ${h * .52} V${h} H0Z" fill="${p[3]}"/>` +
    `<path d="M0 ${h * .78} Q${w * .3} ${h * .62} ${w * .62} ${h * .76} T${w} ${h * .7} V${h} H0Z" fill="${p[4]}"/>` +
    `<path d="M0 ${h * .9} Q${w * .4} ${h * .8} ${w} ${h * .92} V${h} H0Z" fill="${p[5]}"/></svg>`
  );
}

function snowHouse() {
  const W = 1200, H = 800;
  let flakes = '';
  let s = 7;
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 170; i++) {
    flakes += `<circle cx="${(r() * W) | 0}" cy="${(r() * H) | 0}" r="${(1.5 + r() * 4).toFixed(1)}" fill="#fff" opacity="${(.55 + r() * .45).toFixed(2)}"/>`;
  }
  const tree = (x, y, k) =>
    `<g transform="translate(${x} ${y}) scale(${k})"><rect x="-8" y="0" width="16" height="40" fill="#3b2a20"/><path d="M0-190 L70-40 H-70Z" fill="#1f4a35"/><path d="M0-150 L58-70 H-58Z" fill="#2b5e44"/><path d="M0-190 L30-128 Q0-118 -30-128Z" fill="#fff"/><path d="M-70-40 Q0-58 70-40 L60-30 Q0-46 -60-30Z" fill="#f4f8fb"/></g>`;
  return svgURI(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">` +
    `<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fa6b8"/><stop offset="1" stop-color="#e4ebf0"/></linearGradient><linearGradient id="br" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a8323a"/><stop offset="1" stop-color="#7d1f27"/></linearGradient></defs>` +
    `<rect width="${W}" height="${H}" fill="url(#sk)"/>` +
    `<path d="M0 470 Q300 400 620 455 T1200 430 V800 H0Z" fill="#cfdbe4"/>` +
    `${tree(110, 560, 1.1)}${tree(1090, 560, 1.2)}${tree(990, 520, .8)}` +
    `<g><path d="M330 600 V380 L520 250 L710 380 V600Z" fill="url(#br)"/><path d="M300 392 L520 236 L740 392 L715 400 L520 262 L325 400Z" fill="#fff"/><path d="M700 600 V410 H900 V600Z" fill="#8a252d"/><path d="M690 420 L800 340 L915 420Z" fill="#f7fafc"/><rect x="590" y="250" width="44" height="120" fill="#d9c9b5"/><rect x="584" y="240" width="56" height="16" fill="#fff"/><rect x="400" y="440" width="70" height="90" fill="#2f4d66" stroke="#eee" stroke-width="8"/><path d="M560 600 V500 Q600 455 640 500 V600Z" fill="#4a1c1f"/><rect x="725" y="470" width="150" height="130" fill="#e8dcc8"/><rect x="740" y="485" width="120" height="115" fill="#ddd0ba"/></g>` +
    `<path d="M0 590 Q300 570 600 600 T1200 585 V800 H0Z" fill="#f4f7fa"/><path d="M0 690 Q400 660 1200 700 V800 H0Z" fill="#ffffff"/>${flakes}</svg>`
  );
}

function autumnPath() {
  const W = 1200, H = 800;
  let s = 11;
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  let leaves = '';
  for (let i = 0; i < 260; i++) {
    const x = r() * W;
    const y = 80 + r() * 420;
    const c = ['#c8321f', '#e0582a', '#f08a2c', '#d9a62b', '#a8221a', '#7a8f3a'][(r() * 6) | 0];
    leaves += `<circle cx="${x | 0}" cy="${y | 0}" r="${(14 + r() * 30) | 0}" fill="${c}" opacity="${(.55 + r() * .4).toFixed(2)}"/>`;
  }
  let ground = '';
  for (let i = 0; i < 220; i++) {
    ground += `<ellipse cx="${(r() * W) | 0}" cy="${(560 + r() * 240) | 0}" rx="${(4 + r() * 7) | 0}" ry="3" fill="${['#b23a1e', '#d76a2a', '#8c2d18', '#c99a3a'][(r() * 4) | 0]}"/>`;
  }
  let steps = '';
  for (let i = 0; i < 9; i++) {
    const y = 470 + i * 34;
    const w = 60 + i * 26;
    const x = 640 - i * 18;
    steps += `<rect x="${x - w / 2}" y="${y}" width="${w}" height="9" rx="3" fill="#3a2a22" opacity=".85"/>`;
  }
  return svgURI(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3e6c8"/><stop offset="1" stop-color="#d9b98a"/></linearGradient></defs>` +
    `<rect width="${W}" height="${H}" fill="url(#a)"/><rect y="0" width="${W}" height="520" fill="#6b7a3a" opacity=".35"/>${leaves}` +
    `<path d="M0 520 Q600 470 1200 520 V800 H0Z" fill="#7a3a22"/><path d="M520 470 Q700 600 560 800 H900 Q760 600 700 470Z" fill="#6a4a36"/>${steps}${ground}` +
    `<path d="M150 800 C170 600 150 300 190 0 H300 C270 300 290 600 320 800Z" fill="#5a3826"/>` +
    `<path d="M190 0 H230 C215 300 230 600 250 800 H180 C200 600 180 300 190 0Z" fill="#7a5038"/>` +
    `<path d="M930 800 C950 560 940 260 960 0 H1050 C1040 260 1060 560 1090 800Z" fill="#4a3022"/>` +
    `<path d="M0 0 H140 Q90 120 150 260 Q60 220 0 300Z" fill="#2f6b3c" opacity=".85"/>` +
    `<path d="M60 40 Q120 140 80 230" stroke="#3f7f4a" stroke-width="18" fill="none"/></svg>`
  );
}

const SCENES = {
  meadow:   ['#9cc9e8', '#e5f2f9', '#fff4c2', '#93b96f', '#6d9a4f', '#4f7a3a'],
  sunset:   ['#f08a5d', '#f9d29d', '#fff1c9', '#b5566b', '#7e3a5a', '#4d2445'],
  lake:     ['#6fa3c7', '#d6e8f2', '#ffffff', '#5f7d94', '#3e6d8c', '#2d5470'],
  autumn:   ['#e7b46a', '#f8e3b8', '#fff5dc', '#c0622f', '#9c3f1f', '#6b2a17'],
  mountain: ['#a7b9d9', '#eef1f8', '#ffffff', '#7c8aa8', '#56658a', '#3e4a66'],
  beach:    ['#7fc3e0', '#e6f6fb', '#fff6c8', '#3f9cc2', '#e8d4a2', '#d9bf85'],
  garden:   ['#b9d7ee', '#f0f7fb', '#ffffff', '#e87aa0', '#c64a7c', '#5c8a4a'],
  winter:   ['#9eb3c6', '#eef3f7', '#ffffff', '#d7e2ea', '#c3d2de', '#ffffff'],
  harvest:  ['#f2c46d', '#fbe9c0', '#fff7dc', '#d08a2e', '#a8551b', '#6e3412'],
  pumpkin:  ['#9bb7c9', '#eef2f2', '#fff3c0', '#c46a24', '#e08a2c', '#7a4a1e']
};

const AVC = ['#e9b8a0', '#c98e6b', '#f1caa5', '#a8775a', '#e3b28f'];
const SHIRT = ['#3d6ea8', '#b8434e', '#4f8a5b', '#7a5aa6', '#c98b2b', '#2f7f86'];
const HAIR = ['#4a3326', '#2a1f1a', '#9a7a4a', '#c7c2bb', '#6b4a2a'];

function avatar(i) {
  return svgURI(
    `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 60 60">` +
    `<rect width="60" height="60" fill="#dfe7ee"/>` +
    `<circle cx="30" cy="24" r="12" fill="${AVC[i % 5]}"/>` +
    `<path d="M8 62 Q10 40 30 40 Q50 40 52 62Z" fill="${SHIRT[i % 6]}"/>` +
    `<path d="M18 22 Q20 8 30 9 Q42 9 42 22 Q38 14 30 15 Q22 14 18 22Z" fill="${HAIR[i % 5]}"/></svg>`
  );
}

export const SAMPLE = { top: snowHouse(), fall: autumnPath() };
Object.keys(SCENES).forEach((k) => { SAMPLE[k] = scene(SCENES[k]); });
for (let i = 0; i < 8; i++) SAMPLE['face' + i] = avatar(i);

// Rasterize SVG samples to JPEG data URLs so html2canvas prints them reliably.
export function rasterizeSamples() {
  return Promise.all(
    Object.keys(SAMPLE).map((k) => new Promise((res) => {
      const im = new Image();
      im.onload = () => {
        try {
          const c = document.createElement('canvas');
          c.width = im.naturalWidth || 900;
          c.height = im.naturalHeight || 600;
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          SAMPLE[k] = c.toDataURL('image/jpeg', .9);
        } catch (e) {}
        res();
      };
      im.onerror = res;
      im.src = SAMPLE[k];
    }))
  );
}
