// Easter egg: live planes flying over the neighborhood.
// Turn it on or off by clicking the HOA logo 5 times quickly, or by typing "planes" anywhere on the map.
// Plane positions come from adsb.lol through a small relay script the HOA deploys in its own Google account
// (docs/moving-it.md). The relay address is the "Plane relay" row of the Sheet's Settings tab, and the map's
// location is "corner" in the private map file, so neither is in this public code.
window.MMPlanes = (function () {
  const R = 6378137, RAD = Math.PI / 180, POLL = 10000, MILES = 10;
  const mx = lon => lon * RAD * R, my = lat => Math.log(Math.tan(Math.PI / 4 + lat * RAD / 2)) * R;
  const ICON = 'M0,-11 L1.7,-3.5 L10,1.6 L10,3.8 L1.7,1.6 L1.3,7.4 L3.8,9.5 L3.8,11 L0,10 L-3.8,11 L-3.8,9.5 L-1.3,7.4 L-1.7,1.6 L-10,3.8 L-10,1.6 L-1.7,-3.5 Z';
  let api, on = false, timer = 0, raf = 0, planes = new Map(), clicks = 0, clickT = 0, typed = '';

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
    if (!c || !url || !D) return stop(!c ? 'This map file has no location, so planes can’t be placed.' : !url ? 'Planes need the plane relay set up first (see docs/moving-it.md).' : '');
    const [lat, lon] = toLL(D.w / 2, D.h / 2, c);
    try {
      const r = await fetch(url + (url.includes('?') ? '&' : '?') + 'lat=' + lat.toFixed(4) + '&lon=' + lon.toFixed(4) + '&d=' + MILES);
      const j = await r.json(); if (j.error) throw new Error(j.error);
      const now = performance.now(), seen = new Set();
      (j.ac || []).forEach(a => {
        const [x, y] = toXY(a.lat, a.lon, c); seen.add(a.id);
        const p = planes.get(a.id) || { el: null };
        Object.assign(p, { x, y, t: now, trk: Number(a.trk) || 0, gs: Number(a.gs) || 0, f: a.f || '', alt: a.alt, type: a.t || '' });
        planes.set(a.id, p);
      });
      planes.forEach((p, id) => { if (!seen.has(id)) { p.el && p.el.remove(); planes.delete(id); } });
      if (!raf) raf = requestAnimationFrame(draw);
    } catch (e) { api.status('Couldn’t get planes right now: ' + e.message, true); }
    timer = setTimeout(poll, POLL);
  }

  function draw() {
    raf = 0; if (!on) return;
    const g = layer(), vb = api.view(), s = api.scale(), now = performance.now(), m = 1 / Math.cos(corner()[0] * RAD);
    const pad = 18 * s, x0 = vb.x + pad, y0 = vb.y + pad, x1 = vb.x + vb.w - pad, y1 = vb.y + vb.h - pad;
    planes.forEach(p => {
      if (!p.el) {
        p.el = document.createElementNS('http://www.w3.org/2000/svg', 'g'); p.el.setAttribute('class', 'plane');
        p.el.innerHTML = '<path class="pl-i"/><text class="pl-t"/>'; p.el.firstChild.setAttribute('d', ICON); g.appendChild(p.el);
      }
      // glide between updates using speed and heading (knots → metres, stretched for the map's projection)
      const dt = Math.min((now - p.t) / 1000, 30), d = p.gs * 0.5144 * dt * m;
      let x = p.x + Math.sin(p.trk * RAD) * d, y = p.y - Math.cos(p.trk * RAD) * d;
      const out = x < x0 || x > x1 || y < y0 || y > y1;
      if (out) { x = Math.min(Math.max(x, x0), x1); y = Math.min(Math.max(y, y0), y1); }
      const ground = p.alt === 'ground', alt = ground ? 'on the ground' : Number.isFinite(p.alt) ? Math.round(p.alt).toLocaleString() + ' ft' : '';
      p.el.setAttribute('transform', `translate(${x} ${y}) scale(${s * (out ? 0.8 : 1.25)})`);
      p.el.classList.toggle('far', out);
      p.el.firstChild.setAttribute('transform', `rotate(${p.trk})`);
      p.el.lastChild.textContent = [p.f, alt].filter(Boolean).join(' · ');
    });
    raf = requestAnimationFrame(draw);
  }

  function start() {
    if (!api || !api.map()) return;
    on = true; layer().style.display = '';
    api.status('✈ Planes on. Live planes within ' + MILES + ' miles, updated every 10 seconds. Click the logo 5 times to turn them off.');
    poll();
  }
  function stop(why) {
    on = false; clearTimeout(timer); cancelAnimationFrame(raf); raf = 0;
    planes.forEach(p => p.el && p.el.remove()); planes.clear();
    const g = document.getElementById('planes'); if (g) g.style.display = 'none';
    api && api.status(why || 'Planes off.', !!why);
  }
  const toggle = () => (on ? stop() : start());

  function init(a) {
    api = a;
    const logo = document.getElementById('logo');
    logo && logo.addEventListener('click', () => {
      clearTimeout(clickT); clickT = setTimeout(() => clicks = 0, 1500);
      if (++clicks >= 5) { clicks = 0; toggle(); }
    });
    document.addEventListener('keydown', e => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable || e.key.length !== 1) return;
      typed = (typed + e.key.toLowerCase()).slice(-6);
      if (typed === 'planes') { typed = ''; toggle(); }
    });
  }
  return { init, toggle, stop, get on() { return on; } };
})();
