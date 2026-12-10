// Membership report: numbers (stats) and PDF pages (draw). Used by index.html.
(function (G) {
const tc = s => String(s || '').toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\s+/g, ' ').trim();
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const sgn = n => (n > 0 ? '+' : n < 0 ? '-' : '+') + Math.abs(n);
const sgnMoney = n => (n > 0 ? '+' : n < 0 ? '-' : '+') + money(Math.abs(n));
const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '-';
const AREAS = ['City', 'Township'];
const SUF = { RD: 'RD', ROAD: 'RD', CIR: 'CIR', CIRCLE: 'CIR', CR: 'CIR', CT: 'CT', COURT: 'CT', TRL: 'TRL', TRAIL: 'TRL', LN: 'LN', LANE: 'LN', DR: 'DR', DRIVE: 'DR' };
const stKey = st => { const w = String(st).toUpperCase().replace(/[.]/g, ' ').split(/\s+/).filter(Boolean).map(x => x === 'POINTE' ? 'POINT' : x); const last = w[w.length - 1]; const suf = SUF[last] || ''; if (suf) w.pop(); return w.join(' ') + '|' + suf; };

function stats(rows, Y, P, h) {
  const { akey, rowAddr, num } = h;
  const byKey = new Map();
  rows.forEach(r => { const k = akey(rowAddr(r)); if (!k) return; if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(r); });
  const HH = [...byKey.entries()].map(([k, rs]) => {
    const addr = rowAddr(rs[0]);
    const street = tc(addr.replace(/^\s*\d+\s+/, ''));
    return {
      k, rs, area: /^\s*t/i.test(rs[0]['Area'] || '') ? 'Township' : 'City', addr: tc(addr),
      skey: stKey(addr.replace(/^\s*\d+\s+/, '')), street,
      name: (h.nameOf ? rs.map(h.nameOf) : rs.map(r => [tc(r['Last Name']), tc(r['First Name'])].filter(Boolean).join(', '))).filter(Boolean).join(' / ') || 'Owner',
      y: rs.reduce((a, r) => a + num(r[Y]), 0), p: P ? rs.reduce((a, r) => a + num(r[P]), 0) : 0
    };
  });
  const by = f => { const o = { City: 0, Township: 0, Total: 0 }; HH.forEach(x => { const v = f(x); o[x.area] += v; o.Total += v; }); return o; };
  const S = { Y, P, HH };
  S.hh = by(() => 1);
  S.mY = by(x => x.y > 0); S.mP = by(x => x.p > 0);
  S.both = by(x => x.y > 0 && x.p > 0); S.nw = by(x => x.y > 0 && !(x.p > 0)); S.lapsed = by(x => !(x.y > 0) && x.p > 0); S.none = by(x => !(x.y > 0) && !(x.p > 0));
  S.dY = by(x => x.y); S.dP = by(x => x.p);
  const B = [['Under $80', v => v < 80], ['$80', v => v === 80], ['$81 to $99', v => v > 80 && v < 100], ['$100', v => v === 100], ['$101 to $199', v => v > 100 && v < 200], ['$200 or more', v => v >= 200]];
  S.buckets = B.map(([l, f]) => ({ l, c: by(x => x.y > 0 && f(x.y)) })).filter(b => b.c.Total > 0);
  S.over80 = by(x => x.y > 80);
  const counts = {}; HH.forEach(x => { if (x.y > 0) counts[x.y] = (counts[x.y] || 0) + 1; });
  S.common = +(Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || [0])[0];
  // streets: one line per street and side; a name missing its Rd/Cir joins the only variant it has
  const variants = {}; HH.forEach(x => { const [b, sf] = x.skey.split('|'); if (sf) (variants[b] ||= new Set()).add(sf); });
  HH.forEach(x => { const [b, sf] = x.skey.split('|'); if (!sf && variants[b] && variants[b].size === 1) { x.skey = b + '|' + [...variants[b]][0]; x.street = null; } });
  HH.forEach(x => { if (!x.street) { const o = HH.find(q => q.skey === x.skey && q.street); x.street = o ? o.street : tc(x.skey.replace('|', ' ')); } });
  const st = new Map();
  HH.forEach(x => {
    const k = x.skey + '|' + x.area;
    if (!st.has(k)) st.set(k, { key: k, names: {}, area: x.area, hh: 0, mY: 0, mP: 0 });
    const s = st.get(k); s.names[x.street] = (s.names[x.street] || 0) + 1; s.hh++; s.mY += x.y > 0; s.mP += x.p > 0;
  });
  S.streets = [...st.values()].map(s => ({ ...s, name: Object.entries(s.names).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0] }))
    .sort((a, b) => b.mY - a.mY || b.hh - a.hh || a.name.localeCompare(b.name));
  const sortL = a => a.sort((p, q) => p.name.localeCompare(q.name));
  S.lapsedList = Object.fromEntries(AREAS.map(a => [a, sortL(HH.filter(x => x.area === a && !(x.y > 0) && x.p > 0))]));
  S.newList = Object.fromEntries(AREAS.map(a => [a, sortL(HH.filter(x => x.area === a && x.y > 0 && !(x.p > 0)))]));
  return S;
}

