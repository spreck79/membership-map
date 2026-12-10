// Live planes flying over the neighborhood, always shown on the map when the HOA has a plane relay.
// Plane positions come from adsb.lol through a small relay script the HOA deploys in its own Google account
// (docs/moving-it.md). The relay address is the "Plane relay" row of the Sheet's Settings tab, and the map's
// location is "corner" in the private map file, so neither is in this public code.
window.MMPlanes = (function () {
  const R = 6378137, RAD = Math.PI / 180, POLL = 10000, MILES = 10;
  const mx = lon => lon * RAD * R, my = lat => Math.log(Math.tan(Math.PI / 4 + lat * RAD / 2)) * R;
  const ICON = 'M0,-11 L1.7,-3.5 L10,1.6 L10,3.8 L1.7,1.6 L1.3,7.4 L3.8,9.5 L3.8,11 L0,10 L-3.8,11 L-3.8,9.5 L-1.3,7.4 L-1.7,1.6 L-10,3.8 L-10,1.6 L-1.7,-3.5 Z';
  let api, on = false, timer = 0, raf = 0, planes = new Map(), warned = false;

  const corner = () => { const c = (window.PLACE || {}).corner; return Array.isArray(c) && c.length === 2 && c.every(Number.isFinite) ? c : null; };
  const relay = () => String((api.settings() || {})['Plane relay'] || '').trim();
  const toXY = (lat, lon, c) => [mx(lon) - mx(c[1]), my(c[0]) - my(lat)];
  function toLL(x, y, c) { const Y = my(c[0]) - y; return [(2 * Math.atan(Math.exp(Y / R)) - Math.PI / 2) / RAD, (x + mx(c[1])) / R / RAD]; }

  function layer() {
    let g = document.getElementById('planes');
    if (!g) { g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.id = 'planes'; g.setAttribute('pointer-events', 'none'); }
    api.svg.appendChild(g); // always on top
    return g;
  }

  async function poll() {
    clearTimeout(timer);
    if (!on) return;
    if (document.hidden) { timer = setTimeout(poll, POLL); return; }
    const c = corner(), url = relay(), D = api.map();
    if (!c || !url || !D) return stop();
    const [lat, lon] = toLL(D.w / 2, D.h / 2, c);
    try {
      // "sim" = pretend planes for the demo town (demo/sim-planes.js), otherwise the HOA's relay
      const j = url === 'sim' && window.MMSimPlanes ? MMSimPlanes.get(lat, lon, MILES)
        : await (await fetch(url + (url.includes('?') ? '&' : '?') + 'lat=' + lat.toFixed(4) + '&lon=' + lon.toFixed(4) + '&d=' + MILES)).json();
      if (j.error) throw new Error(j.error);
      const now = performance.now(), seen = new Set();
      (j.ac || []).forEach(a => {
        const [x, y] = toXY(a.lat, a.lon, c); seen.add(a.id);
        const p = planes.get(a.id) || { el: null };
        Object.assign(p, { x, y, t: now, trk: Number(a.trk) || 0, gs: Number(a.gs) || 0, f: a.f || '', alt: a.alt, type: a.t || '' });
        planes.set(a.id, p);
      });
      planes.forEach((p, id) => { if (!seen.has(id)) { p.el && p.el.remove(); planes.delete(id); } });
      if (!raf) raf = requestAnimationFrame(draw);
      warned = false;
    } catch (e) { if (!warned) { warned = true; console.warn('Live planes: ' + e.message); } }
    timer = setTimeout(poll, POLL);
  }

  function draw() {
    raf = 0; if (!on) return;
    const g = layer(), s = api.scale(), now = performance.now(), m = 1 / Math.cos(corner()[0] * RAD);
    if (!Number.isFinite(s) || s <= 0) { raf = requestAnimationFrame(draw); return; } // the map is hidden (another tab is open): wait
    planes.forEach(p => {
      if (!p.el) {
        p.el = document.createElementNS('http://www.w3.org/2000/svg', 'g'); p.el.setAttribute('class', 'plane');
        p.el.innerHTML = '<path class="pl-i"/><text class="pl-t"/>'; p.el.firstChild.setAttribute('d', ICON); g.appendChild(p.el);
      }
      // glide between updates using speed and heading (knots → metres, stretched for the map's projection)
      const dt = Math.min((now - p.t) / 1000, 30), d = p.gs * 0.5144 * dt * m;
      // drawn only at its real position: a plane away from the part of the map on screen just isn't seen
      const x = p.x + Math.sin(p.trk * RAD) * d, y = p.y - Math.cos(p.trk * RAD) * d;
      const ground = p.alt === 'ground', alt = ground ? 'on the ground' : Number.isFinite(p.alt) ? Math.round(p.alt).toLocaleString() + ' ft' : '';
      p.el.setAttribute('transform', `translate(${x} ${y}) scale(${s * 1.25})`);
      p.el.firstChild.setAttribute('transform', `rotate(${p.trk})`);
      p.el.lastChild.textContent = [p.f, alt].filter(Boolean).join(' · ');
    });
    raf = requestAnimationFrame(draw);
  }

  // The plane data is adsb.lol's, under the Open Database License (ODbL 1.0), which asks for this credit
  function credit(show) {
    const c = document.getElementById('credit'); if (!c) return;
    let s = document.getElementById('planesCredit');
    if (relay() === 'sim') show = false; // pretend planes need no credit
    if (show && !s) { s = document.createElement('span'); s.id = 'planesCredit'; s.textContent = ' · Planes adsb.lol (ODbL 1.0)'; c.appendChild(s); }
    if (!show && s) s.remove();
  }
  function start() {
    credit(true);
    if (on || !api || !api.map()) return;
    on = true; layer().style.display = '';
    poll();
  }
  function stop() {
    on = false; clearTimeout(timer); cancelAnimationFrame(raf); raf = 0;
    planes.forEach(p => p.el && p.el.remove()); planes.clear();
    const g = document.getElementById('planes'); if (g) g.style.display = 'none';
    credit(false);
  }
  // Planes show whenever this HOA has a plane relay and a map with a location
  function refresh() { if (api && api.map() && corner() && relay()) start(); else stop(); }
  function init(a) { api = a; refresh(); }
  return { init, refresh, stop, get on() { return on; } };
})();
