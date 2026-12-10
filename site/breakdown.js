// Breakdown: one model, shown two ways: the on-screen tab (render) and a PDF presentation with no names (deck).
(function (G) {
const R = () => G.MMReport;
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '-';
const sgn = n => (n > 0 ? '+' : n < 0 ? '-' : '') + Math.abs(n);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tc = s => String(s || '').toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\s+/g, ' ').trim();
const COMPANY = /\b(LLC|INC|TRUST|CITY OF|CHURCH|ASSOC|ASSOCIATION|COMPANY|CORP|BANK|HOLDINGS|PROPERTIES)\b/i;

// Is a difference between groups real, or could it be chance? Chi-square test on members vs non-members.
const erf = x => { const t = 1 / (1 + 0.3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; };
const upper = z => 0.5 * (1 - erf(z / Math.SQRT2));
function pValue(rows) {
  const rs = rows.filter(r => r.hh > 0), N = rs.reduce((a, r) => a + r.hh, 0), Mm = rs.reduce((a, r) => a + r.m, 0);
  if (rs.length < 2 || !Mm || Mm === N) return 1;
  let x = 0; rs.forEach(r => { const e1 = r.hh * Mm / N, e0 = r.hh - e1; x += (r.m - e1) ** 2 / e1 + ((r.hh - r.m) - e0) ** 2 / e0; });
  const k = rs.length - 1, z = (Math.cbrt(x / k) - (1 - 2 / (9 * k))) / Math.sqrt(2 / (9 * k)); // Wilson-Hilferty
  return upper(z);
}
// Public PDF maps: each lot takes its street's share of members, so no single house shows whether it paid
const SHADES = [['#f3e3b5', 'Under 25% are members'], ['#f2c45a', '25% to 49% are members'], ['#d99a00', '50% to 74% are members'], ['#8a5a00', '75% or more are members']];
const shadeOf = share => SHADES[share >= .75 ? 3 : share >= .5 ? 2 : share >= .25 ? 1 : 0][0];
const KNOBS = { r: 'Members who renew each year', n: 'New members a year (never paid before)', wb: 'Lapsed members won back each year', t: 'Homes sold a year', nj: 'New owners who join after a welcome letter', base: 'Usual yearly dues' };

function model(ctx, Y, opts = {}) {
  const { rows, D, years, akey, rowAddr, num } = ctx;
  const P = years.includes(String(+Y - 1)) ? String(+Y - 1) : null;
  const S = R().stats(rows, Y, P, { akey, rowAddr, num, nameOf: ctx.nameOf });
  const M = { Y, P, S };
  const HH = S.HH, tot = S.mY.Total;
  const house = new Map(D.houses.map(h => [h.k, h]));
  const SFK = /\s(RD|CIR|CT|TRL|LN|DR|ST)$/, lo = k => k.replace(SFK, ''), lz = new Map();
  D.houses.forEach(h => { const l = lo(h.k); lz.set(l, lz.has(l) ? null : h); });
  HH.forEach(x => { if (!house.has(x.k) && lz.get(lo(x.k))) house.set(x.k, lz.get(lo(x.k))); });
  HH.forEach(x => {
    const h = house.get(x.k); x.c = h ? h.c : null;
    x.size = h && h.p ? Math.abs(h.p.reduce((a, p, i) => { const q = h.p[(i + 1) % h.p.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2 * 0.537 * 10.764 : 0;
    x.member = x.y > 0;
    const HS = G.MMHouse;
    x.company = x.rs.some(r => (r['Company or Trust'] || '').trim()) || COMPANY.test(x.rs.map(HS.envelope).join(' '));
    x.newOwner = x.rs.some(r => (r['New Owner Year'] || '').trim() || /new owner/i.test(r['Notes'] || ''));
    x.outOfTown = x.rs.some(r => HS.mailTo(r).away);
    x.loop = /\|(CIR|CT)$/.test(x.skey);
    x.typ = x.y > 0 ? (x.p > 0 ? 'both' : 'new') : (x.p > 0 ? 'lapsed' : 'never');
  });
  // nearest neighbors
  const placed = HH.filter(x => x.c);
  placed.forEach(x => { x.nb = placed.filter(o => o !== x).map(o => [Math.hypot(o.c[0] - x.c[0], o.c[1] - x.c[1]), o]).sort((a, b) => a[0] - b[0]).slice(0, 4).filter(e => e[0] < 120).map(e => e[1]); });

  // 1. Growth: where are the households that are not members?
  M.lapsed = HH.filter(x => x.typ === 'lapsed'); M.never = HH.filter(x => x.typ === 'never');
  M.opp = S.streets.map(s => {
    const hs = HH.filter(x => x.skey + '|' + x.area === s.key);
    return { ...s, lapsed: hs.filter(x => x.typ === 'lapsed').length, never: hs.filter(x => x.typ === 'never').length };
  }).map(s => ({ ...s, open: s.hh - s.mY })).sort((a, b) => b.lapsed - a.lapsed || b.open - a.open).filter(s => s.open > 0);

  // 2. Outlook
  M.r = S.mP.Total ? S.both.Total / S.mP.Total : 0.75;
  M.n = P ? S.nw.Total : Math.round(tot * 0.2);
  M.avg = tot ? S.dY.Total / tot : 80;
  // homes that change hands a year: the list's own new owners for this year, or about 1 in 20 homes if fewer are marked
  const marked = HH.filter(x => x.rs.some(r2 => String(r2['New Owner Year'] || '').trim() === String(Y))).length;
  M.turnover = Math.max(marked, Math.round(S.hh.Total * 0.05));
  const r = opts.r ?? M.r, n = opts.n ?? M.n, wb = opts.wb ?? 0, t = opts.t ?? M.turnover, nj = opts.nj ?? 0;
  M.useR = r; M.useN = n; M.useWb = wb; M.useT = t; M.useNj = nj;
  M.useBase = opts.base ?? (S.common || 80);
  const paidNow = HH.filter(x => x.y > 0).map(x => x.y);
  const avgAt = b => paidNow.length ? paidNow.reduce((a, v) => a + Math.max(v, b), 0) / paidNow.length : b;
  M.avgPlan = avgAt(M.useBase);
  // year by year: renewals + lapsed won back + new members + new owners who join; dues at the average payment
  const run = (rr, nn, ww, tt, jj, av) => { const out = []; let m = tot, L = HH.filter(x => x.typ === 'lapsed').length;
    for (let i = 1; i <= 5; i++) { const kept = rr * m, back = ww * L, add = nn + tt * jj; const m2 = Math.min(S.hh.Total, Math.round(kept + back + add)); L = Math.max(0, m - kept); m = m2; out.push({ y: +Y + i, m, d: m * av }); } return out; };
  M.base0 = run(M.r, M.n, 0, 0, 0, M.avg);
  M.proj = run(r, n, wb, t, nj, M.avgPlan);
  M.planDiffers = ['r', 'n', 'wb', 'nj', 'base'].some(k => opts[k] != null && Math.abs(opts[k] - ({ r: M.r, n: M.n, wb: 0, nj: 0, base: S.common || 80 })[k]) > 1e-9);
  // where it levels off (wins back a share of each year's lapsed members too)
  const keep = r + wb * (1 - r); M.steady = keep < 1 ? Math.min(S.hh.Total, Math.round((n + t * nj) / (1 - keep))) : S.hh.Total;
  M.steady0 = M.r < 1 ? Math.min(S.hh.Total, Math.round(M.n / (1 - M.r))) : S.hh.Total;

  // 3. Dues
  const paid = HH.filter(x => x.y > 0).map(x => x.y);
  const cnt = {}; paid.forEach(v => cnt[v] = (cnt[v] || 0) + 1);
  M.amounts = Object.entries(cnt).map(([v, c]) => ({ v: +v, c })).sort((a, b) => a.v - b.v);
  M.base = S.common || 80;
  M.extra = paid.reduce((a, v) => a + Math.max(0, v - M.base), 0);
  M.extraN = paid.filter(v => v > M.base).length;
  M.scen = [M.base, M.base + 10, M.base + 20, M.base + 40].map(D2 => ({ min: D2, total: paid.reduce((a, v) => a + Math.max(v, D2), 0) }));

  // 4. What predicts joining
  const grp = (label, list) => ({ label, hh: list.length, m: list.filter(x => x.member).length });
  const sized = placed.filter(x => x.size).sort((a, b) => a.size - b.size), q = Math.ceil(sized.length / 4);
  const sz = [0, 1, 2, 3].map(i => sized.slice(i * q, (i + 1) * q));
  const nbm = x => x.nb ? x.nb.filter(o => o.member).length : 0;
  M.factors = [
    { title: 'City or Township', rows: [grp('City', HH.filter(x => x.area === 'City')), grp('Township', HH.filter(x => x.area === 'Township'))] },
    { title: 'Street shape', rows: [grp('Through streets (Rd, Trl)', HH.filter(x => !x.loop)), grp('Circles and courts (Cir, Ct)', HH.filter(x => x.loop))] },
    { title: 'House size (roof area)', rows: sz.filter(a => a.length).map((a, i) => grp(['Smallest quarter', 'Second quarter', 'Third quarter', 'Largest quarter'][i] + ` (${Math.round(a[0].size / 100) * 100}-${Math.round(a[a.length - 1].size / 100) * 100} sq ft)`, a)) },
    { title: 'Nearest 4 neighbors who are members', rows: [grp('None or 1', placed.filter(x => nbm(x) <= 1)), grp('2', placed.filter(x => nbm(x) === 2)), grp('3 or 4', placed.filter(x => nbm(x) >= 3))] },
    { title: 'Owner type', rows: [grp('People', HH.filter(x => !x.company)), grp('Companies, trusts, the city', HH.filter(x => x.company))] }
  ];
  M.factors.forEach(f => {
    const rs = f.rows.filter(r2 => r2.hh >= 5).map(r2 => ({ ...r2, rate: r2.m / r2.hh }));
    if (rs.length < 2) { f.finding = 'Too few households to compare.'; return; }
    const hi = rs.reduce((a, b) => b.rate > a.rate ? b : a), lo = rs.reduce((a, b) => b.rate < a.rate ? b : a);
    const gap = Math.round(100 * (hi.rate - lo.rate)), p = pValue(f.rows);
    f.gap = gap; f.p = p; f.real = p < 0.05 && gap >= 5;
    const who = hi.label.replace(/ \(.*\)/, '');
    f.finding = f.real ? `${who} join more often: ${pct(hi.m, hi.hh)} vs ${pct(lo.m, lo.hh)}. A real difference, not chance.`
      : gap >= 8 ? `${who}: ${pct(hi.m, hi.hh)} vs ${pct(lo.m, lo.hh)}, but too few homes to be sure it is more than chance.`
      : `Little difference (${gap} points). This is not what decides who joins.`;
  });
  const real = M.factors.filter(f => f.real).sort((a, b) => b.gap - a.gap);
  M.predictHead = real.length ? real[0].finding.replace(/ A real difference, not chance\.$/, '') : 'Joining is spread evenly: no area, street type or house size stands out';

  // 5. Owners who need a different approach
  M.special = [
    { title: 'Owned by a company, trust or the city', list: HH.filter(x => x.company) },
    { title: 'Owner gets mail outside ' + ((window.PLACE || {}).city || 'town'), list: HH.filter(x => x.outOfTown) },
    { title: 'Marked as a new owner', list: HH.filter(x => x.newOwner) }
  ];

  // 6. Spreadsheet cleanup
  const fix = [];
  HH.filter(x => x.rs.length > 1).forEach(x => {
    const areas = [...new Set(x.rs.map(r2 => (r2['Area'] || '').trim()))];
    fix.push({ a: x.addr, t: `Listed ${x.rs.length} times${areas.length > 1 ? ` with different areas (${areas.join(' and ')})` : ''}. Keep one row.` });
  });
  const SFX = /\s(Rd|Road|Cir|Circle|Cr|Ct|Court|Trl|Trail|Ln|Lane|Dr|Drive)$/i;
  HH.forEach(x => { if (SFX.test(x.addr)) return; const base = x.skey.split('|')[0], sf = x.skey.split('|')[1];
    if (sf && HH.some(o => o !== x && o.skey === x.skey && SFX.test(o.addr))) fix.push({ a: x.addr, t: `Written without its ending; the rest of the street is written "${x.street}".` }); });
  HH.filter(x => !x.c).forEach(x => fix.push({ a: x.addr, t: 'Not placed on the map. Check the address.' }));
  HH.forEach(x => x.rs.forEach(r2 => { if (!G.MMHouse.ownerNames(r2) && !(r2['Company or Trust'] || '').trim()) fix.push({ a: x.addr, t: 'No owner name. Look it up on the county property records and add it.' }); }));
  HH.forEach(x => x.rs.forEach(r2 => { if (/both City and Township/i.test(r2['Notes'] || '')) fix.push({ a: x.addr, t: `Was listed as both City and Township; now set to ${G.MMHouse.area(r2)}. Check which is right.` }); }));
  M.fix = fix;

  // History: every year that has payments
  const allY = [...ctx.years].filter(y => /^\d{4}$/.test(y)).sort();
  const hhAll = new Map(); rows.forEach(r2 => { const k = akey(rowAddr(r2)); if (!k) return; if (!hhAll.has(k)) hhAll.set(k, []); hhAll.get(k).push(r2); });
  const paidY = y => [...hhAll.values()].map(rs => rs.reduce((a, r2) => a + num(r2[y]), 0));
  M.hist = allY.map((y, i) => { const v = paidY(y), pv = i ? paidY(allY[i - 1]) : null;
    return { y, m: v.filter(a => a > 0).length, d: v.reduce((a, b) => a + b, 0), renewed: pv ? v.filter((a, j) => a > 0 && pv[j] > 0).length : null, prev: pv ? pv.filter(a => a > 0).length : null,
      nw: pv ? v.filter((a, j) => a > 0 && !(pv[j] > 0)).length : null }; }).filter(h => h.m > 0 || h.y <= Y).filter(h => h.y <= Y);
  while (M.hist.length && !M.hist[0].m) M.hist.shift();

  // Mailings and events, and the budget (uploaded in the Breakdown tab or kept in the Excel file)
  const X = ctx.extra || {};
  const rec = X.record || [];
  M.events = rec.filter(e => e.act).map(e => ({ ...e, What: e.Item, Cost: e.Amount }));
  M.evByYear = {}; M.events.forEach(e => { (M.evByYear[e.year || '?'] ||= []).push(e); });
  const bud = rec.filter(e => e.money).map(e => ({ Year: e.year, Item: e.Item || e.Type, Type: e.money, Amount: e.Amount })), bY = {};
  bud.forEach(b => { const o = bY[b.Year] ||= { y: b.Year, inc: 0, exp: 0, dues: 0, items: {} }; const a = num(b.Amount);
    if (b.Type === 'Income') { o.inc += a; if (/dues/i.test(b.Item)) o.dues += a; } else { o.exp += a; o.items[b.Item || 'Other'] = (o.items[b.Item || 'Other'] || 0) + a; } });
  M.budget = Object.values(bY).sort((a, b) => a.y.localeCompare(b.y));
  if (M.budget.length) {
    const last = M.budget[M.budget.length - 1];
    M.spend = last.exp; M.spendYear = last.y;
    M.otherInc = last.inc - last.dues; // income that is not dues (donations, interest, ...)
    M.breakEven = M.avgPlan ? Math.ceil(Math.max(0, M.spend - M.otherInc) / M.avgPlan) : 0;
    M.topCosts = Object.entries(last.items).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }

  // Growth plan: the moves that add the most members, each with its Mailings group
  const gain = (m2) => ({ m: m2, d: m2 * M.avgPlan });
  const plan = [];
  const L = M.lapsed.length;
  if (L) plan.push({ key: 'lapsed', t: `Win back last year's members`, who: `${L} households paid in ${P} but not ${Y}`, if: `If 1 in 3 come back`, ...gain(Math.round(L / 3)), grp: `Paid ${P}, not ${Y} (win back)`,
    how: 'A short personal note, signed by a neighbor, works better than a second form letter. Mention what the dues paid for last year.' });
  const newOwn = HH.filter(x => x.newOwner && !x.member).length;
  plan.push({ key: 'newowners', t: 'Welcome every new owner', who: `about ${M.turnover} homes change hands a year${newOwn ? `; ${newOwn} new owner${newOwn > 1 ? 's' : ''} on the list ha${newOwn > 1 ? 've' : 's'} not joined` : ''}`, if: 'If half of each year\'s new owners join', ...gain(Math.round(M.turnover / 2) + Math.round(newOwn / 2)),
    grp: `New owners since ${new Date().getFullYear() - 1} (welcome to the neighborhood)`, how: 'Mark the For sale box when a sign goes up, fill in "New owner since" when they move in, then send the welcome letter in their first month.' });
  const lost = Math.round((1 - M.r) * tot);
  if (P) plan.push({ key: 'members', t: 'Keep more members renewing', who: `about ${lost} members did not renew this year`, if: 'If renewals rise 5 points', ...gain(Math.round(0.05 * tot)),
    grp: `All ${Y} members (thank you)`, how: 'Send a thank-you with a one-line "what your dues did this year", and a reminder before the renewal date.' });
  const nv = [...M.opp].sort((a, b) => b.never - a.never).filter(s => s.never > 0).slice(0, 3), nvN = nv.reduce((a, s) => a + s.never, 0);
  if (nvN) plan.push({ key: 'never', t: 'A street letter and event invite where the most homes have never paid', who: `${nvN} never-paid households on ${nv.map(s => `${s.name} (${s.area})`).join(', ')}`, if: 'If 1 in 10 join', ...gain(Math.round(nvN / 10)),
    grp: `Never paid (${P ? P + ' or ' : ''}${Y})`, how: 'Tell them how many of their neighbors on the street already belong, what the dues pay for, and invite them to the next event.' });
  plan.sort((a, b) => b.m - a.m);
  M.plan = plan;
  M.duesUp = { add: 10, d: paidNow.reduce((a, v) => a + Math.max(v, M.useBase + 10), 0) - paidNow.reduce((a, v) => a + Math.max(v, M.useBase), 0) };

  // What to do next
  const acts = [];
  if (P && M.lapsed.length) { const top = M.opp.filter(s => s.lapsed).slice(0, 3); acts.push(`Reach out to the ${M.lapsed.length} households that paid in ${P} but not yet in ${Y}. The most are on ${top.map(s => `${s.name}, ${s.area} (${s.lapsed})`).join('; ')}.`); }
  if (P && S.nw.Total) acts.push(`Welcome the ${S.nw.Total} households that joined for the first time in ${Y}.`);
  const untapped = [...M.opp].filter(s => s.hh >= 8).sort((a, b) => a.mY / a.hh - b.mY / b.hh)[0];
  if (untapped) acts.push(`Send a street letter and event invite to ${untapped.name} (${untapped.area}): only ${untapped.mY} of ${untapped.hh} households are members.`);
  const no = M.special[2].list.filter(x => !x.member).length; if (no) acts.push(`Send a welcome letter to the ${no} new owner${no > 1 ? 's' : ''} who have not joined yet.`);
  acts.push(`At today's pace (${pct(M.r * 100, 100)} renew, about ${M.n} new a year), membership levels off near ${M.steady0} households. Each extra renewal adds about ${money(M.avg)}.`);
  if (M.budget && M.budget.length) acts.push(M.breakEven > tot ? `Dues do not cover spending yet: ${M.spendYear} costs need about ${M.breakEven} paying members; there are ${tot}.` : `Dues cover ${M.spendYear} spending: ${M.breakEven} paying members are enough, and there are ${tot}.`);
  if (fix.length) acts.push(`Fix ${fix.length} item${fix.length > 1 ? 's' : ''} in the spreadsheet so next year's numbers are clean.`);
  M.actions = acts;
  return M;
}

// ---------- on-screen tab ----------
// Same story, same order as the PDF: summary, members, over the years, money, growth, plan, projection, dues, joining, owners, streets, cleanup.
function bars(rows, o = {}) {
  const mx = o.max || Math.max(1, ...rows.map(r => r.v));
  return `<div class="bars">${rows.map(r => `<div class="bar-row${r.hi ? ' hi' : ''}"><span class="bl">${esc(r.l)}</span><span class="bt"><span style="width:${Math.max(r.v ? 1.5 : 0, 100 * r.v / mx)}%"></span></span><span class="bv">${esc(r.t ?? r.v)}</span></div>`).join('')}</div>`;
}
const stack = (segs, total) => `<div class="stk">${segs.filter(s => s.v > 0).map(s => `<span class="${s.k}" style="width:${100 * s.v / (total || 1)}%" title="${esc(s.l)}: ${s.v}">${s.v / (total || 1) >= 0.05 ? s.v : ''}</span>`).join('')}</div>`;
const legend = items => `<div class="lgd">${items.map(([k, l]) => `<span><i class="${k}"></i>${esc(l)}</span>`).join('')}</div>`;
const cap = t => String(t).charAt(0).toUpperCase() + String(t).slice(1);
const plural = (n, w, ws) => `${n} ${n === 1 ? w : (ws || w + 's')}`;
const DL = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function render(el, ctx, st) {
  const M = model(ctx, st.Y, st);
  const { S, Y, P } = M;
  const tot = S.mY.Total, H = S.hh.Total;
  const X = ctx.extra || {}, rec = X.record || [];
  const who = x => esc(x.name);
  const list = (arr, names) => arr.length ? `<ul class="plain">${arr.map(x => `<li><span>${esc(x.addr)}</span>${names ? `<span class="small">${who(x)}</span>` : ''}</li>`).join('')}</ul>` : '<p class="small">None.</p>';
  const chg = (a, b) => (a >= b ? '+' : '-') + money(Math.abs(a - b));
  const sec = (id, kicker, title, inner, cls = '') => `<section class="bd-sec${cls ? ' ' + cls : ''}" id="bd-${id}"><p class="kick">${esc(kicker)}</p><h3>${esc(title)}</h3>${inner}</section>`;
  const fmtP = v => Math.round(v) + '%', fmtN = v => String(Math.round(v)), fmtD = v => money(v);
  const today = { r: Math.round(M.r * 100), n: M.n, wb: 0, t: M.turnover, nj: 0, base: S.common || 80 };
  const sl = (k, label, min, max, step, val, fmt, hint) => `<label class="sl${Math.abs(val - today[k]) > 1e-9 ? ' chg' : ''}"><span class="sl-top"><span>${esc(label)}</span><b data-out="${k}">${fmt(val)}</b></span>
    <input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${val}"><span class="sl-hint">${esc(hint)}</span></label>`;
  const lastP = M.proj[M.proj.length - 1], last0 = M.base0[M.base0.length - 1];
  const h0 = M.hist[0];
  const upBtn = (kind, label, accept) => `<label class="btn">${esc(label)}<input type="file" data-up="${kind}" accept="${accept}" hidden></label>`;
  const status = (ok, txt) => `<p class="ust${ok ? ' ok' : ''}"><i></i>${esc(txt)}</p>`;
  const AR = [['City', 'City'], ['Township', 'Township'], ['Total', 'Overall']];

  // section titles that state the finding (the PDF slides use the same ones)
  const dM = P ? tot - S.mP.Total : 0;
  const tMembers = P ? (dM ? `${tot} members, ${dM > 0 ? 'up' : 'down'} ${Math.abs(dM)} from ${P}` : `${tot} members, the same as ${P}`) : `${tot} members in ${Y}`;
  const tYears = M.hist.length > 1 ? `From ${h0.m} members in ${h0.y} to ${tot} in ${Y}` : `${tot} members in ${Y}`;
  const tBudget = M.budget.length ? (M.breakEven > tot ? `Dues do not cover ${M.spendYear} spending yet` : `Dues cover ${M.spendYear} spending, with ${tot - M.breakEven} members to spare`) : '';
  const tPlay = M.planDiffers ? `With your plan, about ${lastP.m} members by ${lastP.y} (today's pace: ${last0.m})` : `At today's pace, membership levels off near ${M.steady0} households`;
  const nPlanMax = Math.max(1, ...M.plan.map(p => p.m));

  const navItems = [['next', 'Next steps'], ['members', 'Members'], ['years', 'Over the years'], ...(M.budget.length ? [['budget', 'Budget']] : []), ...(M.events.length ? [['events', 'Mailings and events']] : []),
    ['growth', 'Where to grow'], ['plan', 'Growth plan'], ['play', 'Play with the numbers'], ['dues', 'Dues'], ['predict', 'Who joins'], ['owners', 'Owners'], ['streets', 'All streets'], ['fix', 'Cleanup'], ['add', 'Add information']];

  el.innerHTML = `
  <div class="bd-hero">
    <div class="bd-top"><div><p class="kick">${esc((window.PLACE || {}).name || 'HOA')} · ${esc(Y)} membership review</p>
      <h2 class="bd-h">${tot} of ${H} households paid for ${esc(Y)} (${pct(tot, H)})</h2></div>
      ${(window.PLACE || {}).logo ? `<img class="bd-logo" src="${(window.PLACE || {}).logo}\" alt=\"\" width=\"56\" height=\"56\">` : ''}</div>
    <div class="kpis">
      <div><b>${tot}</b><span>members in ${esc(Y)}</span>${P ? `<em>${sgn(dM) || '0'} vs ${esc(P)}</em>` : ''}</div>
      <div><b>${P ? pct(S.both.Total, S.mP.Total) : '-'}</b><span>of ${esc(P || 'last year')}'s members renewed</span>${P ? `<em>${S.both.Total} of ${S.mP.Total}</em>` : ''}</div>
      <div><b>${money(S.dY.Total)}</b><span>dues collected</span>${P ? `<em>${chg(S.dY.Total, S.dP.Total)} vs ${esc(P)}</em>` : ''}</div>
      <div><b>${H - tot}</b><span>households not yet members</span>${P ? `<em>${M.lapsed.length} of them paid in ${esc(P)}</em>` : ''}</div>
    </div>
    <div class="bd-bar">
      <label class="yearpick">Year <select id="bdYear">${ctx.years.map(y => `<option ${y === Y ? 'selected' : ''}>${esc(y)}</option>`).join('')}</select></label>
      ${ctx.pdf ? `<div class="bd-pdf"><span class="bd-pdf-l">Download PDF</span>
        <button type="button" class="primary" data-pdf="board">${DL}<span><b>For the board</b><small>with addresses and owner names</small></span></button>
        <button type="button" data-pdf="public">${DL}<span><b>For the public</b><small>no addresses or names</small></span></button></div>` : ''}</div>
    <p class="bd-src">Worked out from ${esc(st.src)}. ${P ? `Compared with ${esc(P)}.` : 'No earlier year to compare with.'} The PDF tells the same story, in the same order, with your settings from "Play with the numbers".</p>
  </div>
  <nav class="bd-nav" aria-label="Jump to">${navItems.map(([k, l]) => `<button type="button" data-jump="${k}"${k === 'play' ? ' class="gold"' : ''}>${esc(l)}</button>`).join('')}</nav>

  ${sec('next', 'Summary', 'What to do next', `<ol class="acts">${M.actions.map(a => `<li><span>${esc(a)}</span></li>`).join('')}</ol>`)}

  ${sec('members', 'Members', tMembers, `
    ${P ? `<p class="lead">${pct(S.both.Total, S.mP.Total)} of ${esc(P)}'s members renewed and ${plural(S.nw.Total, 'household')} joined for the first time. ${S.lapsed.Total} from ${esc(P)} have not renewed yet.</p>` : ''}
    <div class="cols2"><div class="tw"><table class="t"><thead><tr><th></th><th class="n">City</th><th class="n">Township</th><th class="n">Total</th></tr></thead><tbody>
      <tr><td>Households on the list</td><td class="n">${S.hh.City}</td><td class="n">${S.hh.Township}</td><td class="n">${H}</td></tr>
      ${P ? `<tr><td>${esc(P)} members</td><td class="n">${S.mP.City}</td><td class="n">${S.mP.Township}</td><td class="n">${S.mP.Total}</td></tr>
      <tr><td>Did not renew</td><td class="n">-${S.lapsed.City}</td><td class="n">-${S.lapsed.Township}</td><td class="n">-${S.lapsed.Total}</td></tr>
      <tr><td>New in ${esc(Y)}</td><td class="n">+${S.nw.City}</td><td class="n">+${S.nw.Township}</td><td class="n">+${S.nw.Total}</td></tr>` : ''}
      <tr class="tot"><td>${esc(Y)} members</td><td class="n">${S.mY.City}</td><td class="n">${S.mY.Township}</td><td class="n">${tot}</td></tr>
      <tr><td>Share of households</td><td class="n">${pct(S.mY.City, S.hh.City)}</td><td class="n">${pct(S.mY.Township, S.hh.Township)}</td><td class="n">${pct(tot, H)}</td></tr></tbody></table></div>
      <div><h4>Share of households that are members</h4>${bars(AR.map(([a, l]) => ({ l, v: S.mY[a] / (S.hh[a] || 1), t: `${pct(S.mY[a], S.hh[a])} (${S.mY[a]} of ${S.hh[a]})`, hi: a === 'Total' })), { max: 1 })}
      ${P ? `<h4 class="mt">Renewal rate</h4>${bars(AR.map(([a, l]) => ({ l, v: S.both[a] / (S.mP[a] || 1), t: `${pct(S.both[a], S.mP[a])} (${S.both[a]} of ${S.mP[a]})`, hi: a === 'Total' })), { max: 1 })}` : ''}</div></div>
    ${P ? `<h4 class="mt">How ${esc(P)} became ${esc(Y)}, by household</h4>${legend([['k-mem', 'Paid both years'], ['k-new', `New in ${Y}`], ['k-lap', `Paid ${P}, not ${Y}`], ['k-never', 'Neither year']])}
      ${AR.map(([a, l]) => `<div class="stk-row"><span>${l} <span class="small">(${S.hh[a]})</span></span>${stack([{ k: 'k-mem', l: 'Paid both years', v: S.both[a] }, { k: 'k-new', l: `New in ${Y}`, v: S.nw[a] }, { k: 'k-lap', l: `Paid ${P}, not ${Y}`, v: S.lapsed[a] }, { k: 'k-never', l: 'Neither year', v: S.none[a] }], S.hh[a])}</div>`).join('')}` : ''}`)}

  ${sec('years', 'Over the years', tYears, `
    <div class="cols2"><div><h4>Members each year</h4><div class="cols">${M.hist.map(h => { const mx = Math.max(1, ...M.hist.map(q => q.m)); return `<div class="col${h.y === Y ? ' now' : ''}"><b>${h.m}</b><span class="cb" style="height:${Math.max(4, Math.round(140 * h.m / mx))}px"></span></div>`; }).join('')}</div>
      <div class="cyrs">${M.hist.map(h => `<span${h.y === Y ? ' class="now"' : ''}>${esc(h.y)}</span>`).join('')}</div></div>
    <div class="tw"><table class="t"><thead><tr><th>Year</th><th class="n">Members</th><th class="n">Renewed</th><th class="n">New</th><th class="n">Dues</th></tr></thead><tbody>
    ${M.hist.map(h => `<tr><td>${esc(h.y)}</td><td class="n">${h.m}</td><td class="n">${h.renewed == null ? '-' : `${h.renewed} (${pct(h.renewed, h.prev)})`}</td><td class="n">${h.nw == null ? '-' : h.nw}</td><td class="n">${money(h.d)}</td></tr>${M.events.length && (M.evByYear[h.y] || []).length ? `<tr class="ev"><td></td><td colspan="4" class="small">Mailings and events: ${(M.evByYear[h.y] || []).map(e => esc(e.What || e.Type)).join(' · ')}</td></tr>` : ''}`).join('')}</tbody></table>
    ${M.hist.length < 3 ? `<p class="small">Only ${plural(M.hist.length, 'year')} of dues so far. Add older years' lists under "Add more information" and the trend and projections get much better.</p>` : ''}</div></div>`)}

  ${M.budget.length ? sec('budget', 'Money', tBudget, `
    <p class="lead">${esc(M.spendYear)} spending was ${money(M.spend)}${M.otherInc ? `, with ${money(M.otherInc)} of other income` : ''}. At ${money(M.avgPlan)} average dues that takes <b>${M.breakEven} paying members</b>; there are ${tot}.</p>
    <div class="cols2 money"><div class="tw"><table class="t"><thead><tr><th>Year</th><th class="n">Income</th><th class="n">of which dues</th><th class="n">Spending</th><th class="n">Left over</th></tr></thead><tbody>
    ${M.budget.map(b => `<tr><td>${esc(b.y)}</td><td class="n">${money(b.inc)}</td><td class="n">${money(b.dues)}</td><td class="n">${money(b.exp)}</td><td class="n">${money(b.inc - b.exp)}</td></tr>`).join('')}</tbody></table></div>
    <div>${M.topCosts.length ? `<h4>Biggest costs in ${esc(M.spendYear)}</h4>${bars(M.topCosts.map(([l, v]) => ({ l, v, t: money(v) })))}` : ''}</div></div>`) : ''}

  ${M.events.length ? sec('events', 'Mailings and events', `${plural(M.events.length, 'letter or event', 'letters and events')} on record`, `
    <div class="tw"><table class="t"><thead><tr><th>Date</th><th>What</th><th>Type</th><th>Sent to</th><th class="n">How many</th><th class="n">Cost</th></tr></thead><tbody>
    ${M.events.map(e => `<tr><td>${esc(e.Date)}</td><td>${esc(e.What)}</td><td>${esc(e.Type)}</td><td>${esc(e['Sent to'])}</td><td class="n">${esc(e['How many'])}</td><td class="n">${e.Cost ? money(+String(e.Cost).replace(/[$,]/g, '') || 0) : ''}</td></tr>`).join('')}</tbody></table></div>
    <p class="small">The dues lists only say who paid in each year, not when, so this shows what happened each year rather than proving which mailing worked. Writing the date paid in Notes would make that possible.</p>`) : ''}

  ${sec('growth', 'Where growth can come from', `${plural(M.lapsed.length, 'lapsed member')} and ${plural(M.never.length, 'household')} that ${M.never.length === 1 ? 'has' : 'have'} never paid`, `
    <p class="lead">${M.lapsed.length} households paid in ${esc(P || '-')} but not yet in ${esc(Y)}; ${M.never.length} have not paid in either year. Lapsed members are the easiest to win back.</p>
    <h4>Streets with the most room to grow</h4>${legend([['k-mem', 'Members'], ['k-lap', 'Lapsed'], ['k-never', 'Never paid']])}
      <div class="tw"><table class="t"><thead><tr><th>Street</th><th>Area</th><th class="n">Members</th><th class="n">Lapsed</th><th class="n">Never paid</th><th class="wbar"></th></tr></thead><tbody>
      ${M.opp.slice(0, 10).map(s => `<tr><td class="st">${esc(s.name)}</td><td>${esc(s.area)}</td><td class="n">${s.mY} of ${s.hh}</td><td class="n">${s.lapsed}</td><td class="n">${s.never}</td><td class="wbar">${stack([{ k: 'k-mem', l: 'Members', v: s.mY }, { k: 'k-lap', l: 'Lapsed', v: s.lapsed }, { k: 'k-never', l: 'Never paid', v: s.never }].map(q => ({ ...q, v: q.v })), s.hh).replace('class="stk"', 'class="stk mini"')}</td></tr>`).join('')}</tbody></table></div>
      <div class="lapsed"><h4 class="mt">Lapsed in ${esc(Y)} (${M.lapsed.length})</h4>${list(M.lapsed, true)}</div>`)}

  ${sec('plan', 'Growth plan', M.plan.length ? `${M.plan[0].t}: the biggest single move` : 'The moves likely to add the most members', `
    <p class="lead">The moves likely to add the most members, biggest first. Each "if" is an example to aim for, not a promise. The Mailings tab already has the group for each.</p>
    <div class="plan">${M.plan.map((p, i) => `<div class="pl"><span class="pn">${i + 1}</span><div><b class="pl-t">${esc(p.t)}</b><p>${esc(cap(p.who))}. ${esc(p.how)}</p>
      ${ctx.openMail && p.key ? `<button class="link" data-mail="${esc(p.key)}">Open "${esc(p.grp)}" in Mailings</button>` : `<span class="small">Mailings group: ${esc(p.grp)}</span>`}</div>
      <div class="pl-gain"><b>+${p.m}</b><span class="pl-u">members</span><span class="pl-d">+${money(p.d)} a year</span><span class="pl-bar"><i style="width:${100 * p.m / nPlanMax}%"></i></span><span>${esc(p.if)}</span></div></div>`).join('')}
      <div class="pl"><span class="pn">$</span><div><b class="pl-t">Raise the usual dues</b><p>Raising the usual payment by ${money(M.duesUp.add)} adds about ${money(M.duesUp.d)} a year if every member stays. Some may not, so try it under "Play with the numbers" first.</p></div>
      <div class="pl-gain"><b>+${money(M.duesUp.d)}</b><span class="pl-u">a year</span><span>if every member stays</span></div></div></div>`)}

  ${sec('play', 'Play with the numbers', tPlay, `
    <p class="lead">Move a slider to try out a plan. The chart, the numbers and the PDF all follow your settings. Grey is today's pace; gold is your plan.</p>
    <div class="play">
      <div class="res">
        <div><b>${lastP.m}</b><span>members in ${lastP.y} with your plan</span><em>${sgn(lastP.m - last0.m) || '0'} vs today's pace</em></div>
        <div><b>${money(lastP.d)}</b><span>dues in ${lastP.y}</span><em>${chg(lastP.d, last0.d)} vs today's pace</em></div>
        <div><b>${M.steady}</b><span>where membership levels off</span><em>${pct(M.steady, H)} of all ${H} homes</em></div>
      </div>
      <div class="knobs"><fieldset><legend>Keep the members you have</legend>
        ${sl('r', KNOBS.r, 50, 98, 1, Math.round(M.useR * 100), fmtP, `Today: ${today.r}%`)}
        ${sl('wb', KNOBS.wb, 0, 80, 5, Math.round(M.useWb * 100), fmtP, "Share of each year's non-renewers who come back the next year")}</fieldset>
      <fieldset><legend>Bring in new members</legend>
        ${sl('n', KNOBS.n, 0, 80, 1, M.useN, fmtN, `Today: about ${today.n} a year`)}
        ${sl('t', KNOBS.t, 0, 60, 1, M.useT, fmtN, 'Starts at about 1 in 20 homes; change it to what you see')}
        ${sl('nj', KNOBS.nj, 0, 100, 5, Math.round(M.useNj * 100), fmtP, 'Of the homes sold each year')}</fieldset>
      <fieldset><legend>Dues</legend>
        ${sl('base', KNOBS.base, 40, 200, 5, M.useBase, fmtD, `Today: ${money(today.base)}. Members who pay more keep paying it.`)}</fieldset>
      <button type="button" id="bdReset"${M.planDiffers || M.useT !== M.turnover ? '' : ' disabled'}>Back to today's pace</button>
    </div><div class="pchart">
      <h4>Members each year (a full bar is all ${H} homes)</h4>${legend([['k-pace', "Today's pace"], ['k-plan', 'Your plan']])}
      <div class="proj">${[{ y: Y, m: tot, d: S.dY.Total, now: 1 }, ...M.proj.map((p, i) => ({ ...p, b: M.base0[i] }))].map(p => `<div class="pr"><span class="py">${esc(p.y)}${p.now ? ' <span class="small">now</span>' : ''}</span>
        <div class="pb">${p.now ? `<span class="k-mem" style="width:${100 * p.m / H}%"></span>` : `<span class="k-pace" style="width:${100 * p.b.m / H}%"></span><span class="k-plan" style="width:${100 * p.m / H}%"></span>`}</div>
        <span class="pv"><b>${p.m}</b> · ${money(p.d)}${p.now ? '' : `<span>today's pace ${p.b.m}</span>`}</span></div>`).join('')}</div>
      ${M.budget.length ? `<p class="small"><b>Budget check:</b> ${esc(M.spendYear)} spending was ${money(M.spend)}${M.otherInc ? ` with ${money(M.otherInc)} of other income` : ''}. At ${money(M.avgPlan)} average dues that takes ${M.breakEven} paying members; your plan reaches ${M.proj[0].m} next year (${M.proj[0].m >= M.breakEven ? 'covered, ' + money(M.proj[0].d + M.otherInc - M.spend) + ' left over' : money(M.spend - M.otherInc - M.proj[0].d) + ' short'}).</p>` : '<p class="small">Add the HOA record under "Add more information" to see whether dues cover spending.</p>'}
      <p class="small">Projections start from the change between ${esc(P || 'last year')} and ${esc(Y)} and assume people keep paying what they paid. Treat them as a guide, not a forecast.</p>
    </div></div>`, 'bd-play')}

  ${sec('dues', 'Dues', `${M.extraN} members paid more than ${money(M.base)}, adding ${money(M.extra)}`, `
    <p class="lead">${money(M.base)} is the usual payment. ${M.extraN} members (${pct(M.extraN, tot)}) paid more, which is ${pct(M.extra, S.dY.Total)} of all dues.</p>
    <div class="cols2"><div><h4>What members paid in ${esc(Y)}</h4>${bars(M.amounts.map(a => ({ l: money(a.v), v: a.c, t: plural(a.c, 'member'), hi: a.v > M.base })))}
      ${legend([['k-mem', 'The usual payment or less'], ['k-plan', 'Paid more']])}</div>
    <div><h4>If the usual payment were higher</h4><div class="tw"><table class="t"><thead><tr><th>Usual payment</th><th class="n">Dues, same members</th><th class="n">Change</th></tr></thead><tbody>
      ${M.scen.map(s => `<tr><td>${money(s.min)}</td><td class="n">${money(s.total)}</td><td class="n">${s.total === S.dY.Total ? '-' : '+' + money(s.total - S.dY.Total)}</td></tr>`).join('')}</tbody></table></div>
      <p class="small">Assumes everyone renews at the new amount, which may not hold.</p></div></div>`)}

  ${sec('predict', 'What predicts joining', M.predictHead, `
    <p class="lead">Each chart shows the share of households that are members. Each one is checked for whether its difference is bigger than chance.</p>
    <div class="grid3">${M.factors.map(f => { const tag = f.gap == null ? ['', 'Too few to compare'] : f.real ? ['ok', 'Real difference'] : f.gap >= 8 ? ['', 'Maybe: too few homes to be sure'] : ['', 'No real difference']; const best = Math.max(...f.rows.map(r => r.hh ? r.m / r.hh : 0));
      return `<div class="tile"><h4>${esc(f.title)}</h4><p class="vtag ${tag[0]}">${esc(tag[1])}</p>${bars(f.rows.map(r => ({ l: r.label, v: r.hh ? r.m / r.hh : 0, t: pct(r.m, r.hh), hi: f.real && r.hh && r.m / r.hh === best })), { max: 1 })}<p class="small">${esc(f.finding)}</p></div>`; }).join('')}</div>`)}

  ${sec('owners', 'Owners', 'Owners who need a different approach', `
    <p class="lead">These owners may not get or answer the usual letter. A personal note or a call works better.</p>
    <div class="grid3">${M.special.map(s => `<div class="tile"><h4>${esc(s.title)} (${s.list.length})</h4>${list(s.list, true)}<p class="small">${s.list.filter(x => x.member).length} of them are members.</p></div>`).join('')}</div>`)}

  <details class="bd-sec bd-more" id="bd-streets"><summary><div><p class="kick">By street</p><h3>All ${S.streets.length} streets, City and Township shown separately</h3></div><span class="sum-btn"><span class="c">Show the table</span><span class="o">Hide the table</span></span></summary>
    <div class="tw"><table class="t"><thead><tr><th>Street</th><th>Area</th><th class="n">Households</th><th class="n">${esc(Y)} members</th><th class="n">Joined</th>${P ? `<th class="n">${esc(P)} members</th><th class="n">Change</th>` : ''}</tr></thead><tbody>
    ${S.streets.map(s => `<tr><td class="st">${esc(s.name)}</td><td>${esc(s.area)}</td><td class="n">${s.hh}</td><td class="n">${s.mY}</td><td class="n">${pct(s.mY, s.hh)}</td>${P ? `<td class="n">${s.mP}</td><td class="n">${sgn(s.mY - s.mP) || '0'}</td>` : ''}</tr>`).join('')}</tbody></table></div>
  </details>

  ${sec('fix', 'Spreadsheet cleanup', M.fix.length ? `${plural(M.fix.length, 'thing')} to fix in the spreadsheet` : 'Nothing to fix in the spreadsheet', M.fix.length ? `
    <p class="lead">Fixing these keeps next year's numbers clean.</p>
    <div class="tw"><table class="t"><thead><tr><th>Address</th><th>What to fix</th></tr></thead><tbody>${M.fix.map(f => `<tr><td class="nw">${esc(f.a)}</td><td>${esc(f.t)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="lead">Every row looks right.</p>')}

  ${sec('add', 'Add more information', 'Add more information to sharpen these numbers', `
    <p class="lead">Upload what you have, when you have it. Everything is saved with your list and goes into the Excel file you download, so it all stays in one place.</p>
    <div class="gnote"><b>G</b><p><b>Keeping it in Google Sheets?</b> This page can't open a Google link, so download the file first, then upload that file here.<br>
      Google Sheets: <b>File &gt; Download &gt; Microsoft Excel (.xlsx)</b>. The author's letter is uploaded in the Mailings tab.</p></div>
    <div class="upl">
      <div class="up"><div class="up-h"><span class="upn">1</span><h4>Older years' dues lists</h4></div>
        <p><b>What it's for:</b> more years make the "Over the years" trend and the projections much more reliable.</p>
        <p><b>What to upload:</b> an old mailing list or dues spreadsheet with one column per year. Years are added to the list; amounts you already have are never changed.</p>
        <p><span class="ftag">.xlsx</span><span class="ftag">.xls</span><span class="ftag">.csv</span></p>
        ${status(M.hist.length > 0, `Years in the list now: ${ctx.years.filter(y => M.hist.some(h => h.y === y)).sort().join(', ') || 'none'}`)}
        <div class="up-acts">${upBtn('older', 'Upload dues lists', '.xlsx,.xls,.xlsm,.csv')}</div></div>
      <div class="up"><div class="up-h"><span class="upn">2</span><h4>HOA record: money and activities</h4></div>
        <p><b>What it's for:</b> the budget check (do dues cover spending?) and the letters and events next to each year's members.</p>
        <p><b>What to upload:</b> one sheet, one row for each thing: dues collected, a donation, the flower bill, a letter, the picnic. Columns: Date, Item, Type, Amount, Sent to, How many, Notes. The picnic is one row: it is an event and a cost.</p>
        <p><span class="ftag">.xlsx</span><span class="ftag">.xls</span><span class="ftag">.csv</span></p>
        ${status(rec.length > 0, rec.length ? `Added: ${plural(rec.length, 'row')}, ${M.budget.length ? `money for ${M.budget.map(b => b.y).join(', ')}` : 'no money rows'}, ${plural(M.events.length, 'letter or event', 'letters or events')}` : 'Not added yet')}
        <div class="up-acts">${upBtn('record', rec.length ? 'Upload a new record' : 'Upload HOA record', '.xlsx,.xls,.xlsm,.csv')} <button class="link" data-tpl="record">Get a blank template</button>${rec.length ? ` <button class="link" data-clear="record">Remove</button>` : ''}</div></div>
    </div>`)}`;
  const keepScroll = f => { const y = el.scrollTop; f(); el.scrollTop = y; };
  el.querySelectorAll('[data-pdf]').forEach(b => b.onclick = () => ctx.pdf(b.dataset.pdf));
  el.querySelector('#bdYear').onchange = e => { st.Y = e.target.value; ['r', 'n', 'wb', 't', 'nj', 'base'].forEach(k => st[k] = undefined); render(el, ctx, st); };
  const scale = { r: 100, wb: 100, nj: 100 };
  el.querySelectorAll('[data-k]').forEach(i => {
    const k = i.dataset.k, out = el.querySelector(`[data-out="${k}"]`), f = k === 'base' ? fmtD : scale[k] ? fmtP : fmtN;
    i.oninput = () => { out.textContent = f(+i.value); };
    i.onchange = () => { st[k] = +i.value / (scale[k] || 1); keepScroll(() => render(el, ctx, st)); };
  });
  el.querySelector('#bdReset').onclick = () => { ['r', 'n', 'wb', 't', 'nj', 'base'].forEach(k => st[k] = undefined); keepScroll(() => render(el, ctx, st)); };
  el.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => { const t = el.querySelector('#bd-' + b.dataset.jump); if (t) { if (t.tagName === 'DETAILS') t.open = true; t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
  el.querySelectorAll('[data-mail]').forEach(b => b.onclick = () => ctx.openMail(b.dataset.mail || undefined));
  el.querySelectorAll('[data-up]').forEach(i => i.onchange = () => { const f = i.files[0]; i.value = ''; if (f && ctx.upload) ctx.upload(i.dataset.up, f); });
  el.querySelectorAll('[data-tpl]').forEach(b => b.onclick = () => ctx.template && ctx.template(b.dataset.tpl));
  el.querySelectorAll('[data-clear]').forEach(b => b.onclick = () => ctx.clearExtra && ctx.clearExtra(b.dataset.clear));
  return M;
}

// ---------- PDF presentation (landscape, no names) ----------
// Every slide: gold top bar, gold kicker, a title that states the finding, an optional grey line under it, content, footer.
const C = { ink: '#1f2933', text: '#3d4852', mute: '#6b7280', line: '#e5e7eb', soft: '#f7f5f0', amber: '#e0a000', red: '#cf5540', bar: '#eceef0', pace: '#b3bac2', green: '#1fa65a', gold: '#ffbd59', goldInk: '#9a6410', black: '#000000' };
const PW = 792, PH = 612, PM = 48, PCW = PW - 2 * PM, BOT = PH - 44;
function deck(doc, M, maps, opt = {}) {
  const pub = !!opt.pub, nm = h => h.name && h.name !== 'Owner' ? `, ${h.name}` : '';
  // one line that shrinks to fit its width instead of wrapping onto the next entry
  const fitT = (t, x, yy, w, s = 8.5, c) => { doc.setFont('helvetica', 'normal'); let f = s; doc.setFontSize(f); while (f > 6.5 && doc.getTextWidth(String(t)) > w) { f -= 0.25; doc.setFontSize(f); } let str = String(t); while (str.length > 4 && doc.getTextWidth(str) > w) str = str.slice(0, -2); if (str !== String(t)) str = str.slice(0, -1) + '…'; T(str, x, yy, { s: f, c }); };
  const { S, Y, P } = M, tot = S.mY.Total, H = S.hh.Total;
  let y = 0, n = 0;
  const T = (t, x, yy, o = {}) => { doc.setFont('helvetica', o.b ? 'bold' : 'normal'); doc.setFontSize(o.s || 11); doc.setTextColor(o.c || C.ink); doc.text(String(t), x, yy, { align: o.a || 'left', maxWidth: o.w }); };
  const wrap = (t, w, s, b) => { doc.setFont('helvetica', b ? 'bold' : 'normal'); doc.setFontSize(s); return doc.splitTextToSize(String(t), w); };
  const slide = (kicker, title, sub) => {
    if (n++) doc.addPage('letter', 'landscape');
    doc.setFillColor(C.gold); doc.rect(0, 0, PW, 6, 'F');
    if (maps.logo) doc.addImage(maps.logo, 'PNG', PW - PM - 30, 22, 30, 30);
    T(kicker.toUpperCase(), PM, 38, { s: 9, b: 1, c: C.goldInk });
    const tl = wrap(title, PCW - 50, 22, 1); doc.setTextColor(C.ink); doc.text(tl, PM, 64); y = 64 + (tl.length - 1) * 26;
    if (sub) { const sl = wrap(sub, PCW - 50, 11.5); doc.setTextColor(C.mute); doc.text(sl, PM, y + 21); y += 21 + (sl.length - 1) * 15; }
    y += 30;
  };
  const H4 = (t, x, yy, w) => T(String(t).toUpperCase(), x, yy, { s: 8.5, b: 1, c: C.mute, w });
  const brows = (x, yy, w, rows, o = {}) => {
    const mx = o.max || Math.max(1, ...rows.map(r => r.v)), lw = o.lw ?? w * 0.42, vw = o.vw ?? 90, bw = w - lw - vw - 10, bh = o.bh || 12, gap = o.gap || 22, fs = o.fs || 9.5;
    rows.forEach((r, i) => { const ry = yy + i * gap, cy = ry + bh / 2 + 3.3, ll = wrap(r.l, lw - 8, fs);
      doc.setTextColor(C.ink); doc.text(ll, x, cy - (ll.length - 1) * fs * 0.55);
      doc.setFillColor(C.bar); doc.roundedRect(x + lw, ry, bw, bh, bh / 2.5, bh / 2.5, 'F');
      if (r.v) { doc.setFillColor(r.c || (r.hi ? C.gold : C.ink)); doc.roundedRect(x + lw, ry, Math.max(bh * 0.8, bw * r.v / mx), bh, bh / 2.5, bh / 2.5, 'F'); }
      T(r.t ?? r.v, x + w, cy, { s: fs, b: 1, a: 'right' }); });
    return yy + rows.length * gap;
  };
  const table = (head, body, o = {}) => {
    doc.autoTable({ startY: o.y ?? y, margin: { left: o.x ?? PM, right: PW - ((o.x ?? PM) + (o.w ?? PCW)) }, tableWidth: o.w ?? PCW, theme: 'plain', head: [head], body,
      styles: { font: 'helvetica', fontSize: o.fs || 9.5, textColor: C.ink, cellPadding: { top: o.pad ?? 4, bottom: o.pad ?? 4, left: 6, right: 6 }, lineColor: C.line, lineWidth: { bottom: 0.6 }, overflow: 'linebreak' },
      headStyles: { fontSize: 7.5, textColor: C.mute, fontStyle: 'bold', lineWidth: { bottom: 1 }, lineColor: C.ink },
      columnStyles: Object.fromEntries(head.map((_, i) => [i, { halign: (o.left || [0]).includes(i) ? 'left' : 'right' }])),
      didParseCell: d => { if (d.section === 'body' && (o.bold || []).includes(d.row.index)) d.cell.styles.fontStyle = 'bold'; },
      pageBreak: 'avoid', rowPageBreak: 'avoid' });
    return doc.lastAutoTable.finalY;
  };
  // a grey box with a gold edge at the bottom of the slide; returns its top so content can stop above it
  const note = (txt, x = PM, w = PCW) => { const l = wrap(txt, w - 36, 10.5), h = l.length * 14 + 16, top = BOT - h;
    doc.setFillColor(C.soft); doc.rect(x, top, w, h, 'F'); doc.setFillColor(C.gold); doc.rect(x, top, 4, h, 'F'); doc.setTextColor(C.ink); doc.text(l, x + 18, top + 19); return top; };
  const leg = (items, x, yy) => { items.forEach(([c, l]) => { doc.setFillColor(c); doc.roundedRect(x, yy - 8, 10, 10, 2, 2, 'F'); T(l, x + 15, yy, { s: 9, c: C.mute }); x += 30 + doc.getTextWidth(l); }); };
  const stackBar = (x, yy, w, h, segs, total) => { let cx = x; doc.setFillColor(C.bar); doc.rect(x, yy, w, h, 'F');
    segs.forEach(s => { if (!s.v) return; const sw = w * s.v / (total || 1); doc.setFillColor(s.c); doc.rect(cx, yy, sw, h, 'F'); if (sw > 20) T(s.v, cx + sw / 2, yy + h / 2 + 3.5, { s: 9.5, b: 1, a: 'center', c: s.tc || '#ffffff' }); cx += sw; }); };
  const colChart = (x, yy, w, h, items) => { const mx = Math.max(1, ...items.map(i => i.v)), g = 14, bw = Math.min(64, (w - g * (items.length - 1)) / items.length), base = yy + h - 16;
    items.forEach((it, i) => { const cx = x + i * (bw + g), bh = Math.max(3, (h - 34) * it.v / mx); doc.setFillColor(it.hi ? C.gold : C.ink); doc.rect(cx, base - bh, bw, bh, 'F');
      T(it.t ?? it.v, cx + bw / 2, base - bh - 5, { s: 10, b: 1, a: 'center' }); T(it.l, cx + bw / 2, base + 12, { s: 9, c: C.mute, a: 'center' }); });
    doc.setDrawColor(C.line); doc.setLineWidth(0.8); doc.line(x, base, x + items.length * (bw + g) - g, base); return yy + h; };
  const tile = (x, yy, w, h) => { doc.setFillColor(C.soft); doc.roundedRect(x, yy, w, h, 8, 8, 'F'); };
  const half = (PCW - 32) / 2, rx = PM + half + 32;
  const AR = [['City', 'City'], ['Township', 'Township'], ['Overall', 'Total']];
  const dM = P ? tot - S.mP.Total : 0;
  const lastP = M.proj[M.proj.length - 1], last0 = M.base0[M.base0.length - 1];

  // 1 Title
  n++; doc.setFillColor(C.black); doc.rect(0, 0, PW, PH, 'F'); doc.setFillColor(C.gold); doc.rect(0, 0, PW, 8, 'F');
  if (maps.logo) doc.addImage(maps.logo, 'PNG', PW - PM - 140, 56, 140, 140);
  T(((window.PLACE || {}).name || 'HOA').toUpperCase(), PM, 104, { s: 11, b: 1, c: C.gold });
  T(`${Y} Membership Review`, PM, 156, { s: 44, b: 1, c: '#ffffff' });
  T((window.PLACE || {}).sub || '', PM, 188, { s: 15, c: '#e5e7eb' });
  T(`${tot} of ${H} households paid for ${Y} (${pct(tot, H)}). Prepared ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}.`, PM, 210, { s: 12, c: '#9aa5b1' });
  { const ks = [{ v: tot, l: `members in ${Y}`, d: P ? `${sgn(dM) || '0'} vs ${P}` : '' }, { v: P ? pct(S.both.Total, S.mP.Total) : '-', l: `of ${P || 'last year'}'s members renewed`, d: P ? `${S.both.Total} of ${S.mP.Total}` : '' },
      { v: money(S.dY.Total), l: 'dues collected', d: P ? `${S.dY.Total >= S.dP.Total ? '+' : '-'}${money(Math.abs(S.dY.Total - S.dP.Total))} vs ${P}` : '' }, { v: H - tot, l: 'households not yet members', d: P ? `${M.lapsed.length} of them paid in ${P}` : '' }];
    const g = 14, w = (PCW - g * 3) / 4;
    ks.forEach((k, i) => { const x = PM + i * (w + g); doc.setFillColor('#1a1a1a'); doc.roundedRect(x, 262, w, 112, 10, 10, 'F'); doc.setFillColor(C.gold); doc.rect(x + 16, 262, 28, 3, 'F');
      T(k.v, x + 16, 310, { s: 34, b: 1, c: '#ffffff' }); T(k.l, x + 16, 334, { s: 10.5, c: '#cbd5dc', w: w - 28 }); if (k.d) T(k.d, x + 16, 358, { s: 10, b: 1, c: C.gold }); }); }
  { const parts = ['What to do next', 'Members', 'Where growth can come from', 'Growth plan', 'Where membership is heading', 'Dues', 'What predicts joining', pub ? 'Streets' : 'Streets, follow-up and owners'];
    T('INSIDE', PM, 430, { s: 9, b: 1, c: C.gold }); const cw = PCW / 4;
    parts.forEach((p, i) => { const x = PM + (i % 4) * cw, yy = 456 + Math.floor(i / 4) * 26; T(String(i + 1).padStart(2, '0'), x, yy, { s: 10, b: 1, c: C.gold }); T(p, x + 22, yy, { s: 10.5, c: '#e5e7eb', w: cw - 30 }); }); }
  doc.setDrawColor('#333333'); doc.setLineWidth(0.6); doc.line(PM, 530, PW - PM, 530);
  T(pub ? 'Public version: no addresses or owner names. Each street is shaded by its share of members (streets under 5 homes by their area). Numbers from the HOA dues list.' : 'For the board: has addresses and owner names. Do not share outside the board. Numbers from the HOA dues list.', PM, 552, { s: 9.5, c: pub ? '#9aa5b1' : C.gold });

  // 2 Map
  slide((window.PLACE || {}).sub || (window.PLACE || {}).name || 'The neighborhood', `${tot} of ${H} households are members in ${Y}`);
  { const mh = BOT - y, mw = Math.min(PCW * 0.64, mh * maps.member.w / maps.member.h), ih = mw * maps.member.h / maps.member.w;
    doc.addImage(maps.member.url, 'JPEG', PM, y, mw, ih);
    const lx = PM + mw + 28, lw2 = PCW - mw - 28; let ly = y + 4;
    H4('On the map', lx, ly + 6); ly += 22;
    if (pub) { T('Each street is shaded by its share of members:', lx, ly + 4, { s: 10.5, c: C.text, w: lw2 }); ly += 20; SHADES.forEach(([c, l]) => { doc.setFillColor(c); doc.roundedRect(lx, ly, 14, 14, 3, 3, 'F'); T(l, lx + 22, ly + 11, { s: 11.5 }); ly += 24; }); }
    else [[C.green, `Paid for ${Y}`, tot], [C.red, `Not paid for ${Y}`, H - tot]].forEach(([c, l, v]) => { doc.setFillColor(c); doc.roundedRect(lx, ly, 14, 14, 3, 3, 'F'); T(l, lx + 22, ly + 11, { s: 11.5 }); T(v, lx + lw2, ly + 11, { s: 13, b: 1, a: 'right' }); ly += 26; });
    doc.setDrawColor(C.ink); doc.setLineWidth(1.5); doc.setLineDashPattern([5, 3], 0); doc.line(lx, ly + 7, lx + 14, ly + 7); doc.setLineDashPattern([], 0); T('City / Township line', lx + 22, ly + 11, { s: 11.5 }); ly += 44;
    H4('Share of households that are members', lx, ly, lw2); ly += 16;
    ly = brows(lx, ly, lw2, AR.map(([l, a]) => ({ l, v: S.mY[a] / (S.hh[a] || 1), t: `${pct(S.mY[a], S.hh[a])}`, hi: a === 'Total' })), { max: 1, lw: 62, vw: 34, gap: 24 });
    if (P) { ly += 20; H4(`Since ${P}`, lx, ly, lw2); ly += 18;
      [[`Renewed from ${P}`, S.both.Total], [`New in ${Y}`, S.nw.Total], [`Paid ${P}, not yet ${Y}`, M.lapsed.length]].forEach(([l, v]) => { T(l, lx, ly, { s: 10.5, c: C.text }); T(v, lx + lw2, ly, { s: 11, b: 1, a: 'right' }); doc.setDrawColor(C.line); doc.setLineWidth(0.6); doc.line(lx, ly + 6, lx + lw2, ly + 6); ly += 20; }); }
    T((window.PLACE || {}).credits || '', lx, y + ih - 14, { s: 8, c: C.mute, w: lw2 }); }

  // 3 Actions: the text size shrinks until every step fits
  slide('Summary', 'What to do next');
  { const avail = BOT - y, tw = PCW - 64; let fs = 16, L, sum;
    for (; fs >= 11; fs -= 0.5) { L = M.actions.map(a => wrap(a, tw, fs)); sum = L.reduce((s, l) => s + Math.max(30, l.length * fs * 1.3), 0); if (sum + (M.actions.length - 1) * 14 <= avail) break; }
    const g = Math.min(44, Math.max(10, (avail - sum) / Math.max(1, M.actions.length - 1)));
    L.forEach((l, i) => { const h = Math.max(30, l.length * fs * 1.3);
      doc.setFillColor(C.gold); doc.circle(PM + 15, y + 15, 15, 'F'); T(i + 1, PM + 15, y + 20, { s: 13, b: 1, c: '#111111', a: 'center' });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(fs); doc.setTextColor(C.ink); doc.text(l, PM + 48, y + 15 + fs * 0.35 - (l.length > 1 ? fs * 0.6 : 0));
      y += h + g; if (i < L.length - 1) { doc.setDrawColor(C.line); doc.setLineWidth(0.6); doc.line(PM + 48, y - g / 2, PW - PM, y - g / 2); } }); }

  // 4 Members: the table, the shares, and how last year became this year
  slide('Members', P ? (dM ? `${tot} members, ${dM > 0 ? 'up' : 'down'} ${Math.abs(dM)} from ${P}` : `${tot} members, the same as ${P}`) : `${tot} members in ${Y}`,
    P ? `${pct(S.both.Total, S.mP.Total)} of ${P}'s members renewed and ${S.nw.Total} households joined for the first time. ${S.lapsed.Total} from ${P} have not renewed yet.` : '');
  { const top = y, rowsT = [['Households on the list', S.hh.City, S.hh.Township, H]];
    if (P) rowsT.push([`${P} members`, S.mP.City, S.mP.Township, S.mP.Total], ['Did not renew', '-' + S.lapsed.City, '-' + S.lapsed.Township, '-' + S.lapsed.Total], [`New in ${Y}`, '+' + S.nw.City, '+' + S.nw.Township, '+' + S.nw.Total]);
    rowsT.push([`${Y} members`, S.mY.City, S.mY.Township, tot], ['Share of households', pct(S.mY.City, S.hh.City), pct(S.mY.Township, S.hh.Township), pct(tot, H)]);
    const tEnd = table(['', 'CITY', 'TOWNSHIP', 'TOTAL'], rowsT, { w: half, y: top - 8, bold: [rowsT.length - 2] });
    H4('Share of households that are members', rx, top, half);
    let r = brows(rx, top + 12, half, AR.map(([l, a]) => ({ l, v: S.mY[a] / (S.hh[a] || 1), t: `${pct(S.mY[a], S.hh[a])} (${S.mY[a]} of ${S.hh[a]})`, hi: a === 'Total' })), { max: 1, lw: 70, vw: 96 });
    if (P) { H4('Renewal rate', rx, r + 14, half); r = brows(rx, r + 26, half, AR.map(([l, a]) => ({ l, v: S.both[a] / (S.mP[a] || 1), t: `${pct(S.both[a], S.mP[a])} (${S.both[a]} of ${S.mP[a]})`, hi: a === 'Total' })), { max: 1, lw: 70, vw: 96 }); }
    if (P) { y = Math.max(tEnd, r) + 30; H4(`How ${P} became ${Y}, by household`, PM, y); leg([[C.ink, 'Paid both years'], [C.gold, `New in ${Y}`], [C.red, `Paid ${P}, not ${Y}`], [C.bar, 'Neither year']], PM + 250, y);
      y += 14; const rh = Math.min(40, (BOT - y) / 3);
      AR.forEach(([l, a]) => { T(l, PM, y + 15, { s: 11, b: 1 }); T(`${S.hh[a]} homes`, PM, y + 28, { s: 8.5, c: C.mute });
        stackBar(PM + 96, y + 2, PCW - 96, 24, [{ v: S.both[a], c: C.ink }, { v: S.nw[a], c: C.gold, tc: '#111111' }, { v: S.lapsed[a], c: C.red }, { v: S.none[a], c: C.bar, tc: C.mute }], S.hh[a]); y += rh; }); } }

  // 5 Over the years, money, mailings (only with more than two years, a budget or a record of mailings)
  if (M.hist.length > 2 || M.budget.length || M.events.length) {
    const h0 = M.hist[0];
    slide('Over the years', M.hist.length > 1 ? `From ${h0.m} members in ${h0.y} to ${tot} in ${Y}` : 'Money in and out',
      M.budget.length ? (M.breakEven > tot ? `Dues do not cover ${M.spendYear} spending yet: it takes about ${M.breakEven} paying members, and there are ${tot}.` : `Dues cover ${M.spendYear} spending: about ${M.breakEven} paying members are enough, and there are ${tot}.`) : '');
    const evTop = M.events.length ? note(`Mailings and events. ${Object.entries(M.evByYear).sort().map(([yr, es]) => `${yr}: ${es.map(e => e.What || e.Type).join(', ')}`).join('. ')}.`.slice(0, 600)) : BOT;
    const lw3 = M.budget.length ? half : PCW * 0.42, top = y;
    H4('Members each year', PM, top, lw3);
    const cEnd = colChart(PM, top + 10, lw3, Math.min(170, (evTop - top) * 0.45), M.hist.map(h => ({ l: h.y, v: h.m, hi: h.y === Y })));
    const histTbl = (x, yy, w) => table(['YEAR', 'MEMBERS', 'RENEWED', 'NEW', 'DUES'], M.hist.map(h => [h.y, h.m, h.renewed == null ? '-' : `${h.renewed} (${pct(h.renewed, h.prev)})`, h.nw == null ? '-' : h.nw, money(h.d)]), { x, w, y: yy, fs: 9 });
    if (M.budget.length) {
      histTbl(PM, cEnd + 16, half);
      H4('Money in and out', rx, top, half);
      const bEnd = table(['YEAR', 'INCOME', 'OF WHICH DUES', 'SPENDING', 'LEFT OVER'], M.budget.map(b => [b.y, money(b.inc), money(b.dues), money(b.exp), money(b.inc - b.exp)]), { x: rx, w: half, y: top + 6, fs: 9 });
      if (M.topCosts.length) { H4(`Biggest costs in ${M.spendYear}`, rx, bEnd + 26, half); brows(rx, bEnd + 38, half, M.topCosts.map(([l, v], i) => ({ l, v, t: money(v), hi: !i })), { lw: half * 0.4, vw: 70 }); }
    } else histTbl(PM + lw3 + 32, top - 8, PCW - lw3 - 32);
  }

  // 6 Where growth can come from
  slide('Where growth can come from', `${M.lapsed.length} lapsed members and ${M.never.length} households that have never paid`, 'Lapsed members, who paid last year but not this year, are the easiest to win back.');
  const gw = PCW * 0.46;
  if (maps.opp) { const ih = BOT - y - 22, iw = Math.min(gw, ih * maps.opp.w / maps.opp.h); doc.addImage(maps.opp.url, 'JPEG', PM, y, iw, iw * maps.opp.h / maps.opp.w);
    leg(pub ? SHADES.map(([c, l]) => [c, l.replace(' are members', '')]) : [[C.green, 'Member'], [C.amber, `Paid ${P || 'last year'}, not ${Y}`], ['#9aa5b1', 'Never paid']], PM, y + iw * maps.opp.h / maps.opp.w + 16); }
  { const x = PM + gw + 28, w = PCW - gw - 28; H4('Streets with the most room to grow', x, y, w);
    const tEnd = table(['STREET', 'AREA', 'MEMBERS', 'LAPSED', 'NEVER PAID'], M.opp.slice(0, 12).map(s => [s.name, s.area, `${s.mY} of ${s.hh}`, s.lapsed, s.never]), { x, w, y: y + 6, left: [0, 1], fs: 9, pad: 3.5 });
    const th = 62, ty = Math.max(tEnd + 18, BOT - th);
    if (ty + th <= BOT) { const tw2 = (w - 12) / 2; [[M.lapsed.length, `paid in ${P || 'last year'} but not yet ${Y}: send a personal note`], [M.never.length, 'have never paid: send a street letter and event invite']].forEach(([v, l], i) => { const tx = x + i * (tw2 + 12); tile(tx, ty, tw2, th); T(v, tx + 14, ty + 28, { s: 22, b: 1, c: i ? C.ink : C.red }); T(l, tx + 14, ty + 44, { s: 9, c: C.text, w: tw2 - 24 }); }); } }

  // 7 Growth plan: one card per move, spread over the slide
  const nPlanMax = Math.max(1, ...M.plan.map(p => p.m));
  slide('Growth plan', M.plan.length ? `${M.plan[0].t}: the biggest single move` : 'The moves likely to add the most members', 'Biggest first. Each "if" is an example to aim for, not a promise. The Mailings tab already has the group for each.');
  { const items = [...M.plan.map((p, i) => ({ n: String(i + 1), t: p.t, body: `${cap(p.who)}. ${p.how}`, foot: `${p.if}. Mailings group: ${p.grp}.`, big: `+${p.m}`, s1: 'members', s2: `+${money(p.d)} a year`, frac: p.m / nPlanMax })),
      { n: '$', t: 'Raise the usual dues', body: `Raising the usual payment by ${money(M.duesUp.add)} adds about ${money(M.duesUp.d)} a year if every member stays. Some may not, so test it with "Play with the numbers" first.`, big: `+${money(M.duesUp.d)}`, s1: 'a year', s2: 'if every member stays' }];
    const gw2 = 150, tw = PCW - 56 - gw2 - 20, avail = BOT - y; let fs = 10.5, hs, sum;
    for (; fs >= 8.5; fs -= 0.5) { hs = items.map(it => 32 + wrap(it.body, tw, fs).length * fs * 1.25 + (it.foot ? wrap(it.foot, tw, fs - 1).length * (fs - 1) * 1.25 + 2 : 0) + 12); sum = hs.reduce((a, b) => a + b, 0); if (sum + (items.length - 1) * 8 <= avail) break; }
    const g = 8, extra = Math.max(0, Math.min(18, (avail - sum - g * (items.length - 1)) / items.length));
    items.forEach((it, i) => { const h = hs[i] + extra, top = y, pad = 12 + extra / 2; tile(PM, top, PCW, h);
      doc.setFillColor(it.n === '$' ? C.ink : C.gold); doc.circle(PM + 26, top + pad + 12, 13, 'F'); T(it.n, PM + 26, top + pad + 16.5, { s: 12, b: 1, c: it.n === '$' ? C.gold : '#111111', a: 'center' });
      T(it.t, PM + 52, top + pad + 11, { s: 13, b: 1, w: tw }); const bl = wrap(it.body, tw, fs); doc.setTextColor(C.text); doc.text(bl, PM + 52, top + pad + 28);
      if (it.foot) { const fl = wrap(it.foot, tw, fs - 1); doc.setTextColor(C.mute); doc.text(fl, PM + 52, top + pad + 28 + bl.length * fs * 1.25 + 2); }
      const gx = PW - PM - 16; T(it.big, gx, top + pad + 18, { s: 22, b: 1, c: C.goldInk, a: 'right' }); T(it.s1, gx, top + pad + 32, { s: 9, c: C.mute, a: 'right' }); T(it.s2, gx, top + pad + 46, { s: 10, b: 1, a: 'right' });
      if (it.frac != null) { doc.setFillColor(C.bar); doc.rect(gx - 120, top + pad + 54, 120, 5, 'F'); doc.setFillColor(C.gold); doc.rect(gx - 120 * it.frac, top + pad + 54, 120 * it.frac, 5, 'F'); }
      y += h + g; }); }

  // 8 Outlook
  slide('Where membership is heading', M.planDiffers ? `With the plan, about ${lastP.m} members by ${lastP.y} (today's pace: ${last0.m})` : `At today's pace, membership levels off near ${M.steady0} households`,
    M.planDiffers ? `Grey is today's pace; gold is the plan set on the right. A full bar is all ${H} homes.` : `Today's pace, with the settings on the right. A full bar is all ${H} homes.`);
  { const nt = note(`${M.budget.length ? `Budget: ${M.spendYear} spending of ${money(M.spend)} needs about ${M.breakEven} paying members at ${money(M.avgPlan)} average dues. ` : ''}Each extra renewal adds about ${money(M.avg)} a year. Starts from the change between ${P || 'last year'} and ${Y}, so treat this as a guide, not a forecast.`);
    const bw = PCW * 0.62, lw = 66, vw = 120, barW = bw - lw - vw - 10, top = y;
    if (M.planDiffers) { leg([[C.pace, "Today's pace"], [C.gold, 'With the plan']], PM + lw, top); }
    const rows = [{ y: Y, m: tot, d: S.dY.Total, now: 1 }, ...M.proj.map((p, i) => ({ ...p, b: M.base0[i] }))], rh = Math.min(58, (nt - 18 - top - 14) / rows.length);
    rows.forEach((p, i) => { const ry = top + 14 + i * rh, cy = ry + rh / 2;
      T(p.y, PM, cy + 3.5, { s: 11, b: 1 }); if (p.now) T('now', PM + 32, cy + 3.5, { s: 8.5, c: C.mute });
      doc.setFillColor(C.bar); doc.roundedRect(PM + lw, cy - 11, barW, 22, 4, 4, 'F');
      if (p.now) { doc.setFillColor(C.ink); doc.roundedRect(PM + lw, cy - 11, Math.max(6, barW * p.m / H), 22, 4, 4, 'F'); }
      else if (M.planDiffers) { doc.setFillColor(C.pace); doc.roundedRect(PM + lw, cy - 9, Math.max(6, barW * p.b.m / H), 8, 3, 3, 'F'); doc.setFillColor(C.gold); doc.roundedRect(PM + lw, cy + 1, Math.max(6, barW * p.m / H), 8, 3, 3, 'F'); }
      else { doc.setFillColor(C.pace); doc.roundedRect(PM + lw, cy - 11, Math.max(6, barW * p.m / H), 22, 4, 4, 'F'); }
      T(`${p.m} members`, PM + bw, cy - 1, { s: 11, b: 1, a: 'right' }); T(`${money(p.d)} dues${!p.now && M.planDiffers ? ` · pace ${p.b.m}` : ''}`, PM + bw, cy + 11, { s: 8.5, c: C.mute, a: 'right' }); });
    const ox = PM + bw + 26, ow = PCW - bw - 26;
    const cards = [[KNOBS.r, pct(M.useR * 100, 100)], [KNOBS.n, M.useN], [KNOBS.wb, pct(M.useWb * 100, 100)], [KNOBS.nj, `${pct(M.useNj * 100, 100)} of ${M.useT}`], [KNOBS.base, money(M.useBase)], ['Membership levels off near', `${M.steady} (${pct(M.steady, H)} of homes)`]];
    H4(M.planDiffers ? 'The plan' : "Today's pace", ox, top, ow);
    const ch = Math.min(52, (nt - 18 - top - 12 - 6 * (cards.length - 1)) / cards.length);
    cards.forEach(([l, v], i) => { const yy = top + 12 + i * (ch + 6), last = i === cards.length - 1; doc.setFillColor(last ? C.black : C.soft); doc.roundedRect(ox, yy, ow, ch, 6, 6, 'F');
      T(l, ox + 12, yy + ch / 2 - 3, { s: 8.5, c: last ? '#cbd5dc' : C.mute, w: ow - 24 }); T(v, ox + 12, yy + ch / 2 + 12, { s: 13, b: 1, c: last ? C.gold : C.ink }); }); }

  // 9 Dues
  slide('Dues', `${M.extraN} members paid more than ${money(M.base)}, adding ${money(M.extra)}`, `${money(M.base)} is the usual payment. Extra giving is ${pct(M.extra, S.dY.Total)} of all dues.`);
  { const nt = note('The "higher payment" table assumes everyone renews at the new amount, which may not hold.'), top = y;
    H4(`What members paid in ${Y}`, PM, top, half); leg([[C.ink, 'The usual payment'], [C.gold, 'Paid more']], PM + 170, top);
    brows(PM, top + 14, half, M.amounts.map(a => ({ l: money(a.v), v: a.c, t: `${a.c}`, hi: a.v > M.base })), { gap: Math.min(26, (nt - 16 - top - 14) / Math.max(1, M.amounts.length)), lw: 60, vw: 36 });
    H4('If the usual payment were higher', rx, top, half);
    const e = table(['USUAL PAYMENT', 'DUES, SAME MEMBERS', 'CHANGE'], M.scen.map(s => [money(s.min), money(s.total), s.total === S.dY.Total ? '-' : '+' + money(s.total - S.dY.Total)]), { x: rx, w: half, y: top + 6 });
    if (P) { H4(`Dues by area, ${P} and ${Y}`, rx, e + 28, half); const ch2 = a => (S.dY[a] >= S.dP[a] ? '+' : '-') + money(Math.abs(S.dY[a] - S.dP[a]));
      table(['', P, Y, 'CHANGE'], [['City', money(S.dP.City), money(S.dY.City), ch2('City')], ['Township', money(S.dP.Township), money(S.dY.Township), ch2('Township')], ['Total', money(S.dP.Total), money(S.dY.Total), ch2('Total')]], { x: rx, w: half, y: e + 34, bold: [2] }); } }

  // 10 What predicts joining
  slide('What predicts joining', M.predictHead, 'Share of households that are members in each group. Each chart is checked for whether its difference is bigger than chance.');
  { const cw3 = (PCW - 32) / 3, rows2 = Math.ceil(M.factors.length / 3), th = (BOT - y - 14 * (rows2 - 1)) / rows2;
    M.factors.forEach((f, i) => { const x = PM + (i % 3) * (cw3 + 16), yy = y + Math.floor(i / 3) * (th + 14); tile(x, yy, cw3, th);
      const tl = wrap(f.title, cw3 - 28, 11, 1); doc.setTextColor(C.ink); doc.text(tl, x + 14, yy + 22); const dy = (tl.length - 1) * 13;
      const tag = f.gap == null ? 'TOO FEW TO COMPARE' : f.real ? 'REAL DIFFERENCE' : f.gap >= 8 ? 'MAYBE: TOO FEW HOMES' : 'NO REAL DIFFERENCE'; T(tag, x + 14, yy + 36 + dy, { s: 7.5, b: 1, c: f.real ? C.goldInk : C.mute });
      const best = Math.max(...f.rows.map(r => r.hh ? r.m / r.hh : 0));
      const end = brows(x + 14, yy + 50 + dy, cw3 - 28, f.rows.map(r => ({ l: r.label, v: r.hh ? r.m / r.hh : 0, t: pct(r.m, r.hh), hi: f.real && r.hh && r.m / r.hh === best })), { max: 1, lw: (cw3 - 28) * 0.5, vw: 32, gap: 26, fs: 8.5 });
      T(f.finding, x + 14, Math.max(end + 8, yy + th - 30), { s: 8.5, c: C.text, w: cw3 - 28 }); }); }

  // 11 Streets
  slide('By street', `All ${S.streets.length} streets, City and Township shown separately`);
  { const many = S.streets.length > 26; table(['STREET', 'AREA', 'HOUSEHOLDS', `${Y} MEMBERS`, 'JOINED', ...(P ? [`${P} MEMBERS`, 'CHANGE'] : [])], S.streets.map(s => [s.name, s.area, s.hh, s.mY, pct(s.mY, s.hh), ...(P ? [s.mP, sgn(s.mY - s.mP) || '0'] : [])]), { left: [0, 1], fs: many ? 7.5 : 8.5, pad: many ? 2.5 : 3.5, y: y - 8 }); }

  // 12 Follow-up (board only: addresses and names)
  if (P && !pub) {
    slide('Follow-up', `${M.lapsed.length} to win back, ${S.nw.Total} to welcome`, 'For the board only. The Mailings tab makes letters and envelopes for each group.');
    const col = (x, w, title, arr) => { H4(title, x, y, w); const per = Math.ceil(arr.length / 2), cw = (w - 12) / 2, lh = Math.min(26, (BOT - y - 16) / Math.max(1, per)), two = lh >= 19;
      arr.forEach((h, i) => { const cx = x + (i >= per ? cw + 12 : 0), cy = y + 18 + (i % per) * lh; if (cy >= BOT) return; const a = `${h.addr} (${h.area === 'City' ? 'City' : 'Twp'})`;
        if (two) { fitT(a, cx, cy, cw - 4, 8.5); fitT(nm(h).replace(/^, /, ''), cx, cy + 9.5, cw - 4, 7.5, C.mute); } else fitT(a + nm(h), cx, cy, cw - 4, 8); }); };
    const byA = a => [...a].sort((p, q) => p.addr.localeCompare(q.addr));
    col(PM, half, `Paid ${P}, not yet ${Y} (${M.lapsed.length})`, byA(M.lapsed));
    col(rx, half, `New in ${Y} (${S.nw.Total})`, byA(HH_new(M)));
  }

  // 13 Owners + cleanup (board only)
  if (!pub) { slide('Owners and data', 'Owners who need a different approach, and spreadsheet fixes', 'These owners may not get or answer the usual letter: a personal note or a call works better.');
  { const cw3 = (PCW - 32) / 3, show = Math.max(6, Math.min(16, Math.floor((BOT - y - 56 - 40 - Math.min(12, M.fix.length) * 20 - 30) / 13) - 1)), th = 46 + Math.min(show + 1, Math.max(...M.special.map(s => s.list.length + (s.list.length > show ? 1 : 0)), 1)) * 13;
    M.special.forEach((s, i) => { const x = PM + i * (cw3 + 16); tile(x, y, cw3, th); T(s.title, x + 14, y + 20, { s: 10.5, b: 1, w: cw3 - 28 }); T(`${s.list.length} homes, ${s.list.filter(q => q.member).length} members`, x + 14, y + 34, { s: 8.5, c: C.mute });
      s.list.slice(0, show).forEach((h, j) => fitT(`${h.addr}${nm(h)}`, x + 14, y + 52 + j * 13, cw3 - 28, 8.5)); if (s.list.length > show) T(`and ${s.list.length - show} more`, x + 14, y + 52 + show * 13, { s: 8.5, c: C.mute }); });
    y += th + 30;
    H4(`Spreadsheet fixes (${M.fix.length})`, PM, y);
    if (M.fix.length) table(['ADDRESS', 'WHAT TO FIX'], M.fix.slice(0, 12).map(f => [f.a, f.t]), { y: y + 6, left: [0, 1], fs: 8.5, pad: 3 });
    else T('Nothing to fix.', PM, y + 20, { s: 10 }); } }

  // footer
  const total = doc.getNumberOfPages();
  for (let i = 2; i <= total; i++) { doc.setPage(i); doc.setDrawColor(C.line); doc.setLineWidth(0.6); doc.line(PM, PH - 32, PW - PM, PH - 32);
    T(`${((window.PLACE || {}).name || 'HOA').toUpperCase()} · ${Y} MEMBERSHIP REVIEW${pub ? '' : ' · FOR THE BOARD ONLY'}`, PM, PH - 20, { s: 7.5, b: 1, c: C.mute }); T(`${i} / ${total}`, PW - PM, PH - 20, { s: 8.5, c: C.mute, a: 'right' }); }
}
function HH_new(M) { return M.S.HH.filter(x => x.typ === 'new'); }

G.MMBreakdown = { model, render, deck, KNOBS, SHADES, shadeOf };
})(typeof window !== 'undefined' ? window : globalThis);