// ---------- PDF drawing ----------
const C = { ink: '#1f2933', mute: '#6b7280', line: '#e5e7eb', soft: '#f3f4f6', city: '#2370b8', twp: '#2e8b57', amber: '#e0a000', red: '#cf5540', grey: '#d6dae0', bar: '#e9ecef', slate: '#9aa5b1' };
const AC = { City: C.city, Township: C.twp };
const W = 612, M = 46, CW = W - 2 * M;

function draw(doc, S) {
  const { Y, P } = S;
  let y = 0;
  const newPage = () => { doc.addPage('letter', 'portrait'); y = 56; };
  const txt = (t, x, yy, o = {}) => { doc.setFont('helvetica', o.b ? 'bold' : 'normal'); doc.setFontSize(o.s || 10); doc.setTextColor(o.c || C.ink); doc.text(String(t), x, yy, { align: o.a || 'left', maxWidth: o.w }); };
  const title = (t, sub) => { txt(t, M, y + 4, { s: 24, b: 1 }); y += 24; if (sub) { txt(sub, M, y, { s: 10.5, c: C.mute }); y += 26; } else y += 12; };
  const section = (t, x = M, w = CW) => { txt(t, x, y, { s: 12.5, b: 1 }); doc.setDrawColor(C.line); doc.setLineWidth(1.5); doc.line(x, y + 7, x + w, y + 7); return y + 24; };
  const cards = arr => {
    const gap = 12, w = (CW - gap * 2) / 3, hgt = 72;
    arr.forEach((c, i) => {
      const x = M + i * (w + gap);
      if (i === 0) { doc.setFillColor(C.ink); doc.roundedRect(x, y, w, hgt, 8, 8, 'F'); }
      else { doc.setDrawColor(C.line); doc.setLineWidth(1); doc.roundedRect(x, y, w, hgt, 8, 8, 'S'); }
      txt(c.v, x + 14, y + 36, { s: 28, b: 1, c: i === 0 ? '#ffffff' : c.c || C.ink });
      txt(c.l, x + 14, y + 56, { s: 9.5, c: i === 0 ? '#d1d5db' : C.mute, w: w - 24 });
    });
    y += hgt + 26;
  };
  const meter = (x, w, label, a, b, color, yy) => {
    txt(label, x, yy + 9, { s: 9.5 });
    const bx = x + w * 0.48, bw = w * 0.3;
    doc.setFillColor(C.bar); doc.roundedRect(bx, yy, bw, 12, 4, 4, 'F');
    if (b && a) { doc.setFillColor(color); doc.roundedRect(bx, yy, Math.max(8, bw * a / b), 12, 4, 4, 'F'); }
    txt(pct(a, b), x + w, yy + 9.5, { s: 10, b: 1, a: 'right' });
  };
  const stack = (label, segs, total) => {
    const lx = M, bx = M + 140, bw = CW - 140;
    txt(label, lx, y + 13, { s: 10, b: 1 });
    let x = bx;
    segs.forEach(sg => { if (!sg.v) return; const w = bw * sg.v / total; doc.setFillColor(sg.c); doc.rect(x, y, w, 20, 'F'); if (w > 18) txt(sg.v, x + w / 2, y + 13.5, { s: 9, b: 1, a: 'center', c: sg.light ? '#ffffff' : '#ffffff' }); x += w; });
    y += 28;
  };
  const legend = items => { let x = M; items.forEach(([l, c]) => { doc.setFillColor(c); doc.roundedRect(x, y - 8, 9, 9, 2, 2, 'F'); txt(l, x + 13, y, { s: 9.5, c: C.mute }); x += 22 + doc.getTextWidth(l) + 10; }); y += 16; };
  const table = (head, body, o = {}) => {
    doc.autoTable({
      startY: o.y || y, margin: { left: o.x || M, right: o.x ? W - (o.x + o.w) : M }, tableWidth: o.w || CW, theme: 'plain', head: [head], body,
      styles: { font: 'helvetica', fontSize: 9.5, textColor: C.ink, cellPadding: { top: 5, bottom: 5, left: 6, right: 6 }, lineColor: C.line, lineWidth: { bottom: 0.6 } },
      headStyles: { fontSize: 7.5, textColor: C.mute, fontStyle: 'bold' },
      columnStyles: Object.fromEntries(head.map((_, i) => [i, { halign: i === 0 ? 'left' : 'right' }])),
      didParseCell: d => { if (o.boldLast && d.section === 'body' && d.row.index === body.length - 1) { d.cell.styles.fontStyle = 'bold'; d.cell.styles.lineWidth = { top: 1.5 }; d.cell.styles.lineColor = C.ink; } if (o.parse) o.parse(d); },
      didDrawCell: o.drawCell
    });
    return doc.lastAutoTable.finalY;
  };
  const notes = list => {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
    const lines = list.map(t => doc.splitTextToSize(t, CW - 44));
    const h = lines.reduce((a, l) => a + l.length * 14 + 4, 0) + 26;
    if (y + h > 740) newPage();
    doc.setFillColor(C.soft); doc.roundedRect(M, y, CW, h, 8, 8, 'F');
    let yy = y + 22; lines.forEach(l => { doc.setFillColor(C.ink); doc.circle(M + 20, yy - 3.5, 1.8, 'F'); doc.setTextColor(C.ink); doc.text(l, M + 30, yy); yy += l.length * 14 + 4; });
    y += h + 18;
  };
  const tot = S.mY.Total, tp = S.mP.Total;
  // one area (no City/Township split, set by index.html): overall numbers only, no area columns, rows or comparisons
  const one = !!window.ONE_AREA, ct = r => one ? [r[0], r[3]] : r, AR = one ? [['Overall', 'Total']] : [['City', 'City'], ['Township', 'Township'], ['Overall', 'Total']];
  const ARc = one ? [['Total', C.ink]] : [['City', C.city], ['Township', C.twp], ['Total', C.ink]], inA = s => one ? '' : ` (${s.area})`;

  // ---- Page: summary
  newPage();
  title(`${Y} Membership Report`, `From the master mailing list · Prepared ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`);
  if (one) cards([{ v: tot, l: `Total ${Y} members (households paid)` }, { v: S.hh.Total, l: 'Households on the list' }, { v: pct(tot, S.hh.Total), l: 'Share of households that joined' }]);
  else { cards([{ v: tot, l: `Total ${Y} members (households paid)` }, { v: S.mY.City, l: `Live in the City · ${pct(S.mY.City, tot)}`, c: C.city }, { v: S.mY.Township, l: `Live in the Township · ${pct(S.mY.Township, tot)}`, c: C.twp }]);
  y = section(`Where ${Y} members live`);
  if (tot) { const cw = CW * S.mY.City / tot; doc.setFillColor(C.city); doc.rect(M, y - 6, cw, 26, 'F'); doc.setFillColor(C.twp); doc.rect(M + cw, y - 6, CW - cw, 26, 'F');
    if (S.mY.City) txt(`City  ${S.mY.City} (${pct(S.mY.City, tot)})`, M + cw / 2, y + 11, { s: 10.5, b: 1, c: '#fff', a: 'center' });
    if (S.mY.Township) txt(`Township  ${S.mY.Township} (${pct(S.mY.Township, tot)})`, M + cw + (CW - cw) / 2, y + 11, { s: 10.5, b: 1, c: '#fff', a: 'center' }); }
  else txt(`No ${Y} payments recorded yet.`, M, y + 8, { c: C.mute });
  y += 44; }
  const half = (CW - 24) / 2, rx = M + half + 24, top = y;
  y = section('Share of households that joined', M, half);
  ARc.forEach(([a, c], i) => meter(M, half, `${a === 'Total' ? 'Overall' : a}: ${S.mY[a]} of ${S.hh[a]}`, S.mY[a], S.hh[a], c, y + i * 22));
  y = top; y = section('At a glance', rx, half);
  const glance = [['Households on the list', S.hh.City, S.hh.Township, S.hh.Total], [`${Y} members`, S.mY.City, S.mY.Township, S.mY.Total]];
  if (P) glance.push([`${P} members`, S.mP.City, S.mP.Township, S.mP.Total], ['Change', sgn(S.mY.City - S.mP.City), sgn(S.mY.Township - S.mP.Township), sgn(tot - tp)]);
  glance.push([`${Y} dues collected`, money(S.dY.City), money(S.dY.Township), money(S.dY.Total)]);
  y = table(ct(['', 'CITY', 'TOWNSHIP', 'TOTAL']), glance.map(ct), { x: rx, w: half, y: y - 6, boldLast: 1 }) + 24;
  y = Math.max(y, top + 120); txt('Key points', M, y, { s: 12.5, b: 1 }); y += 12;
  const kp = [];
  kp.push(P ? `${tot} households paid for ${Y}, ${tot >= tp ? 'up' : 'down'} ${Math.abs(tot - tp)} from ${tp} in ${P}.` : `${tot} households paid for ${Y}.`);
  const shC = S.mY.City / (S.hh.City || 1), shT = S.mY.Township / (S.hh.Township || 1);
  const more = S.mY.City >= S.mY.Township ? 'City' : 'Township', other = more === 'City' ? 'Township' : 'City';
  if (!one) kp.push(`The ${more} has more members (${S.mY[more]} vs ${S.mY[other]}), ${(more === 'City' ? shC >= shT : shT >= shC) ? 'and' : 'but'} a bigger share of ${shC >= shT ? 'City' : 'Township'} households joined (${pct(Math.max(shC, shT) * 100, 100)} vs ${pct(Math.min(shC, shT) * 100, 100)}).`);
  if (P && !one) kp.push(AREAS.map(a => `${a}: ${S.mP[a]} to ${S.mY[a]} (${sgn(S.mY[a] - S.mP[a])})`).join('. ') + '.');
  if (P) kp.push(`${S.nw.Total} households joined for the first time; ${S.lapsed.Total} households from ${P} have not renewed yet.`);
  notes(kp);

  // ---- Page: history
  if (P) {
    newPage();
    title(`Member history: ${P} to ${Y}`, `Every household on the list, sorted into four groups by what they paid in ${P} and ${Y}.`);
    y = section('All households, by group');
    const G4 = [['Paid both years', C.ink, 'both'], [`New in ${Y}`, C.amber, 'nw'], [`Paid ${P}, not ${Y}`, C.red, 'lapsed'], ['Not a member either year', C.grey, 'none']];
    legend(G4.map(g => [g[0], g[1]])); y += 4;
    AR.forEach(([l, a]) => stack(`${l} (${S.hh[a]})`, G4.map(g => ({ v: S[g[2]][a], c: g[1] })), S.hh[a] || 1));
    y = table(ct(['', 'CITY', 'TOWNSHIP', 'TOTAL']), [...G4.map(g => [g[0], S[g[2]].City, S[g[2]].Township, S[g[2]].Total]), ['Households', S.hh.City, S.hh.Township, S.hh.Total]].map(ct), { boldLast: 1, y: y + 4 }) + 28;
    const top2 = y;
    y = section('Renewal rate', M, half); txt(`Of last year's members, how many paid again for ${Y}.`, M, y - 4, { s: 9, c: C.mute }); y += 8;
    ARc.forEach(([a, c], i) => meter(M, half, `${a === 'Total' ? 'Overall' : a}: ${S.both[a]} of ${S.mP[a]}`, S.both[a], S.mP[a], c, y + i * 22));
    y = top2; y = section(`How ${P} became ${Y}`, rx, half);
    y = table(ct(['', 'CITY', 'TOWNSHIP', 'TOTAL']), [[`${P} members`, S.mP.City, S.mP.Township, S.mP.Total], ['Did not renew', ...['City', 'Township', 'Total'].map(a => S.lapsed[a] ? '-' + S.lapsed[a] : '0')], [`New in ${Y}`, ...['City', 'Township', 'Total'].map(a => '+' + S.nw[a])], [`${Y} members`, S.mY.City, S.mY.Township, S.mY.Total]].map(ct), { x: rx, w: half, y: y - 6, boldLast: 1 }) + 26;
    const rC = S.both.City / (S.mP.City || 1), rT = S.both.Township / (S.mP.Township || 1);
    const hi = rT >= rC ? 'Township' : 'City', lo = hi === 'City' ? 'Township' : 'City';
    notes(one ? [`${pct(S.both.Total, S.mP.Total)} of ${P}'s members renewed for ${Y}.`, `New members: ${S.nw.Total}.`, `${S.lapsed.Total} of last year's members have not renewed yet.`] : [`${hi} members renewed more often: ${pct(S.both[hi], S.mP[hi])} vs ${pct(S.both[lo], S.mP[lo])} in the ${lo}.`,
      `New members: ${S.nw.City} City and ${S.nw.Township} Township.`,
      `${S.lapsed.City} of last year's City members and ${S.lapsed.Township} Township members have not renewed yet.`]);
  }

  // ---- Page: dues
  newPage();
  title('Dues', `What members paid for ${Y}${P ? `, and how it compares with ${P}` : ''}.`);
  const avg = a => S.mY[a] ? money(S.dY[a] / S.mY[a]) : '-';
  if (one) cards([{ v: money(S.dY.Total), l: `${Y} dues collected` }, { v: avg('Total'), l: 'Average per member' }, { v: S.common ? money(S.common) : '-', l: 'Most common payment' }]);
  else cards([{ v: money(S.dY.Total), l: `${Y} dues collected` }, { v: avg('City'), l: 'Average per City member', c: C.city }, { v: avg('Township'), l: 'Average per Township member', c: C.twp }]);
  y = section(`How much each member paid in ${Y}`);
  const bc = [C.slate, C.city, C.twp, C.amber, C.red, C.ink];
  legend(S.buckets.map((b, i) => [b.l, bc[i % bc.length]])); y += 4;
  AR.forEach(([l, a]) => stack(`${l} (${S.mY[a]})`, S.buckets.map((b, i) => ({ v: b.c[a], c: bc[i % bc.length] })), S.mY[a] || 1));
  y = table(ct(['AMOUNT PAID', 'CITY', 'TOWNSHIP', 'TOTAL']), [...S.buckets.map(b => [b.l, b.c.City, b.c.Township, b.c.Total]), ['Paid more than $80', ...['City', 'Township', 'Total'].map(a => `${S.over80[a]} (${pct(S.over80[a], S.mY[a])})`)]].map(ct), { boldLast: 1, y: y + 4 }) + 28;
  if (P) {
    if (y > 560) newPage();
    const top3 = y;
    y = section(`Dues collected: ${P} vs ${Y}`, M, half);
    const mx = one ? Math.max(S.dP.Total, S.dY.Total, 1) : Math.max(S.dP.City, S.dY.City, S.dP.Township, S.dY.Township, 1);
    (one ? [['Dues', P, S.dP.Total, C.grey], ['Dues', Y, S.dY.Total, C.ink]] : [['City', P, S.dP.City, C.grey], ['City', Y, S.dY.City, C.city], ['Township', P, S.dP.Township, C.grey], ['Township', Y, S.dY.Township, C.twp]]).forEach(([a, yr, v, c], i) => {
      const yy = y + i * 22, bx = M + half * 0.42, bw = half * 0.36;
      txt(`${a} ${yr}`, M, yy + 9, { s: 9.5 }); doc.setFillColor(C.bar); doc.roundedRect(bx, yy, bw, 12, 4, 4, 'F');
      if (v) { doc.setFillColor(c); doc.roundedRect(bx, yy, Math.max(8, bw * v / mx), 12, 4, 4, 'F'); }
      txt(money(v), M + half, yy + 9.5, { s: 10, b: 1, a: 'right' });
    });
    y = top3; y = section('Totals', rx, half);
    y = table(['', P, Y, 'CHANGE'], [['City', money(S.dP.City), money(S.dY.City), sgnMoney(S.dY.City - S.dP.City)], ['Township', money(S.dP.Township), money(S.dY.Township), sgnMoney(S.dY.Township - S.dP.Township)], ['Total', money(S.dP.Total), money(S.dY.Total), sgnMoney(S.dY.Total - S.dP.Total)]].slice(one ? 2 : 0), { x: rx, w: half, y: y - 6, boldLast: 1 }) + 26;
  }
  const dn = [];
  if (S.common) dn.push(`${money(S.common)} is the most common payment. ${S.over80.Total} of ${tot} members (${pct(S.over80.Total, tot)}) paid more than $80.`);
  if (!one && S.mY.City && S.mY.Township) { const aC = S.dY.City / S.mY.City, aT = S.dY.Township / S.mY.Township; dn.push(`${aC >= aT ? 'City' : 'Township'} members pay a little more on average (${money(Math.max(aC, aT))} vs ${money(Math.min(aC, aT))}).`); }
  if (P) dn.push(`${one ? '' : `City dues ${sgnMoney(S.dY.City - S.dP.City)}, Township dues ${sgnMoney(S.dY.Township - S.dP.Township)}. `}Overall, ${Y} is ${money(Math.abs(S.dY.Total - S.dP.Total))} ${S.dY.Total >= S.dP.Total ? 'ahead of' : 'behind'} ${P}.`);
  if (dn.length) notes(dn);

  // ---- Page: streets
  newPage();
  title('By street', `${one ? '' : 'Streets that cross the City/Township line are shown once for each side. '}Sorted by ${Y} members.`);
  const ai = one ? -1 : 1, bi = one ? 2 : 3;  // Area column, and the bold members column
  const sh = ['STREET', ...(one ? [] : ['AREA']), 'HOUSEHOLDS', `${Y} MEMBERS`, 'JOINED', ...(P ? [`${P} MEMBERS`, 'CHANGE'] : []), 'MEMBERS OUT OF HOUSEHOLDS'];
  const maxH = Math.max(...S.streets.map(s => s.hh), 1);
  y = table(sh, S.streets.map(s => [s.name, ...(one ? [] : [s.area]), s.hh, s.mY, pct(s.mY, s.hh), ...(P ? [s.mP, sgn(s.mY - s.mP)] : []), '']), {
    parse: d => { if (d.column.index === ai) d.cell.styles.halign = 'left'; if (d.section === 'body' && d.column.index === ai) d.cell.styles.textColor = AC[d.cell.raw]; if (d.section === 'body' && d.column.index === bi) d.cell.styles.fontStyle = 'bold'; if (d.column.index === sh.length - 1) d.cell.styles.cellWidth = 130; },
    drawCell: d => { if (d.section !== 'body' || d.column.index !== sh.length - 1) return; const s = S.streets[d.row.index], x = d.cell.x + 6, w = d.cell.width - 12, yy = d.cell.y + d.cell.height / 2 - 4;
      doc.setFillColor(C.bar); doc.roundedRect(x, yy, w * s.hh / maxH, 8, 3, 3, 'F'); if (s.mY) { doc.setFillColor(one ? C.ink : AC[s.area]); doc.roundedRect(x, yy, Math.max(5, w * s.mY / maxH), 8, 3, 3, 'F'); } }
  }) + 24;
  const sn = [];
  const top2s = S.streets.slice(0, 2); if (top2s.length === 2 && tot) sn.push(`The top two lines: ${top2s.map(s => `${s.name}${inA(s)} with ${s.mY}`).join(' and ')}, ${pct(top2s[0].mY + top2s[1].mY, tot)} of all members.`);
  if (P) { const ch = [...S.streets].sort((a, b) => (b.mY - b.mP) - (a.mY - a.mP)); const g = ch[0], d = ch[ch.length - 1];
    if (g && g.mY - g.mP > 0) sn.push(`Biggest gain: ${g.name}${inA(g)}, ${g.mP} to ${g.mY}.` + (d && d.mY - d.mP < 0 ? ` Biggest drop: ${d.name}${inA(d)}, ${d.mP} to ${d.mY}.` : '')); }
  S.streets.filter(s => s.hh >= 5 && !s.mY).forEach(s => sn.push(`${s.name}${inA(s)} has ${s.hh} households and no ${Y} members yet.`));
  if (sn.length) notes(sn);

  // ---- Page: follow-up lists
  if (P) {
    newPage();
    title('Follow-up lists', 'Who to reach out to, and who to welcome.');
    const colW = (CW - 28) / 2, startY = y;
    const list = (x, head, lists) => {
      let yy = startY; const flow = () => { const cur = doc.getCurrentPageInfo().pageNumber; if (cur < doc.getNumberOfPages()) doc.setPage(cur + 1); else doc.addPage('letter', 'portrait'); yy = 56; };
      const sec = (t, c) => { if (yy > 720) flow(); txt(t, x, yy, { s: 11, b: 1, c }); yy += 18; };
      txt(head, x, yy, { s: 12.5, b: 1 }); doc.setDrawColor(C.line); doc.setLineWidth(1.5); doc.line(x, yy + 7, x + colW, yy + 7); yy += 28;
      (one ? [null] : AREAS).forEach(a => {
        const L = a ? lists[a] : AREAS.flatMap(b => lists[b]).sort((p, q) => p.name.localeCompare(q.name)); if (a) sec(`${a} (${L.length})`, AC[a]);
        L.forEach(h => {
          if (yy > 744) flow();
          txt(doc.splitTextToSize(h.name, colW * 0.55)[0], x, yy, { s: 9 }); txt(h.addr, x + colW, yy, { s: 9, c: C.mute, a: 'right' });
          doc.setDrawColor(C.line); doc.setLineWidth(0.5); doc.line(x, yy + 4, x + colW, yy + 4); yy += 15;
        });
        yy += 10;
      });
      return yy;
    };
    const first = doc.getCurrentPageInfo().pageNumber;
    list(M, `Paid in ${P}, not yet in ${Y} (${S.lapsed.Total})`, S.lapsedList);
    doc.setPage(first);
    list(M + colW + 28, `New members in ${Y} (${S.nw.Total})`, S.newList);
    doc.setPage(doc.getNumberOfPages());
  }
}

function footer(doc, Y) {
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(C.mute); doc.text(`${Y} Membership Report · page ${i}`, W - M, 770, { align: 'right' }); }
}

G.MMReport = { stats, draw, footer, money, pct };
})(typeof window !== 'undefined' ? window : globalThis);
