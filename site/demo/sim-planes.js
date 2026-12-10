// Pretend air traffic for the demo town. Gives the same answer as the real plane relay
// ({ac:[{id, f, t, lat, lon, alt, trk, gs}], at}), but every plane is made up. Positions are worked out
// from the clock alone, so each 10-second poll picks up the same planes on the same straight (or, for
// helicopters and balloons, gently curving) paths. Nothing is fetched and nothing real is shown.
(function (root) {
  const R = 6378137, RAD = Math.PI / 180, KT = 0.514444, WORLD = 10 * 1609.344; // paths fill a 10-mile circle

  // Small, fixed random numbers from (stream, pass, draw) so the same pass always looks the same
  function rnd(a, b, c) {
    let h = Math.imul(a + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1, 0x27d4eb2f);
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }
  const pick = (list, r) => list[Math.floor(r * list.length) % list.length];
  const between = (lo, hi, r) => lo + (hi - lo) * r;

  // Made-up callsigns only: whole words, so none can pass for a real airline's code and flight number
  const AIRLINES = ['SKYLINE', 'BLUEJET', 'PRAIRIE', 'COASTAL'];
  const NUMBERS = [12, 118, 236, 351, 427, 562, 689, 1043, 1187, 1422, 1736, 2215, 2480, 3102];
  const BIG = ['B738', 'A320', 'A321', 'B39M', 'A20N', 'B77W', 'B789', 'A359', 'B752'];
  const REGIONAL = ['E75L', 'CRJ9', 'A320', 'B738', 'A20N', 'B39M', 'E190'];
  const SMALL = [['C172', 'N512TX'], ['PA28', 'N3381K'], ['SR22', 'N724CD'], ['C182', 'N9146P'], ['BE36', 'N288BW'], ['C152', 'N6047G']];
  const HELI = [['R44', 'N441HL'], ['EC35', 'MEDIC2'], ['B407', 'NEWS8'], ['R44', 'N815RH']];

  // One stream = one kind of traffic arriving now and then. period: seconds between arrivals (with some jitter)
  const STREAMS = [
    { kind: 'high', period: 50, phase: 0 },
    { kind: 'high', period: 50, phase: 27 },
    { kind: 'low', period: 90, phase: 11 },
    { kind: 'small', period: 300, phase: 61 },
    { kind: 'heli', period: 500, phase: 190 },
    { kind: 'fun', period: 1500, phase: 420 }
  ];
  // Longest a pass of each kind can last, so we know how far back to look for planes still flying
  const LONGEST = { high: 2 * WORLD / (420 * KT), low: 2 * WORLD / (250 * KT), small: 2 * WORLD / (100 * KT), heli: 2 * WORLD / (90 * KT), fun: 2400 };

  // Plan one pass: where it crosses, how fast, how high, what it's called
  function plan(k, n) {
    const s = STREAMS[k], r = i => rnd(k, n, i);
    const p = { id: 'sim' + k + '-' + n, start: n * s.period + s.phase + (r(0) - 0.5) * s.period * 0.3, hdg: r(1) * 360, turn: 0 };
    // closest it comes to the middle of the map: most go right over the neighborhood
    const near = r(2) < 0.92, side = r(3) < 0.5 ? -1 : 1;
    p.miss = side * (near ? r(4) * 900 : between(1500, WORLD * 0.75, r(4)));
    let half = Math.sqrt(WORLD * WORLD - p.miss * p.miss);
    if (s.kind === 'high') {
      p.kt = between(420, 500, r(5)); p.t = pick(BIG, r(6)); p.f = pick(AIRLINES, r(7)) + pick(NUMBERS, r(8));
      const alt = 30000 + 1000 * Math.floor(r(9) * 10); p.alt = () => alt;
    } else if (s.kind === 'low') {
      p.kt = between(250, 300, r(5)); p.t = pick(REGIONAL, r(6)); p.f = pick(AIRLINES, r(7)) + pick(NUMBERS, r(8));
      // climbing out of, or coming down into, an airport far off the map
      const mid = between(10000, 13000, r(9)), fpm = (r(10) < 0.5 ? -1 : 1) * between(700, 1500, r(11));
      p.alt = sec => Math.min(15000, Math.max(8000, mid + fpm * sec / 60));
    } else if (s.kind === 'small') {
      p.kt = between(100, 140, r(5)); const [t, f] = pick(SMALL, r(6)); p.t = t; p.f = f;
      const alt = 2500 + 500 * Math.floor(r(9) * 6); p.alt = () => alt;
    } else if (s.kind === 'heli') {
      p.kt = between(90, 120, r(5)); const [t, f] = pick(HELI, r(6)); p.t = t; p.f = f;
      p.turn = (r(7) < 0.5 ? -1 : 1) * between(0.02, 0.07, r(8)); // degrees per second
      const alt = between(600, 1400, r(9)), wob = r(10) * 6;
      p.alt = sec => alt + 100 * Math.sin(sec / 40 + wob);
    } else { // something fun, now and then
      const what = r(5);
      if (what < 0.3) { // a blimp, slow and low, right over the houses
        p.kt = between(28, 32, r(6)); p.t = 'SHIP'; p.f = 'N2AIR'; p.miss = side * r(4) * 500; half = 8000;
        p.alt = () => 1200;
      } else if (what < 0.55) { // a hot-air balloon drifting with the wind, slowly rising
        p.kt = between(6, 10, r(6)); p.t = 'BALL'; p.f = 'N41HOT'; p.miss = side * r(4) * 700; half = 3500;
        p.turn = (r(7) < 0.5 ? -1 : 1) * between(0.003, 0.01, r(8));
        const base = between(1200, 1800, r(9)); p.alt = sec => base + 250 * (sec / 600 + 1);
      } else if (what < 0.85) { // a vintage biplane out for a joyride
        p.kt = between(85, 105, r(6)); p.t = 'ST75'; p.f = 'N1929X';
        const alt = between(1500, 2500, r(9)); p.alt = () => alt;
      } else return null; // quiet skies this time
    }
    p.dur = 2 * half / (p.kt * KT);
    return p;
  }

  // Where a pass is, sec seconds after its closest point to the middle (negative = before). Metres east/north.
  function where(p, sec) {
    const v = p.kt * KT, h0 = p.hdg * RAD, cx = p.miss * Math.cos(h0), cy = -p.miss * Math.sin(h0);
    if (!p.turn) return { x: cx + Math.sin(h0) * v * sec, y: cy + Math.cos(h0) * v * sec, trk: p.hdg };
    const w = p.turn * RAD, h = h0 + w * sec; // a steady gentle turn: heading changes, speed doesn't
    return { x: cx + v * (Math.cos(h0) - Math.cos(h)) / w, y: cy + v * (Math.sin(h) - Math.sin(h0)) / w, trk: p.hdg + p.turn * sec };
  }

  function get(lat, lon, miles) {
    const now = Date.now() / 1000, keep = (Number(miles) || 10) * 1609.344, ac = [];
    const perLon = R * RAD * Math.cos(lat * RAD), perLat = R * RAD;
    STREAMS.forEach((s, k) => {
      const last = Math.floor((now - s.phase) / s.period) + 1, first = Math.floor((now - s.phase - LONGEST[s.kind]) / s.period) - 1;
      for (let n = first; n <= last; n++) {
        const p = plan(k, n); if (!p) continue;
        const sec = now - p.start - p.dur / 2;
        if (Math.abs(sec) > p.dur / 2) continue;
        const q = where(p, sec);
        if (Math.hypot(q.x, q.y) > keep) continue;
        ac.push({ id: p.id, f: p.f, t: p.t, lat: +(lat + q.y / perLat).toFixed(6), lon: +(lon + q.x / perLon).toFixed(6),
          alt: Math.round(p.alt(sec) / 25) * 25, trk: +(((q.trk % 360) + 360) % 360).toFixed(1), gs: +p.kt.toFixed(1) });
      }
    });
    return { ac, at: now };
  }

  const api = { get };
  if (typeof window !== 'undefined') window.MMSimPlanes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(this);
