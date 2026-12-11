// Breakdown: one model, shown two ways: the on-screen tab (render) and a PDF presentation with no names (deck).
(function (G) {
const R = () => G.MMReport;
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '-';
const sgn = n => (n > 0 ? '+' : n < 0 ? '-' : '') + Math.abs(n);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tc = s => String(s || '').toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\s+/g, ' ').trim();
// one area: the map file has no City/Township split (set by index.html), so no area columns, rows or labels anywhere
const ONE = () => !!window.ONE_AREA, inArea = s => ONE() ? '' : ` (${s.area})`;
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
// the street shading follows the HOA's own colour: light tint, soft tint, the colour, a deep shade
function setBrand(B) {
  const base = B && /^#[0-9a-f]{6}$/i.test(B.fill) ? B.fill : null; if (!base) { [['#f3e3b5'], ['#f2c45a'], ['#d99a00'], ['#8a5a00']].forEach((c, i) => SHADES[i][0] = c[0]); return; }
  const rgb = [1, 3, 5].map(i => parseInt(base.slice(i, i + 2), 16)), mix = (t, k) => '#' + rgb.map((v, i) => Math.round(v + (t[i] - v) * k).toString(16).padStart(2, '0')).join('');
  SHADES[0][0] = mix([255, 255, 255], .8); SHADES[1][0] = mix([255, 255, 255], .5); SHADES[2][0] = base; SHADES[3][0] = mix([0, 0, 0], .45);
}
const shadeOf = share => SHADES[share >= .75 ? 3 : share >= .5 ? 2 : share >= .25 ? 1 : 0][0];
const KNOBS = { r: 'Members who renew each year', n: 'New members a year (never paid before)', wb: 'Lapsed members won back each year', t: 'Homes sold a year', nj: 'New owners who join after a welcome letter', base: 'Usual yearly dues', loss: 'Members who quit because dues went up' };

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
  // homes that change hands a year: the "Homes sold a year" row in Settings if the board set one, otherwise the list's own new owners for this year
  const marked = HH.filter(x => x.rs.some(r2 => String(r2['New Owner Year'] || '').trim() === String(Y))).length, setT = parseInt(String((ctx.info || {})['Homes sold a year'] || '').replace(/[^0-9]/g, ''), 10);
  M.turnover = Number.isFinite(setT) ? setT : marked;
  M.turnoverFrom = Number.isFinite(setT) ? 'the Settings tab' : `the list: ${marked} ${marked === 1 ? 'home' : 'homes'} marked with a new owner in ${Y}`;
  const r = opts.r ?? M.r, n = opts.n ?? M.n, wb = opts.wb ?? 0, t = opts.t ?? M.turnover, nj = opts.nj ?? 0;
  M.useR = r; M.useN = n; M.useWb = wb; M.useT = t; M.useNj = nj;
  M.useBase = opts.base ?? (S.common || 80);
  M.useLoss = M.useBase > (S.common || 80) ? (opts.loss ?? 0) : 0; // only when dues go up, in the first year
  const paidNow = HH.filter(x => x.y > 0).map(x => x.y);
  const avgAt = b => paidNow.length ? paidNow.reduce((a, v) => a + Math.max(v, b), 0) / paidNow.length : b;
  // one dues-per-member figure everywhere: what members paid on average (the dues list); a higher usual payment adds its rise on top
  M.avgPlan = M.avg + avgAt(M.useBase) - avgAt(S.common || 80);
  // year by year: renewals + lapsed won back + new members + new owners who join; dues at the average payment
  const run = (rr, nn, ww, tt, jj, av, lose = 0) => { const out = []; let m = tot, L = HH.filter(x => x.typ === 'lapsed').length;
    for (let i = 1; i <= 5; i++) { const kept = rr * m * (i === 1 ? 1 - lose : 1), back = ww * L, add = nn + tt * jj; const m2 = Math.min(S.hh.Total, Math.round(kept + back + add)); L = Math.max(0, m - kept); m = m2; out.push({ y: +Y + i, m, d: m * av }); } return out; };
  M.base0 = run(M.r, M.n, 0, 0, 0, M.avg);
  M.proj = run(r, n, wb, t, nj, M.avgPlan, M.useLoss);
  M.planDiffers = ['r', 'n', 'wb', 'nj', 'base', 'loss'].some(k => opts[k] != null && Math.abs(opts[k] - ({ r: M.r, n: M.n, wb: 0, nj: 0, base: S.common || 80, loss: 0 })[k]) > 1e-9);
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
  const nbm = x => x.nb ? x.nb.filter(o => o.member).length : 0;
  M.factors = [
    ...(ONE() ? [] : [{ title: 'City or Township', rows: [grp('City', HH.filter(x => x.area === 'City')), grp('Township', HH.filter(x => x.area === 'Township'))] }]),
    { title: 'Street shape', rows: [grp('Through streets (Rd, Trl)', HH.filter(x => !x.loop)), grp('Circles and courts (Cir, Ct)', HH.filter(x => x.loop))] },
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
  M.predictHead = real.length ? real[0].finding.replace(/ A real difference, not chance\.$/, '') : `Joining is spread evenly: no ${ONE() ? '' : 'area, '}street type or house size stands out`;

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
  if (!ONE()) HH.forEach(x => x.rs.forEach(r2 => { if (/both City and Township/i.test(r2['Notes'] || '')) fix.push({ a: x.addr, t: `Was listed as both City and Township; now set to ${G.MMHouse.area(r2)}. Check which is right.` }); }));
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
  // planned repairs (future costs) and "savings in the bank" are not money in or out: they only feed the Savings plan
  const recAll = X.record || [], rec = recAll.filter(e => !isPlan(e) && !isBank(e));
  M.events = rec.filter(e => e.act).map(e => ({ ...e, What: e.Item, Cost: e.Amount }));
  M.evByYear = {}; M.events.forEach(e => { (M.evByYear[e.year || '?'] ||= []).push(e); });
  const bud = rec.filter(e => e.money).map(e => ({ Year: e.year, Item: e.Item || e.Type, Type: e.money, Amount: e.Amount })), bY = {};
  bud.forEach(b => { const o = bY[b.Year] ||= { y: b.Year, inc: 0, exp: 0, dues: 0, items: {} }; const a = num(b.Amount);
    if (b.Type === 'Income') { if (!/dues/i.test(b.Item)) o.inc += a; } else { o.exp += a; o.items[b.Item || 'Other'] = (o.items[b.Item || 'Other'] || 0) + a; } });
  Object.values(bY).forEach(o => { o.dues = (M.hist.find(h => h.y === o.y) || {}).d || 0; o.inc += o.dues; }); // dues: what the house list says was paid that year
  M.budget = Object.values(bY).sort((a, b) => a.y.localeCompare(b.y));
  if (M.budget.length) {
    const last = M.budget[M.budget.length - 1];
    M.fin = moneyTrends(rec, { H: S.hh.Total, hist: M.hist, avg: M.avg, base0: M.base0 });
    // one-off costs and money put into savings do not come every year, so dues are compared with regular yearly costs
    M.spend = M.fin ? M.fin.L.reg : last.exp; M.spendYear = last.y; M.spendWhat = M.fin ? 'regular yearly costs' : 'yearly costs';
    M.otherInc = last.inc - last.dues; // income that is not dues (donations, interest, ...)
    // THE goal: paying members needed to cover the regular yearly costs, at what members pay on average. Every section uses this one.
    const left = S.dY.Total + M.otherInc - M.spend, need = M.avg ? Math.ceil(Math.max(0, M.spend - M.otherInc) / M.avg) : 0, base1 = S.common || 80;
    let duesNeed = null; if (left < 0 && paidNow.length) for (let b = base1 + 5; b <= base1 + 2000; b += 5) if (paidNow.reduce((a, v) => a + Math.max(v, b), 0) + M.otherInc >= M.spend) { duesNeed = b; break; }
    M.goal = { need, have: tot, more: Math.max(0, need - tot), all: need > S.hh.Total, ok: left >= 0, left, gap: Math.max(0, -left), per: M.avg, cost: M.spend, other: M.otherInc, y: last.y, duesNeed, base: base1 };
    M.breakEven = need;
    // regular costs in a later year grow at the record's rate (the same curve as "The next years")
    M.costAt = yy => M.fin ? M.fin.L.reg * Math.pow(1 + M.fin.rate, Math.max(0, +yy - +M.fin.L.y)) : M.spend;
    const money1 = (p, per) => { const cost = M.costAt(p.y); return { y: p.y, cost, left: p.d + M.otherInc - cost, need: per ? Math.ceil(Math.max(0, cost - M.otherInc) / per) : 0 }; };
    M.projMoney = M.proj.map(p => money1(p, M.avgPlan)); M.paceMoney = M.base0.map(p => money1(p, M.avg));
    M.topCosts = Object.entries(last.items).sort((a, b) => b[1] - a[1]).slice(0, 5);
    M.save = savingsPlan(M, ctx.info || {}, Y, recAll);
  }
  M.trend = memberTrends(M);

  // Growth plan: the moves that add the most members, each with its Mailings group
  // dollars at what members pay on average; with a money record, each move also shows the share of the gap it closes
  const gain = (m2) => ({ m: m2, d: m2 * M.avg, share: M.goal && M.goal.gap ? Math.min(1, m2 * M.avg / M.goal.gap) : null });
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
  if (nvN) plan.push({ key: 'never', t: 'A street letter and event invite where the most homes have never paid', who: `${nvN} never-paid households on ${nv.map(s => s.name + inArea(s)).join(', ')}`, if: 'If 1 in 10 join', ...gain(Math.round(nvN / 10)),
    grp: `Never paid (${P ? P + ' or ' : ''}${Y})`, how: 'Tell them how many of their neighbors on the street already belong, what the dues pay for, and invite them to the next event.' });
  plan.sort((a, b) => b.m - a.m); // most members first, which is also most of the gap closed
  M.plan = plan;
  M.duesUp = { add: 10, d: paidNow.reduce((a, v) => a + Math.max(v, M.useBase + 10), 0) - paidNow.reduce((a, v) => a + Math.max(v, M.useBase), 0) };
  M.duesUp.share = M.goal && M.goal.gap ? Math.min(1, M.duesUp.d / M.goal.gap) : null;

  // What to do next
  const acts = [];
  if (P && M.lapsed.length) { const top = M.opp.filter(s => s.lapsed).slice(0, 3); acts.push(`Reach out to the ${M.lapsed.length} households that paid in ${P} but not yet in ${Y}. The most are on ${top.map(s => `${s.name}${ONE() ? '' : ', ' + s.area} (${s.lapsed})`).join('; ')}.`); }
  if (P && S.nw.Total) acts.push(`Welcome the ${S.nw.Total} households that joined for the first time in ${Y}.`);
  const untapped = [...M.opp].filter(s => s.hh >= 8).sort((a, b) => a.mY / a.hh - b.mY / b.hh)[0];
  if (untapped) acts.push(`Send a street letter and event invite to ${untapped.name}${inArea(untapped)}: only ${untapped.mY} of ${untapped.hh} households are members.`);
  const no = M.special[2].list.filter(x => !x.member).length; if (no) acts.push(`Send a welcome letter to the ${no} new owner${no > 1 ? 's' : ''} who have not joined yet.`);
  const g = M.goal;
  acts.push(`At today's pace (${pct(M.r * 100, 100)} renew, about ${M.n} new a year), membership levels off near ${M.steady0} households${g ? ` (${M.steady0 >= g.need ? 'enough' : 'not enough'} for the ${g.need} needed to cover costs)` : ''}. Each extra renewal adds about ${money(M.avg)}.`);
  // the money picture comes first: covered or short, in dollars and in members, then the member moves above
  if (g) { const F = M.fin, see = ` See "Money".`;
    const over = F && F.over > 0 ? ` ${F.L.y} spending went ${money(F.over)} over income${F.L.one >= F.over ? ', mostly from one-off costs that need not repeat' : ''}.` : '';
    const later = F && g.ok && F.firstShort ? ` If ${rateTxt(F)}, dues at today's pace fall short in ${F.firstShort.y}: by then it takes about ${F.firstShort.need} members.` : '';
    acts.unshift(g.ok ? `Money: dues cover the ${M.spendWhat}. It takes ${g.need} paying members and you have ${tot}, leaving about ${money(g.left)} a year.${later}${over}${see}`
      : `Money first: dues are ${money(g.gap)} a year short of the ${M.spendWhat}. It takes ${g.need} paying members and you have ${tot}. ${g.all ? `That is more than all ${S.hh.Total} homes, so dues have to go up too${g.duesNeed ? ` (usual dues of ${money(g.duesNeed)} instead of ${money(g.base)} would close it with today's members)` : ''}; the steps below bring in members to share the cost.` : `${g.more} more members${g.duesNeed ? `, or usual dues of ${money(g.duesNeed)} instead of ${money(g.base)},` : ''} would close the gap; the steps below bring in members.`}${over}${see}`); }
  if (fix.length) acts.push(`Fix ${fix.length} item${fix.length > 1 ? 's' : ''} in the spreadsheet so next year's numbers are clean.`);
  M.actions = acts;
  return M;
}

// ---------- money trends (board and screen only; never in the public PDF) ----------
// Each cost is sorted three ways: one-off (a storm, an emergency repair: not expected every year), put into savings (a fund or reserve),
// or a regular yearly cost. Only regular costs are carried into the next years, so one bad year is not repeated forever.
const ONE_OFF = /\b(storm|emergency|repairs?|repaired|replace[ds]?|replacement|damaged?|broken|broke|burn(ed|t)|one[- ]?(time|off)|unexpected|urgent|fallen|flood(ed|ing)?|vandal\w*)\b/i;
const SAVE = /\b(fund|reserves?|savings?|set aside|put aside)\b/i;
const KINDS = [['Utilities', /electric|\bpower\b|water bill|utilit|\blights?\b|\bgas\b/i], ['Mailings and office', /postage|print|letter|stamp|mail|envelope|office|website|software|bank fee|p\.?o\.? box/i],
  ['Events', /party|festival|picnic|event|parade|holiday|food|supplies/i], ['Insurance and fees', /insurance|legal|lawyer|attorney|\btax|fee|accountant|accounting|filing|registration/i],
  ['Grounds and entrance', /mow|lawn|flower|plant|landscap|tree|snow|ground|entrance|sprinkler|irrigation|clean|dumpster|trash|pond|fountain|mulch|sign/i]];
const ONE_K = 'One-off costs', SAVE_K = 'Put into savings';
function moneyTrends(rec, o) {
  const nm = v => Math.abs(+String(v ?? '').replace(/[$,\s]/g, '') || 0);
  const key = t => String(t || '').toLowerCase().replace(/\b(19|20)\d\d\b/g, '').replace(/\(.*?\)/g, '').replace(/[^a-z]+/g, ' ').trim();
  const rows = rec.filter(e => e.money && e.year).map(e => ({ y: e.year, label: String(e.Item || e.Type || 'Other').trim(), k: key(e.Item || e.Type), inc: e.money === 'Income', amt: nm(e.Amount), text: `${e.Item || ''} ${e.Notes || ''}`, type: String(e.Type || '') }));
  const yrs = [...new Set(rows.map(r => r.y))].sort(); if (!yrs.length) return null;
  const seen = {}; rows.filter(r => !r.inc).forEach(r => (seen[r.k] ||= new Set()).add(r.y));
  // the Type column wins when it says what the cost is (typed-in rows always do: One-off, Savings, Regular)
  const kindOf = r => { const reg = /^regular/i.test(r.type);
    if (/one[- ]?(off|time)/i.test(r.type)) return ONE_K;
    if (SAVE.test(r.type) || (!reg && SAVE.test(r.text))) return SAVE_K;
    if (!reg && ONE_OFF.test(r.text) && (yrs.length < 2 || seen[r.k].size < 2)) return ONE_K;
    return (KINDS.find(([, re]) => re.test(r.label)) || ['Other'])[0]; };
  const mem = y => (o.hist.find(h => h.y === y) || {}).m || 0;
  const Y = yrs.map(y => { const rs = rows.filter(r => r.y === y), o2 = { y, inc: 0, dues: 0, exp: 0, reg: 0, one: 0, save: 0, kinds: {}, items: {}, ones: [] };
    o2.dues = (o.hist.find(h => h.y === y) || {}).d || 0; o2.inc += o2.dues; // dues come from the house list
    rs.forEach(r => { if (r.inc) { if (!/dues/i.test(r.label + ' ' + r.type)) o2.inc += r.amt; return; }
      const k = kindOf(r); o2.exp += r.amt; o2.kinds[k] = (o2.kinds[k] || 0) + r.amt;
      if (k === ONE_K) { o2.one += r.amt; o2.ones.push({ l: r.label, v: r.amt }); } else if (k === SAVE_K) o2.save += r.amt; else o2.reg += r.amt;
      const it = o2.items[r.k] ||= { l: r.label.replace(/\s*\b(19|20)\d\d\b/g, ''), v: 0, k }; it.v += r.amt; });
    o2.other = o2.inc - o2.dues; o2.left = o2.inc - o2.exp; o2.m = mem(y); o2.ones.sort((a, b) => b.v - a.v); return o2; });
  const L = Y[Y.length - 1], Pv = Y.length > 1 ? Y[Y.length - 2] : null, F = Y[0];
  // how fast regular costs grow: like for like, only the costs that show up in both years (so a year with a missing bill
  // or a brand-new cost does not look like a jump), averaged over the last three year-to-year changes
  const pairs = Y.slice(1).map((c, i) => { const p0 = Y[i]; let a = 0, b = 0;
    Object.entries(c.items).forEach(([k, it]) => { const q = p0.items[k]; if (q && it.k !== ONE_K && it.k !== SAVE_K && q.k !== ONE_K && q.k !== SAVE_K) { a += q.v; b += it.v; } }); return a ? b / a - 1 : null; }).filter(v => v != null).slice(-3);
  const g = pairs.length ? pairs.reduce((a, b) => a + b, 0) / pairs.length : 0, rate = Math.min(0.10, Math.max(0, g));
  const kindsAll = [...new Set(Y.flatMap(y => Object.keys(y.kinds)))].sort((a, b) => (a === ONE_K) - (b === ONE_K) || (a === SAVE_K) - (b === SAVE_K) || (L.kinds[b] || 0) - (L.kinds[a] || 0));
  // the regular costs that grew the most from last year
  const ups = Pv ? Object.entries(L.items).filter(([k, it]) => it.k !== ONE_K && it.k !== SAVE_K).map(([k, it]) => ({ l: it.l, v: it.v - ((Pv.items[k] || {}).v || 0), was: (Pv.items[k] || {}).v || 0 })).filter(u => u.v > 0).sort((a, b) => b.v - a.v).slice(0, 5) : [];
  const H = o.H || 1, other = L.other, avg = o.avg || 1, mL = L.m || o.hist.length && o.hist[o.hist.length - 1].m || 0;
  // dues per member: what members paid on average on the dues list, the same figure as every other section, so "short" and "covered" never disagree
  const avgR = avg;
  const now = { perHome: L.exp / H, regPerHome: L.reg / H, perMember: mL ? L.exp / mL : 0, duesPer: avg, needPer: mL ? Math.max(0, L.reg - other) / mL : 0, needM: Math.ceil(Math.max(0, L.reg - other) / avgR), m: mL };
  const ahead = o.base0.slice(0, 5).map(p => { const n = +p.y - +L.y, cost = L.reg * Math.pow(1 + rate, Math.max(0, n)), dues = p.m * avgR;
    return { y: p.y, cost, m: p.m, dues, left: dues + other - cost, need: Math.ceil(Math.max(0, cost - other) / avgR), per: p.m ? Math.max(0, cost - other) / p.m : 0 }; });
  const over = L.exp - L.inc, firstShort = ahead.find(a => a.left < 0);
  return { years: Y, L, Pv, F, g, rate, avgR, pairs: pairs.length, capped: rate !== g, kinds: kindsAll, ups, now, ahead, over, firstShort, other, regLeft: L.inc - L.exp + L.one, n: Y.length };
}

// Membership trends with no money in them (the public report shows these)
function memberTrends(M) {
  const H = M.S.hh.Total, rows = M.hist.map(h => ({ y: h.y, m: h.m, share: h.m / (H || 1), rr: h.prev ? h.renewed / h.prev : null, nw: h.nw, ev: (M.evByYear[h.y] || []).length }));
  const withR = rows.filter(r => r.rr != null), withN = rows.filter(r => r.nw != null);
  return { rows, H, r0: withR[0], r1: withR[withR.length - 1], avgNew: withN.length ? Math.round(withN.reduce((a, r) => a + r.nw, 0) / withN.length) : null, anyEv: rows.some(r => r.ev) };
}
// one line about money that a volunteer board can read in a breath
function finHead(F) {
  if (!F) return '';
  const { L } = F; return F.over > 0 ? `Over budget in ${L.y}: spending was ${money(F.over)} more than income` : `Under budget in ${L.y}: ${money(-F.over)} left over`;
}
function finWhy(F) {
  if (!F) return '';
  const { L, Pv } = F, top = L.ones.slice(0, 3).map(x => `${x.l} (${money(x.v)})`), regUp = Pv ? L.reg - Pv.reg : 0;
  const a = F.over > 0 ? (L.one >= F.over ? `Mostly one-off costs: ${top.join(', ')}. Without them, ${L.y} would have had ${money(F.regLeft)} left over, so this need not repeat every year.`
      : L.one ? `One-off costs (${money(L.one)}) explain part of it, but regular costs alone were ${F.regLeft < 0 ? money(-F.regLeft) + ' more than income' : 'close to income'}.` : `These were regular costs, so this will repeat unless income grows or costs come down.`) : '';
  const b = Pv && Pv.reg ? ` Regular yearly costs went ${regUp >= 0 ? 'up' : 'down'} ${money(Math.abs(regUp))} (${Math.round(100 * Math.abs(regUp) / Pv.reg)}%) from ${Pv.y}${F.ups.length && regUp > 0 ? `, most in ${F.ups.slice(0, 2).map(u => u.l.toLowerCase()).join(' and ')}` : ''}.` : '';
  return (a + b).trim();
}
function finHonest(F) {
  return F.n < 2 ? 'Only one year of money so far, so there is no trend yet: regular costs are kept at this year\'s level.'
    : F.n === 2 ? `Only two years of money so far, so the growth rate rests on one year's change and could easily be off. Each year you add makes it better.`
    : `Based on ${F.n} years of money (${F.F.y} to ${F.L.y}). The growth rate compares only costs that show up in both years, so a missing bill does not count as growth.`;
}
const rateTxt = F => F.rate ? `regular costs keep rising ${(Math.round(F.rate * 1000) / 10)}% a year${F.capped ? ' (kept at most 10%)' : ''}` : 'regular costs stay where they are';

// ---------- on-screen tab ----------
// Same story, same order as the PDF: summary, members, over the years, money, growth, plan, projection, dues, joining, owners, streets, cleanup.
// Savings year by year at today's pace and if half the homes joined, with the planned repairs.
// Money in the bank now: the newest "Savings in the bank" row of the HOA record (typed in on the Breakdown tab), else Settings "Savings".
// Planned repairs: every "Planned repair" row of the HOA record (each in its own year), plus Settings "Big cost"
// (e.g. "Genesee Road entrance roof, $25,000, 2030") if there is one.
const isPlan = e => /^planned/i.test(String(e.Type || '').trim());
const isBank = e => /^(starting balance|opening balance|in the bank|savings in the bank|bank balance|savings balance)/i.test(String(e.Type || '').trim());
const isTyped = e => /^typed in\b/i.test(String(e.Notes || '').trim());
// the kinds on the "Type in the money" form: [key, label, Type written in the record, what to write when "What" is left empty]
// Dues are not typed here: they come from the house list (what each household paid that year).
const MONEY_KINDS = [['bank', 'Starting balance (money in the bank)', 'Starting balance', 'Starting balance'],
  ['reg', 'Money out, regular (mowing, lights…)', 'Regular', 'Regular costs, total'], ['one', 'Money out, one-time repair', 'One-off', 'One-time repair'],
  ['plan', 'Planned repair (future)', 'Planned repair', 'Planned repair'], ['in', 'Other money in (interest, fundraisers…)', 'Income', 'Other income']];
const MK = k => MONEY_KINDS.find(x => x[0] === k);
const kindOfRow = e => isPlan(e) ? MK('plan') : isBank(e) ? MK('bank') : MONEY_KINDS.find(k => k[2].toLowerCase() === String(e.Type || '').trim().toLowerCase()) || null;
function savingsPlan(M, I, Y, recAll = []) {
  const nmb = v => +String(v || '').replace(/[^0-9.]/g, '') || 0, H = M.S.hh.Total;
  const banks = recAll.filter(e => isBank(e) && +e.year <= +Y && nmb(e.Amount) > 0)
    .sort((a, b) => a.year.localeCompare(b.year) || (Date.parse(a.Date) || 0) - (Date.parse(b.Date) || 0) || String(a.Notes || '').localeCompare(String(b.Notes || '')));
  const bank = banks[banks.length - 1], carried = bank ? (M.budget || []).filter(b => +b.y >= +bank.year && +b.y <= +Y).reduce((t, b) => t + b.inc - b.exp, 0) : 0;
  const sav0 = bank ? Math.round(nmb(bank.Amount) + carried) : nmb(I['Savings']);
  const savFrom = bank ? `starting balance of ${'$' + nmb(bank.Amount).toLocaleString('en-US')} at the start of ${bank.year}${carried ? `, ${carried >= 0 ? 'plus' : 'less'} ${'$' + Math.abs(Math.round(carried)).toLocaleString('en-US')} left over since` : ''}` : I['Savings'] ? 'from Settings' : '';
  const bc = String(I['Big cost'] || ''), bcAmt = Math.max(0, ...(bc.replace(/\b20\d\d\b/g, '').match(/\d[\d,]*(\.\d+)?/g) || []).map(nmb)),
    bcYear = +((bc.match(/\b20\d\d\b/g) || []).pop() || 0), bcName = bc.split(',')[0].replace(/\$.*/, '').trim() || 'A big repair';
  const all = [...(bcAmt && bcYear > +Y ? [{ amt: bcAmt, y: bcYear, name: bcName }] : []),
    ...recAll.filter(e => isPlan(e) && +e.year > +Y && nmb(e.Amount) > 0).map(e => ({ amt: nmb(e.Amount), y: +e.year, name: String(e.Item || '').trim() || 'A planned repair' }))].sort((a, b) => a.y - b.y);
  // the table runs to the last repair, at most 15 years ahead; repairs further out are named but not counted
  const yrs = Math.min(15, Math.max(5, all.length ? all[all.length - 1].y - Y : 0)), bigs = all.filter(x => x.y <= +Y + yrs), later = all.filter(x => x.y > +Y + yrs);
  const half2 = Math.ceil(H / 2), spend = M.spend, other = M.otherInc || 0;
  const left = (d, yy) => d + other - (yy ? M.costAt(yy) : spend); let a = sav0, b = sav0, c = sav0; const rows = [];
  for (let i = 1; i <= yrs; i++) { const yy = +Y + i, k = Math.min(i, M.base0.length) - 1, p = M.base0[k], q = M.proj[k], hits = bigs.filter(x => x.y === yy), cost = hits.reduce((s, x) => s + x.amt, 0);
    a += left(p.d, yy) - cost; b += left(Math.max(half2, p.m) * M.avg, yy) - cost; c += left(q.d, yy) - cost; rows.push({ y: yy, m: p.m, a, b, c, pm: q.m, hit: hits.length > 0, hits, cost }); }
  const nowLeft = left(M.S.dY.Total);
  // the hardest point: the repair year where savings at today's pace are lowest
  const atBig = bigs.length ? rows.filter(r => r.hit).reduce((w, r) => r.a < w.a ? r : w) : null;
  // what has to be saved each year to have every repair paid for by its year
  let cum = 0; const needPerYr = bigs.reduce((mx, x) => { cum += x.amt; return Math.max(mx, (cum - sav0) / (x.y - +Y)); }, 0);
  const moreM = bigs.length ? Math.max(0, Math.ceil((needPerYr - nowLeft) / (M.avg || 1))) : 0;
  return { sav0, savFrom, big: bigs.length ? bigs : null, bigs, later, rows, nowLeft, atBig, moreM, half2, spend, other };
}
// "Brick wall $30,000 in 2030, roof $25,000 in 2032"
const bigList = V => V.bigs.map(x => `${x.name} ${money(x.amt)} in ${x.y}`).join(', ');
// the Savings title: one repair names it, several say how far the plan reaches
function bigHead(V) {
  const r = V.atBig, short = r.a < 0, one = V.bigs.length === 1;
  return one ? `${V.bigs[0].name} in ${V.bigs[0].y}: ${short ? `savings would be ${money(-r.a)} short at today's pace` : "savings would cover it at today's pace"}`
    : `${V.bigs.length} planned repairs by ${V.bigs[V.bigs.length - 1].y}: ${short ? `savings would be ${money(-r.a)} short in ${r.y} at today's pace` : "savings would cover them at today's pace"}`;
}

// ---------- "Type in the money": a few fields for boards with no spreadsheet, and the list of what was typed ----------
// Typed rows go into the HOA record like uploaded ones (Notes "Typed in <when>"), so every money section uses them.
const MONEY_HINT = { in: "Money that is not dues: bank interest, a fundraiser, a grant. Dues come from the house list, so don't type them here.",
  reg: "Costs that come every year. One total for the year is fine. If your uploaded record already lists that year's bills, don't type the total too, or it counts twice.",
  one: 'A cost not expected every year, like storm cleanup or an emergency repair. It is left out of the yearly goal.',
  plan: 'A future cost, like a brick wall in 2030. It is not counted as spending: the Savings section checks whether savings can cover it.',
  bank: "What was in the bank at the start of that year. From there, each year's dues in and money out are added up to show savings now. The newest one counts." };
const MONEY_EX = { in: 'Bank interest', reg: 'Total spending', one: 'Storm cleanup', plan: 'Brick wall', bank: 'Bank account' };
const TRASH = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>';
const nowYear = () => new Date().getFullYear();
// check what was typed; returns { err } or the row to add
function checkMoney(kind, yearTxt, whatTxt, amtTxt) {
  const K = MK(kind) || MK('reg'), ny = nowYear(), plan = K[0] === 'plan';
  const amtS = String(amtTxt || '').replace(/[$,\s]/g, ''), amt = +amtS, yS = String(yearTxt || '').trim(), y = +yS;
  if (!/^\d{4}$/.test(yS) || y < 1950) return { err: `Type the year with four digits, like ${ny}.`, field: 'year' };
  if (plan && y <= ny) return { err: `A planned repair is for a coming year, like ${ny + 4}. For a repair already paid, choose "Money out, one-time repair".`, field: 'year' };
  if (plan && y > ny + 50) return { err: `Pick a year in the next 50 years.`, field: 'year' };
  if (!plan && y > ny) return { err: `${y} hasn't come yet. For a future cost, choose "Planned repair (future)".`, field: 'year' };
  if (!amtS || !/^\d*\.?\d+$/.test(amtS) || !(amt > 0)) return { err: 'Type the amount in dollars, like 4,500.', field: 'amt' };
  if (amt >= 1e7) return { err: 'That amount looks too big. Type it in dollars, like 4,500.', field: 'amt' };
  let what = String(whatTxt || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!what) what = K[3];
  if (K[0] === 'in' && /dues/i.test(what)) return { err: 'Dues come from the house list, so they are already counted. Type only money that is not dues here.', field: 'what' };
  return { kind: K[0], label: K[1].replace(/ \(.*\)$/, ''), type: K[2], year: yS, item: what, amt: Math.round(amt * 100) / 100 };
}
function moneyCard(rec, st, canAdd) {
  const ny = nowYear(), typed = rec.map((e, i) => ({ e, i })).filter(x => isTyped(x.e)).sort((a, b) => String(b.e.Notes).localeCompare(String(a.e.Notes)) || b.i - a.i);
  const kind = MK(st.mKind) ? st.mKind : 'reg', msg = st.mMsg; st.mMsg = null;
  const short = e => { const k = kindOfRow(e); return k ? k[1].replace(/ \(.*\)$/, '') : e.Type; };
  const amt = e => money(+String(e.Amount).replace(/[$,]/g, '') || 0);
  const others = rec.filter(e => !isTyped(e) && e.money).length;
  if (!canAdd && !typed.length) return '';
  return `<div class="up mny${typed.length ? '' : ' edit-only'}" id="bd-money"><div class="up-h"><span class="upn">3</span><h4>Type in the money</h4></div>
    <p class="edit-only"><b>No spreadsheet?</b> Type a year's total or one thing at a time. It is saved in the HOA record, and every money section above uses it.</p>
    ${canAdd ? `<form class="mny-f edit-only" data-money novalidate>
      <label class="mny-kind"><span>Kind</span><select name="kind">${MONEY_KINDS.map(k => `<option value="${k[0]}"${k[0] === kind ? ' selected' : ''}>${esc(k[1])}</option>`).join('')}</select></label>
      <label class="mny-yr"><span>Year</span><input name="year" inputmode="numeric" maxlength="4" autocomplete="off" value="${esc(st.mYear || (kind === 'plan' ? ny + 4 : ny))}"></label>
      <label class="mny-what"><span>What</span><input name="what" maxlength="80" autocomplete="off" placeholder="e.g. ${esc(MONEY_EX[kind])}"></label>
      <label class="mny-amt"><span>Amount ($)</span><input name="amt" inputmode="decimal" autocomplete="off" placeholder="e.g. 4,500"></label>
      <button type="submit" class="primary">Add</button>
    </form>
    <p class="small mny-hint edit-only">${esc(MONEY_HINT[kind])}</p>
    <p class="mny-msg${msg && msg.bad ? ' bad' : ''}" role="status">${msg ? esc(msg.t) : ''}</p>` : ''}
    ${typed.length ? `<h4 class="mt">Typed in so far, newest first</h4><div class="tw"><table class="t mny-t"><thead><tr><th>Year</th><th>Kind</th><th>What</th><th class="n">Amount</th><th class="edit-only" aria-label="Delete"></th></tr></thead><tbody>
      ${typed.map(({ e, i }) => `<tr><td>${esc(e.year)}</td><td>${esc(short(e))}</td><td>${esc(e.Item)}</td><td class="n">${amt(e)}</td><td class="edit-only">${canAdd ? `<button type="button" class="mic" data-mdel="${i}" title="Delete this entry" aria-label="Delete ${esc(e.year)} ${esc(e.Item)}">${TRASH}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${others ? `<p class="small edit-only">${plural(others, 'money row')} from your uploaded record ${others === 1 ? 'is' : 'are'} not listed here. Upload a new record to add more; "Remove" above takes the whole record away${typed.length ? ', typed entries too' : ''}.</p>` : ''}</div>`;
}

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
  const AR = ONE() ? [['Total', 'Overall']] : [['City', 'City'], ['Township', 'Township'], ['Total', 'Overall']];
  const CT = (c, t) => ONE() ? '' : `<td class="n">${c}</td><td class="n">${t}</td>`, aTh = ONE() ? '' : '<th>Area</th>', aTd = s => ONE() ? '' : `<td>${esc(s.area)}</td>`;

  // section titles that state the finding (the PDF slides use the same ones)
  const dM = P ? tot - S.mP.Total : 0;
  const tMembers = P ? (dM ? `${tot} members, ${dM > 0 ? 'up' : 'down'} ${Math.abs(dM)} from ${P}` : `${tot} members, the same as ${P}`) : `${tot} members in ${Y}`;
  const tYears = M.hist.length > 1 ? `From ${h0.m} members in ${h0.y} to ${tot} in ${Y}` : `${tot} members in ${Y}`;
  const tBudget = M.budget.length ? (M.breakEven > tot ? `Dues do not cover ${M.spendYear} spending yet` : `Dues cover ${M.spendYear} spending, with ${tot - M.breakEven} members to spare`) : '';
  const tPlay = M.planDiffers ? `With your plan, about ${lastP.m} members by ${lastP.y} (today's pace: ${last0.m})` : `At today's pace, membership levels off near ${M.steady0} households`;
  const nPlanMax = Math.max(1, ...M.plan.map(p => p.m));
  // the one goal (only with a money record): members needed to cover the regular yearly costs
  const g = M.goal, gNeg = v => v < 0 ? `<span class="neg">${money(-v)} short</span>` : `covers costs`;
  const gSay = () => g.ok ? `${g.need} paying members cover the ${M.spendWhat}; you have ${tot}, ${tot - g.need} to spare` : g.all ? `It takes ${g.need} members to cover the ${M.spendWhat}, more than all ${H} homes: dues have to go up too` : `${g.more} more members would cover the ${M.spendWhat}: it takes ${g.need}, and you have ${tot}`;

  const navItems = [['next', 'Next steps'], ['members', 'Members'], ['years', 'Over the years'], ...(M.budget.length ? (M.fin ? [['trends', 'Money'], ['budget', 'Savings']] : [['budget', 'Money']]) : []), ...(M.events.length ? [['events', 'Mailings and events']] : []),
    ['growth', 'Where to grow'], ['plan', 'Growth plan'], ['play', 'Play with the numbers'], ['dues', 'Dues'], ['predict', 'Who joins'], ['owners', 'Owners'], ['streets', 'All streets'], ['fix', 'Cleanup'], ['add', 'Add information']];

  el.innerHTML = `
  <div class="bd-hero">
    <div class="bd-top"><div><p class="kick">${esc((window.PLACE || {}).name || 'HOA')} · ${esc(Y)} membership review</p>
      <h2 class="bd-h">${tot} of ${H} households paid for ${esc(Y)} (${pct(tot, H)})</h2></div>
      ${(window.PLACE || {}).logo ? `<img class="bd-logo" src="${(window.PLACE || {}).logo}\" alt=\"\" width=\"56\" height=\"56\">` : ''}</div>
    <div class="kpis${g ? ' k5' : ''}">
      <div><b>${tot}</b><span>members in ${esc(Y)}</span>${P ? `<em>${sgn(dM) || '0'} vs ${esc(P)}</em>` : ''}</div>
      <div><b>${P ? pct(S.both.Total, S.mP.Total) : '-'}</b><span>of ${esc(P || 'last year')}'s members renewed</span>${P ? `<em>${S.both.Total} of ${S.mP.Total}</em>` : ''}</div>
      <div><b>${money(S.dY.Total)}</b><span>dues collected</span>${P ? `<em>${chg(S.dY.Total, S.dP.Total)} vs ${esc(P)}</em>` : ''}</div>
      <div><b>${H - tot}</b><span>households not yet members</span>${P ? `<em>${M.lapsed.length} of them paid in ${esc(P)}</em>` : ''}</div>
      ${g ? `<div><b>${g.need}</b><span>members needed to cover ${esc(M.spendWhat)}</span><em>${g.ok ? `you have ${tot}: covered` : g.all ? `more than all ${H} homes` : `you have ${tot}: ${g.more} short`}</em></div>` : ''}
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
    ${g ? (() => { const at = Math.min(1, g.need / (H || 1)); return `<div class="bd-goal"><p class="gl-t"><b>${esc(cap(gSay()))}.</b></p>
      <div class="gl-bar" role="img" aria-label="${tot} members of ${H} homes; ${g.need} needed"><span style="width:${100 * tot / (H || 1)}%"></span><i class="${at > .8 ? 'r' : at < .2 ? 'l' : ''}" style="left:${100 * at}%"><em>${g.need} needed</em></i></div>
      <p class="small">The bar is all ${H} homes; the filled part is today's ${tot} members. "Needed" is ${esc(M.spendWhat)} (${money(g.cost)} in ${esc(g.y)})${g.other ? `, less ${money(g.other)} of other income,` : ''} divided by ${money(g.per)}, what members paid on average.</p></div>`; })() : ''}
    <div class="cols2"><div class="tw"><table class="t"><thead><tr><th></th>${ONE() ? '' : '<th class="n">City</th><th class="n">Township</th>'}<th class="n">Total</th></tr></thead><tbody>
      <tr><td>Households on the list</td>${CT(S.hh.City, S.hh.Township)}<td class="n">${H}</td></tr>
      ${P ? `<tr><td>${esc(P)} members</td>${CT(S.mP.City, S.mP.Township)}<td class="n">${S.mP.Total}</td></tr>
      <tr><td>Did not renew</td>${CT('-' + S.lapsed.City, '-' + S.lapsed.Township)}<td class="n">-${S.lapsed.Total}</td></tr>
      <tr><td>New in ${esc(Y)}</td>${CT('+' + S.nw.City, '+' + S.nw.Township)}<td class="n">+${S.nw.Total}</td></tr>` : ''}
      <tr class="tot"><td>${esc(Y)} members</td>${CT(S.mY.City, S.mY.Township)}<td class="n">${tot}</td></tr>
</tbody></table></div>
      <div><h4>Share of households that are members</h4>${bars(AR.map(([a, l]) => ({ l, v: S.mY[a] / (S.hh[a] || 1), t: `${pct(S.mY[a], S.hh[a])} (${S.mY[a]} of ${S.hh[a]})`, hi: a === 'Total' })), { max: 1 })}
      ${P ? `<h4 class="mt">Renewal rate</h4>${bars(AR.map(([a, l]) => ({ l, v: S.both[a] / (S.mP[a] || 1), t: `${pct(S.both[a], S.mP[a])} (${S.both[a]} of ${S.mP[a]})`, hi: a === 'Total' })), { max: 1 })}` : ''}</div></div>
    ${P ? `<h4 class="mt">How ${esc(P)} became ${esc(Y)}, by household</h4>${legend([['k-mem', 'Paid both years'], ['k-new', `New in ${Y}`], ['k-lap', `Paid ${P}, not ${Y}`], ['k-never', 'Neither year']])}
      ${AR.map(([a, l]) => `<div class="stk-row"><span>${l} <span class="small">(${S.hh[a]})</span></span>${stack([{ k: 'k-mem', l: 'Paid both years', v: S.both[a] }, { k: 'k-new', l: `New in ${Y}`, v: S.nw[a] }, { k: 'k-lap', l: `Paid ${P}, not ${Y}`, v: S.lapsed[a] }, { k: 'k-never', l: 'Neither year', v: S.none[a] }], S.hh[a])}</div>`).join('')}` : ''}`)}

  ${sec('years', 'Over the years', tYears, `
    ${M.fin ? `<p class="lead">Members, the dues they paid, and the ${esc(M.spendWhat)} those dues have to cover, side by side. More members means more dues: the line on the chart is the ${g.need} members needed today.</p>` : ''}
    <div class="${M.fin ? 'yrs-money' : 'cols2'}"><div><h4>Members each year</h4><div class="cols">${g ? (() => { const mx = Math.max(1, g.need, ...M.hist.map(q => q.m)); return `<i class="gl-ln" style="bottom:${Math.round(140 * g.need / mx)}px"><em>${g.need} needed</em></i>`; })() : ''}${M.hist.map(h => { const mx = Math.max(1, ...(g ? [g.need] : []), ...M.hist.map(q => q.m)); return `<div class="col${h.y === Y ? ' now' : ''}"><b>${h.m}</b><span class="cb" style="height:${Math.max(4, Math.round(140 * h.m / mx))}px"></span></div>`; }).join('')}</div>
      <div class="cyrs">${M.hist.map(h => `<span${h.y === Y ? ' class="now"' : ''}>${esc(h.y)}</span>`).join('')}</div></div>
    <div class="tw"><table class="t"><thead><tr><th>Year</th><th class="n">Members</th><th class="n">Share of homes</th><th class="n">Renewed</th><th class="n">New</th><th class="n">${M.fin ? 'Dues in' : 'Dues'}</th>${M.fin ? '<th class="n">Regular costs out</th><th class="n">Dues vs costs</th>' : ''}</tr></thead><tbody>
    ${M.hist.map(h => { const fy = M.fin && M.fin.years.find(q => q.y === h.y), lf = fy ? h.d + fy.other - fy.reg : 0;
      return `<tr><td>${esc(h.y)}</td><td class="n">${h.m}</td><td class="n">${pct(h.m, H)}</td><td class="n">${h.renewed == null ? '-' : `${h.renewed} (${pct(h.renewed, h.prev)})`}</td><td class="n">${h.nw == null ? '-' : h.nw}</td><td class="n">${money(h.d)}</td>${M.fin ? `<td class="n">${fy ? money(fy.reg) : '-'}</td><td class="n">${fy ? (lf < 0 ? `<span class="neg">${money(-lf)} short</span>` : `${money(lf)} left`) : '-'}</td>` : ''}</tr>${M.events.length && (M.evByYear[h.y] || []).length ? `<tr class="ev"><td></td><td colspan="${M.fin ? 7 : 5}" class="small">Mailings and events: ${(M.evByYear[h.y] || []).map(e => esc(e.What || e.Type)).join(' · ')}</td></tr>` : ''}`; }).join('')}</tbody></table>
    ${M.hist.length < 3 ? `<p class="small">Only ${plural(M.hist.length, 'year')} of dues so far. Add older years' lists under "Add more information" and the trend and projections get much better.</p>` : ''}</div></div>`)}

  ${M.fin ? (() => { const F = M.fin, L = F.L, Pv = F.Pv, YS = F.years.slice(-3), mx = Math.max(1, ...F.years.slice(-5).flatMap(y => [y.inc, y.exp])), last = F.ahead[F.ahead.length - 1];
    const red = v => v < 0 ? ' style="color:var(--no)"' : '', lo = v => v < 0 ? `${money(-v)} short` : money(v), dPct = (a, b) => b ? `${a >= b ? '+' : '-'}${Math.round(100 * Math.abs(a - b) / b)}%` : '';
    const seg = (k, v, t) => v > 0 ? `<span class="${k}" style="width:${100 * v / mx}%" title="${esc(t)}: ${money(v)}"></span>` : '';
    return sec('trends', 'Money', finHead(F), `
    ${F.over > 0 ? `<div class="mt-warn"><b>Why ${esc(L.y)} went over</b><p>${esc(finWhy(F))}</p></div>` : `<p class="lead">${g ? `Dues and other income ${g.ok ? `cover the regular yearly costs with ${money(g.left)} to spare` : `fall ${money(g.gap)} short of the regular yearly costs`}${L.one + L.save ? `; one-off costs and savings took ${money(L.one + L.save)}` : ''}. ` : ''}${esc(finWhy(F)) || `Income covered spending in ${esc(L.y)}.`}</p>`}
    <div class="res mt4">
      <div><b>${money(L.reg)}</b><span>regular yearly costs in ${esc(L.y)}</span>${Pv && Pv.reg ? `<em>${dPct(L.reg, Pv.reg)} vs ${esc(Pv.y)}</em>` : ''}</div>
      <div><b>${money(L.one)}</b><span>one-off costs in ${esc(L.y)}</span><em>${L.ones.length ? `${plural(L.ones.length, 'item')}, not expected every year` : 'none this year'}</em></div>
      <div><b>${money(F.now.perHome)}</b><span>spent per home (all ${M.S.hh.Total})</span>${F.now.m ? `<em>${money(F.now.perMember)} per paying member</em>` : ''}</div>
      <div><b>${money(F.now.needPer)}</b><span>dues per member to cover regular costs</span>${F.now.m ? `<em>members paid ${money(F.now.duesPer)} on average</em>` : ''}</div>
    </div>
    <div class="cols2 mt">
      <div><h4>Money in and out each year</h4>${legend([['k-plan', 'Income'], ['k-mem', 'Regular costs'], ['k-lap', 'One-off costs'], ['k-pace', 'Put into savings']])}
        <div class="mt-yrs">${F.years.slice(-5).map(y => `<div class="mt-yr"><span class="py">${esc(y.y)}</span>
          <div class="pb"><span class="k-plan" style="width:${100 * y.inc / mx}%"></span><div class="mt-out">${seg('k-mem', y.reg, 'Regular costs')}${seg('k-lap', y.one, 'One-off costs')}${seg('k-pace', y.save, 'Put into savings')}</div></div>
          <span class="pv"><b>${money(y.inc)}</b> in<span${y.left < 0 ? ' class="neg"' : ''}>${money(y.exp)} out · ${y.left < 0 ? `over by ${money(-y.left)}` : `${money(y.left)} left`}</span></span></div>`).join('')}</div>
        ${F.ups.length ? `<h4 class="mt">Regular costs that grew the most since ${esc(Pv.y)}</h4>${bars(F.ups.map((u, i) => ({ l: u.l, v: u.v, t: `+${money(u.v)}${u.was ? ` (${dPct(u.was + u.v, u.was)})` : ' new'}`, hi: !i })))}` : ''}</div>
      <div><h4>Spending by kind</h4><div class="tw"><table class="t"><thead><tr><th></th>${YS.map(y => `<th class="n">${esc(y.y)}</th>`).join('')}${Pv ? '<th class="n">Change</th>' : ''}</tr></thead><tbody>
        ${F.kinds.map(k => { const a = L.kinds[k] || 0, b = Pv ? Pv.kinds[k] || 0 : 0; return `<tr><td>${esc(k)}</td>${YS.map(y => `<td class="n">${y.kinds[k] ? money(y.kinds[k]) : '-'}</td>`).join('')}${Pv ? `<td class="n">${a === b ? '-' : (a > b ? '+' : '-') + money(Math.abs(a - b))}</td>` : ''}</tr>`; }).join('')}
        <tr class="tot"><td>All spending</td>${YS.map(y => `<td class="n">${money(y.exp)}</td>`).join('')}${Pv ? `<td class="n">${L.exp >= Pv.exp ? '+' : '-'}${money(Math.abs(L.exp - Pv.exp))}</td>` : ''}</tr>
        <tr><td>Income</td>${YS.map(y => `<td class="n">${money(y.inc)}</td>`).join('')}${Pv ? `<td class="n">${L.inc >= Pv.inc ? '+' : '-'}${money(Math.abs(L.inc - Pv.inc))}</td>` : ''}</tr>
        <tr><td>Left over</td>${YS.map(y => `<td class="n"${red(y.left)}>${lo(y.left)}</td>`).join('')}${Pv ? '<td class="n"></td>' : ''}</tr></tbody></table></div>
        <p class="small">One-off costs are things like a storm or an emergency repair: the words in the record (storm, repair, replaced, emergency) mark them, unless the same cost shows up every year. Write "one-off" in the Type column to mark others.</p></div>
    </div>
    <h4 class="mt">The next ${F.ahead.length} years, if ${esc(rateTxt(F))}</h4>
    <p class="lead">Regular costs would be about <b>${money(last.cost)}</b> by ${esc(last.y)}. At today's pace, dues would bring ${money(last.dues)} that year, ${last.left >= 0 ? `leaving ${money(last.left)}` : `<b>${money(-last.left)} short</b>`}. ${F.firstShort ? (g && !g.ok ? 'Dues already fall short of regular costs, and the gap grows each year.' : `Dues stop covering regular costs in <b>${esc(F.firstShort.y)}</b>.`) : 'Dues keep covering regular costs every year.'}</p>
    <div class="tw"><table class="t"><thead><tr><th>Year</th><th class="n">Regular costs</th><th class="n">Members at today's pace</th><th class="n">Their dues</th><th class="n">Left over</th><th class="n">Members needed</th><th class="n">Dues per member needed</th></tr></thead><tbody>
      ${F.ahead.map(a => `<tr><td>${esc(a.y)}</td><td class="n">${money(a.cost)}</td><td class="n">${a.m}</td><td class="n">${money(a.dues)}</td><td class="n"${red(a.left)}>${lo(a.left)}</td><td class="n">${a.need}</td><td class="n">${money(a.per)}</td></tr>`).join('')}</tbody></table></div>
    <p class="small">"Their dues" and "Members needed" use ${money(F.avgR)} a member, what members paid on average in ${esc(Y)} on the dues list (the same figure everywhere on this page)${F.other ? `, counting ${money(F.other)} a year of other income` : ''}. One-off costs and money put into savings are left out, because they do not come every year: keep savings for surprises${L.one ? ` (${esc(L.y)} had ${money(L.one)} of them)` : ''}. ${esc(finHonest(F))} A guide, not a forecast.</p>`); })() : ''}

  ${M.budget.length ? sec('budget', M.fin ? 'Savings' : 'Money', M.fin ? (M.save.big ? bigHead(M.save) : `Savings over the next ${M.save.rows.length} years`) : tBudget, `
    ${M.fin ? '' : `<p class="lead">${esc(M.spendYear)} ${M.spendWhat} were ${money(M.spend)}${M.otherInc ? `, with ${money(M.otherInc)} of other income` : ''}. At ${money(M.avgPlan)} average dues that takes <b>${M.breakEven} paying members</b>; there are ${tot}.</p>
    <div class="cols2 money"><div class="tw"><table class="t"><thead><tr><th>Year</th><th class="n">Income</th><th class="n">of which dues</th><th class="n">Spending</th><th class="n">Left over</th></tr></thead><tbody>
    ${M.budget.map(b => `<tr><td>${esc(b.y)}</td><td class="n">${money(b.inc)}</td><td class="n">${money(b.dues)}</td><td class="n">${money(b.exp)}</td><td class="n">${money(b.inc - b.exp)}</td></tr>`).join('')}</tbody></table></div>
    <div>${M.topCosts.length ? `<h4>Biggest costs in ${esc(M.spendYear)}</h4>${bars(M.topCosts.map(([l, v]) => ({ l, v, t: money(v) })))}` : ''}</div></div>`}
    ${(() => { const V = M.save, f = v => v < 0 ? `${money(-v)} short` : money(v), mx = Math.max(1, V.sav0, ...V.rows.flatMap(r => [r.a, r.b]));
      return `${M.fin ? '' : '<h4>Can dues keep up?</h4>'}
      <p class="lead">Each year adds what dues and other income leave after the ${esc(M.spendWhat)} (or takes away what they miss by).${V.big ? ` ${V.bigs.length > 1 ? 'Planned repairs' : 'Planned repair'}: ${esc(bigList(V))}.${M.fin ? '' : V.atBig.a >= 0 ? ` At today's pace, savings would cover ${V.bigs.length > 1 ? 'them' : 'it'}.` : ` At today's pace, savings would be <b>${money(-V.atBig.a)} short</b>${V.bigs.length > 1 ? ` in ${V.atBig.y}` : ''}.`}${V.atBig.a < 0 && V.moreM ? ` About ${V.moreM} more members would close that gap in time.` : ''}` : ''}${V.later.length ? ` Not counted yet, more than 15 years out: ${esc(V.later.map(x => `${x.name} ${money(x.amt)} in ${x.y}`).join(', '))}.` : ''}</p>
      <div class="tw"><table class="t"><thead><tr><th>Year</th><th class="n">Members at today's pace</th><th class="n">Savings at today's pace</th><th class="n">Savings if half the homes (${V.half2}) joined</th>${M.planDiffers ? '<th class="n">Savings with your plan</th>' : ''}</tr></thead><tbody>
      <tr><td>${esc(Y)} <span class="small">now</span></td><td class="n">${tot}</td><td class="n">${V.sav0 ? money(V.sav0) : 'not given'}</td><td class="n"></td>${M.planDiffers ? '<td class="n"></td>' : ''}</tr>
      ${V.rows.map(r => `<tr><td>${r.y}${r.hit ? ` <b class="small">${esc(r.hits.map(x => x.name).join(', '))}, ${money(r.cost)}</b>` : ''}</td><td class="n">${r.m}</td><td class="n"${r.a < 0 ? ' style="color:#cf5540"' : ''}>${f(r.a)}</td><td class="n"${r.b < 0 ? ' style="color:#cf5540"' : ''}>${f(r.b)}</td>${M.planDiffers ? `<td class="n"${r.c < 0 ? ' style="color:#cf5540"' : ''}><b>${f(r.c)}</b></td>` : ''}</tr>`).join('')}</tbody></table></div>
      <p class="small">${V.sav0 ? `Savings now: ${money(V.sav0)}, ${esc(V.savFrom)}. ` : 'Type the money in the bank now under "Type in the money" below. '}${V.big ? '' : 'Add a planned repair there too, for example: Brick wall, $30,000, 2030. '}Planned repairs are not counted as spending.${M.fin && M.fin.rate ? `Regular costs grow ${Math.round(M.fin.rate * 1000) / 10}% a year, as under "Money".` : `Yearly costs are kept at the ${esc(M.spendYear)} level.`} ${M.planDiffers ? '' : 'Move the sliders under "Play with the numbers" (dues too) to add a "with your plan" column. '}A guide, not a forecast.</p>`; })()}`) : ''}

  ${M.events.length ? sec('events', 'Mailings and events', `${plural(M.events.length, 'letter or event', 'letters and events')} on record`, `
    <div class="tw"><table class="t"><thead><tr><th>Date</th><th>What</th><th>Type</th><th>Sent to</th><th class="n">How many</th><th class="n">Cost</th></tr></thead><tbody>
    ${M.events.map(e => `<tr><td>${esc(e.Date)}</td><td>${esc(e.What)}</td><td>${esc(e.Type)}</td><td>${esc(e['Sent to'])}</td><td class="n">${esc(e['How many'])}</td><td class="n">${e.Cost ? money(+String(e.Cost).replace(/[$,]/g, '') || 0) : ''}</td></tr>`).join('')}</tbody></table></div>
    <p class="small">The dues lists only say who paid in each year, not when, so this shows what happened each year rather than proving which mailing worked. Writing the date paid in Notes would make that possible.</p>`) : ''}

  ${sec('growth', 'Where growth can come from', `${plural(M.lapsed.length, 'lapsed member')} and ${plural(M.never.length, 'household')} that ${M.never.length === 1 ? 'has' : 'have'} never paid`, `
    <p class="lead">${M.lapsed.length} households paid in ${esc(P || '-')} but not yet in ${esc(Y)}; ${M.never.length} have not paid in either year. Lapsed members are the easiest to win back.</p>
    <h4>Streets with the most room to grow</h4>${legend([['k-mem', 'Members'], ['k-lap', 'Lapsed'], ['k-never', 'Never paid']])}
      <div class="tw"><table class="t"><thead><tr><th>Street</th>${aTh}<th class="n">Members</th><th class="n">Lapsed</th><th class="n">Never paid</th><th class="wbar"></th></tr></thead><tbody>
      ${M.opp.slice(0, 10).map(s => `<tr><td class="st">${esc(s.name)}</td>${aTd(s)}<td class="n">${s.mY} of ${s.hh}</td><td class="n">${s.lapsed}</td><td class="n">${s.never}</td><td class="wbar">${stack([{ k: 'k-mem', l: 'Members', v: s.mY }, { k: 'k-lap', l: 'Lapsed', v: s.lapsed }, { k: 'k-never', l: 'Never paid', v: s.never }].map(q => ({ ...q, v: q.v })), s.hh).replace('class="stk"', 'class="stk mini"')}</td></tr>`).join('')}</tbody></table></div>
      <div class="lapsed"><h4 class="mt">Lapsed in ${esc(Y)} (${M.lapsed.length})</h4>${list(M.lapsed, true)}</div>`)}

  ${sec('plan', 'Growth plan', M.plan.length ? `${M.plan[0].t}: the biggest single move` : 'The moves likely to add the most members', `
    <p class="lead">${g ? (g.gap ? (t => `Dues are <b>${money(g.gap)} a year short</b> of the ${esc(M.spendWhat)}: about ${g.more} more members${g.all ? `, more than the ${H - tot} homes not yet members, so dues have to rise too` : ''}. Each move shows how much of that gap it closes; together they add about ${t} members, ${t >= g.more ? 'enough to close it' : `about ${pct(Math.min(t, g.more), g.more)} of what is needed`}. `)(M.plan.reduce((a, p) => a + p.m, 0))
      : `Dues already cover the ${esc(M.spendWhat)}, so these moves build a cushion for rising costs. `) : ''}The moves likely to add the most members, biggest first. Each "if" is an example to aim for, not a promise. The Mailings tab already has the group for each.</p>
    <div class="plan">${M.plan.map((p, i) => `<div class="pl"><span class="pn">${i + 1}</span><div><b class="pl-t">${esc(p.t)}</b><p>${esc(cap(p.who))}. ${esc(p.how)}</p>
      ${ctx.openMail && p.key ? `<button class="link" data-mail="${esc(p.key)}">Open "${esc(p.grp)}" in Mailings</button>` : `<span class="small">Mailings group: ${esc(p.grp)}</span>`}</div>
      <div class="pl-gain"><b>+${p.m}</b><span class="pl-u">members</span><span class="pl-d">+${money(p.d)} a year</span>${p.share != null ? `<span class="pl-gap">closes ${pct(p.share, 1)} of the gap</span>` : ''}<span class="pl-bar"><i style="width:${100 * (p.share != null ? p.share : p.m / nPlanMax)}%"></i></span><span>${esc(p.if)}</span></div></div>`).join('')}
      <div class="pl"><span class="pn">$</span><div><b class="pl-t">Raise the usual dues</b><p>Raising the usual payment by ${money(M.duesUp.add)} adds about ${money(M.duesUp.d)} a year if every member stays. Some may not, so try it under "Play with the numbers" first.</p></div>
      <div class="pl-gain"><b>+${money(M.duesUp.d)}</b><span class="pl-u">a year</span>${M.duesUp.share != null ? `<span class="pl-gap">closes ${pct(M.duesUp.share, 1)} of the gap</span>` : ''}<span>if every member stays</span></div></div></div>`)}

  ${sec('play', 'Play with the numbers', tPlay, `
    <p class="lead">Move a slider to try out a plan. The chart, the numbers and the PDF all follow your settings. Grey is today's pace; gold is your plan.</p>
    <div class="play">
      <div class="res${g ? ' r2' : ''}">
        <div><b>${lastP.m}</b><span>members in ${lastP.y} with your plan</span><em>${sgn(lastP.m - last0.m) || '0'} vs today's pace</em></div>
        <div><b>${money(lastP.d)}</b><span>dues in ${lastP.y}</span><em>${chg(lastP.d, last0.d)} vs today's pace</em></div>
        <div><b>${M.steady}</b><span>where membership levels off</span><em>${pct(M.steady, H)} of all ${H} homes</em></div>
        ${g ? (() => { const fP = M.projMoney.find(q => q.left < 0), f0 = M.paceMoney.find(q => q.left < 0), pace = f0 ? `today's pace: short from ${f0.y}` : "today's pace covers them too";
          return fP ? `<div class="short"><b>Short in ${fP.y}</b><span>your plan's dues fall ${money(-fP.left)} short of the ${esc(M.spendWhat)} that year</span><em>${pace}</em></div>`
            : `<div><b>Covers costs</b><span>your plan's dues cover the ${esc(M.spendWhat)} every year to ${lastP.y}</span><em>${pace}</em></div>`; })() : ''}
      </div>
      <div class="knobs"><fieldset><legend>Keep the members you have</legend>
        ${sl('r', KNOBS.r, 50, 98, 1, Math.round(M.useR * 100), fmtP, `Today: ${today.r}%`)}
        ${sl('wb', KNOBS.wb, 0, 80, 5, Math.round(M.useWb * 100), fmtP, "Share of each year's non-renewers who come back the next year")}</fieldset>
      <fieldset><legend>Bring in new members</legend>
        ${sl('n', KNOBS.n, 0, 80, 1, M.useN, fmtN, `Today: about ${today.n} a year`)}
        ${sl('t', KNOBS.t, 0, 60, 1, M.useT, fmtN, `Starts from ${M.turnoverFrom}. Change it to what you see`)}
        ${sl('nj', KNOBS.nj, 0, 100, 5, Math.round(M.useNj * 100), fmtP, 'Of the homes sold each year')}</fieldset>
      <fieldset><legend>Dues</legend>
        ${sl('base', KNOBS.base, 40, 200, 5, M.useBase, fmtD, `Today: ${money(today.base)}. Members who pay more keep paying it.`)}
        ${sl('loss', KNOBS.loss, 0, 50, 5, Math.round((st.loss ?? 0) * 100), fmtP, 'Counts only when dues go up, in the first year. Nobody knows this number: try a few.')}
        ${M.save ? `<p class="small sl-money">${M.save.big ? `${M.save.bigs.length > 1 ? `Planned repairs, ${M.save.atBig.y}` : `${esc(M.save.bigs[0].name)} in ${M.save.bigs[0].y}`}: savings would be <b>${(r => r.c < 0 ? money(-r.c) + ' short' : money(r.c) + ' left')(M.save.atBig)}</b> with your plan (today's pace: ${(r => r.a < 0 ? money(-r.a) + ' short' : money(r.a) + ' left')(M.save.atBig)}).` : `Savings after ${M.save.rows.length} years with your plan: <b>${money(M.save.rows[M.save.rows.length - 1].c)}</b>.`} See "Money".</p>` : ''}</fieldset>
      <button type="button" id="bdReset"${M.planDiffers || M.useT !== M.turnover ? '' : ' disabled'}>Back to today's pace</button>
    </div><div class="pchart">
      <h4>Members each year (a full bar is all ${H} homes)</h4>${legend([['k-pace', "Today's pace"], ['k-plan', 'Your plan'], ...(g ? [['k-need', 'Members needed to cover costs']] : [])])}
      <div class="proj">${[{ y: Y, m: tot, d: S.dY.Total, now: 1, $: g && { need: g.need, left: g.left } }, ...M.proj.map((p, i) => ({ ...p, b: M.base0[i], $: g && M.projMoney[i] }))].map(p => `<div class="pr"><span class="py">${esc(p.y)}${p.now ? ' <span class="small">now</span>' : ''}</span>
        <div class="pb">${p.$ ? `<i class="need" style="left:${Math.min(100, 100 * p.$.need / H)}%" title="${p.$.need} members needed to cover costs"></i>` : ''}${p.now ? `<span class="k-mem" style="width:${100 * p.m / H}%"></span>` : `<span class="k-pace" style="width:${100 * p.b.m / H}%"></span><span class="k-plan" style="width:${100 * p.m / H}%"></span>`}</div>
        <span class="pv"><b>${p.m}</b> · ${money(p.d)}${p.now ? '' : `<span>today's pace ${p.b.m}</span>`}${p.$ ? `<span>${gNeg(p.$.left)}</span>` : ''}</span></div>`).join('')}</div>
      ${g ? `<p class="small">Each year compares the plan's dues with the ${esc(M.spendWhat)}${M.fin && M.fin.rate ? `, which grow ${Math.round(M.fin.rate * 1000) / 10}% a year as under "Money"` : ''}${g.other ? `, counting ${money(g.other)} of other income` : ''}. The mark on each bar is the members needed that year.</p>` : '<p class="small">Add the HOA record under "Add more information" to see whether dues cover spending.</p>'}
      <p class="small">Projections start from the change between ${esc(P || 'last year')} and ${esc(Y)} and assume people keep paying what they paid. Treat them as a guide, not a forecast.</p>
    </div></div>`, 'bd-play')}

  ${sec('dues', 'Dues', `${M.extraN} members paid more than ${money(M.base)}, adding ${money(M.extra)}`, `
    <p class="lead">${money(M.base)} is the usual payment. ${M.extraN} members (${pct(M.extraN, tot)}) paid more, which is ${pct(M.extra, S.dY.Total)} of all dues.${g && g.ok ? ` At ${money(M.base)}, today's ${tot} members cover the ${esc(M.spendWhat)}, with ${money(g.left)} to spare.` : ''}</p>
    ${g && !g.ok ? `<h4>${g.all ? 'Closing' : 'Two ways to close'} the ${money(g.gap)} gap</h4><div class="res r2 gap2">
      ${g.duesNeed ? `<div><b>${money(g.duesNeed)}</b><span>usual dues that would cover the ${esc(M.spendWhat)} with today's ${tot} members</span><em>now ${money(M.base)}, if every member stays</em></div>` : ''}
      <div><b>+${g.more}</b><span>${g.duesNeed ? 'or this many more members' : 'more members'} at today's ${money(M.base)} dues</span><em>${g.all ? `more than all ${H} homes, so not enough alone` : `${g.need} needed, you have ${tot}`}</em></div></div>` : ''}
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

  <details class="bd-sec bd-more" id="bd-streets"><summary><div><p class="kick">By street</p><h3>All ${S.streets.length} streets${ONE() ? '' : ', City and Township shown separately'}</h3></div><span class="sum-btn"><span class="c">Show the table</span><span class="o">Hide the table</span></span></summary>
    <div class="tw"><table class="t"><thead><tr><th>Street</th>${aTh}<th class="n">Households</th><th class="n">${esc(Y)} members</th><th class="n">Joined</th>${P ? `<th class="n">${esc(P)} members</th><th class="n">Change</th>` : ''}</tr></thead><tbody>
    ${S.streets.map(s => `<tr><td class="st">${esc(s.name)}</td>${aTd(s)}<td class="n">${s.hh}</td><td class="n">${s.mY}</td><td class="n">${pct(s.mY, s.hh)}</td>${P ? `<td class="n">${s.mP}</td><td class="n">${sgn(s.mY - s.mP) || '0'}</td>` : ''}</tr>`).join('')}</tbody></table></div>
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
        <p><b>What to upload:</b> one sheet, one row for each thing: the flower bill, the mowing, a letter, the picnic. Dues are not needed here: they come from the house list. Columns: Date, Item, Type, Amount, Sent to, How many, Notes. The picnic is one row: it is an event and a cost.</p>
        <p><span class="ftag">.xlsx</span><span class="ftag">.xls</span><span class="ftag">.csv</span></p>
        ${status(rec.length > 0, rec.length ? `Added: ${plural(rec.length, 'row')}, ${M.budget.length ? `money for ${M.budget.map(b => b.y).join(', ')}` : 'no money rows'}, ${plural(M.events.length, 'letter or event', 'letters or events')}` : 'Not added yet')}
        <div class="up-acts">${upBtn('record', rec.length ? 'Upload a new record' : 'Upload HOA record', '.xlsx,.xls,.xlsm,.csv')} <button class="link" data-tpl="record">Get a blank template</button>${rec.length ? ` <button class="link" data-clear="record">Remove</button>` : ''}</div></div>
    </div>
    ${moneyCard(rec, st, !!ctx.addMoney)}`)}`;
  const keepScroll = f => { const y = el.scrollTop; f(); el.scrollTop = y; };
  el.querySelectorAll('[data-pdf]').forEach(b => b.onclick = () => ctx.pdf(b.dataset.pdf));
  el.querySelector('#bdYear').onchange = e => { st.Y = e.target.value; ['r', 'n', 'wb', 't', 'nj', 'base', 'loss'].forEach(k => st[k] = undefined); render(el, ctx, st); };
  const scale = { r: 100, wb: 100, nj: 100, loss: 100 };
  el.querySelectorAll('[data-k]').forEach(i => {
    const k = i.dataset.k, out = el.querySelector(`[data-out="${k}"]`), f = k === 'base' ? fmtD : scale[k] ? fmtP : fmtN;
    i.oninput = () => { out.textContent = f(+i.value); };
    i.onchange = () => { st[k] = +i.value / (scale[k] || 1); keepScroll(() => render(el, ctx, st)); };
  });
  el.querySelector('#bdReset').onclick = () => { ['r', 'n', 'wb', 't', 'nj', 'base', 'loss'].forEach(k => st[k] = undefined); keepScroll(() => render(el, ctx, st)); };
  // the bar lights up the section you are reading
  { const nav = el.querySelector('.bd-nav'), btns = nav ? [...nav.querySelectorAll('[data-jump]')] : [];
    const spy = () => { if (!nav || !el.isConnected || el.hidden) return; const line = nav.getBoundingClientRect().bottom + 24; let cur = null;
      btns.forEach(b => { const t = el.querySelector('#bd-' + b.dataset.jump); if (t && t.getBoundingClientRect().top <= line) cur = b; });
      if (!cur && btns.length) cur = btns[0];
      btns.forEach(b => b.classList.toggle('on', b === cur));
      if (cur && cur !== nav._cur) { nav._cur = cur; const nr = nav.getBoundingClientRect(), br = cur.getBoundingClientRect();
        if (br.left < nr.left || br.right > nr.right - 28) nav.scrollTo({ left: nav.scrollLeft + br.left - nr.left - nr.width / 3, behavior: 'smooth' }); } };
    let raf = 0; const onScroll = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; spy(); }); };
    if (!G._bdSpy) { G._bdSpy = true; el.addEventListener('scroll', () => G._bdSpyFn && G._bdSpyFn(), { passive: true }); window.addEventListener('scroll', () => G._bdSpyFn && G._bdSpyFn(), { passive: true }); }
    G._bdSpyFn = onScroll; spy(); }
  el.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => { const t = el.querySelector('#bd-' + b.dataset.jump); if (t) { if (t.tagName === 'DETAILS') t.open = true; t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
  el.querySelectorAll('[data-mail]').forEach(b => b.onclick = () => ctx.openMail(b.dataset.mail || undefined));
  el.querySelectorAll('[data-up]').forEach(i => i.onchange = () => { const f = i.files[0]; i.value = ''; if (f && ctx.upload) ctx.upload(i.dataset.up, f); });
  el.querySelectorAll('[data-tpl]').forEach(b => b.onclick = () => ctx.template && ctx.template(b.dataset.tpl));
  el.querySelectorAll('[data-clear]').forEach(b => b.onclick = () => ctx.clearExtra && ctx.clearExtra(b.dataset.clear));
  // Type in the money
  const mf = el.querySelector('[data-money]');
  if (mf) { const F = mf.elements, msg = el.querySelector('.mny-msg'), hint = el.querySelector('.mny-hint');
    F.kind.onchange = () => { const k = F.kind.value, y = +F.year.value, ny = nowYear(); st.mKind = k;
      if (k === 'plan' && y <= ny) F.year.value = ny + 4; else if (k !== 'plan' && y > ny) F.year.value = ny;
      F.what.placeholder = 'e.g. ' + MONEY_EX[k]; hint.textContent = MONEY_HINT[k]; msg.textContent = ''; };
    mf.onsubmit = ev => { ev.preventDefault(); const v = checkMoney(F.kind.value, F.year.value, F.what.value, F.amt.value);
      if (v.err) { msg.textContent = v.err; msg.classList.add('bad'); F[v.field].focus(); return; }
      st.mKind = v.kind; st.mYear = v.year; st.mMsg = { t: `Added: ${v.year}, ${v.label}, ${v.item}, ${money(v.amt)}.` }; st.mFocus = true;
      ctx.addMoney(v); };
    if (st.mFocus) { st.mFocus = false; F.what.focus({ preventScroll: true }); } }
  el.querySelectorAll('[data-mdel]').forEach(b => b.onclick = () => ctx.dropMoney && ctx.dropMoney(rec[+b.dataset.mdel]));
  return M;
}

// ---------- PDF presentation (landscape, no names) ----------
// Every slide: gold top bar, gold kicker, a title that states the finding, an optional grey line under it, content, footer.
const C = { ink: '#1f2933', text: '#3d4852', mute: '#6b7280', line: '#e5e7eb', soft: '#f7f5f0', amber: '#e0a000', red: '#cf5540', bar: '#eceef0', pace: '#b3bac2', green: '#1fa65a', gold: '#ffbd59', goldInk: '#9a6410', black: '#000000' };
const PW = 792, PH = 612, PM = 48, PCW = PW - 2 * PM, BOT = PH - 44;
function deck(doc, M, maps, opt = {}) {
  // the HOA's own colour from its logo (index.html brandFromLogo), else the default gold
  const B = (typeof window !== 'undefined' && window.BRAND) || null; setBrand(B); C.gold = B ? B.fill : '#ffbd59'; C.goldInk = B ? B.ink : '#9a6410'; C.onGold = B ? (B.on === '#fff' ? '#ffffff' : '#111111') : '#111111'; C.goldHi = B ? B.hi : '#ffbd59';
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
      didParseCell: d => { if (d.section === 'head') d.cell.styles.halign = (o.left || [0]).includes(d.column.index) ? 'left' : 'right'; // headers line up with their numbers
        if (d.section === 'body' && (o.bold || []).includes(d.row.index)) d.cell.styles.fontStyle = 'bold'; },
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
  const AR = ONE() ? [['Overall', 'Total']] : [['City', 'City'], ['Township', 'Township'], ['Overall', 'Total']];
  const noA = r => ONE() ? r.filter((_, i) => i !== 1) : r, noCT = r => ONE() ? [r[0], r[3]] : r;  // drop the Area column / the City and Township columns
  const dM = P ? tot - S.mP.Total : 0;
  const lastP = M.proj[M.proj.length - 1], last0 = M.base0[M.base0.length - 1];
  // the one goal: members needed to cover the regular yearly costs. The public report says it in members only, never in dollars.
  const g = M.goal, gP = g && !g.all ? g : null, gPub = gP ? (g.ok ? `It takes about ${g.need} member households to cover the neighborhood's yearly upkeep, and we have ${tot}. Thank you!` : `It takes about ${g.need} member households to cover the neighborhood's yearly upkeep; we have ${tot}, so ${g.more} more would do it.`) : '';
  const gBoard = g ? (g.ok ? `${g.need} paying members cover the ${M.spendWhat}; there are ${tot}, ${tot - g.need} to spare.` : g.all ? `It takes ${g.need} members to cover the ${M.spendWhat}, more than all ${H} homes: dues have to go up too.` : `${g.more} more members would cover the ${M.spendWhat}: it takes ${g.need}, and there are ${tot}.`) : '';

  // 1 Title
  n++; doc.setFillColor(C.black); doc.rect(0, 0, PW, PH, 'F'); doc.setFillColor(C.gold); doc.rect(0, 0, PW, 8, 'F');
  if (maps.logo) doc.addImage(maps.logo, 'PNG', PW - PM - 140, 56, 140, 140);
  T(((window.PLACE || {}).name || 'HOA').toUpperCase(), PM, 104, { s: 11, b: 1, c: C.goldHi });
  T(`${Y} Membership ${pub ? 'Report' : 'Review'}`, PM, 156, { s: 44, b: 1, c: '#ffffff' });
  T((window.PLACE || {}).sub || '', PM, 188, { s: 15, c: '#e5e7eb' });
  T(`${tot} of ${H} households paid for ${Y} (${pct(tot, H)}). Prepared ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}.`, PM, 210, { s: 12, c: '#9aa5b1' });
  { const ks = [{ v: tot, l: `members in ${Y}`, d: P ? `${sgn(dM) || '0'} vs ${P}` : '' }, { v: P ? pct(S.both.Total, S.mP.Total) : '-', l: `of ${P || 'last year'}'s members renewed`, d: P ? `${S.both.Total} of ${S.mP.Total}` : '' },
      pub ? (gP ? { v: g.need, l: 'member households cover the yearly upkeep', d: g.ok ? `we have ${tot}: covered` : `we have ${tot}: ${g.more} to go` } : { v: pct(tot, H), l: 'of households are members', d: `${tot} of ${H}` }) // the public report has no money in it
        : { v: money(S.dY.Total), l: 'dues collected', d: P ? `${S.dY.Total >= S.dP.Total ? '+' : '-'}${money(Math.abs(S.dY.Total - S.dP.Total))} vs ${P}` : '' },
      pub ? { v: H - tot, l: 'neighbors not yet members', d: 'every one is welcome to join' } : g ? { v: g.need, l: `members needed to cover ${M.spendWhat}`, d: g.ok ? `there are ${tot}: covered` : g.all ? `more than all ${H} homes` : `there are ${tot}: ${g.more} short` } : { v: H - tot, l: 'households not yet members', d: P ? `${M.lapsed.length} of them paid in ${P}` : '' }];
    const gp = 14, w = (PCW - gp * 3) / 4;
    ks.forEach((k, i) => { const x = PM + i * (w + gp); doc.setFillColor('#1a1a1a'); doc.roundedRect(x, 262, w, 112, 10, 10, 'F'); doc.setFillColor(C.gold); doc.rect(x + 16, 262, 28, 3, 'F');
      T(k.v, x + 16, 310, { s: 34, b: 1, c: '#ffffff' }); T(k.l, x + 16, 334, { s: 10.5, c: '#cbd5dc', w: w - 28 }); if (k.d) T(k.d, x + 16, 358 + (wrap(k.l, w - 28, 10.5).length > 1 ? 9 : 0), { s: 10, b: 1, c: C.goldHi }); }); }
  { const showYears = M.hist.length > 2 || (!pub && M.budget.length) || M.events.length;
    const tr = M.hist.length >= 2 ? ['Membership trends'] : [];
    const parts = pub ? ['The map', 'Members', ...(M.hist.length >= 2 ? ['Over the years'] : [...(showYears ? ['Over the years'] : []), 'Where membership is heading']), 'Streets', 'Help your neighbors join']
      : ['What to do next', 'Members', ...tr, ...(M.fin ? ['Money trends and the next years'] : []), 'Where growth can come from', 'Growth plan', 'Where membership is heading', 'Dues', 'What predicts joining', 'Streets, follow-up and owners'];
    T('INSIDE', PM, 430, { s: 9, b: 1, c: C.goldHi }); const cw = PCW / 4;
    parts.forEach((p, i) => { const x = PM + (i % 4) * cw, yy = 456 + Math.floor(i / 4) * 26; T(String(i + 1).padStart(2, '0'), x, yy, { s: 10, b: 1, c: C.goldHi }); T(p, x + 22, yy, { s: 10.5, c: '#e5e7eb', w: cw - 30 }); }); }
  doc.setDrawColor('#333333'); doc.setLineWidth(0.6); doc.line(PM, 530, PW - PM, 530);
  T(pub ? `For neighbors: no addresses or owner names, and no street with fewer than 5 homes is shown on its own. Numbers from the HOA dues list.${(opt.info || {})['Website'] ? ` More at ${opt.info['Website']}.` : ''}` : 'For the board: has addresses and owner names. Do not share outside the board. Numbers from the HOA dues list.', PM, 552, { s: 9.5, c: pub ? '#9aa5b1' : C.gold });

  // 2 Map
  slide((window.PLACE || {}).sub || (window.PLACE || {}).name || 'The neighborhood', `${tot} of ${H} households are members in ${Y}`);
  { const mh = BOT - y, mw = Math.min(PCW * 0.64, mh * maps.member.w / maps.member.h), ih = mw * maps.member.h / maps.member.w;
    doc.addImage(maps.member.url, 'JPEG', PM, y, mw, ih);
    const lx = PM + mw + 28, lw2 = PCW - mw - 28; let ly = y + 4;
    H4('On the map', lx, ly + 6); ly += 22;
    if (pub) { T('Each street is shaded by its share of members:', lx, ly + 4, { s: 10.5, c: C.text, w: lw2 }); ly += 20; SHADES.forEach(([c, l]) => { doc.setFillColor(c); doc.roundedRect(lx, ly, 14, 14, 3, 3, 'F'); T(l, lx + 22, ly + 11, { s: 11.5 }); ly += 24; }); }
    else [[C.green, `Paid for ${Y}`, tot], [C.red, `Not paid for ${Y}`, H - tot]].forEach(([c, l, v]) => { doc.setFillColor(c); doc.roundedRect(lx, ly, 14, 14, 3, 3, 'F'); T(l, lx + 22, ly + 11, { s: 11.5 }); T(v, lx + lw2, ly + 11, { s: 13, b: 1, a: 'right' }); ly += 26; });
    if (!ONE()) { doc.setDrawColor(C.ink); doc.setLineWidth(1.5); doc.setLineDashPattern([5, 3], 0); doc.line(lx, ly + 7, lx + 14, ly + 7); doc.setLineDashPattern([], 0); T('City / Township line', lx + 22, ly + 11, { s: 11.5 }); ly += 44; } else ly += 18;
    T((window.PLACE || {}).credits || '', lx, y + ih - 14, { s: 8, c: C.mute, w: lw2 }); }

  // 3 Actions: the text size shrinks until every step fits (board only)
  if (!pub) { slide('Summary', 'What to do next'); const avail = BOT - y, tw = PCW - 64; let fs = 16, L, sum;
    for (; fs >= 11; fs -= 0.5) { L = M.actions.map(a => wrap(a, tw, fs)); sum = L.reduce((s, l) => s + Math.max(30, l.length * fs * 1.3), 0); if (sum + (M.actions.length - 1) * 14 <= avail) break; }
    const g = Math.min(44, Math.max(10, (avail - sum) / Math.max(1, M.actions.length - 1)));
    L.forEach((l, i) => { const h = Math.max(30, l.length * fs * 1.3);
      doc.setFillColor(C.gold); doc.circle(PM + 15, y + 15, 15, 'F'); T(i + 1, PM + 15, y + 20, { s: 13, b: 1, c: C.onGold, a: 'center' });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(fs); doc.setTextColor(C.ink); doc.text(l, PM + 48, y + 15 + fs * 0.35 - (l.length > 1 ? fs * 0.6 : 0));
      y += h + g; if (i < L.length - 1) { doc.setDrawColor(C.line); doc.setLineWidth(0.6); doc.line(PM + 48, y - g / 2, PW - PM, y - g / 2); } }); }

  // 4 Members: the table, the shares, and how last year became this year
  slide('Members', P ? (dM ? `${tot} members, ${dM > 0 ? 'up' : 'down'} ${Math.abs(dM)} from ${P}` : `${tot} members, the same as ${P}`) : `${tot} members in ${Y}`,
    [P ? `${pct(S.both.Total, S.mP.Total)} of ${P}'s members renewed and ${S.nw.Total} households joined for the first time. ${S.lapsed.Total} from ${P} have not renewed yet.` : '', pub ? gPub : gBoard].filter(Boolean).join(' '));
  { const top = y, rowsT = [['Households on the list', S.hh.City, S.hh.Township, H]];
    if (P) rowsT.push([`${P} members`, S.mP.City, S.mP.Township, S.mP.Total], ['Did not renew', '-' + S.lapsed.City, '-' + S.lapsed.Township, '-' + S.lapsed.Total], [`New in ${Y}`, '+' + S.nw.City, '+' + S.nw.Township, '+' + S.nw.Total]);
    rowsT.push([`${Y} members`, S.mY.City, S.mY.Township, tot]);
    const tEnd = table(noCT(['', 'CITY', 'TOWNSHIP', 'TOTAL']), rowsT.map(noCT), { w: half, y: top - 8, bold: [rowsT.length - 1] });
    H4('Share of households that are members', rx, top, half);
    let r = brows(rx, top + 12, half, AR.map(([l, a]) => ({ l, v: S.mY[a] / (S.hh[a] || 1), t: `${pct(S.mY[a], S.hh[a])} (${S.mY[a]} of ${S.hh[a]})`, hi: a === 'Total' })), { max: 1, lw: 70, vw: 96 });
    if (pub ? gP : g) { const bw = half - 70 - 96 - 10, gx = rx + 70 + bw * Math.min(1, g.need / (H || 1)), gy = r - 22; doc.setFillColor('#ffffff'); doc.rect(gx - 2.4, gy - 3, 4.8, 18, 'F'); doc.setFillColor(C.ink); doc.rect(gx - 1.2, gy - 3, 2.4, 18, 'F');
      T(`${g.need} needed`, Math.min(gx, rx + 70 + bw - 2), gy + 23, { s: 7.5, b: 1, c: C.ink, a: g.need / (H || 1) > 0.8 ? 'right' : 'center' }); r += 6; }
    if (P) { H4('Renewal rate', rx, r + 14, half); r = brows(rx, r + 26, half, AR.map(([l, a]) => ({ l, v: S.both[a] / (S.mP[a] || 1), t: `${pct(S.both[a], S.mP[a])} (${S.both[a]} of ${S.mP[a]})`, hi: a === 'Total' })), { max: 1, lw: 70, vw: 96 }); }
    if (P) { y = Math.max(tEnd, r) + 30; H4(`How ${P} became ${Y}, by household`, PM, y); leg([[C.ink, 'Paid both years'], [C.gold, `New in ${Y}`], [C.red, `Paid ${P}, not ${Y}`], [C.bar, 'Neither year']], PM + 250, y);
      y += 14; const rh = Math.min(40, (BOT - y) / 3);
      AR.forEach(([l, a]) => { T(l, PM, y + 15, { s: 11, b: 1 }); T(`${S.hh[a]} homes`, PM, y + 28, { s: 8.5, c: C.mute });
        stackBar(PM + 96, y + 2, PCW - 96, 24, [{ v: S.both[a], c: C.ink }, { v: S.nw[a], c: C.goldHi, tc: C.onGold }, { v: S.lapsed[a], c: C.red }, { v: S.none[a], c: C.bar, tc: C.mute }], S.hh[a]); y += rh; }); } }

  // 5 Over the years, money, mailings (only with more than two years, a budget or a record of mailings). The public report shows no money.
  const bud = pub ? [] : M.budget;
  if ((M.hist.length > 2 || bud.length || M.events.length) && !(M.hist.length >= 2 && (pub || M.fin || !bud.length))) {
    const h0 = M.hist[0];
    slide('Over the years', M.hist.length > 1 ? `From ${h0.m} members in ${h0.y} to ${tot} in ${Y}` : pub ? 'Members and events' : 'Money in and out',
      bud.length ? (M.breakEven > tot ? `Dues do not cover ${M.spendYear} spending yet: it takes about ${M.breakEven} paying members, and there are ${tot}.` : `Dues cover ${M.spendYear} spending: about ${M.breakEven} paying members are enough, and there are ${tot}.`) : '');
    const evTop = M.events.length ? note(`Mailings and events. ${Object.entries(M.evByYear).sort().map(([yr, es]) => `${yr}: ${es.map(e => e.What || e.Type).join(', ')}`).join('. ')}.`.slice(0, 600)) : BOT;
    const lw3 = bud.length ? half : PCW * 0.42, top = y;
    H4('Members each year', PM, top, lw3);
    const cEnd = colChart(PM, top + 10, lw3, Math.min(170, (evTop - top) * 0.45), M.hist.map(h => ({ l: h.y, v: h.m, hi: h.y === Y })));
    const histTbl = (x, yy, w) => table(['YEAR', 'MEMBERS', 'RENEWED', 'NEW', ...(pub ? [] : ['DUES'])], M.hist.map(h => [h.y, h.m, h.renewed == null ? '-' : `${h.renewed} (${pct(h.renewed, h.prev)})`, h.nw == null ? '-' : h.nw, ...(pub ? [] : [money(h.d)])]), { x, w, y: yy, fs: 9 });
    if (bud.length) {
      histTbl(PM, cEnd + 16, half);
      H4('Money in and out', rx, top, half);
      const bEnd = table(['YEAR', 'INCOME', 'OF WHICH DUES', 'SPENDING', 'LEFT OVER'], M.budget.map(b => [b.y, money(b.inc), money(b.dues), money(b.exp), money(b.inc - b.exp)]), { x: rx, w: half, y: top + 6, fs: 9 });
      if (M.topCosts.length) { H4(`Biggest costs in ${M.spendYear}`, rx, bEnd + 26, half); brows(rx, bEnd + 38, half, M.topCosts.map(([l, v], i) => ({ l, v, t: money(v), hi: !i })), { lw: half * 0.4, vw: 70 }); }
    } else histTbl(PM + lw3 + 32, top - 8, PCW - lw3 - 32);
  }

  // 5c Membership trends, no money (both reports): share of homes, renewal rate, new members, letters and events, and the look ahead
  if (M.hist.length >= 2) { const TR = M.trend, hs = TR.rows.slice(-6), r0 = TR.r0, r1 = TR.r1;
    slide(pub ? 'Over the years' : 'Membership trends', r0 && r1 && r0 !== r1 ? `Renewals went from ${pct(r0.rr, 1)} in ${r0.y} to ${pct(r1.rr, 1)} in ${r1.y}` : `${pct(tot, H)} of homes belong${TR.avgNew != null ? `, with about ${TR.avgNew} new members a year` : ''}`,
      M.hist.length < 3 ? 'Only two years of lists so far, so these are first signs rather than trends. Each older list you add makes them clearer.' : `${M.hist.length} years of dues lists, ${M.hist[0].y} to ${Y}. Shares are of today's ${H} homes.`);
    const nt = note(!pub ? `"Where membership is heading" carries these on at today's pace. A guide, not a forecast.` : `The look ahead keeps renewals and new members going as they did from ${P || 'last year'} to ${Y}: about ${M.steady0} members (${pct(M.steady0, H)} of homes) in the long run. A guide, not a forecast.`);
    const tiles = [['Members each year', hs.map(h => ({ l: h.y, v: h.m, hi: h.y === Y }))],
      ['Share of homes that are members', hs.map(h => ({ l: h.y, v: h.share, t: pct(h.share, 1), hi: h.y === Y }))],
      ...(hs.some(h => h.rr != null) ? [['Members who renewed', hs.filter(h => h.rr != null).map(h => ({ l: h.y, v: h.rr, t: pct(h.rr, 1), hi: h.y === Y }))]] : []),
      ...(hs.some(h => h.nw != null) ? [['New members each year', hs.filter(h => h.nw != null).map(h => ({ l: h.y, v: h.nw, hi: h.y === Y }))]] : []),
      ...(TR.anyEv ? [['Letters and events each year', hs.filter(h => h.y >= (hs.find(q => q.ev) || {}).y).map(h => ({ l: h.y, v: h.ev, hi: h.y === Y }))]] : []),
      ...(pub ? [["Members ahead at today's pace", [{ l: Y, v: tot, hi: 1 }, ...M.base0.slice(0, 5).map(b => ({ l: b.y, v: b.m }))]]] : [])];
    const cw3 = (PCW - 32) / 3, rowsN = Math.ceil(tiles.length / 3), th = (nt - 14 - y - 14 * (rowsN - 1)) / rowsN;
    tiles.forEach(([t, items], i) => { const x = PM + (i % 3) * (cw3 + 16), yy = y + Math.floor(i / 3) * (th + 14); tile(x, yy, cw3, th);
      T(t, x + 14, yy + 20, { s: 10, b: 1, w: cw3 - 28 }); colChart(x + 14, yy + 28, cw3 - 28, th - 34, items); }); }

  // 5d Money trends and the next years (board only: the public report has no money in it)
  if (M.fin && !pub) { const F = M.fin, L = F.L, Pv = F.Pv, lo = v => v < 0 ? `${money(-v)} short` : money(v);
    slide('Money trends', finHead(F), finWhy(F));
    const nt = note(`Regular costs come every year (mowing, insurance, lights). One-off costs are things like a storm or an emergency repair, marked by words in the record such as storm, repair or replaced. ${finHonest(F)}`);
    const top = y, ys = F.years.slice(-3), mx = Math.max(1, ...ys.flatMap(q => [q.inc, q.exp])), lw = 40, vw = 104, bwid = half - lw - vw - 8;
    H4('Money in and out each year', PM, top, half); leg([[C.gold, 'Income'], [C.ink, 'Regular'], [C.red, 'One-off'], [C.pace, 'Savings']], PM, top + 16);
    ys.forEach((q, i) => { const cy = top + 30 + i * 38; T(q.y, PM, cy + 12, { s: 10.5, b: 1 });
      doc.setFillColor(C.gold); doc.rect(PM + lw, cy, Math.max(2, bwid * q.inc / mx), 9, 'F');
      let cx = PM + lw; [[q.reg, C.ink], [q.one, C.red], [q.save, C.pace]].forEach(([v, c]) => { if (v > 0) { const w = bwid * v / mx; doc.setFillColor(c); doc.rect(cx, cy + 12, w, 9, 'F'); cx += w + 1; } });
      T(`${money(q.inc)} in`, PM + half, cy + 8, { s: 9.5, b: 1, a: 'right' }); T(`${money(q.exp)} out · ${q.left < 0 ? 'over by ' + money(-q.left) : money(q.left) + ' left'}`, PM + half, cy + 20, { s: 8.5, c: q.left < 0 ? C.red : C.mute, a: 'right' }); });
    const kt = top + 30 + ys.length * 38 + 14; H4('Spending by kind', PM, kt, half);
    table(['', ...ys.map(q => q.y), ...(Pv ? ['CHANGE'] : [])], [...F.kinds.map(k => { const a = L.kinds[k] || 0, b = Pv ? Pv.kinds[k] || 0 : 0; return [k, ...ys.map(q => q.kinds[k] ? money(q.kinds[k]) : '-'), ...(Pv ? [a === b ? '-' : (a > b ? '+' : '-') + money(Math.abs(a - b))] : [])]; }),
      ['All spending', ...ys.map(q => money(q.exp)), ...(Pv ? [(L.exp >= Pv.exp ? '+' : '-') + money(Math.abs(L.exp - Pv.exp))] : [])], ['Income', ...ys.map(q => money(q.inc)), ...(Pv ? [''] : [])], ['Left over', ...ys.map(q => lo(q.left)), ...(Pv ? [''] : [])]],
      { x: PM, w: half, y: kt + 4, fs: 8, pad: 2.6, bold: [F.kinds.length] });
    const cards = [[`Regular costs, ${L.y}`, money(L.reg) + (Pv && Pv.reg ? `  (${L.reg >= Pv.reg ? '+' : '-'}${Math.round(100 * Math.abs(L.reg - Pv.reg) / Pv.reg)}%)` : '')], [`One-off costs, ${L.y}`, L.one ? money(L.one) : 'none'],
      [`Spent per home (${H})`, `${money(F.now.perHome)}${F.now.m ? ` · ${money(F.now.perMember)} a member` : ''}`], ['Dues a member to cover regular costs', `${money(F.now.needPer)} (paid: ${money(F.now.duesPer)})`]];
    const cw = (half - 10) / 2; cards.forEach(([l, v], i) => { const x = rx + (i % 2) * (cw + 10), yy = top + Math.floor(i / 2) * 58; tile(x, yy, cw, 50); T(l, x + 10, yy + 17, { s: 8, c: C.mute, w: cw - 20 }); fitT(v, x + 10, yy + 38, cw - 20, 12.5); });
    let ry = top + 128; if (F.ups.length) { H4(`Regular costs that grew most since ${Pv.y}`, rx, ry, half); brows(rx, ry + 12, half, F.ups.map((u, i) => ({ l: u.l, v: u.v, t: `+${money(u.v)}`, hi: !i })), { lw: half * 0.5, vw: 56, gap: 20, fs: 8.5 }); ry += 24 + F.ups.length * 20; }
    if (L.ones.length && ry + 20 + Math.min(4, L.ones.length) * 20 < nt - 10) { H4(`One-off costs in ${L.y}`, rx, ry + 8, half); brows(rx, ry + 20, half, L.ones.slice(0, 4).map(o2 => ({ l: o2.l, v: o2.v, t: money(o2.v), c: C.red })), { lw: half * 0.5, vw: 56, gap: 20, fs: 8.5 }); }

    const last = F.ahead[F.ahead.length - 1];
    slide('The next years', F.firstShort ? (g && !g.ok ? `Dues already fall short of regular costs, and if ${rateTxt(F)} the gap grows` : `If ${rateTxt(F)}, dues stop covering them in ${F.firstShort.y}`) : `If ${rateTxt(F)}, dues keep covering them through ${last.y}`,
      `Regular costs would be about ${money(last.cost)} by ${last.y}. At today's pace, dues would bring ${money(last.dues)} that year: ${last.left >= 0 ? money(last.left) + ' left over' : money(-last.left) + ' short'}.`);
    const nt2 = note(`One-off costs and money put into savings are left out, because they do not come every year: keep savings for surprises${L.one ? ` (${L.y} had ${money(L.one)} of them)` : ''}. Dues use ${money(F.avgR)} a member, what members paid on average in ${Y}${F.other ? `, counting ${money(F.other)} a year of other income` : ''}. ${finHonest(F)} A guide, not a forecast.`);
    const top2 = y, bw2 = PCW * 0.5, rws = [{ y: L.y, cost: L.reg, dues: L.dues, left: L.inc - L.exp + L.one, now: 1 }, ...F.ahead], mx2 = Math.max(1, ...rws.flatMap(r => [r.cost, r.dues])), rh = Math.min(48, (nt2 - 16 - top2 - 26) / rws.length), lw2 = 52, vw2 = 96, bb = bw2 - lw2 - vw2 - 8;
    H4('Regular costs and dues each year', PM, top2, bw2); leg([[C.ink, 'Regular costs'], [C.gold, "Dues at today's pace"]], PM, top2 + 16);
    rws.forEach((r, i) => { const cy = top2 + 28 + i * rh + rh / 2; T(r.y, PM, cy + 3.5, { s: 10.5, b: 1 }); if (r.now) T('now', PM + 30, cy + 3.5, { s: 8, c: C.mute });
      doc.setFillColor(C.ink); doc.rect(PM + lw2, cy - 9, Math.max(2, bb * r.cost / mx2), 8, 'F'); doc.setFillColor(C.gold); doc.rect(PM + lw2, cy + 1, Math.max(2, bb * r.dues / mx2), 8, 'F');
      T(money(r.cost), PM + bw2, cy - 2, { s: 9.5, b: 1, a: 'right' }); T(r.left < 0 ? `${money(-r.left)} short` : `${money(r.left)} left`, PM + bw2, cy + 9, { s: 8.5, c: r.left < 0 ? C.red : C.mute, a: 'right' }); });
    const tx = PM + bw2 + 28, tw2 = PCW - bw2 - 28; H4('What it takes each year', tx, top2, tw2);
    table(['YEAR', 'MEMBERS AT PACE', 'MEMBERS NEEDED', 'DUES A MEMBER NEEDED'], F.ahead.map(a => [a.y, a.m, a.need, money(a.per)]), { x: tx, w: tw2, y: top2 + 6, fs: 9.5 }); }

  // 5b Can dues keep up? Savings year by year at today's pace and if half the homes joined, with the planned repairs
  // (savings now and planned repairs: typed in on the Breakdown tab, or Settings: Savings, Big cost)
  if (M.budget.length && !pub) {
    const { sav0, big, bigs, rows: rows0, nowLeft, atBig, moreM, half2, spend, other } = M.save, usePlan = !pub && M.planDiffers;
    const rows = usePlan ? rows0.map(r => ({ ...r, b: r.c })) : rows0;
    slide('Can dues keep up?', big ? bigHead(M.save) : `Savings over the next ${rows.length} years`,
      `Each year adds what dues and other income leave after the ${M.spendWhat}${M.fin && M.fin.rate ? ', as they grow' : ''}.${big ? ` ${bigs.length > 1 ? 'Planned repairs' : 'Planned repair'}: ${bigList(M.save)}.${atBig.a < 0 && moreM ? ` About ${moreM} more members would close that gap in time.` : ''}` : ''}${usePlan && big ? ` With the plan: ${atBig.c < 0 ? money(-atBig.c) + ' short' : 'covered'}.` : ''}`);
    const nt = note(`${sav0 ? '' : 'Savings not given, so this starts at $0. '}${big ? 'Planned repairs are not counted as spending. ' : ''}${M.fin ? 'Regular yearly costs' : 'Yearly costs'} start at the ${M.spendYear} level of ${money(spend)}${M.fin && M.fin.rate ? ` and grow ${Math.round(M.fin.rate * 1000) / 10}% a year` : ''}${M.fin ? ' (one-off costs and savings left out)' : ''}${other ? `, with ${money(other)} a year of other income` : ''}. "Today's pace" is membership if renewals and new members keep going as they did from ${P || 'last year'} to ${Y}. A guide, not a forecast.`);
    const bw = PCW * 0.62, lw = 66, vw = 110, barW = bw - lw - vw - 10, top = y;
    H4('Savings at the end of each year', PM, top, bw); leg([[C.pace, "Today's pace"], [C.gold, usePlan ? `With the plan (usual dues ${money(M.useBase)})` : `If half the homes (${half2}) were members`]], PM, top + 18);
    const mx = Math.max(1, sav0, ...rows.flatMap(r => [r.a, r.b])), all = [{ y: Y, a: sav0, b: sav0, now: 1 }, ...rows], rh = Math.min(46, (nt - 18 - top - 30) / all.length);
    all.forEach((r, i) => { const cy = top + 30 + i * rh + rh / 2;
      T(r.y, PM, cy + 3.5, { s: 11, b: 1 }); if (r.now) T('now', PM + 32, cy + 3.5, { s: 8.5, c: C.mute }); if (r.hit) T('cost', PM + 32, cy + 3.5, { s: 8.5, b: 1, c: C.red });
      doc.setFillColor(C.bar); doc.roundedRect(PM + lw, cy - 10, barW, 20, 4, 4, 'F');
      const bar = (v, c, yy, h) => { doc.setFillColor(v < 0 ? C.red : c); doc.roundedRect(PM + lw, yy, Math.max(5, barW * Math.min(1, Math.abs(v) / mx)), h, 3, 3, 'F'); };
      if (r.now) bar(r.a, C.ink, cy - 10, 20); else { bar(r.a, C.pace, cy - 9, 8); bar(r.b, C.gold, cy + 1, 8); }
      const f = v => v < 0 ? `${money(-v)} short` : money(v);
      T(f(r.a), PM + bw, cy - 1, { s: 10.5, b: 1, a: 'right', c: r.a < 0 ? C.red : C.ink }); if (!r.now) T(`${usePlan ? 'plan' : 'half'}: ${f(r.b)}`, PM + bw, cy + 11, { s: 8.5, c: r.b < 0 ? C.red : C.mute, a: 'right' }); });
    if (big) rows.forEach((q, i) => { if (!q.hit) return; const cy = top + 30 + (i + 1) * rh; doc.setDrawColor(C.red); doc.setLineWidth(0.8); doc.setLineDashPattern([3, 2], 0); doc.line(PM + lw, cy, PM + lw + barW, cy); doc.line(PM + lw, cy + rh, PM + lw + barW, cy + rh); doc.setLineDashPattern([], 0); });
    const ox = PM + bw + 26, ow = PCW - bw - 26;
    const cards = [[`Yearly costs (${M.spendYear})`, money(spend)], ['Members needed to cover them', `${M.breakEven} (there are ${tot})`], ['Left over each year now', nowLeft >= 0 ? money(nowLeft) : `${money(-nowLeft)} short`], ['Savings now', sav0 ? money(sav0) : 'not given'],
      ...(big ? [[bigs.length > 1 ? `To pay for ${bigs.length} repairs (${money(bigs.reduce((s, x) => s + x.amt, 0))}) by ${bigs[bigs.length - 1].y}` : `To have ${money(bigs[0].amt)} by ${bigs[0].y}`, moreM ? `about ${moreM} more members` : 'on track today']] : [['Each new member adds', `about ${money(M.avg)} a year`]])];
    H4('In short', ox, top, ow); const ch = Math.min(52, (nt - 18 - top - 12 - 6 * (cards.length - 1)) / cards.length);
    cards.forEach(([l, v], i) => { const yy = top + 12 + i * (ch + 6), last = i === cards.length - 1; doc.setFillColor(last ? C.black : C.soft); doc.roundedRect(ox, yy, ow, ch, 6, 6, 'F');
      T(l, ox + 12, yy + ch / 2 - 3, { s: 8.5, c: last ? '#cbd5dc' : C.mute, w: ow - 24 }); T(v, ox + 12, yy + ch / 2 + 12, { s: 13, b: 1, c: last ? C.goldHi : C.ink }); });
  }

  // 6 Where growth can come from (board only)
  if (!pub) { slide('Where growth can come from', `${M.lapsed.length} lapsed members and ${M.never.length} households that have never paid`, 'Lapsed members, who paid last year but not this year, are the easiest to win back.');
  const gw = PCW * 0.46;
  if (maps.opp) { const ih = BOT - y - 22, iw = Math.min(gw, ih * maps.opp.w / maps.opp.h); doc.addImage(maps.opp.url, 'JPEG', PM, y, iw, iw * maps.opp.h / maps.opp.w);
    leg(pub ? SHADES.map(([c, l]) => [c, l.replace(' are members', '')]) : [[C.green, 'Member'], [C.amber, `Paid ${P || 'last year'}, not ${Y}`], ['#9aa5b1', 'Never paid']], PM, y + iw * maps.opp.h / maps.opp.w + 16); }
  { const x = PM + gw + 28, w = PCW - gw - 28; H4('Streets with the most room to grow', x, y, w);
    const tEnd = table(noA(['STREET', 'AREA', 'MEMBERS', 'LAPSED', 'NEVER PAID']), M.opp.slice(0, 12).map(s => noA([s.name, s.area, `${s.mY} of ${s.hh}`, s.lapsed, s.never])), { x, w, y: y + 6, left: ONE() ? [0] : [0, 1], fs: 9, pad: 3.5 });
    const th = 62, ty = Math.max(tEnd + 18, BOT - th);
    if (ty + th <= BOT) { const tw2 = (w - 12) / 2; [[M.lapsed.length, `paid in ${P || 'last year'} but not yet ${Y}: send a personal note`], [M.never.length, 'have never paid: send a street letter and event invite']].forEach(([v, l], i) => { const tx = x + i * (tw2 + 12); tile(tx, ty, tw2, th); T(v, tx + 14, ty + 28, { s: 22, b: 1, c: i ? C.ink : C.red }); T(l, tx + 14, ty + 44, { s: 9, c: C.text, w: tw2 - 24 }); }); } } }

  // 7 Growth plan: one card per move, spread over the slide (board only)
  const nPlanMax = Math.max(1, ...M.plan.map(p => p.m));
  if (!pub) { const gap = g && g.gap, gs = sh => sh != null ? `closes ${pct(sh, 1)} of the gap` : '';
  slide('Growth plan', M.plan.length ? `${M.plan[0].t}: the biggest single move` : 'The moves likely to add the most members',
    `${gap ? `Dues are ${money(g.gap)} a year short of the ${M.spendWhat}, about ${g.more} members${g.all ? ' (more than the homes left, so dues have to rise too)' : ''}; each move shows how much of that gap it closes. ` : g ? `Dues already cover the ${M.spendWhat}; these moves build a cushion. ` : ''}Biggest first. Each "if" is an example to aim for, not a promise. The Mailings tab already has the group for each.`);
  { const items = [...M.plan.map((p, i) => ({ n: String(i + 1), t: p.t, body: `${cap(p.who)}. ${p.how}`, foot: `${p.if}. Mailings group: ${p.grp}.`, big: `+${p.m}`, s1: gap ? `members · ${gs(p.share)}` : 'members', s2: `+${money(p.d)} a year`, frac: p.share != null ? p.share : p.m / nPlanMax })),
      { n: '$', t: 'Raise the usual dues', body: `Raising the usual payment by ${money(M.duesUp.add)} adds about ${money(M.duesUp.d)} a year if every member stays. Some may not, so test it with "Play with the numbers" first.`, big: `+${money(M.duesUp.d)}`, s1: gap ? `a year · ${gs(M.duesUp.share)}` : 'a year', s2: 'if every member stays' }];
    const gw2 = 150, tw = PCW - 56 - gw2 - 20, avail = BOT - y; let fs = 10.5, hs, sum;
    for (; fs >= 8.5; fs -= 0.5) { hs = items.map(it => 32 + wrap(it.body, tw, fs).length * fs * 1.25 + (it.foot ? wrap(it.foot, tw, fs - 1).length * (fs - 1) * 1.25 + 2 : 0) + 12); sum = hs.reduce((a, b) => a + b, 0); if (sum + (items.length - 1) * 8 <= avail) break; }
    const g = 8, extra = Math.max(0, Math.min(18, (avail - sum - g * (items.length - 1)) / items.length));
    items.forEach((it, i) => { const h = hs[i] + extra, top = y, pad = 12 + extra / 2; tile(PM, top, PCW, h);
      doc.setFillColor(it.n === '$' ? C.ink : C.gold); doc.circle(PM + 26, top + pad + 12, 13, 'F'); T(it.n, PM + 26, top + pad + 16.5, { s: 12, b: 1, c: it.n === '$' ? C.gold : '#111111', a: 'center' });
      T(it.t, PM + 52, top + pad + 11, { s: 13, b: 1, w: tw }); const bl = wrap(it.body, tw, fs); doc.setTextColor(C.text); doc.text(bl, PM + 52, top + pad + 28);
      if (it.foot) { const fl = wrap(it.foot, tw, fs - 1); doc.setTextColor(C.mute); doc.text(fl, PM + 52, top + pad + 28 + bl.length * fs * 1.25 + 2); }
      const gx = PW - PM - 16; T(it.big, gx, top + pad + 18, { s: 22, b: 1, c: C.goldInk, a: 'right' }); T(it.s1, gx, top + pad + 32, { s: 9, c: C.mute, a: 'right' }); T(it.s2, gx, top + pad + 46, { s: 10, b: 1, a: 'right' });
      if (it.frac != null) { doc.setFillColor(C.bar); doc.rect(gx - 120, top + pad + 54, 120, 5, 'F'); doc.setFillColor(C.gold); doc.rect(gx - 120 * it.frac, top + pad + 54, 120 * it.frac, 5, 'F'); }
      y += h + g; }); } }

  // 8 Outlook
  const planOn = M.planDiffers && !pub;
  if (!pub || M.hist.length < 2) {
  slide('Where membership is heading', planOn ? `With the plan, about ${lastP.m} members by ${lastP.y} (today's pace: ${last0.m})` : `At today's pace, membership levels off near ${M.steady0} households`,
    planOn ? `Grey is today's pace; gold is the plan set on the right. A full bar is all ${H} homes.` : pub ? `If renewals and new members keep going as they did from ${P || 'last year'} to ${Y}. A full bar is all ${H} homes.` : `Today's pace, with the settings on the right. A full bar is all ${H} homes.`);
  { const gOn0 = g && !pub, nt = note(pub ? `This is a guide based on one year's change, not a forecast.`
      : `Each extra renewal adds about ${money(M.avg)} a year.${gOn0 ? ` "Short" and "covers costs" compare each year's dues with the ${M.spendWhat}${M.fin && M.fin.rate ? `, growing ${Math.round(M.fin.rate * 1000) / 10}% a year` : ''}.` : ''} Starts from the change between ${P || 'last year'} and ${Y}, so treat this as a guide, not a forecast.`);
    const bw = pub ? PCW : PCW * 0.62, lw = 66, vw = 120, barW = bw - lw - vw - 10, top = y;
    const gOn = g && !pub; // board: each year's dues against the regular costs, with a mark for the members needed
    if (planOn || gOn) { leg([...(planOn ? [[C.pace, "Today's pace"], [C.gold, 'With the plan']] : []), ...(gOn ? [[C.ink, 'Members needed to cover costs']] : [])], PM + lw, top); }
    const rows = [{ y: Y, m: tot, d: S.dY.Total, now: 1, $: gOn && { need: g.need, left: g.left } }, ...(pub ? M.base0.map(b => ({ ...b, b })) : M.proj.map((p, i) => ({ ...p, b: M.base0[i], $: gOn && M.projMoney[i] })))], rh = Math.min(58, (nt - 18 - top - 14) / rows.length);
    rows.forEach((p, i) => { const ry = top + 14 + i * rh, cy = ry + rh / 2;
      T(p.y, PM, cy + 3.5, { s: 11, b: 1 }); if (p.now) T('now', PM + 32, cy + 3.5, { s: 8.5, c: C.mute });
      doc.setFillColor(C.bar); doc.roundedRect(PM + lw, cy - 11, barW, 22, 4, 4, 'F');
      if (p.now) { doc.setFillColor(C.ink); doc.roundedRect(PM + lw, cy - 11, Math.max(6, barW * p.m / H), 22, 4, 4, 'F'); }
      else if (planOn) { doc.setFillColor(C.pace); doc.roundedRect(PM + lw, cy - 9, Math.max(6, barW * p.b.m / H), 8, 3, 3, 'F'); doc.setFillColor(C.gold); doc.roundedRect(PM + lw, cy + 1, Math.max(6, barW * p.m / H), 8, 3, 3, 'F'); }
      else { doc.setFillColor(C.pace); doc.roundedRect(PM + lw, cy - 11, Math.max(6, barW * p.m / H), 22, 4, 4, 'F'); }
      if (p.$) { const nx = PM + lw + barW * Math.min(1, p.$.need / H); doc.setFillColor('#ffffff'); doc.rect(nx - 2.4, cy - 14, 4.8, 28, 'F'); doc.setFillColor(C.ink); doc.rect(nx - 1.2, cy - 14, 2.4, 28, 'F'); }
      T(`${p.m} members`, PM + bw, cy - 1, { s: 11, b: 1, a: 'right' }); if (!pub) T(`${money(p.d)} dues${p.$ ? (p.$.left < 0 ? ` · ${money(-p.$.left)} short` : ' · covers costs') : ''}${!p.now && planOn ? ` · pace ${p.b.m}` : ''}`, PM + bw, cy + 11, { s: 8.5, c: p.$ && p.$.left < 0 ? C.red : C.mute, a: 'right' }); });
    if (!pub) { const ox = PM + bw + 26, ow = PCW - bw - 26;
    const cards = [[KNOBS.r, pct(M.useR * 100, 100)], [KNOBS.n, M.useN], [KNOBS.wb, pct(M.useWb * 100, 100)], [KNOBS.nj, `${pct(M.useNj * 100, 100)} of ${M.useT}`], [KNOBS.base, money(M.useBase)], ...(gOn ? [['Members needed to cover costs', `${g.need} now (there are ${tot})`]] : []), ['Membership levels off near', `${M.steady} (${pct(M.steady, H)} of homes)`]];
    H4(M.planDiffers ? 'The plan' : "Today's pace", ox, top, ow);
    const ch = Math.min(52, (nt - 18 - top - 12 - 6 * (cards.length - 1)) / cards.length);
    cards.forEach(([l, v], i) => { const yy = top + 12 + i * (ch + 6), last = i === cards.length - 1; doc.setFillColor(last ? C.black : C.soft); doc.roundedRect(ox, yy, ow, ch, 6, 6, 'F');
      T(l, ox + 12, yy + ch / 2 - 3, { s: 8.5, c: last ? '#cbd5dc' : C.mute, w: ow - 24 }); T(v, ox + 12, yy + ch / 2 + 12, { s: 13, b: 1, c: last ? C.goldHi : C.ink }); }); } } }

  // 9 Dues (board only: the public report has no money in it)
  if (!pub) { slide('Dues', `${M.extraN} members paid more than ${money(M.base)}, adding ${money(M.extra)}`, `${money(M.base)} is the usual payment. Extra giving is ${pct(M.extra, S.dY.Total)} of all dues.${!g ? '' : g.ok ? ` At ${money(M.base)}, today's ${tot} members cover the ${M.spendWhat}.` : g.all ? ` More members alone cannot close the ${money(g.gap)} gap (it takes ${g.need}, more than all ${H} homes)${g.duesNeed ? `; usual dues of ${money(g.duesNeed)} would, with today's ${tot} members` : ''}.` : ` Two ways to close the ${money(g.gap)} gap: ${g.duesNeed ? `usual dues of ${money(g.duesNeed)} with today's ${tot} members, or ` : ''}${g.more} more members at ${money(M.base)}.`}`);
  { const nt = note(pub ? `Thank you to every member, and especially the ${M.extraN} who gave more than the usual ${money(M.base)}.` : 'The "higher payment" table assumes everyone renews at the new amount, which may not hold.'), top = y;
    // public: amounts only a few members paid are grouped, so no one's payment stands out
    const amts = pub ? (() => { const big = M.amounts.filter(a => a.c >= 5), rest = M.amounts.filter(a => a.c < 5), more = rest.filter(a => a.v > M.base).reduce((t, a) => t + a.c, 0), less = rest.filter(a => a.v < M.base).reduce((t, a) => t + a.c, 0);
        return [...(less ? [{ l: `Under ${money(M.base)}`, v: 0, c: less }] : []), ...big.map(a => ({ ...a, l: money(a.v) })), ...(more ? [{ l: `Other amounts over ${money(M.base)}`, v: M.base + 1, c: more }] : [])]; })() : M.amounts.map(a => ({ ...a, l: money(a.v) }));
    H4(`What members paid in ${Y}`, PM, top, half); leg([[C.ink, 'The usual payment'], [C.gold, 'Paid more']], PM + 170, top);
    brows(PM, top + 14, half, amts.map(a => ({ l: a.l, v: a.c, t: `${a.c}`, hi: a.v > M.base })), { gap: Math.min(26, (nt - 16 - top - 14) / Math.max(1, amts.length)), lw: pub ? 120 : 60, vw: 36 });
    const e = pub ? top - 28 : (H4('If the usual payment were higher', rx, top, half), table(['USUAL PAYMENT', 'DUES, SAME MEMBERS', 'CHANGE'], M.scen.map(s => [money(s.min), money(s.total), s.total === S.dY.Total ? '-' : '+' + money(s.total - S.dY.Total)]), { x: rx, w: half, y: top + 6 }));
    if (P) { H4(`Dues${ONE() ? '' : ' by area'}, ${P} and ${Y}`, rx, e + 28, half); const ch2 = a => (S.dY[a] >= S.dP[a] ? '+' : '-') + money(Math.abs(S.dY[a] - S.dP[a]));
      const dr = AR.map(([l, a]) => [a, money(S.dP[a]), money(S.dY[a]), ch2(a)]); table(['', P, Y, 'CHANGE'], dr, { x: rx, w: half, y: e + 34, bold: [dr.length - 1] }); } } }

  // 10 What predicts joining (board only)
  if (!pub) { slide('What predicts joining', M.predictHead, 'Share of households that are members in each group. Each chart is checked for whether its difference is bigger than chance.');
  { const cw3 = (PCW - 32) / 3, rows2 = Math.ceil(M.factors.length / 3), th = (BOT - y - 14 * (rows2 - 1)) / rows2;
    M.factors.forEach((f, i) => { const x = PM + (i % 3) * (cw3 + 16), yy = y + Math.floor(i / 3) * (th + 14); tile(x, yy, cw3, th);
      const tl = wrap(f.title, cw3 - 28, 11, 1); doc.setTextColor(C.ink); doc.text(tl, x + 14, yy + 22); const dy = (tl.length - 1) * 13;
      const tag = f.gap == null ? 'TOO FEW TO COMPARE' : f.real ? 'REAL DIFFERENCE' : f.gap >= 8 ? 'MAYBE: TOO FEW HOMES' : 'NO REAL DIFFERENCE'; T(tag, x + 14, yy + 36 + dy, { s: 7.5, b: 1, c: f.real ? C.goldInk : C.mute });
      const best = Math.max(...f.rows.map(r => r.hh ? r.m / r.hh : 0));
      const end = brows(x + 14, yy + 50 + dy, cw3 - 28, f.rows.map(r => ({ l: r.label, v: r.hh ? r.m / r.hh : 0, t: pct(r.m, r.hh), hi: f.real && r.hh && r.m / r.hh === best })), { max: 1, lw: (cw3 - 28) * 0.5, vw: 32, gap: 26, fs: 8.5 });
      T(f.finding, x + 14, Math.max(end + 8, yy + th - 30), { s: 8.5, c: C.text, w: cw3 - 28 }); }); } }

  // 11 Streets
  const bigSt = S.streets.filter(s => s.hh >= 5), small = S.streets.filter(s => s.hh < 5);
  const smallRow = small.length ? { name: `${small.length} small streets together`, area: '', hh: small.reduce((t, s) => t + s.hh, 0), mY: small.reduce((t, s) => t + s.mY, 0), mP: small.reduce((t, s) => t + (s.mP || 0), 0) } : null;
  const stRows = pub ? [...bigSt, ...(smallRow && smallRow.hh >= 5 ? [smallRow] : [])] : S.streets;
  slide('By street', pub ? `Streets with 5 or more homes${smallRow ? '; smaller streets are added together' : ''}` : `All ${S.streets.length} streets${ONE() ? '' : ', City and Township shown separately'}`,
    pub ? 'How many households on each street are members. Is your street near the top?' : '');
  { const many = stRows.length > 26; table(noA(['STREET', 'AREA', 'HOUSEHOLDS', `${Y} MEMBERS`, 'JOINED', ...(P ? [`${P} MEMBERS`, 'CHANGE'] : [])]), stRows.map(s => noA([s.name, s.area, s.hh, s.mY, pct(s.mY, s.hh), ...(P ? [s.mP, sgn(s.mY - s.mP) || '0'] : [])])), { left: ONE() ? [0] : [0, 1], fs: many ? 7.5 : 8.5, pad: many ? 2.5 : 3.5, y: y - 8 }); }

  // 11b Help your neighbors join (public only)
  if (pub) {
    const place = (window.PLACE || {}).name || 'the HOA', I = opt.info || {};
    const regular = M.fin && M.fin.L ? Object.values(M.fin.L.items).filter(it => it.k !== ONE_K && it.k !== SAVE_K).sort((a, b) => b.v - a.v).map(it => it.l.replace(/\s*\(.*?\)/g, '')) : (M.topCosts || []).map(([l]) => l);
    slide('Help your neighbors join', `${H - tot} households are not members yet`, `Most neighbors join because another neighbor asked. Here is how you can help ${place} grow.`);
    // The HOA's own details come from the Settings tab of its Sheet (Website, How to join, Dues pay for, Events, Contact)
    const ideas = [
      ['Be a member yourself', I['How to join'] || `Dues are usually ${money(M.base)} a year. Ask any board member how to join.`],
      ['What your dues do', I['Dues pay for'] || `Your dues pay for the neighborhood we all share${regular.length ? `, like ${regular.slice(0, 3).map(l => l.toLowerCase()).join(', ')}` : ''}.`],
      ['Ask your next-door neighbors', 'A friendly word from someone they know works better than any letter. Tell them why you belong and what the dues do.'],
      ['Welcome new neighbors', 'When someone new moves in, say hello and tell them about the HOA. A warm welcome is the best time to invite them to join.'],
      [I['Events'] ? 'Come, and bring a neighbor' : 'Bring a neighbor to an event', I['Events'] || 'Events are the easiest way to meet the people who run the HOA and to see what dues pay for.'],
      ['Questions or want to help?', I['Contact'] || 'Talk to any board member. Joining takes a minute.']];
    // the HOA website as a link, and a QR code for the join or donate page (Settings: Website, Donate link)
    const web = String(I['Website'] || '').trim(), give = String(I['Donate link'] || '').trim(), gnote = String(I['Donate note'] || '').trim(), url = u => /^https?:\/\//i.test(u) ? u : 'https://' + u;
    let qr = null; if (give && typeof window !== 'undefined' && window.qrcode) { try { qr = window.qrcode(0, 'M'); qr.addData(url(give)); qr.make(); } catch (e) { qr = null; } }
    const half50 = Math.ceil(H / 2) - tot, bandH = qr ? (gnote ? 128 : 112) : web ? 84 : 70, cw3 = (PCW - 32) / 3, th = Math.min(150, (BOT - y - 16 - bandH - 20) / 2);
    { const by = BOT - bandH, qs = 88, tw = PCW - 40 - (qr ? qs + 150 : 0); doc.setFillColor(C.black); doc.roundedRect(PM, by, PCW, bandH, 10, 10, 'F'); doc.setFillColor(C.gold); doc.rect(PM + 20, by, 36, 3, 'F');
      const ty = by + (qr ? 40 : 32);
      { const hl = gP && !g.ok ? `${g.more} more members would cover the neighborhood's yearly upkeep.` : half50 > 0 ? `${half50} more members would make it half the neighborhood.` : `More than half the neighborhood belongs. Let's keep growing.`; let hs = 17; doc.setFont('helvetica', 'bold'); doc.setFontSize(hs); while (hs > 12 && doc.getTextWidth(hl) > tw) { hs -= 0.5; doc.setFontSize(hs); }
        T(hl, PM + 20, ty, { s: hs, b: 1, c: '#ffffff', w: tw }); }
      fitT(gP && g.ok ? `${tot} of ${H} households belong: more than the ${g.need} it takes for the yearly upkeep.` : `${tot} of ${H} households are members in ${Y}. Every neighbor who joins counts.`, PM + 20, ty + 20, tw, 11, '#cbd5dc');
      if (web) { T('More at', PM + 20, ty + 40, { s: 11, c: '#cbd5dc' }); const lx = PM + 20 + doc.getTextWidth('More at '); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor('#ffffff');
        const shown = web.replace(/^https?:\/\//i, '').replace(/\/$/, ''); doc.textWithLink(shown, lx, ty + 40, { url: url(web) }); doc.setDrawColor(C.goldHi); doc.setLineWidth(1); doc.line(lx, ty + 42, lx + doc.getTextWidth(shown), ty + 42); }
      if (qr) { const qx = PW - PM - 12 - qs, qy = by + (gnote ? 10 : (bandH - qs) / 2), n2 = qr.getModuleCount(), q = 4, cell = (qs - 2 * q) / n2;
        doc.setFillColor('#ffffff'); doc.roundedRect(qx, qy, qs, qs, 4, 4, 'F'); doc.setFillColor('#000000');
        for (let r = 0; r < n2; r++) for (let c = 0; c < n2; c++) if (qr.isDark(r, c)) doc.rect(qx + q + c * cell, qy + q + r * cell, cell + 0.15, cell + 0.15, 'F');
        doc.link(qx, qy, qs, qs, { url: url(give) });
        T('Donate here', qx - 14, qy + qs / 2 + 5, { s: 14, b: 1, c: '#ffffff', a: 'right' });
        if (gnote) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); const gw = Math.min(260, doc.getTextWidth(gnote)); fitT(gnote, qx + qs - gw, qy + qs + 14, 260, 9.5, C.goldHi); } } }
    ideas.forEach(([t, body], i) => { const x = PM + (i % 3) * (cw3 + 16), yy = y + Math.floor(i / 3) * (th + 16); tile(x, yy, cw3, th);
      doc.setFillColor(C.gold); doc.circle(x + 26, yy + 28, 13, 'F'); T(i + 1, x + 26, yy + 32.5, { s: 12, b: 1, c: C.onGold, a: 'center' });
      const tl = wrap(t, cw3 - 70, 13, 1); doc.setTextColor(C.ink); doc.text(tl, x + 50, yy + 32);
      const bl = wrap(body, cw3 - 32, 10.5); doc.setTextColor(C.text); doc.text(bl, x + 16, yy + 60 + (tl.length - 1) * 15); });
  }

  // 12 Follow-up (board only: addresses and names)
  if (P && !pub) {
    slide('Follow-up', `${M.lapsed.length} to win back, ${S.nw.Total} to welcome`, 'For the board only. The Mailings tab makes letters and envelopes for each group.');
    const col = (x, w, title, arr) => { H4(title, x, y, w); const per = Math.ceil(arr.length / 2), cw = (w - 12) / 2, lh = Math.min(26, (BOT - y - 16) / Math.max(1, per)), two = lh >= 19;
      arr.forEach((h, i) => { const cx = x + (i >= per ? cw + 12 : 0), cy = y + 18 + (i % per) * lh; if (cy >= BOT) return; const a = ONE() ? h.addr : `${h.addr} (${h.area === 'City' ? 'City' : 'Twp'})`;
        if (two) { fitT(a, cx, cy, cw - 4, 8.5); fitT(nm(h).replace(/^, /, ''), cx, cy + 9.5, cw - 4, 7.5, C.mute); } else fitT(a + nm(h), cx, cy, cw - 4, 8); }); };
    const byA = a => [...a].sort((p, q) => p.addr.localeCompare(q.addr));
    col(PM, half, `Paid ${P}, not yet ${Y} (${M.lapsed.length})`, byA(M.lapsed));
    col(rx, half, `New in ${Y} (${S.nw.Total})`, byA(HH_new(M)));
  }

  // 13 Owners + cleanup (board only)
  if (!pub) { slide('Owners and data', 'Owners who need a different approach, and spreadsheet fixes', 'These owners may not get or answer the usual letter: a personal note or a call works better.');
  { const cw3 = (PCW - 32) / 3, show = Math.max(6, Math.min(16, Math.floor((BOT - y - 56 - 40 - Math.min(12, M.fix.length) * 20 - 30) / 13) - 1)), th = 46 + Math.min(show + 1, Math.max(...M.special.map(s => s.list.length + (s.list.length > show ? 1 : 0)), 1)) * 13;
    M.special.forEach((s, i) => { const x = PM + i * (cw3 + 16); tile(x, y, cw3, th); T(s.title, x + 14, y + 20, { s: 10.5, b: 1, w: cw3 - 28 }); T(`${s.list.length} ${s.list.length === 1 ? "home" : "homes"}, ${s.list.filter(q => q.member).length} ${s.list.filter(q => q.member).length === 1 ? "member" : "members"}`, x + 14, y + 34, { s: 8.5, c: C.mute });
      s.list.slice(0, show).forEach((h, j) => fitT(`${h.addr}${nm(h)}`, x + 14, y + 52 + j * 13, cw3 - 28, 8.5)); if (s.list.length > show) T(`and ${s.list.length - show} more`, x + 14, y + 52 + show * 13, { s: 8.5, c: C.mute }); });
    y += th + 30;
    H4(`Spreadsheet fixes (${M.fix.length})`, PM, y);
    if (M.fix.length) table(['ADDRESS', 'WHAT TO FIX'], M.fix.slice(0, 12).map(f => [f.a, f.t]), { y: y + 6, left: [0, 1], fs: 8.5, pad: 3 });
    else T('Nothing to fix.', PM, y + 20, { s: 10 }); } }

  // footer
  const total = doc.getNumberOfPages();
  for (let i = 2; i <= total; i++) { doc.setPage(i); doc.setDrawColor(C.line); doc.setLineWidth(0.6); doc.line(PM, PH - 32, PW - PM, PH - 32);
    T(`${((window.PLACE || {}).name || 'HOA').toUpperCase()} · ${Y} MEMBERSHIP ${pub ? 'REPORT' : 'REVIEW · FOR THE BOARD ONLY'}`, PM, PH - 20, { s: 7.5, b: 1, c: C.mute }); T(`${i} / ${total}`, PW - PM, PH - 20, { s: 8.5, c: C.mute, a: 'right' }); }
}
function HH_new(M) { return M.S.HH.filter(x => x.typ === 'new'); }

G.MMBreakdown = { model, render, deck, KNOBS, SHADES, shadeOf, setBrand, moneyTrends };
})(typeof window !== 'undefined' ? window : globalThis);
