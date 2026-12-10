// History: what changed between two copies of the list, in words, so each change can be shown and undone.
(function (G) {
const v = x => x == null ? '' : String(x);
const isYear = c => /^\d{4}$/.test(c);
const money = s => { const n = parseFloat(String(s).replace(/[$,]/g, '')); return isNaN(n) || !n ? 'blank' : '$' + Math.round(n).toLocaleString(); };

// Cell-by-cell changes, or null when the rows no longer line up (a different list was loaded)
function diff(before, after, addr) {
  if (before.length !== after.length) return null;
  const out = [];
  for (let i = 0; i < after.length; i++) {
    const b = before[i], a = after[i];
    if (addr(b) !== addr(a)) return null;
    for (const c of new Set([...Object.keys(b), ...Object.keys(a)])) if (v(b[c]) !== v(a[c])) out.push({ i, k: addr(a), c, b: v(b[c]), a: v(a[c]) });
  }
  return out;
}

// One change in plain words
function line(ch) {
  if (isYear(ch.c)) return `${ch.c} dues: ${money(ch.b)} → ${money(ch.a)}`;
  if (ch.c === 'For Sale') return ch.a ? 'marked for sale' : 'no longer for sale';
  const q = s => s ? `"${s.length > 40 ? s.slice(0, 39) + '…' : s}"` : 'blank';
  return `${ch.c}: ${q(ch.b)} → ${q(ch.a)}`;
}
const shown = chs => chs.filter(c => c.c !== 'Updated');

// A short title for a set of changes
function describe(chs, tc = s => s) {
  const s = shown(chs), houses = [...new Set(s.map(c => c.k))];
  if (!s.length) return 'Small change';
  if (houses.length === 1) return `${tc(houses[0])}: ${s.slice(0, 2).map(line).join('; ')}${s.length > 2 ? ` and ${s.length - 2} more` : ''}`;
  const what = [...new Set(s.map(c => isYear(c.c) ? c.c + ' dues' : c.c))];
  return `Changed ${houses.length} houses (${what.slice(0, 3).join(', ')}${what.length > 3 ? '…' : ''})`;
}

// HOA record rows added and removed, matched on every field
const rkey = r => JSON.stringify([r.Date, r.Item, r.Type, r.Amount, r['Sent to'], r['How many'], r.Notes]);
function diffRecord(before, after) {
  const count = arr => { const m = new Map(); arr.forEach(r => m.set(rkey(r), (m.get(rkey(r)) || 0) + 1)); return m; };
  const cb = count(before), ca = count(after), added = [], removed = [];
  after.forEach(r => { const k = rkey(r); if ((cb.get(k) || 0) > 0) cb.set(k, cb.get(k) - 1); else added.push(r); });
  before.forEach(r => { const k = rkey(r); if ((ca.get(k) || 0) > 0) ca.set(k, ca.get(k) - 1); else removed.push(r); });
  return { added, removed };
}
// Take back a record change: drop what it added, put back what it removed
function undoRecord(cur, e) {
  const out = [...cur];
  e.added.forEach(r => { const i = out.findIndex(x => rkey(x) === rkey(r)); if (i >= 0) out.splice(i, 1); });
  return [...out, ...e.removed].sort((a, b) => String(a.year).localeCompare(String(b.year)) || (Date.parse(a.Date) || 0) - (Date.parse(b.Date) || 0));
}

G.MMHist = { diff, line, describe, shown, diffRecord, undoRecord, rkey };
if (typeof module !== 'undefined') module.exports = G.MMHist;
})(typeof window !== 'undefined' ? window : globalThis);
