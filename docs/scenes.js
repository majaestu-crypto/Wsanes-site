/* Pixel-art anesthesiologist for the WSA document library banner.
   Twelve short loops; the scene changes on the hour, around the clock face.
   To preview one scene, add ?scene=1 through ?scene=12 to the page address. */
(function () {
  'use strict';

  const W = 80, H = 48, FPS = 8, FLOOR = 38;
  let ctx = null, S = 1;

  const C = {
    wall: '#eaf4fb', wall2: '#dfeef9', rail: '#c5dcef', floor: '#cfe0ee', floorLine: '#b5cee3', tile: '#c3d7e9',
    skin: '#f1c7a1', skin2: '#d39a72', skin3: '#9a6443', hair: '#5a3b2a', hair2: '#2b1d16', blush: '#f2a7a0', mouth: '#a85446',
    cap: '#2a76bb', capDot: '#ffd166', cap2: '#3fae8c', capPt: '#e3eef5',
    mask: '#d6ecfb', maskShade: '#a9cfeb', eye: '#12314d',
    scrub: '#5f95d4', scrubShade: '#4a7dbd', shoe: '#24476b', glove: '#8b8ff2',
    white: '#ffffff', metal: '#a9bccc', metalDark: '#7d93a6', machine: '#f2f6f9', machine2: '#c9d6e1', drawer: '#e3ebf2',
    bezel: '#25394d', screen: '#0f2235', green: '#5fe08a', yellow: '#ffd166', cyan: '#7fd3ff', red: '#ff7a7a', blue: '#6fb7ff',
    blueDark: '#4a90d9', violet: '#b48ef0', glass: '#dcf0fc', liquid: '#a9d8f7', tube: '#9fd0f2', rubber: '#34475a',
    blanket: '#a3d7c8', blanket2: '#87c3b2', sheet: '#f6fafd', wood: '#cfa57b', wood2: '#a9825c', glow: '#fff3b8',
    steam: '#bcd4e8', ink: '#2a76bb', check: '#3fae6b', scribble: '#9db3c6', water: '#8fcdf6', coffee: '#6b4226'
  };

  /* ---------- Drawing helpers (all in 80 x 48 logical pixels) ---------- */

  const mod = (a, n) => ((a % n) + n) % n;
  function R(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x * S, y * S, w * S, h * S); }
  function P(x, y, c) { R(x, y, 1, 1, c); }
  function rnd(n) { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); }
  function clip(x, y, w, h, fn) {
    ctx.save(); ctx.beginPath(); ctx.rect(x * S, y * S, w * S, h * S); ctx.clip(); fn(); ctx.restore();
  }
  function line(x0, y0, x1, y1, c) {
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      P(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  function disc(cx, cy, r, c) {
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.round(Math.sqrt(r * r - dy * dy));
      R(cx - w, cy + dy, w * 2 + 1, 1, c);
    }
  }

  // Monitor waveforms: value is the offset above the baseline (negative = up).
  const ECG = [0, 0, 0, 0, -1, 0, 0, 1, -5, 2, 0, 0, 0, -1, -1, 0];
  const PLETH = [0, -1, -3, -4, -4, -3, -3, -2, -2, -1, -1, -1, 0, 0, 0, 0];
  const CAPNO = [0, 0, 0, -2, -4, -4, -4, -4, -4, -5, -5, -5, -5, -5, -2, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const BREATH = [0, 0, 0, 0, 0, -2, -4, -4, -4, -5, -5, -5, -5, -5, -2, 0]; // one bagged breath = 16 frames
  const ecg = (k) => ECG[mod(k, 16)];
  const pleth = (k) => PLETH[mod(k, 16)];
  const capno = (k) => CAPNO[mod(k, 24)];
  const breath = (k) => BREATH[mod(k - 15, 16)]; // newest column matches the current frame

  function trace(x0, y0, w, fn, shift, c) {
    let prev = fn(shift);
    for (let i = 0; i < w; i++) {
      const v = fn(i + shift), a = Math.min(v, prev), b = Math.max(v, prev);
      R(x0 + i, y0 + a, 1, b - a + 1, c);
      prev = v;
    }
  }

  /* ---------- Scenery ---------- */

  function room(o) {
    o = o || {};
    R(0, 0, W, H, C.wall);
    R(0, 29, W, 9, C.wall2);
    R(0, 28, W, 1, C.rail);
    R(0, FLOOR, W, H - FLOOR, C.floor);
    R(0, FLOOR, W, 1, C.floorLine);
    for (let x = mod(-(o.scroll || 0), 10); x < W; x += 10) R(x, FLOOR + 1, 1, H - FLOOR - 1, C.tile);
  }

  function lamp(x) {
    R(x, 0, 1, 2, C.metalDark);
    R(x - 4, 2, 9, 2, C.machine2);
    R(x - 3, 4, 7, 1, C.glow);
  }

  function card(x, y, w, h) {
    R(x + 1, y, w - 2, h, C.rail);
    R(x, y + 1, w, h - 2, C.rail);
    R(x + 1, y + 1, w - 2, h - 2, C.white);
  }

  function table(x, y, w) {
    const cx = x + (w >> 1);
    R(cx - 2, y + 3, 4, FLOOR + 2 - y - 3, C.metalDark);
    R(cx - 7, FLOOR + 2, 14, 2, C.metalDark);
    R(x, y, w, 2, C.sheet);
    R(x, y + 2, w, 1, C.metal);
  }

  // A patient lying face up, head at the left. y is the surface they lie on.
  function patient(x, y, rise) {
    R(x - 2, y - 2, 7, 2, C.white); // pillow
    R(x + 6, y - 4, 26, 4, C.blanket);
    R(x + 6, y - 5 - rise, 11, 1 + rise, C.blanket); // chest
    R(x + 27, y - 6, 4, 2, C.blanket); // feet
    R(x + 6, y - 1, 26, 1, C.blanket2);
    R(x, y - 5, 6, 5, C.skin2);
    R(x - 1, y - 5, 3, 4, C.capPt);
    P(x + 2, y - 5, C.capPt);
    P(x + 4, y - 6, C.skin2); // nose
    R(x + 3, y - 4, 2, 1, C.mouth); // closed eye
  }

  function miniMonitor(x, y, w, h) {
    R(x + (w >> 1) - 1, 0, 2, y, C.metalDark);
    R(x, y, w, h, C.bezel);
    R(x + 1, y + 1, w - 2, h - 2, C.screen);
  }

  /* ---------- The anesthesiologist ---------- */

  // Arm shapes for the right arm, as 2x2 blocks: [x, y, part]; part 0 sleeve, 1 forearm, 2 hand.
  const ARMS = {
    side: [[10, 11, 0], [10, 13, 1], [10, 15, 2]],
    out: [[10, 11, 0], [12, 11, 1], [14, 11, 2]],
    outLow: [[10, 11, 0], [12, 12, 1], [14, 12, 2]],
    up: [[10, 10, 0], [12, 8, 1], [14, 6, 2]],
    upIn: [[10, 10, 0], [12, 8, 1], [13, 6, 2]],
    in: [[10, 11, 0], [10, 13, 1], [8, 15, 2]]
  };

  // Front-facing chibi figure, 12 x 23 logical pixels at (x, y).
  function person(x, y, o) {
    o = o || {};
    const skin = o.skin || C.skin, scrub = o.scrub || C.scrub, shade = o.shade || C.scrubShade;
    const parts = [scrub, skin, o.gloves === false ? skin : C.glove];

    if (o.legs !== 'none') {
      const legs = o.legs === 'walkA' ? [2, 8] : o.legs === 'walkB' ? [4, 6] : [3, 7];
      legs.forEach((lx, i) => {
        R(x + lx, y + 18, 2, 4, shade);
        R(x + lx - (i ? 0 : 1), y + 22, 3, 1, C.shoe);
      });
    }

    R(x + 2, y + 10, 8, 8, scrub);
    R(x + 2, y + 17, 8, 1, shade);
    R(x + 4, y + 10, 4, 1, skin);
    R(x + 5, y + 11, 2, 1, skin);
    R(x + 3, y + 13, 2, 2, shade); // chest pocket

    ARMS[o.armR || 'side'].forEach(([bx, by, k]) => R(x + bx, y + by, 2, 2, parts[k]));
    ARMS[o.armL || 'side'].forEach(([bx, by, k]) => R(x + 10 - bx, y + by, 2, 2, parts[k]));

    // patterned scrub cap
    const cap = o.cap || C.cap, dot = o.dot || C.capDot;
    R(x + 3, y, 6, 1, cap);
    R(x + 2, y + 1, 8, 1, cap);
    R(x + 1, y + 2, 10, 2, cap);
    [[4, 1], [8, 2], [2, 3], [6, 3]].forEach(([dx, dy]) => P(x + dx, y + dy, dot));

    R(x + 2, y + 4, 8, 3, skin);
    R(x + 1, y + 5, 1, 2, skin);
    R(x + 10, y + 5, 1, 2, skin);
    P(x + 1, y + 4, o.hair || C.hair);
    P(x + 10, y + 4, o.hair || C.hair);
    P(x + 2, y + 6, C.blush);
    P(x + 9, y + 6, C.blush);

    const lk = o.look || 0;
    if (o.blink) {
      R(x + 4 + lk, y + 6, 1, 1, C.eye);
      R(x + 7 + lk, y + 6, 1, 1, C.eye);
    } else {
      R(x + 4 + lk, y + 5, 1, 2, C.eye);
      R(x + 7 + lk, y + 5, 1, 2, C.eye);
    }

    if (o.mask === false) {
      R(x + 2, y + 7, 8, 3, skin);
      P(x + 4 + lk, y + 8, C.mouth);
      R(x + 5 + lk, y + 9, 2, 1, C.mouth);
      P(x + 7 + lk, y + 8, C.mouth);
      R(x + 3, y + 10, 6, 1, C.mask); // mask pulled down
    } else {
      R(x + 2, y + 7, 8, 3, C.mask);
      R(x + 3, y + 8, 6, 1, C.maskShade);
      P(x + 1, y + 6, C.maskShade);
      P(x + 10, y + 6, C.maskShade);
    }
  }

  /* ---------- The twelve scenes ---------- */

  function sMachine(f) {
    room();
    lamp(14);
    const mx = 46;
    R(mx, 9, 30, 32, C.machine);
    R(mx, 9, 30, 1, C.machine2);
    R(mx + 29, 9, 1, 32, C.machine2);
    R(mx + 2, 11, 16, 10, C.bezel);
    R(mx + 3, 12, 14, 8, C.screen);
    trace(mx + 3, 18, 14, capno, f, C.yellow);
    // vaporizers: sevoflurane yellow, desflurane blue
    R(mx + 2, 23, 4, 6, C.yellow); R(mx + 3, 24, 2, 2, C.white);
    R(mx + 7, 23, 4, 6, C.blue); R(mx + 8, 24, 2, 2, C.white);
    // ventilator bellows
    R(mx + 20, 11, 7, 13, C.glass);
    R(mx + 20, 11, 7, 1, C.machine2);
    const b = [3, 4, 6, 8, 9, 10, 10, 9, 8, 7, 6, 5, 4, 4, 3, 3][f % 16];
    R(mx + 21, 23 - b, 5, b, C.blue);
    for (let i = 1; i < b; i += 2) R(mx + 21, 23 - b + i, 5, 1, C.blueDark);
    // work surface and drawers
    R(mx, 31, 30, 1, C.machine2);
    for (let i = 0; i < 2; i++) { R(mx + 2, 33 + i * 4, 26, 3, C.drawer); R(mx + 13, 34 + i * 4, 4, 1, C.metalDark); }
    R(mx + 2, 41, 3, 2, C.rubber); R(mx + 25, 41, 3, 2, C.rubber);

    person(30, 21, { armR: f % 24 < 16 ? 'out' : 'up', look: 1, blink: f % 40 === 12 });

    // checklist thought
    card(10, 4, 16, 15);
    const done = Math.min(3, Math.floor((f % 48) / 10));
    for (let i = 0; i < 3; i++) {
      const by = 6 + i * 4;
      R(12, by, 3, 3, i < done ? C.check : C.rail);
      if (i >= done) P(13, by + 1, C.white);
      R(17, by + 1, 7, 1, C.scribble);
    }
    P(26, 19, C.rail);
    R(28, 20, 1, 1, C.rail);
  }

  function sDrawUp(f) {
    room();
    lamp(22);
    const ph = f % 32, cycle = Math.floor(f / 32) % 4;
    const LABELS = [C.yellow, C.blue, C.red, C.violet];

    // medication cart with finished syringes in a rack
    R(56, 23, 18, 18, C.machine);
    R(56, 23, 18, 1, C.machine2);
    for (let i = 0; i < 4; i++) {
      R(57, 25 + i * 4, 16, 3, C.drawer);
      R(57, 25 + i * 4, 2, 3, LABELS[i]);
      R(64, 26 + i * 4, 4, 1, C.metalDark);
    }
    R(57, 41, 3, 2, C.rubber); R(70, 41, 3, 2, C.rubber);
    R(57, 20, 16, 3, C.machine2);
    for (let i = 0; i < cycle; i++) {
      const sx = 59 + i * 4;
      R(sx, 13, 2, 7, C.white);
      R(sx, 15, 2, 2, LABELS[i]);
      P(sx, 12, C.metal);
    }

    person(26, 21, { armR: 'out', look: 1, blink: ph === 28 });

    // syringe held upright under an upside-down vial
    const pull = Math.min(5, Math.max(0, Math.floor((ph - 2) / 2)));
    R(41, 13, 5, 7, C.glass);
    const lv = 5 - pull;
    if (lv > 0) R(42, 20 - lv, 3, lv, C.liquid);
    R(42, 20, 3, 2, C.metal); // vial stopper
    R(43, 22, 1, 3, C.metalDark); // needle
    P(43, 25, C.metal); // hub
    R(42, 26, 3, 6, C.glass); // barrel
    if (pull) R(42, 26, 3, pull, C.liquid);
    const stop = 26 + pull;
    R(42, stop, 3, 1, C.rubber);
    R(41, 32, 5, 1, C.white); // finger flange
    R(43, stop + 1, 1, 6, C.white); // plunger rod
    R(42, stop + 7, 3, 1, C.white); // thumb press
    if (ph >= 18) R(42, 27, 3, 2, LABELS[cycle]);
    R(40, 29, 2, 2, C.glove);
  }

  function sBag(f) {
    room();
    const ph = f % 16, squeeze = ph < 4, rise = ph >= 2 && ph < 9 ? 1 : 0;
    miniMonitor(54, 4, 20, 11);
    trace(56, 13, 16, breath, f, C.yellow);
    table(22, 32, 52);
    patient(26, 32, rise);
    person(10, 21, { armR: 'up', look: 1, blink: f % 40 === 7 });
    // mask, connector and breathing bag
    R(28, 25, 4, 2, C.mask);
    R(29, 24, 2, 1, C.mask);
    R(29, 20, 2, 4, C.tube);
    R(27, 20, 2, 2, C.rubber);
    if (squeeze) {
      R(22, 18, 5, 4, C.rubber); R(21, 19, 7, 2, C.rubber);
      P(19, 18, C.metalDark); P(19, 21, C.metalDark);
    } else {
      R(21, 17, 6, 6, C.rubber); R(20, 18, 8, 4, C.rubber);
      R(22, 18, 2, 1, '#5a7086');
    }
  }

  function sAirway(f) {
    room();
    const ph = f % 40;
    miniMonitor(54, 4, 20, 11);
    if (ph >= 26) trace(56, 13, 16, breath, f, C.yellow);
    else R(56, 13, 16, 1, C.yellow);
    table(22, 32, 52);
    patient(26, 32, ph >= 26 && mod(f, 16) >= 2 && mod(f, 16) < 9 ? 1 : 0);
    person(10, 21, { armR: 'up', look: 1, blink: ph === 9 || ph === 33 });
    if (ph < 14) {
      // laryngoscope with its light on
      R(24, 22, 2, 5, C.metalDark);
      R(26, 26, 4, 1, C.metal);
      if (ph % 4 < 2) { P(30, 26, C.glow); P(30, 27, C.glow); }
    } else {
      // tube in place
      R(30, 23, 1, 4, C.tube);
      R(30, 22, 4, 1, C.tube);
      R(34, 21, 2, 3, C.white);
    }
    if (ph >= 26) {
      // confirmed: a tick beside the monitor
      [[46, 9], [47, 10], [48, 9], [49, 8], [50, 7]].forEach(([x, y]) => { P(x, y, C.check); P(x, y + 1, C.check); });
    }
  }

  function sMonitor(f) {
    room();
    lamp(28);
    // drug cart at left
    R(2, 23, 13, 18, C.machine);
    for (let i = 0; i < 4; i++) { R(3, 25 + i * 4, 11, 3, C.drawer); R(7, 26 + i * 4, 3, 1, C.metalDark); }
    R(3, 41, 2, 2, C.rubber); R(12, 41, 2, 2, C.rubber);
    // patient monitor on a pole
    R(56, 28, 2, 12, C.metalDark);
    R(50, 40, 14, 2, C.metalDark);
    R(40, 5, 36, 23, C.bezel);
    R(41, 6, 34, 21, C.screen);
    trace(42, 12, 26, ecg, f * 2, C.green);
    trace(42, 19, 26, pleth, f * 2, C.cyan);
    trace(42, 25, 26, capno, f, C.yellow);
    const beat = [8, 9, 10].indexOf(mod(25 + f * 2, 16)) >= 0;
    const heart = beat ? C.red : '#7a3a44';
    P(70, 8, heart); P(72, 8, heart); R(70, 9, 3, 1, heart); P(71, 10, heart);
    R(70, 15, 4, 1, C.cyan); R(70, 17, 3, 1, C.cyan);
    R(70, 21, 4, 1, C.yellow); R(70, 23, 2, 1, C.yellow);
    person(24, 21, { look: 1, armR: f % 48 >= 40 ? 'up' : 'side', blink: f % 36 === 30 });
  }

  function sCoffee(f, hour) {
    const night = hour < 7 || hour >= 19;
    room();
    // window: day or night, following the real clock
    R(6, 5, 24, 18, C.white);
    clip(7, 6, 22, 16, () => {
      R(7, 6, 22, 16, night ? '#1f3a5f' : '#bfe3ff');
      if (night) {
        R(22, 8, 4, 4, '#fff3c4');
        R(24, 8, 2, 2, '#1f3a5f');
        [[9, 9], [13, 15], [17, 8], [11, 18], [26, 17]].forEach(([x, y], i) => {
          if ((f + i * 3) % 8 < 6) P(x, y, '#ffffff');
        });
      } else {
        R(22, 8, 3, 3, '#ffe28a');
        const cx = 3 + mod(Math.floor(f / 3), 30);
        R(cx, 15, 7, 2, C.white);
        R(cx + 2, 14, 3, 1, C.white);
      }
    });
    R(17, 6, 1, 16, C.white);

    const buzz = f % 48 >= 34;
    person(34, 19, { armR: 'out', gloves: false, mask: false, legs: 'none', look: buzz ? 1 : 0, blink: f % 30 === 14 });

    // table, mug and pager
    R(30, 33, 34, 2, C.wood);
    R(30, 35, 34, 1, C.wood2);
    R(33, 36, 2, 5, C.wood2);
    R(59, 36, 2, 5, C.wood2);
    R(50, 29, 4, 4, C.white);
    R(50, 29, 4, 1, C.coffee);
    P(54, 30, C.white); P(54, 31, C.white);
    for (let j = 0; j < 2; j++) {
      for (let k = 0; k < 4; k++) {
        const sway = [0, 1, 1, 0, -1, -1][mod(k + Math.floor(f / 2) + j * 3, 6)];
        P(51 + j * 2 + sway, 27 - k * 2 - (f % 2), C.steam);
      }
    }
    const px = 57 + (buzz ? (f % 2 ? 1 : -1) : 0);
    R(px, 31, 5, 2, C.rubber);
    R(px + 1, 31, 2, 1, buzz ? C.green : '#55697b');
    if (buzz && f % 4 < 2) {
      P(px - 2, 30, C.red); P(px - 2, 32, C.red);
      P(px + 6, 30, C.red); P(px + 6, 32, C.red);
    }
  }

  function sBlock(f) {
    room();
    lamp(16);
    const ph = f % 40;
    // ultrasound machine
    R(48, 6, 26, 18, C.bezel);
    clip(49, 7, 24, 16, () => {
      R(49, 7, 24, 16, '#0b1826');
      for (let y = 7; y < 23; y++) {
        for (let x = 49; x < 73; x++) {
          const v = rnd(x * 13 + y * 71 + Math.floor(f / 3) * 7);
          if (v > 0.82) P(x, y, '#3d5468');
          else if (v > 0.72) P(x, y, '#263a4c');
        }
      }
      for (let x = 49; x < 73; x++) P(x, 10 + (x % 7 < 3 ? 0 : 1), '#7f97ab'); // fascia
      const spread = ph < 16 ? 0 : Math.min(3, Math.floor((ph - 16) / 4) + 1);
      if (spread) disc(62, 16, 3 + spread, '#03080e'); // local anesthetic around the nerve
      disc(62, 16, 3, '#9fb4c6');
      [[61, 15], [63, 15], [62, 17], [60, 17], [64, 17], [62, 14]].forEach(([x, y]) => P(x, y, '#3d5468'));
      const n = Math.min(10, ph);
      line(50, 8, 50 + n, 8 + Math.round(n * 0.7), '#eef7ff');
    });
    R(50, 24, 22, 2, C.machine2);
    R(53, 26, 16, 10, C.machine);
    R(60, 36, 2, 4, C.metalDark);
    R(54, 40, 14, 2, C.metalDark);
    // patient's arm on an armboard, probe and cord
    R(26, 35, 24, 1, C.metal);
    R(38, 36, 2, 4, C.metalDark);
    R(30, 33, 18, 2, C.skin2);
    person(18, 21, { armR: 'out', look: 1, blink: ph === 30 });
    R(34, 30, 2, 3, '#d4dde5');
    R(34, 30, 2, 1, C.metalDark);
    line(36, 30, 44, 27, '#56697a');
    line(44, 27, 50, 26, '#56697a');
  }

  function sIV(f) {
    room();
    lamp(40);
    // IV pole, bag and drip chamber
    R(60, 4, 1, 37, C.metal);
    R(56, 4, 9, 1, C.metal);
    R(55, 41, 11, 1, C.metalDark);
    P(55, 42, C.rubber); P(65, 42, C.rubber);
    R(57, 5, 7, 9, '#e8f5fd');
    R(58, 8, 5, 5, '#cfe9fa');
    R(58, 9, 5, 2, C.white);
    R(59, 9, 3, 1, C.blue);
    R(60, 14, 1, 2, C.machine2);
    R(59, 16, 3, 5, C.glass);
    R(59, 19, 3, 2, C.liquid);
    const d = f % 8;
    if (d < 3) P(60, 16 + d, C.blueDark);
    if (d === 3) { P(59, 18, C.blueDark); P(61, 18, C.blueDark); }
    R(60, 21, 1, 10, C.tube);
    R(59, 24, 3, 2, C.white); // roller clamp
    R(42, 30, 19, 1, C.tube);
    // patient's arm with the new IV taped in
    R(28, 33, 26, 1, C.metal);
    R(32, 31, 14, 2, C.skin2);
    R(41, 30, 4, 3, C.white);
    const thumbs = f % 32 >= 24;
    person(16, 21, { armR: 'out', armL: thumbs ? 'up' : 'side', look: thumbs ? 0 : 1, blink: f % 32 === 10 });
    if (thumbs) R(12, 25, 1, 2, C.glove);
  }

  function sChart(f) {
    room();
    // shelf of binders
    R(4, 14, 20, 1, C.wood2);
    [[5, 8, 6, C.blue], [8, 9, 5, C.yellow], [11, 8, 6, C.cap2], [14, 10, 4, C.red], [17, 9, 5, C.violet]]
      .forEach(([x, y, h, c]) => R(x, y, 3, h, c));
    // standing desk and computer
    R(48, 13, 22, 16, C.bezel);
    R(49, 14, 20, 13, '#f7fbfe');
    R(49, 14, 20, 2, C.ink);
    R(57, 29, 4, 4, C.metalDark);
    R(54, 32, 10, 1, C.metalDark);
    R(40, 33, 34, 2, C.wood);
    R(40, 35, 34, 1, C.wood2);
    R(42, 36, 2, 5, C.wood2);
    R(70, 36, 2, 5, C.wood2);
    R(44, 32, 12, 1, C.machine2);
    // the record filling in
    const LINES = [15, 11, 17, 8, 13];
    const typed = f % 80;
    let left = typed, cx = 50, cy = 17;
    for (let i = 0; i < LINES.length; i++) {
      const n = Math.max(0, Math.min(LINES[i], left));
      if (n) R(50, 17 + i * 2, n, 1, C.scribble);
      if (left >= 0 && left < LINES[i]) { cx = 50 + n; cy = 17 + i * 2; }
      left -= LINES[i];
    }
    const typing = typed < 64;
    if (typing && f % 4 < 2) P(cx, cy, C.ink);
    person(30, 21, { armR: typing && f % 2 ? 'outLow' : 'out', look: typing ? 1 : 0, blink: f % 30 === 3 });
  }

  function sTransport(f) {
    const off = f * 2;
    room({ scroll: off });
    // corridor doors and signs sliding past
    for (let k = -1; k < 3; k++) {
      const x = k * 48 - mod(off, 48) + 8;
      R(x, 9, 14, 29, '#d5e6f4');
      R(x, 9, 14, 1, C.rail);
      R(x + 4, 13, 6, 6, '#c3e2fa');
      R(x + 11, 24, 1, 2, C.metalDark);
      R(x + 22, 9, 10, 7, C.ink);
      R(x + 24, 12, 4, 1, C.white);
      [[26, 10], [27, 11], [28, 12], [27, 13], [26, 14]].forEach(([ax, ay]) => P(x + ax, ay, C.white));
    }
    R(0, 26, W, 1, C.machine2);
    // stretcher
    R(40, 33, 1, 6, C.metalDark);
    R(65, 33, 1, 6, C.metalDark);
    R(36, 30, 34, 2, C.sheet);
    R(36, 32, 34, 1, C.metal);
    R(68, 10, 1, 20, C.metal);
    R(66, 10, 5, 6, '#e8f5fd');
    R(67, 12, 3, 1, C.blue);
    patient(38, 30, 0);
    [39, 64].forEach((wx) => {
      R(wx, 39, 3, 3, C.rubber);
      P(wx + (f % 2 ? 0 : 2), 40, C.metal);
    });
    const step = Math.floor(f / 2) % 2;
    person(20, 21, { armR: 'out', legs: step ? 'walkA' : 'walkB', look: 1, blink: f % 28 === 4 });
  }

  function sTeach(f) {
    room();
    const ph = f % 48;
    // whiteboard with a capnogram being drawn
    R(27, 6, 28, 20, C.machine2);
    R(28, 7, 26, 18, C.white);
    R(28, 25, 26, 1, C.metal);
    R(30, 9, 9, 1, C.scribble);
    R(30, 11, 5, 1, C.scribble);
    const n = Math.min(24, Math.floor(ph * 0.8));
    if (n) trace(29, 22, n, capno, 0, C.ink);
    person(12, 21, { armR: 'up', look: 1, blink: ph === 20 });
    line(28, 26, 31, 23, C.wood2);
    // speech bubble
    card(4, 8, 15, 8);
    for (let i = 0; i < 1 + (Math.floor(ph / 4) % 3); i++) R(7 + i * 4, 11, 2, 2, C.ink);
    P(14, 16, C.rail); P(15, 17, C.rail); P(16, 18, C.rail);
    // resident
    person(60, 21, { cap: C.cap2, dot: C.white, skin: C.skin3, hair: C.hair2, look: -1, blink: ph === 33 });
    if (ph >= 34) {
      R(64, 11, 3, 3, C.yellow);
      R(63, 12, 5, 1, C.yellow);
      R(64, 14, 3, 2, C.metalDark);
      if (ph % 4 < 2) { P(62, 10, C.yellow); P(68, 10, C.yellow); P(65, 8, C.yellow); }
    }
  }

  function sWash(f) {
    room();
    // mirror, tiled splashback and soap dispenser
    R(6, 8, 14, 16, C.machine2);
    R(7, 9, 12, 14, '#d9ecf8');
    P(9, 11, C.white); P(10, 10, C.white); P(9, 12, C.white);
    R(42, 10, 26, 19, '#f4f9fd');
    for (let x = 42; x < 68; x += 6) R(x, 10, 1, 19, '#e2edf6');
    R(64, 13, 4, 7, C.white);
    R(64, 13, 4, 1, C.machine2);
    R(65, 20, 2, 1, C.metalDark);
    // scrub sink and tap
    R(43, 29, 22, 1, '#f8fbfd');
    R(44, 30, 20, 5, '#e2eaf1');
    R(45, 35, 18, 1, C.machine2);
    R(53, 36, 2, 5, C.metal);
    R(48, 14, 1, 4, C.metal);
    R(46, 14, 3, 1, C.metal);
    P(46, 15, C.metal);
    // surgical scrub: hands up, water running off the elbows
    const d = Math.floor(f / 2) % 2;
    person(32, 21, { armR: d ? 'upIn' : 'up', gloves: false, look: 1, blink: f % 24 === 6 });
    for (let y = 16; y < 27; y++) P(46, y, (y + f) % 2 ? C.water : '#c2e5fb');
    [29, 31, 33].forEach((y, i) => { if ((f + i) % 3 === 0) P(45, y, C.water); });
    // soap bubbles drifting up and away from the face
    for (let i = 0; i < 4; i++) {
      const age = mod(f + i * 4, 16);
      const bx = 48 + (i % 2) * 3 + (age >> 1);
      const by = 26 - age;
      if (age < 2 || by < 9) continue;
      P(bx - 1, by, '#9fcff5'); P(bx + 1, by, '#9fcff5');
      P(bx, by - 1, '#9fcff5'); P(bx, by + 1, '#9fcff5');
      P(bx, by, C.white);
    }
  }

  // In clock order, starting at 7 o'clock.
  const DAY = [
    { name: 'Checking the anesthesia machine', alt: 'checks the anesthesia machine against a checklist', draw: sMachine, still: 36 },
    { name: 'Drawing up medications', alt: 'draws up medication into colour-labelled syringes', draw: sDrawUp, still: 52 },
    { name: 'Mask ventilation', alt: 'ventilates a patient with a bag and mask', draw: sBag, still: 3 },
    { name: 'Securing the airway', alt: 'places a breathing tube and confirms it on the capnograph', draw: sAirway, still: 30 },
    { name: 'Watching the monitors', alt: 'watches the patient monitor', draw: sMonitor, still: 4 },
    { name: 'Coffee break', alt: 'takes a coffee break', draw: sCoffee, still: 10 },
    { name: 'Ultrasound-guided nerve block', alt: 'performs an ultrasound-guided nerve block', draw: sBlock, still: 30 },
    { name: 'Starting an IV', alt: 'starts an IV', draw: sIV, still: 6 },
    { name: 'Charting the case', alt: 'charts the anesthetic record at a computer', draw: sChart, still: 40 },
    { name: 'Off to recovery', alt: 'wheels a patient to the recovery room', draw: sTransport, still: 3 },
    { name: 'Teaching a resident', alt: 'teaches a resident about capnography at a whiteboard', draw: sTeach, still: 40 },
    { name: 'Hand hygiene', alt: 'washes hands at a scrub sink', draw: sWash, still: 5 }
  ];

  function render(cv, index, frame, scale) {
    ctx = cv.getContext('2d');
    S = scale;
    DAY[index].draw(frame, new Date().getHours());
  }

  window.WSAScenes = { names: DAY.map((d) => d.name), size: [W, H], render: render };

  /* ---------- Playback ---------- */

  const canvas = document.getElementById('scene-canvas');
  const fig = canvas && canvas.closest('.scene');
  if (!canvas || !fig || !canvas.getContext) return;
  const caption = document.getElementById('scene-caption');
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let current = -1, start = 0, last = -1, raf = 0, onScreen = true, scale = 1;

  function pick() {
    const n = parseInt(new URLSearchParams(location.search).get('scene'), 10);
    if (n >= 1 && n <= 12) return n - 1;
    return (new Date().getHours() + 5) % 12;
  }

  function fit() {
    const dpr = window.devicePixelRatio || 1;
    const target = parseFloat(getComputedStyle(fig).getPropertyValue('--art-w')) || 240;
    scale = Math.max(1, Math.round((target * dpr) / W));
    canvas.width = W * scale;
    canvas.height = H * scale;
    canvas.style.width = (W * scale) / dpr + 'px';
    canvas.style.height = (H * scale) / dpr + 'px';
  }

  function paint(frame) { render(canvas, current, frame, scale); }

  function setScene(i) {
    current = i;
    start = performance.now();
    last = -1;
    if (caption) caption.textContent = DAY[i].name;
    canvas.setAttribute('aria-label', 'Pixel animation: an anesthesiologist ' + DAY[i].alt + '.');
    paint(calm.matches ? DAY[i].still : 0);
  }

  function loop(now) {
    raf = 0;
    if (calm.matches || !onScreen) return;
    const frame = Math.floor(((now - start) / 1000) * FPS);
    if (frame !== last) { last = frame; paint(frame); }
    raf = requestAnimationFrame(loop);
  }

  function play() { if (!raf && !calm.matches && onScreen) raf = requestAnimationFrame(loop); }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  fit();
  setScene(pick());
  play();

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      onScreen = entries[0].isIntersecting;
      if (onScreen) play(); else stop();
    }).observe(canvas);
  }

  setInterval(() => {
    const i = pick();
    if (i !== current) { setScene(i); play(); }
  }, 30000);

  calm.addEventListener('change', () => {
    if (calm.matches) { stop(); paint(DAY[current].still); } else { play(); }
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      fit();
      paint(calm.matches ? DAY[current].still : Math.max(0, last));
    }, 150);
  });
})();
