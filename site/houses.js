// The homeowner list: one row per house. Converts the old county-format list, reads and writes the Excel file.
(function (G) {
const sp = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const num = v => { const n = parseFloat(String(v ?? '').replace(/[$,]/g, '')); return isNaN(n) ? 0 : n; };
const tc = s => sp(s).toLowerCase().replace(/(^|[\s\-'(])[a-z]/g, c => c.toUpperCase());
const CO = /\b(LLC|L\.L\.C|INC|TRUST|CITY OF|CHURCH|ASSOC|ASSOCIATION|COMPANY|CORP|BANK|HOLDINGS|PROPERTIES|ESTATE)\b/i;
const coCase = s => tc(s).replace(/\b(Llc|Inc|Lp|Llp|Pc|Pllc)\b/g, m => m.toUpperCase()).replace(/\b(Of|And|The)\b/g, (m, w, i) => i ? m.toLowerCase() : m);
// The neighborhood's town comes from the private map file (window.PLACE), never from this code
const PLC = () => window.PLACE || {}, homeRe = () => new RegExp((PLC().city || '^$').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

const BASE = ['Property Address', 'House #', 'Street', 'Area', 'Owner 1 First', 'Owner 1 Last', 'Owner 2 First', 'Owner 2 Last', 'Company or Trust',
  'Envelope Name', 'Greeting', 'Mail To Street', 'Mail To City', 'Mail To State', 'Mail To ZIP', 'Email', 'Phone', 'New Owner Year', 'For Sale'];
const TAIL = ['Total', 'Notes', 'Updated'];
const FIXED = ['Property Address', 'House #', 'Street', 'Area'];
const HELP = {
  'Property Address': 'The house. Never changes.', 'Area': 'City or Township', 'Company or Trust': 'Only when a company, trust or the city owns it',
  'Envelope Name': 'Leave blank to use the owner names', 'Greeting': 'Leave blank for "Dear Neighbor"', 'Mail To Street': 'Only when mail goes somewhere other than the house',
  'New Owner Year': 'Year the current owners bought the house, if known', 'For Sale': 'Date it was seen for sale; blank if not for sale', 'Total': 'Worked out by Excel', 'Updated': 'Date of the last change'
};
const isYear = h => /^\d{4}$/.test(h);
const yearOf = h => (String(h ?? '').match(/^\s*(\d{4})\b/) || [])[1];
const thisYear = () => new Date().getFullYear();
const closed = y => +y < thisYear();
const columns = (years, extra = []) => [...BASE, ...[...years].sort(), ...TAIL, ...extra.filter(c => !BASE.includes(c) && !TAIL.includes(c) && !isYear(c))];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// ---------- names ----------
function splitOld(first, last) {
  let f = sp(first), l = sp(last);
  if (/#N\/A/i.test(f + l)) f = l = '';
  if (!f && !l) return {};
  if (!l || CO.test(f + ' ' + l)) return { co: coCase(sp(f + ' ' + l)) };
  f = f.replace(/\s*&\s*$/, '');
  let m = f.match(/^(.+?)\s*&\s*([^,&]+),\s*([^,&]+)$/);
  if (m) return { o1f: sp(m[1]), o1l: l, o2f: sp(m[3]), o2l: sp(m[2]) };
  if (f.includes(',')) return { o1f: f.replace(/,\s*([^,]+)$/, ' & $1'), o1l: l };
  m = f.match(/^([^&]+?)\s*&\s*([^&]+)$/);
  if (m) { const jr = l.match(/^(.*?)\s+(Jr|Sr|II|III|IV)\.?$/i); return { o1f: sp(m[1]), o1l: l, o2f: sp(m[2]), o2l: jr ? jr[1] : l }; }
  return { o1f: f, o1l: l };
}
function ownerNames(r) {
  const a = [sp(r['Owner 1 First']), sp(r['Owner 1 Last'])], b = [sp(r['Owner 2 First']), sp(r['Owner 2 Last'])];
  const h1 = a.some(Boolean), h2 = b.some(Boolean), base = s => s.replace(/\s+(Jr|Sr|II|III|IV)\.?$/i, '');
  if (h1 && h2) return a[1] && a[1] === b[1] ? `${a[0]} & ${b[0]} ${a[1]}` : a[1] && base(a[1]) === b[1] && !a[0].includes('&') ? `${a[0]} & ${b[0]} ${a[1]}` : `${sp(a.join(' '))} & ${sp(b.join(' '))}`;
  return sp((h1 ? a : b).join(' '));
}
function envelope(r) {
  if (sp(r['Envelope Name'])) return sp(r['Envelope Name']);
  const o = ownerNames(r), co = sp(r['Company or Trust']);
  return sp(o && co ? `${o}, ${co}` : o || co) || 'Current Resident';
}
const greeting = r => sp(r['Greeting']) || 'Dear Neighbor';
const firstNames = r => [sp(r['Owner 1 First']), sp(r['Owner 2 First'])].filter(Boolean).join(' & ');
function nameFlag(r) {
  if (sp(r['Envelope Name'])) return '';
  if (!ownerNames(r) && !sp(r['Company or Trust'])) return 'No owner name in the list';
  if (sp(r['Company or Trust'])) return 'Company, trust or the city';
  return '';
}

// ---------- addresses ----------
function mailTo(r) {
  const st = sp(r['Mail To Street']);
  if (st) { const c = sp(r['Mail To City']), s = sp(r['Mail To State']), z = sp(r['Mail To ZIP']);
    return { street: st, city: sp(`${c}${c && (s || z) ? ',' : ''} ${s} ${z}`), away: !homeRe().test(c) || (s && PLC().state && s.toUpperCase() !== PLC().state.toUpperCase()) }; }
  return { street: sp(r['Property Address']), city: sp(`${PLC().city || ''}, ${PLC().state || ''} ${PLC().zip || ''}`).replace(/^, /, ''), away: false };
}
const tidyAddr = s => tc(s).replace(/\b(Rd|Cir|Ct|Trl|Ln|Dr|St)\.?$/i, m => m[0].toUpperCase() + m.slice(1).toLowerCase().replace('.', ''));
const area = r => /^\s*t/i.test(r['Area'] || '') ? 'Township' : 'City';

// ---------- old list -> new list ----------
function fromOld(oldRows, akey) {
  const out = new Map(), years = new Set();
  oldRows.forEach(r => Object.keys(r).forEach(k => { if (isYear(k)) years.add(k); }));
  oldRows.forEach(r => {
    const note = sp(r['Note:'] ?? r['Note'] ?? r['Notes']);
    let prop = sp(r['Adress'] || `${r['Street Number'] || ''} ${r['Street Name'] || ''}`), noteIsAddr = false;
    // Old lists sometimes put the house's own address in the note: spot it by the neighborhood's street word (from the private map file)
    const sw = String(PLC().streetWord || '').replace(/[^A-Za-z]/g, '');
    if (sw && !new RegExp(sw, 'i').test(prop) && new RegExp('^\\d+\\s+' + sw, 'i').test(note)) { prop = note; noteIsAddr = true; }
    if (!prop) return;
    prop = tidyAddr(prop);
    const mail = sp(`${r['Street Number'] || ''} ${r['Street Name'] || ''}`), city = sp(r['City']);
    const away = (mail && akey(mail) !== akey(prop)) || (city && !homeRe().test(city));
    const cm = city.match(/^(.*?),\s*([A-Za-z]{2})\s+(\d{5}(?:-\d{4})?)$/);
    const n = splitOld(r['First Name'], r['Last Name']);
    const nr = {
      'Property Address': prop, 'House #': (prop.match(/^(\d+)/) || [])[1] || '', 'Street': prop.replace(/^\d+\s+/, ''), 'Area': area(r),
      'Owner 1 First': n.o1f || '', 'Owner 1 Last': n.o1l || '', 'Owner 2 First': n.o2f || '', 'Owner 2 Last': n.o2l || '', 'Company or Trust': n.co || '',
      'Envelope Name': '', 'Greeting': '',
      'Mail To Street': away ? tc(mail) : '', 'Mail To City': away ? (cm ? tc(cm[1]) : city) : '', 'Mail To State': away && cm ? cm[2].toUpperCase() : '', 'Mail To ZIP': away && cm ? cm[3] : '',
      'Email': '', 'Phone': '', 'New Owner Year': /new owner/i.test(note) ? ((note.match(/20\d\d/) || [])[0] || '') : '',
      'Total': '', 'Notes': noteIsAddr ? '' : note, 'Updated': ''
    };
    years.forEach(y => { nr[y] = num(r[y]) ? String(num(r[y])) : ''; });
    const k = akey(prop);
    if (!out.has(k)) { out.set(k, nr); return; }
    const o = out.get(k), add = [];
    years.forEach(y => { const s = num(o[y]) + num(nr[y]); o[y] = s ? String(s) : ''; });
    if (envelope(nr) !== envelope(o)) add.push(`Also listed as ${envelope(nr)}`);
    if (nr['Area'] !== o['Area'] && !window.ONE_AREA) add.push(`Was listed as both City and Township`);
    if (nr['Notes'] && nr['Notes'] !== o['Notes']) add.push(nr['Notes']);
    o['Notes'] = [o['Notes'], ...add].filter(Boolean).join('; ');
  });
  const rows = [...out.values()];
  // same street written two ways (missing Rd, Point/Pointe): use the most common spelling
  const SFX = /\s(Rd|Cir|Ct|Trl|Ln|Dr|St)$/;
  const spell = new Map(); rows.forEach(r => { const k = akey(r['Street']); const m = spell.get(k) || new Map(); m.set(r['Street'], (m.get(r['Street']) || 0) + 1); spell.set(k, m); });
  const best = k => [...spell.get(k).entries()].sort((a, b) => b[1] - a[1])[0][0];
  rows.forEach(r => {
    let s = best(akey(r['Street']));
    if (!SFX.test(s)) { const alts = [...spell.keys()].filter(k => k !== akey(s) && k.startsWith(akey(s) + ' ')); if (alts.length === 1) s = best(alts[0]); }
    if (s !== r['Street']) { r['Street'] = s; r['Property Address'] = `${r['House #']} ${s}`; }
  });
  rows.sort((a, b) => a['Street'].localeCompare(b['Street']) || num(a['House #']) - num(b['House #']));
  return { rows, years: [...years] };
}

// ---------- reading an uploaded sheet (new or old layout) ----------
const LABEL = new Map([...BASE, ...TAIL].map(c => [c.toLowerCase().replace(/[^a-z0-9]/g, ''), c]));
LABEL.set('note', 'Notes'); LABEL.set('notes', 'Notes'); LABEL.set('address', 'Property Address'); LABEL.set('housenumber', 'House #'); LABEL.set('house', 'House #');
function readSheet(aoa, akey) {
  const hi = aoa.findIndex(r => r.some(c => /property address/i.test(c)));
  if (hi < 0) {
    const ho = aoa.findIndex(r => r.some(c => /street number/i.test(c)));
    if (ho < 0) throw new Error('No "Property Address" column found (or "Street Number" in the old layout)');
    const head = aoa[ho].map(c => sp(c));
    const rs = aoa.slice(ho + 1).filter(r => r.some(c => sp(c))).map(r => Object.fromEntries(head.map((h, i) => [h, sp(r[i])]))).filter(r => r['Street Number'] || r['Adress']);
    return { ...fromOld(rs, akey), extra: [], layout: 'old' };
  }
  const head = aoa[hi].map(c => sp(c)), map = head.map(h => yearOf(h) || LABEL.get(h.toLowerCase().replace(/[^a-z0-9]/g, '')) || h);
  const years = map.filter(isYear), extra = map.filter((c, i) => c && head[i] && !BASE.includes(c) && !TAIL.includes(c) && !isYear(c));
  const rows = aoa.slice(hi + 1).filter(r => r.some(c => sp(c))).map(r => {
    const o = Object.fromEntries(columns(years).map(c => [c, '']));
    map.forEach((c, i) => { if (c) o[c] = sp(r[i]); });
    years.forEach(y => { o[y] = num(o[y]) ? String(num(o[y])) : ''; });
    if (!o['Property Address'] && o['House #'] && o['Street']) o['Property Address'] = `${o['House #']} ${o['Street']}`;
    if (o['Property Address']) { o['Property Address'] = tidyAddr(o['Property Address']); o['House #'] = (o['Property Address'].match(/^(\d+)/) || [])[1] || ''; o['Street'] = o['Property Address'].replace(/^\d+\s+/, ''); }
    o['Area'] = o['Area'] ? area(o) : '';
    return o;
  }).filter(o => o['Property Address']);
  return { rows, years, extra, layout: 'new' };
}

// Compare an upload with what we had: keep closed years as they were unless allowed.
function guard(prev, next, years, akey, allowClosed) {
  const before = new Map(prev.map(r => [akey(r['Property Address']), r])), blocked = [], changed = [];
  next.forEach(r => {
    const o = before.get(akey(r['Property Address']));
    years.filter(closed).forEach(y => {
      const was = o ? num(o[y]) : 0, now = num(r[y]);
      if (was !== now) { if (allowClosed) return; blocked.push(`${r['Property Address']}: ${y} would change from ${was ? '$' + was : 'blank'} to ${now ? '$' + now : 'blank'}`); r[y] = was ? String(was) : ''; }
    });
    const sig = x => JSON.stringify(columns(years).filter(c => c !== 'Updated' && c !== 'Total').map(c => sp(x[c])));
    if (!o || sig(o) !== sig(r)) { if (!sp(r['Updated']) || (o && sp(r['Updated']) === sp(o['Updated']))) r['Updated'] = today(); changed.push(r['Property Address']); }
  });
  const keys = new Set(next.map(r => akey(r['Property Address'])));
  const missing = prev.filter(r => !keys.has(akey(r['Property Address']))).map(r => r['Property Address']);
  return { blocked, changed, missing };
}

// ---------- writing the Excel file (ExcelJS) ----------
async function writeWorkbook(ExcelJS, rows, years, extra = [], more = {}) {
  // one area (no City/Township split, set by index.html): the Area column is left out of the file; uploads still read it if it is there
  const ys = [...years].sort(), cols = columns(ys, extra).filter(c => !(window.ONE_AREA && c === 'Area'));
  const wb = new ExcelJS.Workbook(); wb.creator = PLC().name || 'HOA'; wb.created = new Date();
  const ws = wb.addWorksheet('Houses', { views: [{ state: 'frozen', xSplit: 1, ySplit: 1, zoomScale: 100 }], properties: { defaultRowHeight: 18 } });
  const W = { 'Property Address': 24, 'House #': 8, 'Street': 18, 'Area': 10, 'Company or Trust': 26, 'Envelope Name': 30, 'Greeting': 22, 'Mail To Street': 24, 'Mail To City': 16, 'Mail To State': 10, 'Mail To ZIP': 10, 'Email': 28, 'Phone': 15, 'New Owner Year': 13, 'For Sale': 12, 'Total': 10, 'Notes': 40, 'Updated': 12 };
  ws.columns = cols.map(c => ({ header: isYear(c) ? (closed(c) ? `${c} (closed)` : c) : c, key: c, width: W[c] || (isYear(c) ? 12 : 14) }));
  const letter = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const yc = ys.map(y => letter(cols.indexOf(y)));
  rows.forEach((r, i) => {
    const rn = i + 2;
    ws.addRow(cols.map(c => {
      if (c === 'Total') return { formula: `SUM(${yc[0]}${rn}:${yc[yc.length - 1]}${rn})`, result: ys.reduce((a, y) => a + num(r[y]), 0) };
      if (isYear(c)) return num(r[c]) || null;
      if (c === 'House #' || c === 'New Owner Year') return num(r[c]) || (sp(r[c]) || null);
      return sp(r[c]) || null;
    }));
  });
  const GOLD = 'FFFFBD59', BLACK = 'FF111111', FIX = 'FFF3EFE6', SHUT = 'FFE5E7EB';
  const hr = ws.getRow(1); hr.height = 34;
  hr.eachCell((cell, ci) => { const c = cols[ci - 1]; cell.font = { bold: true, color: { argb: isYear(c) && closed(c) ? 'FFBBBBBB' : GOLD } }; cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BLACK } }; cell.alignment = { vertical: 'middle', wrapText: true }; cell.protection = { locked: true };
    if (HELP[c]) cell.note = HELP[c]; else if (isYear(c)) cell.note = closed(c) ? `${c} is over, so this column is locked.` : `Dues paid for ${c}, in dollars.`; });
  cols.forEach((c, ci) => {
    const col = ws.getColumn(ci + 1); col.protection = { locked: false };
    if (isYear(c) || c === 'Total') col.numFmt = '$#,##0';
  });
  for (let i = 0; i < rows.length; i++) {
    const row = ws.getRow(i + 2);
    cols.forEach((c, ci) => {
      const cell = row.getCell(ci + 1), lock = FIXED.includes(c) || (isYear(c) && closed(c)) || c === 'Total';
      cell.protection = { locked: lock };
      if (lock) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isYear(c) || c === 'Total' ? SHUT : FIX } };
      if (isYear(c) || c === 'Total') cell.numFmt = '$#,##0';
      if (c === 'Notes') cell.alignment = { wrapText: true, vertical: 'top' };
    });
  }
  const last = rows.length + 200, ai = cols.indexOf('Area') + 1;
  for (let r = 2; r <= last; r++) {
    if (ai) ws.getCell(r, ai).dataValidation = { type: 'list', allowBlank: true, formulae: ['"City,Township"'], showErrorMessage: true, errorTitle: 'Area', error: 'Choose City or Township.' };
    ys.filter(y => !closed(y)).forEach(y => { ws.getCell(r, cols.indexOf(y) + 1).dataValidation = { type: 'decimal', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [0], showErrorMessage: true, errorTitle: 'Dues', error: 'Type the amount in dollars, like 80.' }; });
  }
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
  await ws.protect('', { selectLockedCells: true, selectUnlockedCells: true, formatCells: true, formatColumns: true, formatRows: true, insertRows: true, autoFilter: true, sort: true });

  // the record of mailings and events, and the budget, travel in the same file
  const side = (name, head, list, widths, money) => {
    if (!list || !list.length) return;
    const sh = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
    sh.columns = head.map((h, i) => ({ header: h, key: h, width: widths[i] }));
    list.forEach(o => sh.addRow(head.map(h => money.includes(h) ? (num(o[h]) || null) : (sp(o[h]) || null))));
    const hr2 = sh.getRow(1); hr2.height = 24;
    hr2.eachCell(cell => { cell.font = { bold: true, color: { argb: GOLD } }; cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BLACK } }; cell.alignment = { vertical: 'middle' }; });
    money.forEach(h => { sh.getColumn(head.indexOf(h) + 1).numFmt = '$#,##0'; });
  };
  side('HOA record', REC_COLS, more.record, [13, 34, 16, 12, 26, 11, 40], ['Amount']);
  side('Change history', HIST_COLS, more.history, [17, 60, 90, 8, 36], []);

  const hw = wb.addWorksheet('How to use');
  hw.getColumn(1).width = 110;
  [[(PLC().name || 'HOA') + ' homeowner list', 1], ['', 0],
   [`One row per house. The property address, ${window.ONE_AREA ? 'house number and street' : 'house number, street and area'} never change, so those cells are locked (shaded).`, 0],
   ['Owner names come from county property records and may be out of date. Fix them when you learn more.', 0],
   ['Owner 1 and Owner 2 each have a first and last name, so owners with different last names fit. Use "Company or Trust" when a company, trust or the city owns the house.', 0],
   ['Envelope Name: leave it blank and letters use the owner names. Type something only if mail should be addressed differently.', 0],
   ['Greeting: leave it blank and letters say "Dear Neighbor". Type a greeting only when you know how the owners like to be addressed.', 0],
   ['Mail To: fill in only when the owner gets mail somewhere other than the house (for example out of state). Blank means mail goes to the house.', 0],
   ['Dues: one column per year, in dollars. Once a year is over, its column is locked (shaded grey) so nobody changes it by accident.', 0],
   ['Total is worked out by Excel. Updated shows the date of the last change made in the membership app.', 0],
   ['To add a house, type it on the first empty row under the list. Filtering works on the protected sheet; to sort, use Review > Unprotect Sheet first (no password).', 0],
   ['This file is a copy. Changes made here do not reach the map: make them on the map or in the HOA Google Sheet.', 0],
   ['The "HOA record" sheet (when present) lists money in and out and what the HOA did (letters, events), one row each. The Breakdown tab uses it. Add rows in the HOA Google Sheet or on the Breakdown tab.', 0],
   ['The "Change history" sheet is the record of every change made in the app, newest first.', 0]]
    .forEach(([t, b], i) => { const c = hw.getCell(i + 1, 1); c.value = t; c.font = b ? { bold: true, size: 16 } : { size: 12 }; c.alignment = { wrapText: true }; });
  return wb.xlsx.writeBuffer();
}

// ---------- record of mailings and events, and the budget ----------
const HIST_COLS = ['When', 'Change', 'Details', 'Status', 'Original file'];
const REC_COLS = ['Date', 'Item', 'Type', 'Amount', 'Sent to', 'How many', 'Notes'];
const yearIn = v => { const t = String(v ?? ''), m = t.match(/\b(19|20)\d\d\b/); if (m) return m[0];
  const s2 = t.match(/^\s*\d{1,2}[/.-]\d{1,2}[/.-](\d\d)\s*$/); return s2 ? '20' + s2[1] : ''; }; // 3/15/26 -> 2026
// find the header row: the first row with at least two cells that match the expected columns
function headed(aoa, test) {
  const hi = aoa.findIndex(r => r.filter(c => test(norm(c))).length >= 2);
  if (hi < 0) return null;
  const head = aoa[hi].map(norm);
  return { head, body: aoa.slice(hi + 1).filter(r => r.some(c => sp(c))) };
}
const norm = c => sp(c).toLowerCase().replace(/[^a-z0-9 ]/g, '').trim();
const pick = (head, ...res) => head.findIndex(h => res.some(re => re.test(h)));
// One record of everything the HOA did and every dollar in or out. A row can be money (dues, a donation, flowers),
// an activity (a letter, an event, door-to-door), or both (the picnic cost $450).
const INCOME = /dues|donation|income|interest|sponsor|revenue|received|fundrais/i;
const ACT = /letter|mail|e-?mail|flyer|newsletter|postcard|event|party|picnic|meeting|door|social|cleanup|clean-up|welcome/i;
function parseRecord(aoa) {
  const t = headed(aoa, h => /^(date|when|year|fiscal year|item|what|event|description|category|name|type|kind|amount|cost|spent|income|expense|expenses|sent to|who|audience|how many|count|notes?|comments?)$/.test(h));
  if (!t) throw new Error('No header row found. Use columns like Date, Item, Type, Amount, Sent to, How many, Notes');
  const { head, body } = t;
  const iD = pick(head, /^(date|when)/), iY = pick(head, /year/), iI = pick(head, /^(item|what|event|description|category|name|title)/), iT = pick(head, /^(type|kind)/),
    iA = pick(head, /^(amount|cost|spent|price)/), iIn = pick(head, /^(income|revenue)/), iOut = pick(head, /^(expenses?|spending)/),
    iS = pick(head, /^(sent to|who|audience|group|to)$/), iN = pick(head, /^(how many|count|number|qty)$/), iNo = pick(head, /^(notes?|comments?)/);
  if (iD < 0 && iY < 0) throw new Error('Needs a Date or a Year column');
  const out = [];
  body.forEach(r => {
    const g = i => i >= 0 ? sp(r[i]) : '';
    const date = g(iD), year = yearIn(g(iY)) || yearIn(date); if (!year) return;
    const item = g(iI), type = g(iT);
    let amt = iA >= 0 ? num(r[iA]) : 0, money = '';
    if (iA < 0 && iIn >= 0 && num(r[iIn])) { amt = num(r[iIn]); money = 'Income'; }
    if (iA < 0 && iOut >= 0 && num(r[iOut])) { amt = num(r[iOut]); money = 'Expense'; }
    if (amt && !money) money = amt < 0 ? 'Expense' : INCOME.test(type || item) && !ACT.test(type) ? 'Income' : 'Expense';
    const act = ACT.test(type) || (!type && ACT.test(item)) || !!g(iS) || !!g(iN);
    if (!amt && !act && !item) return;
    out.push({ Date: date || year, Item: item, Type: type || (act ? 'Activity' : money), Amount: amt ? String(Math.abs(amt)) : '', 'Sent to': g(iS), 'How many': g(iN), Notes: g(iNo), year, money, act });
  });
  if (!out.length) throw new Error('No rows with a date or year');
  return out.sort((a, b) => a.year.localeCompare(b.year) || (Date.parse(a.Date) || 0) - (Date.parse(b.Date) || 0));
}

G.MMHouse = { HIST_COLS, REC_COLS, parseRecord, BASE, TAIL, FIXED, columns, isYear, closed, thisYear, today, splitOld, ownerNames, envelope, greeting, firstNames, nameFlag, mailTo, area, fromOld, readSheet, guard, writeWorkbook, num, sp };
if (typeof module !== 'undefined') module.exports = G.MMHouse;
})(typeof window !== 'undefined' ? window : globalThis);
