// Mailings: pick who to write to, merge the author's Word letter, print labels, download the list.
(function (G) {
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const xesc = v => String(v ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const sp = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const norm = s => String(s || '').toLowerCase().replace(/&quot;|&amp;/g, '').replace(/[^a-z0-9]/g, '');
const tc = s => sp(s).toLowerCase().replace(/(^|[\s\-'(])[a-z]/g, c => c.toUpperCase());
const CO = /\b(LLC|L\.L\.C|INC|TRUST|CITY OF|CHURCH|ASSOC|ASSOCIATION|COMPANY|CORP|BANK|HOLDINGS|PROPERTIES|ESTATE)\b/i;
const coCase = s => tc(s).replace(/\b(Llc|Inc|Lp|Llp|Pc|Pllc)\b/g, m => m.toUpperCase()).replace(/\b(Of|And|The)\b/g, (m, w, i) => i ? m.toLowerCase() : m);
// The example house for fill-ins and the test letter comes from the private map file
// the house used in examples and the letter preview: Settings tab "Example house", else the map file's example
// small line icons for the letter buttons
const ICON = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  edit: ICON('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  open: ICON('<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>'),
  down: ICON('<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>'),
  trash: ICON('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>'),
  refresh: ICON('<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 4v5h-5"/>')
};
const EXAMPLE = () => String((G.MMSettings || {})['Example house'] || (window.PLACE || {}).example || '').trim().toUpperCase();
const LIBS = { zip: 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', pdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', xlsx: 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', preview: 'https://cdn.jsdelivr.net/npm/docx-preview@0.3.6/dist/docx-preview.min.js' };

// ---------- names: the list stores them in a county format; turn them into envelope names ----------
function cleanName(r) {
  const HS = G.MMHouse;
  return { name: HS.envelope(r), greet: HS.greeting(r), flag: HS.nameFlag(r), first: HS.firstNames(r), last: sp(r['Owner 1 Last'] || r['Owner 2 Last']) };
}

// ---------- fill-ins ----------
// Most used first. Every column of the Houses tab has a fill-in; {Paid 2025} (any year) works too.
const col = (v, c) => sp(v.x.rs.map(r => r[c]).find(x => sp(x)) || '');
const FIELDS = [
  ['Mailing Name', 'Name on the envelope', ['name', 'fullname', 'mailingname', 'names', 'owner', 'owners', 'addressee', 'recipient', 'envelopename'], v => v.name],
  ['Greeting', 'Dear Neighbor, unless a greeting is typed in (no comma)', ['greeting', 'salutation', 'dear', 'greetingline'], v => v.greet],
  ['Address Block', 'Name, street and city on three lines', ['addressblock', 'fulladdress', 'mailingblock'], v => [v.name, v.street, v.city].join('\n')],
  ['Property Address', 'The house in the neighborhood', ['propertyaddress', 'property', 'homeaddress', 'adress', 'house'], v => v.prop],
  ['Status', 'Member, new member, lapsed...', ['status', 'memberstatus'], v => v.status],
  ['Year', 'The dues year chosen above', ['year', 'thisyear', 'duesyear'], v => v.Y],
  ['Paid This Year', 'Amount paid for the dues year', ['paidthisyear', 'amountpaid', 'paid', 'thisyearamount'], v => v.paidY],
  ['Last Paid Year', 'Most recent year they paid', ['lastpaidyear', 'yearlastpaid'], v => v.lastYr],
  ['Last Paid Amount', 'What they paid that year', ['lastpaidamount', 'lastpayment', 'lastamount'], v => v.lastAmt],
  ['Email', 'Email from the list', ['email', 'emailaddress', 'e-mail'], v => col(v, 'Email')],
  ['Phone', 'Phone from the list', ['phone', 'phonenumber', 'telephone', 'cell'], v => col(v, 'Phone')],
  ['First Name', 'Owner first names, like Pat & Sam', ['firstname', 'first', 'firstnames'], v => v.first],
  ['Last Name', 'Owner 1 last name', ['lastname', 'last', 'surname'], v => v.last],
  ['Mailing Street', 'Where their mail goes', ['mailingstreet', 'streetaddress', 'address', 'mailingaddress', 'address1', 'addressline1', 'mailtostreet'], v => v.street],
  ['Mailing City', 'City, state and ZIP', ['mailingcity', 'city', 'citystatezip', 'address2', 'addressline2', 'citystate'], v => v.city],
  ['Date', "Today's date", ['date', 'today', 'letterdate'], v => v.date],
  ['Last Year', 'The year before', ['lastyear', 'previousyear', 'prioryear'], v => v.P],
  ['Paid Last Year', 'Amount paid the year before', ['paidlastyear', 'lastyearamount'], v => v.paidP],
  ['Total Paid', 'Total from the list', ['totalpaid', 'total'], v => v.total],
  ['Member Since', 'First year they paid', ['membersince', 'firstyear', 'firstpaidyear', 'joined'], v => v.since],
  ['Years Paid', 'Every year they paid, like 2025, 2026', ['yearspaid', 'paidyears'], v => v.paidYrs.join(', ')],
  ['Years as Member', 'How many years they paid', ['yearsasmember', 'yearsmember', 'numberofyears'], v => v.paidYrs.length ? String(v.paidYrs.length) : ''],
  ['New Owner Year', 'Year a new owner moved in', ['newowneryear', 'newowner', 'movedin', 'newownersince'], v => col(v, 'New Owner Year')],
  ['Owner 1 Name', 'First owner, first and last name', ['owner1name', 'owner1', 'owner1full'], v => sp(`${col(v, 'Owner 1 First')} ${col(v, 'Owner 1 Last')}`)],
  ['Owner 2 Name', 'Second owner, first and last name', ['owner2name', 'owner2', 'owner2full'], v => sp(`${col(v, 'Owner 2 First')} ${col(v, 'Owner 2 Last')}`)],
  ['Owner 1 First', 'From the list', ['owner1first'], v => col(v, 'Owner 1 First')],
  ['Owner 1 Last', 'From the list', ['owner1last'], v => col(v, 'Owner 1 Last')],
  ['Owner 2 First', 'From the list', ['owner2first'], v => col(v, 'Owner 2 First')],
  ['Owner 2 Last', 'From the list', ['owner2last'], v => col(v, 'Owner 2 Last')],
  ['Company or Trust', 'Owner that is not a person', ['companyortrust', 'company', 'trust'], v => col(v, 'Company or Trust')],
  ['Street', 'Their street in the neighborhood', ['street', 'road', 'propertystreet'], v => v.street2],
  ['House Number', 'Number of the house', ['housenumber', 'house#', 'number', 'housenum'], v => col(v, 'House #') || (String(v.prop).match(/^\d+/) || [''])[0]],
  ['Area', 'City or Township', ['area', 'cityortownship', 'township'], v => v.area],
  ['Mail To State', 'State their mail goes to', ['mailtostate', 'state'], v => col(v, 'Mail To State')],
  ['Mail To ZIP', 'ZIP their mail goes to', ['mailtozip', 'zip', 'zipcode', 'postalcode'], v => col(v, 'Mail To ZIP')],
  ['For Sale', 'From the list', ['forsale', 'sale'], v => col(v, 'For Sale')],
  ['Notes', 'Notes from the list', ['notes', 'note', 'comments'], v => col(v, 'Notes')],
  ['Last Updated', 'When the row was last changed', ['lastupdated', 'updated'], v => col(v, 'Updated')]
];
// one area (no City/Township split, set by index.html): no Area filter, column or fill-in shown
const ONE = () => !!window.ONE_AREA, noArea = f => !(ONE() && f[0] === 'Area');
const KEY = new Map(); FIELDS.forEach(([lab, , al], i) => { KEY.set(norm(lab), i); al.forEach(a => KEY.set(a, i)); });
const fieldIndex = s => KEY.has(norm(s)) ? KEY.get(norm(s)) : (/^paid\s*(?:in\s*)?((?:19|20)\d\d)$/i.exec(sp(s)) ? 'y' + /\d{4}/.exec(s)[0] : -1);

function people(ctx, Y) {
  const { years, num } = ctx;
  const M = G.MMBreakdown.model(ctx, Y, {});
  const P = M.P, date = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const list = M.S.HH.map(x => {
    const r = x.rs[0], mt = G.MMHouse.mailTo(r);
    const nm = cleanName(r);
    const paid = yr => yr ? x.rs.reduce((a, q) => a + num(q[yr]), 0) : 0;
    const lastYr = years.find(yr => paid(yr) > 0) || '';
    const v = {
      ...nm, x, k: x.k, street: mt.street, city: mt.city,
      prop: x.addr, street2: x.street, area: x.area, Y, P: P || '', paidY: money(paid(Y)), paidP: P ? money(paid(P)) : '',
      lastYr, lastAmt: lastYr ? money(paid(lastYr)) : '', paidYrs: [...years].filter(yr => paid(yr) > 0).sort(), byYear: Object.fromEntries(years.map(yr => [yr, paid(yr)])), total: money(x.rs.reduce((a, q) => a + years.reduce((b, yr) => b + num(q[yr]), 0), 0)),
      status: { both: 'Member', new: 'New member', lapsed: `Paid ${P}, not yet ${Y}`, never: 'Not a member' }[x.typ], date
    };
    v.since = v.paidYrs[0] || '';
    // mail goes to the house itself (not to an owner elsewhere): same number and first word of the street
    const hk = a => String(a).toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\b(ROAD|RD|CIRCLE|CIR|CT|COURT|TRL|TRAIL|LN|LANE|DR|DRIVE|ST|STREET|AVE|AVENUE|BLVD|WAY|PL)\s*$/, '').replace(/E\b/g, '').replace(/\s+/g, ' ').trim();
    v.atHouse = !mt.away && hk(mt.street) === hk(x.addr);
    v.vals = FIELDS.map(f => String(f[3](v) ?? ''));
    return v;
  });
  const n = s => parseInt(s, 10) || 0;
  list.sort((a, b) => a.street2.localeCompare(b.street2) || n(a.prop) - n(b.prop));
  return { M, P, list };
}

const GROUPS = [
  ['notpaid', (Y) => `Not paid for ${Y} yet`, x => x.typ === 'lapsed' || x.typ === 'never'],
  ['lapsed', (Y, P) => `Paid ${P || 'last year'}, not ${Y} (win back)`, x => x.typ === 'lapsed'],
  ['never', (Y, P) => `Never paid (${P ? P + ' or ' : ''}${Y})`, x => x.typ === 'never'],
  ['new', (Y) => `New members in ${Y} (welcome)`, x => x.typ === 'new'],
  // new owners: "New owner since" is this year or last year, or the notes say new owner without a year
  ['newowners', () => `New owners since ${new Date().getFullYear() - 1} (welcome to the neighborhood)`, x => x.rs.some(r => {
    const y = parseInt(r['New Owner Year'], 10); return y ? y >= new Date().getFullYear() - 1 : /new owner/i.test(r['Notes'] || ''); })],
  ['members', (Y) => `All ${Y} members (thank you)`, x => x.y > 0],
  ['extra', (Y, P, base) => `Paid more than ${money(base)} in ${Y}`, (x, base) => x.y > base],
  ['all', () => 'Everyone', () => true]
];
const OWNERS = [['', 'Any owner'], ['people', 'Leave out companies, trusts and the city'], ['newOwner', 'Only new owners'], ['outOfTown', 'Only owners whose mail goes elsewhere']];

// ---------- Word letter: prepare once, merge per household ----------
const MK = (i) => `⟪${i}⟫`;
function prep(xml) {
  const used = new Set(), unknown = new Set();
  xml = xml.replace(/<w:proofErr\b[^>]*\/>/g, '').replace(/\s(w14:paraId|w14:textId)="[^"]*"/g, '').replace(/<w:bookmark(Start|End)\b[^>]*\/>/g, '');
  const mfName = instr => { const m = instr.replace(/&quot;/g, '"').match(/^\s*MERGEFIELD\s+(?:"([^"]+)"|([^\s\\]+))/i); return m ? (m[1] || m[2]).replace(/_/g, ' ') : null; };
  xml = xml.replace(/<w:fldSimple\b[^>]*?w:instr="([^"]*)"[^>]*?(?:\/>|>([\s\S]*?)<\/w:fldSimple>)/g, (all, instr, inner) => {
    const f = mfName(instr); if (!f) return all;
    const rpr = ((inner || '').match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || [''])[0];
    return `<w:r>${rpr}<w:t xml:space="preserve">«${xesc(f)}»</w:t></w:r>`;
  });
  // complex fields: begin ... instrText ... separate ... result ... end
  const RUN = /<w:r\b[^>]*>[\s\S]*?<\/w:r>/g; const runs = [...xml.matchAll(RUN)];
  let out = '', last = 0;
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i]; if (!/w:fldCharType="begin"/.test(r[0])) continue;
    let depth = 0, j = i, instr = '', sep = false, rpr = null;
    for (; j < runs.length; j++) {
      const t = runs[j][0];
      if (/w:fldCharType="begin"/.test(t)) depth++;
      if (depth === 1) {
        if (!sep) for (const it of t.matchAll(/<w:instrText\b[^>]*>([^<]*)<\/w:instrText>/g)) instr += it[1];
        if (/w:fldCharType="separate"/.test(t)) sep = true;
        else if (sep && rpr === null && /<w:t[\s>]/.test(t)) rpr = (t.match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || [''])[0];
      }
      if (/w:fldCharType="end"/.test(t) && --depth === 0) break;
    }
    if (j >= runs.length) break;
    const f = mfName(instr), endAt = runs[j].index + runs[j][0].length;
    if (f && !/<\/w:p>/.test(xml.slice(r.index, endAt))) {
      out += xml.slice(last, r.index) + `<w:r>${rpr ?? (r[0].match(/<w:rPr>[\s\S]*?<\/w:rPr>/) || [''])[0]}<w:t xml:space="preserve">«${xesc(f)}»</w:t></w:r>`;
      last = endAt;
    }
    i = j;
  }
  xml = out + xml.slice(last);
  // {Fill-in}, «Fill-in», [Fill-in] that Word may have split over several pieces of text
  const TT = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:p[\s>]|<\/w:p>/g; const nodes = []; let seg = 0;
  for (const m of xml.matchAll(TT)) { if (m[1] === undefined) { seg++; continue; } nodes.push({ i: m.index, len: m[0].length, text: m[1], seg, open: m[0].slice(0, m[0].indexOf('>') + 1) }); }
  const groups = new Map(); nodes.forEach(n => { if (!groups.has(n.seg)) groups.set(n.seg, []); groups.get(n.seg).push(n); });
  const PH = /\{\{?\s*([^{}<]{1,40}?)\s*\}\}?|«([^«»]{1,40})»|\[([^\[\]]{1,40})\]/g;
  groups.forEach(g => {
    let off = 0; g.forEach(n => { n.off = off; off += n.text.length; });
    const all = g.map(n => n.text).join('');
    const hits = [...all.matchAll(PH)].map(m => { const raw = (m[1] ?? m[2] ?? m[3]).trim(); const fi = fieldIndex(raw); if (fi < 0 && m[3] === undefined) unknown.add(raw); return fi < 0 ? null : { a: m.index, b: m.index + m[0].length, fi }; }).filter(Boolean);
    hits.reverse().forEach(h => {
      used.add(h.fi); let first = true;
      g.forEach(n => { const s = n.off, e = n.off + n.text.length; if (e <= h.a || s >= h.b || (first && false)) return;
        const ls = Math.max(h.a, s) - s, le = Math.min(h.b, e) - s;
        n.text = n.text.slice(0, ls) + (first ? MK(h.fi) : '') + n.text.slice(le); first = false; n.changed = true; });
    });
  });
  let o2 = '', p = 0;
  nodes.forEach(n => { if (!n.changed) return; o2 += xml.slice(p, n.i) + `<w:t xml:space="preserve">${n.text}</w:t>`; p = n.i + n.len; });
  xml = o2 + xml.slice(p);
  return { xml, used, unknown };
}

function fillXml(content, v) {
  return content.replace(/⟪(y?\d+)⟫/g, (m, i) => String(i[0] === 'y' ? (v.byYear[i.slice(1)] ? money(v.byYear[i.slice(1)]) : '') : v.vals[+i]).split('\n').map(xesc).join('</w:t><w:br/><w:t xml:space="preserve">'));
}
function endLetter(c, sect) {
  if (!sect) return c + '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
  const ms = [...c.matchAll(/<w:p(?=[\s>\/])[^>]*>/g)], lm = ms[ms.length - 1];
  if (lm) {
    const tail = c.slice(lm.index);
    if (lm[0].endsWith('/>') && /^<w:p[^>]*\/>\s*$/.test(tail)) return c.slice(0, lm.index) + `<w:p><w:pPr>${sect}</w:pPr></w:p>`;
    if ((tail.match(/<\/w:p>/g) || []).length === 1 && /<\/w:p>\s*$/.test(tail) && !/<w:sectPr/.test(tail) && !/<w:p[\s>]/.test(tail.slice(lm[0].length))) {
      const head = lm.index + lm[0].length;
      if (/^\s*<w:pPr>/.test(c.slice(head))) { const pe = c.indexOf('</w:pPr>', head); return c.slice(0, pe) + sect + c.slice(pe); }
      return c.slice(0, head) + `<w:pPr>${sect}</w:pPr>` + c.slice(head);
    }
  }
  return c + `<w:p><w:pPr>${sect}</w:pPr></w:p>`;
}
function mergeXml(xml, list) {
  const bo = xml.indexOf('<w:body'), bs = xml.indexOf('>', bo) + 1, be = xml.lastIndexOf('</w:body>');
  const inner = xml.slice(bs, be), si = inner.lastIndexOf('<w:sectPr');
  const content = si < 0 ? inner : inner.slice(0, si), sect = si < 0 ? '' : inner.slice(si);
  const parts = list.map((v, k) => { const c = fillXml(content, v); return k < list.length - 1 ? endLetter(c, sect) : c; });
  let id = 1; const body = parts.join('').replace(/(<wp:docPr\b[^>]*?\bid=")\d+/g, (m, a) => a + (id++));
  return xml.slice(0, bs) + body + sect + xml.slice(be);
}
async function readTemplate(buf, name) {
  if (!buf || !buf.byteLength) throw new Error('That Word file is empty. Open it in Word, type the letter, save it, then add it again.');
  const zip = await G.JSZip.loadAsync(buf).catch(() => { throw new Error('That is not a .docx file. In Word, use File > Save As > Word Document (.docx). From Google Docs, use File > Download > Microsoft Word.'); });
  const docF = zip.file('word/document.xml'); if (!docF) throw new Error('That file has no Word document inside. Save it as a Word Document (.docx).');
  const r = prep(await docF.async('string'));
  const hf = []; for (const f of Object.keys(zip.files).filter(n => /^word\/(header|footer)\d*\.xml$/.test(n))) { const s = await zip.file(f).async('string'); if (/\{[^{}<]{1,40}\}|MERGEFIELD/.test(s)) hf.push(f); }
  const st = zip.file('word/settings.xml'); if (st) zip.file('word/settings.xml', (await st.async('string')).replace(/<w:mailMerge>[\s\S]*?<\/w:mailMerge>/, ''));
  return { zip, xml: r.xml, used: r.used, unknown: r.unknown, name, hf, raw: buf.slice(0) }; // raw: the letter as written, for 'Download this letter'
}
async function lettersBlob(tpl, list) {
  tpl.zip.file('word/document.xml', mergeXml(tpl.xml, list));
  return tpl.zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
}

// starter letter the writer can open and change
async function starterBlob(logo) {
  const z = new G.JSZip();
  z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
  z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  z.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${logo ? '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.png"/>' : ''}</Relationships>`);
  z.file('word/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri" w:eastAsia="Calibri"/><w:sz w:val="23"/><w:szCs w:val="23"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>');
  if (logo) z.file('word/media/logo.png', logo);
  const P = (t, o = {}) => `<w:p>${o.after !== undefined ? `<w:pPr><w:spacing w:after="${o.after}"/></w:pPr>` : ''}<w:r>${o.b || o.sz ? `<w:rPr>${o.b ? '<w:b/>' : ''}${o.sz ? `<w:sz w:val="${o.sz}"/>` : ''}</w:rPr>` : ''}<w:t xml:space="preserve">${xesc(t)}</w:t></w:r></w:p>`;
  const E = 822960;
  const img = logo ? `<w:p><w:pPr><w:spacing w:after="0"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${E}" cy="${E}"/><wp:docPr id="1" name="Logo"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="1" name="logo.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${E}" cy="${E}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>` : '';
  const body = [img,
    P(esc((window.PLACE || {}).name || 'HOA'), { b: 1, sz: 28, after: 0 }), P(esc((window.PLACE || {}).sub || ''), { after: 360 }),
    P('{Date}', { after: 240 }), P('{Address Block}', { after: 240 }), P('{Greeting},'),
    P('This is a starter letter. Replace this text with your own. Anything you type in curly brackets is filled in for each household; the Mailings tab lists every fill-in you can use.'),
    P('For example, this sentence names the house: we are writing about your home at {Property Address} on {Street}. Dues for {Year} are $80.'),
    P('Sincerely,', { after: 480 }), P(esc((window.PLACE || {}).name || 'HOA'))].join('');
  z.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1080" w:right="1260" w:bottom="1080" w:left="1260" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

// ---------- labels ----------
const SHEETS = {
  '8460': { name: 'Avery 8460 (also 5160, 8160): 1" × 2⅝", 30 per sheet', cols: 3, rows: 10, w: 2.625, h: 1, top: 0.5, left: 0.1875, gx: 0.125, gy: 0 },
  '8167': { name: 'Avery 8167 (also 5167): ½" × 1¾" return address, 80 per sheet', cols: 4, rows: 20, w: 1.75, h: 0.5, top: 0.5, left: 0.28125, gx: 0.3125, gy: 0 },
  '5161': { name: 'Avery 5161 (also 8161): 1" × 4", 20 per sheet', cols: 2, rows: 10, w: 4, h: 1, top: 0.5, left: 0.15625, gx: 0.1875, gy: 0 },
  '5162': { name: 'Avery 5162 (also 8162): 1⅓" × 4", 14 per sheet', cols: 2, rows: 7, w: 4, h: 1.3333, top: 0.8333, left: 0.15625, gx: 0.1875, gy: 0 },
  '5163': { name: 'Avery 5163 (also 8163): 2" × 4", 10 per sheet', cols: 2, rows: 5, w: 4, h: 2, top: 0.5, left: 0.15625, gx: 0.1875, gy: 0 },
  custom: { name: 'Other size (type the measurements)' }
};
const CUSTOM = { cols: 3, rows: 10, w: 2.625, h: 1, top: 0.5, left: 0.1875, gx: 0.125, gy: 0 };
function labelsPdf(items, sh, o = {}) {
  const { jsPDF } = G.jspdf, doc = new jsPDF({ unit: 'pt', format: 'letter' }), I = 72, per = sh.cols * sh.rows;
  let slot = Math.max(0, (o.start || 1) - 1) % per, first = true;
  const pad = Math.min(0.12, sh.w * 0.06) * I;
  items.forEach(lines => {
    if (first || slot === 0) { if (!first) doc.addPage('letter', 'portrait'); first = false;
      if (o.outline) { doc.setDrawColor(170); doc.setLineWidth(0.5); for (let s = 0; s < per; s++) { const c = s % sh.cols, r = Math.floor(s / sh.cols); doc.roundedRect((sh.left + c * (sh.w + sh.gx)) * I, (sh.top + r * (sh.h + sh.gy)) * I, sh.w * I, sh.h * I, 6, 6, 'S'); } } }
    const c = slot % sh.cols, r = Math.floor(slot / sh.cols);
    const x = (sh.left + c * (sh.w + sh.gx)) * I, y = (sh.top + r * (sh.h + sh.gy)) * I, w = sh.w * I, h = sh.h * I;
    let tx = x + pad, tw = w - pad * 2;
    if (o.logo) { const ls = h - Math.min(8, h * 0.16); doc.addImage(o.logo, 'PNG', x + pad * 0.6, y + (h - ls) / 2, ls, ls); tx = x + pad * 0.6 + ls + pad * 0.6; tw = x + w - pad - tx; }
    const ls2 = lines.filter(l => sp(l)); let fs = Math.min(o.max || 11, (h - 6) / (ls2.length * 1.18));
    doc.setFont('helvetica', 'normal');
    for (; fs > 5; fs -= 0.25) { doc.setFontSize(fs); if (ls2.every(l => doc.getTextWidth(l) <= tw)) break; }
    doc.setFontSize(fs); doc.setTextColor(20);
    const lh = fs * 1.18, y0 = y + (h - lh * ls2.length) / 2 + fs * 0.9;
    ls2.forEach((l, i) => { doc.setFont('helvetica', i === 0 && o.boldFirst ? 'bold' : 'normal'); doc.text(l, tx, y0 + i * lh, { maxWidth: tw }); });
    slot = (slot + 1) % per;
  });
  return doc.output('blob');
}

// ---------- screen ----------
const RET_KEY = 'kp-return-address';
function render(el, ctx, st) {
  if (!st.Y || !ctx.years.includes(st.Y)) st.Y = ctx.latestYear();
  st.group ??= 'all'; st.area ??= ''; if (ONE()) st.area = ''; st.owner ??= ''; st.out ??= new Set(); st.streets ??= null;
  st.sheet ??= '8460'; st.rsheet ??= '8167'; st.custom ??= { ...CUSTOM }; st.start ??= 1; st.rstart ??= 1;
  if (st.ret === undefined) { try { st.ret = localStorage.getItem(RET_KEY) ?? ((window.PLACE || {}).name || 'HOA') + '\n'; } catch (e) { st.ret = ((window.PLACE || {}).name || 'HOA') + '\n'; } }
  const { M, P, list } = people(ctx, st.Y), Y = st.Y;
  const g = GROUPS.find(q => q[0] === st.group) || GROUPS[0];
  const pool = list.filter(v => g[2](v.x, M.base) && (!st.area || v.area === st.area) && (!st.owner || (st.owner === 'people' ? !v.x.company : v.x[st.owner])) && (!st.streets || st.streets.has(v.street2)));
  const chosen = pool.filter(v => !st.out.has(v.k));
  const flagged = pool.filter(v => v.flag).length;
  const shown = st.onlyFlag ? pool.filter(v => v.flag) : pool;
  const stNames = [...new Set(list.map(v => v.street2))].sort();
  const stCount = n => list.filter(v => v.street2 === n && g[2](v.x, M.base)).length;
  const sh = st.sheet === 'custom' ? st.custom : SHEETS[st.sheet], rsh = st.rsheet === 'custom' ? st.custom : SHEETS[st.rsheet];
  const tpl = st.tpl, ex = list.find(v => v.k === st.exK) || list.find(v => v.k === EXAMPLE()) || chosen[0] || list[0];
  const res = st.resident ?? st.group === 'newowners'; // welcome mail: on unless turned off
  const sel = (id, opts, v) => `<select id="${id}">${opts.map(([k, l]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const sheetOpts = Object.entries(SHEETS).map(([k, s]) => [k, s.name]);
  const cust = (on) => on ? `<div class="mcustom">${[['w', 'Label width (in)'], ['h', 'Label height (in)'], ['cols', 'Labels across'], ['rows', 'Labels down'], ['top', 'Top margin (in)'], ['left', 'Left margin (in)'], ['gx', 'Gap between columns (in)'], ['gy', 'Gap between rows (in)']].map(([k, l]) => `<label>${l}<input type="number" step="any" min="0" data-c="${k}" value="${st.custom[k]}"></label>`).join('')}</div>` : '';
  // downloads go out sorted by the owner's last name (companies by their name)
  const LAST = FIELDS.findIndex(f => f[0] === 'Owner 1 Last');
  const lastOf = v => String((LAST >= 0 && v.vals[LAST]) || v.name || '').toLowerCase();
  const sorted = [...chosen].sort((a, b) => lastOf(a).localeCompare(lastOf(b)) || String(a.name).localeCompare(String(b.name)) || String(a.prop).localeCompare(String(b.prop)));
  const n = chosen.length, hh = `${n} household${n === 1 ? '' : 's'}`;
  el.innerHTML = `
  <div class="bd-top"><div><h2 class="bd-h">Mailings</h2><p class="small">Write the letter with fill-ins, add it here, choose who gets it, then download letters and labels.</p></div></div>

  <section class="bd-card"><h3>Fill-ins for your letter</h3>
    <div class="myear"><label>Dues year ${sel('mYear', ctx.years.map(y => [y, y]), Y)}</label>
      <label>Example house <input id="mEx" type="search" list="mExList" value="${ex ? esc(ex.prop) : ''}" placeholder="Type an address or owner" autocomplete="off"></label>
      <datalist id="mExList">${[...list].sort((a, b) => String(a.prop).localeCompare(String(b.prop), undefined, { numeric: true })).map(v => `<option value="${esc(v.prop)}">${esc(v.name)}</option>`).join('')}</datalist>
      <p class="small">The year this mailing is about: fill-ins like <code>{Year}</code> and <code>{Paid This Year}</code> use it, and so do the groups in step 2. The example house is shown in the fill-in list and the letter preview.</p></div>
    <p>Write the letter in Word or Google Docs. Wherever it should say something different for each household, type a fill-in in curly brackets, like <code>{Greeting}</code> or <code>{Property Address}</code>. Everything else (fonts, pictures, layout) stays exactly as written.</p>
    <details id="mFill" class="mfill" ${st.fillOpen ? 'open' : ''}><summary><b>${st.fillOpen ? 'Hide' : 'Show'} all ${FIELDS.filter(noArea).length + ctx.years.length} fill-ins</b><span>${ex ? `with ${esc(ex.prop)} as the example` : 'with examples'}</span></summary><table class="t"><thead><tr><th>Type this</th><th>What it is</th><th>Example</th></tr></thead><tbody>
      ${FIELDS.map((f, i) => noArea(f) ? `<tr><td><code>{${esc(f[0])}}</code></td><td class="small">${esc(f[1])}</td><td>${ex ? esc(ex.vals[i]).replace(/\n/g, '<br>') : ''}</td></tr>` : '').join('')}
      ${ctx.years.slice().sort().map(yr => `<tr><td><code>{Paid ${esc(yr)}}</code></td><td class="small">Amount paid for ${esc(yr)}</td><td>${ex && ex.byYear[yr] ? money(ex.byYear[yr]) : ''}</td></tr>`).join('')}</tbody></table></details>
  </section>

  <section class="bd-card"><h3>1. ${ctx.canWrite ? 'Your letter' : 'Pick a letter'}</h3>
    <div class="mletter">
      <label class="mdrop" id="mDrop"><input id="mTpl" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden>
        <b>Drag your letter here</b><span>or click to choose it (a Word .docx file)</span>
        ${tpl ? `<span class="mdrop-now">Now using: <b>${esc(tpl.name)}</b></span>` : ''}</label>
      ${tpl ? `<button type="button" class="mthumb" id="mThumb" title="See it bigger"><div class="mthumb-in" id="mThumbIn"><span class="small">Making the preview…</span></div><span class="mthumb-cap">${ex ? `As ${esc(ex.prop)} gets it` : 'Preview'}<br><b>Click to see it bigger</b></span></button>` : ''}
    </div>
    <div class="mrow"><label>${ctx.canWrite ? 'Or pick a letter' : 'Letter'} <select id="mPick"><option value="">Choose a letter…</option>
      ${st.files && st.files.length ? '' : `<option value="__starter" ${st.tplId === '__starter' ? 'selected' : ''}>Starter letter (a sample with the most-used fill-ins)</option>`}
      ${!st.files ? '<option disabled>Loading saved letters…</option>'
      : !st.files.length ? `<option disabled>${st.filesErr ? 'Could not load the saved letters' : 'No saved letters yet'}</option>`
      : `<optgroup label="Saved letters">${st.files.map(f => `<option value="${esc(f.id)}" ${f.id === st.tplId ? 'selected' : ''}>${esc(f.name)}${f.mimeType === 'application/vnd.google-apps.document' ? ' (Google Doc)' : ''}</option>`).join('')}</optgroup>`}</select></label>
      ${ctx.canWrite && (st.files || []).some(f => f.id === st.tplId) ? `<a id="mEdit" class="btn mic" href="https://docs.google.com/document/d/${encodeURIComponent(st.tplId)}/edit?rtpof=true" target="_blank" rel="noopener" title="Edit this letter in Google Docs (new tab)" aria-label="Edit this letter">${IC.edit}</a>` : ''}
      ${!ctx.canWrite && tpl ? `<button id="mView" class="mic" title="See this letter" aria-label="See this letter">${IC.open}</button>` : ''}
      ${tpl && tpl.raw ? `<button id="mGet" class="mic" title="Download this letter, to change it in Word" aria-label="Download this letter">${IC.down}</button>` : ''}
      ${ctx.canWrite && st.tplId && (st.files || []).some(f => f.id === st.tplId) ? `<button id="mDel" class="mic" title="Delete this letter for everyone" aria-label="Delete this letter">${IC.trash}</button>` : ''}
      <button id="mReload" class="mic" title="Refresh: load the newest version of the letters" aria-label="Refresh">${IC.refresh}</button></div>
    ${(st.files || []).some(f => f.id === st.tplId) && ctx.canWrite ? '<p class="small">Edited the letter in Google Docs? Click the refresh button ↻ here to use the new version.</p>' : ''}
    <div id="mTplInfo">${tpl ? `<p class="small">${tpl.used.size ? `Fills in ${[...tpl.used].map(i => `<code>{${esc(String(i)[0] === 'y' ? 'Paid ' + String(i).slice(1) : FIELDS[i][0])}}</code>`).join(' ')}.` : '<span class="warn">No fill-ins found, so every letter will be the same.</span>'}</p>
      ${tpl.unknown.size ? `<p class="warn">Not recognized, left as typed: ${[...tpl.unknown].map(u => `<code>{${esc(u)}}</code>`).join(' ')}. Check the spelling against the fill-ins above.</p>` : ''}
      ${tpl.hf.length ? '<p class="warn">The header or footer has fill-ins. Those are not filled in; put them in the body of the letter instead.</p>' : ''}` : ''}</div>
    <dialog id="mBig" class="mbig"><div class="mbig-bar"><b>${tpl ? esc(tpl.name) : ''}</b>${ex ? `<span class="small"> as ${esc(ex.prop)} gets it</span>` : ''}<button id="mBigX" class="primary">Close</button></div><div id="mBigIn" class="mbig-in"></div></dialog>
  </section>

  <section class="bd-card"><h3>2. Who gets it</h3>
    <label class="mfind">Search <input id="mFind" type="search" value="${esc(st.find || '')}" placeholder="Type a name, street or address" autocomplete="off"> <span id="mFindN" class="small"></span></label>
    <div class="mfilters">
      <label>Group ${sel('mGroup', GROUPS.map(q => [q[0], q[1](Y, P, M.base)]), st.group)}</label>
      ${ONE() ? '' : `<label>Area ${sel('mArea', [['', 'City and Township'], ['City', 'City only'], ['Township', 'Township only']], st.area)}</label>`}
      <label>Owners ${sel('mOwner', OWNERS, st.owner)}</label>
    </div>
    <details class="mstreets" ${st.openSt ? 'open' : ''}><summary>Streets: ${st.streets ? `${st.streets.size} chosen` : 'all streets'}</summary>
      <div class="mst">${stNames.map(n => `<label><input type="checkbox" data-st="${esc(n)}" ${!st.streets || st.streets.has(n) ? 'checked' : ''}> ${esc(n)} <span class="small">(${stCount(n)})</span></label>`).join('')}</div>
      <p><button id="mStAll">All streets</button> <button id="mStNone">No streets</button></p></details>
    <p class="mcount"><b>${hh}</b> chosen${pool.length > chosen.length ? `, ${pool.length - chosen.length} left out by hand <button id="mBack" class="link">put them back</button>` : ''}.
      ${flagged ? `<label class="inl"><input type="checkbox" id="mOnlyFlag" ${st.onlyFlag ? 'checked' : ''}> Show only the ${flagged} name${flagged === 1 ? '' : 's'} to check</label>` : ''}</p>
    <div class="mlist"><table class="t"><thead><tr><th><input type="checkbox" id="mAll" ${chosen.length === pool.length ? 'checked' : ''} aria-label="Choose everyone"></th><th>Name on the envelope</th><th>Greeting</th><th>Mailing address</th><th>Property</th><th>Status</th></tr></thead><tbody>
    ${shown.map(v => `<tr data-s="${esc([v.name, v.greet, v.street, v.city, v.prop, v.status].join(' ').toLowerCase())}"${st.out.has(v.k) ? ' class="off"' : ''}><td><input type="checkbox" data-k="${esc(v.k)}" ${st.out.has(v.k) ? '' : 'checked'} aria-label="Include ${esc(v.prop)}"></td>
      <td>${ctx.canWrite ? `<input class="mi" data-k="${esc(v.k)}" data-f="Envelope Name" value="${esc(v.name)}" aria-label="Name for ${esc(v.prop)}">` : esc(v.name)}${v.flag ? `<div class="flag">⚠ ${esc(v.flag)}</div>` : ''}</td>
      <td>${ctx.canWrite ? `<input class="mi" data-k="${esc(v.k)}" data-f="Greeting" value="${esc(v.greet)}" aria-label="Greeting for ${esc(v.prop)}">` : esc(v.greet)}</td>
      <td>${esc(v.street)}<br><span class="small">${esc(v.city)}</span></td><td>${esc(v.prop)}${ONE() ? '' : `<br><span class="small">${esc(v.area)}</span>`}</td><td class="small">${esc(v.status)}</td></tr>`).join('') || '<tr><td colspan="6">Nobody matches these choices.</td></tr>'}
    </tbody></table></div>
    <p class="small">Untick anyone to leave them out.${ctx.canWrite ? '' : ' (View only: names and greetings can be changed by people with edit access.)'}${ctx.canWrite ? ` Fix a name or greeting by typing over it. Fixes are saved in the "Envelope Name" and "Greeting" columns of the Excel file. Greetings say "Dear Neighbor" unless you type one in.` : ''}</p>
  </section>

  <section class="bd-card"><h3>3. Download</h3>
    <p class="small">Letters and mailing labels come out in alphabetical order by the owner's last name, so they match when you stuff envelopes.</p>
    <div class="mdl">
      <div class="mdl-c"><h4>Letters</h4><p class="small">One Word file, one letter per page, for the ${hh} chosen.</p>
        <button id="mLetters" class="primary" ${tpl && n ? '' : 'disabled'}>Download ${n} letter${n === 1 ? '' : 's'} (Word)</button>
        ${tpl ? '' : '<p class="small">Add your letter in step 1 first.</p>'}</div>
      <div class="mdl-c"><h4>Mailing labels</h4><label class="blk">Label sheet ${sel('mSheet', sheetOpts, st.sheet)}</label>${cust(st.sheet === 'custom')}
        <button id="mLabels" class="primary" ${n ? '' : 'disabled'}>Download ${n} label${n === 1 ? '' : 's'} (PDF)</button></div>
      <div class="mdl-c"><h4>Return address labels</h4><label class="blk">Label sheet ${sel('rSheet', sheetOpts, st.rsheet)}</label>${st.rsheet === 'custom' && st.sheet !== 'custom' ? cust(true) : ''}
        <label class="blk">Return address <textarea id="rText" rows="3" placeholder="HOA name&#10;Street or PO Box&#10;City, State ZIP">${esc(st.ret)}</textarea></label>
        <button id="rLabels" class="primary">Download return labels (PDF)</button></div>
    </div>
    <details class="mopts"><summary>Label options</summary>
      <label class="blk">Mailing labels: start at label number <input type="number" id="mStart" min="1" value="${st.start}"></label>
      <label class="inl"><input type="checkbox" id="mResident" ${res ? 'checked' : ''}> Add "or Current Resident" under the name${st.group === 'newowners' ? ' (on for welcome mail)' : ''}</label>
      <p class="small" style="margin:-4px 0 8px 26px">Only on labels going to the house itself (${chosen.filter(v => v.atHouse).length} of ${n}), so the mail still reaches whoever lives there now. Owners whose mail goes elsewhere get just their name.</p>
      <label class="blk">Return labels: how many <input type="number" id="rCount" min="1" value="${st.rcount || Math.max(1, n)}"></label>
      <label class="blk">Return labels: start at label number <input type="number" id="rStart" min="1" value="${st.rstart}"></label>
      <label class="inl"><input type="checkbox" id="rLogo" ${st.rlogo === false ? '' : 'checked'}> Put the logo on each return label</label>
      <label class="inl"><input type="checkbox" id="mOutline" ${st.outline ? 'checked' : ''}> Draw label outlines (for a test print on plain paper)</label>
    </details>
    <p class="small">Print labels at "Actual size" (100%), not "Fit to page", so they line up. Try one page on plain paper first and hold it against a label sheet.</p>
  </section>

  <p class="mfoot small">Going door to door, or keeping a board binder? <button id="mPages" class="link" ${n ? '' : 'disabled'}>Download a fact sheet for each of the ${hh}</button> (PDF): one page per address with the owners, mailing address, email and phone, dues paid each year and notes. It has contact details, so keep it within the board.</p>`;

  const q = s => el.querySelector(s), re = () => { const y = el.scrollTop; render(el, ctx, st); el.scrollTop = y; };
  q('#mYear').onchange = e => { st.Y = e.target.value; re(); };
  // example house: type part of an address or an owner's name, pick from the list
  q('#mEx').onchange = e => { const raw = e.target.value.trim(), t = raw.toLowerCase(); if (!t) return;
    const hit = list.find(v => String(v.prop).toLowerCase() === t) || list.find(v => String(v.prop).toLowerCase().includes(t)) || list.find(v => String(v.name).toLowerCase().includes(t));
    if (hit) { st.exK = hit.k; re(); } else { e.target.value = ex ? ex.prop : ''; ctx.status('No house matches "' + raw + '".', true); } };
  q('#mEx').onfocus = e => e.target.select();
  q('#mGroup').onchange = e => { st.group = e.target.value; st.out.clear(); st.resident = undefined; re(); };
  if (q('#mArea')) q('#mArea').onchange = e => { st.area = e.target.value; re(); };
  q('#mOwner').onchange = e => { st.owner = e.target.value; re(); };
  q('#mFill').ontoggle = e => { st.fillOpen = e.target.open; const b = e.target.querySelector('summary b'); if (b) b.textContent = b.textContent.replace(/^(Show|Hide)/, st.fillOpen ? 'Hide' : 'Show'); };
  q('.mstreets').ontoggle = e => { st.openSt = e.target.open; };
  el.querySelectorAll('[data-st]').forEach(b => b.onchange = () => { const s = new Set([...el.querySelectorAll('[data-st]')].filter(c => c.checked).map(c => c.dataset.st)); st.streets = s.size === stNames.length ? null : s; re(); });
  q('#mStAll').onclick = () => { st.streets = null; re(); };
  q('#mStNone').onclick = () => { st.streets = new Set(); re(); };
  if (q('#mBack')) q('#mBack').onclick = () => { st.out.clear(); re(); };
  if (q('#mOnlyFlag')) q('#mOnlyFlag').onchange = e => { st.onlyFlag = e.target.checked; re(); };
  // find: hides rows that don't match, without changing who gets the mailing
  const find = () => { const t = (st.find || '').trim().toLowerCase(); let n2 = 0;
    el.querySelectorAll('.mlist tr[data-s]').forEach(tr => { const hit = !t || tr.dataset.s.includes(t); tr.hidden = !hit; if (hit) n2++; });
    const c = q('#mFindN'); if (c) c.textContent = t ? `${n2} shown` : ''; };
  q('#mFind').oninput = e => { st.find = e.target.value; find(); }; find();
  q('#mAll').onchange = e => { if (e.target.checked) st.out.clear(); else pool.forEach(v => st.out.add(v.k)); re(); };
  el.querySelectorAll('tbody input[type=checkbox][data-k]').forEach(b => b.onchange = () => { if (b.checked) st.out.delete(b.dataset.k); else st.out.add(b.dataset.k); re(); });
  el.querySelectorAll('input.mi').forEach(inp => inp.onchange = () => {
    const v = list.find(z => z.k === inp.dataset.k); if (!v) return;
    const val = sp(inp.value), f = inp.dataset.f, auto = f === 'Greeting' ? 'Dear Neighbor' : G.MMHouse.envelope({ ...v.x.rs[0], 'Envelope Name': '' });
    v.x.rs.forEach(r => { r[f] = val === auto ? '' : val; r['Updated'] = G.MMHouse.today(); }); ctx.save(); re();
  });
  // letters
  // preview: the letter filled in for the example house, small here and full size in a pop-up
  const showPrev = async () => {
    const box = q('#mThumbIn'); if (!box || !tpl || !ex) return;
    const key = tpl.name + '|' + ex.k + '|' + (tpl.stamp || (tpl.stamp = Math.random()));
    if (st.prevKey !== key) {
      st.prevKey = key; st.prevHtml = null;
      try { await ctx.lib(LIBS.zip); await ctx.lib(LIBS.preview); const tmp = document.createElement('div');
        await G.docx.renderAsync(await lettersBlob(tpl, [ex]), tmp, tmp, { inWrapper: false, ignoreLastRenderedPageBreak: true, breakPages: true, experimental: true });
        if (st.prevKey !== key) return; st.prevHtml = tmp.innerHTML; }
      catch (err) { st.prevHtml = `<p class="small" style="padding:8px">No preview for this letter (${esc(err.message)}). The downloads still work.</p>`; }
    }
    const b2 = q('#mThumbIn'); if (b2 && st.prevHtml) b2.innerHTML = st.prevHtml;
  };
  showPrev();
  if (q('#mThumb')) q('#mThumb').onclick = () => { const d = q('#mBig'); q('#mBigIn').innerHTML = st.prevHtml || '<p>Still making the preview…</p>'; d.showModal(); };
  if (q('#mBigX')) q('#mBigX').onclick = () => q('#mBig').close();
  if (q('#mBig')) q('#mBig').onclick = e => { if (e.target === q('#mBig')) q('#mBig').close(); };
  if (q('#mTpl')) q('#mTpl').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (ctx.upload) return ctx.upload('letter', f);
    try { await ctx.lib(LIBS.zip); st.tpl = await readTemplate(await f.arrayBuffer(), f.name); ctx.status(`Letter "${f.name}" is ready.`); re(); }
    catch (err) { ctx.status('Could not use that letter: ' + err.message, true); }
  };
  if (q('#mPick')) q('#mPick').onchange = async e => {
    if (e.target.value !== '__starter') return ctx.pickLetter && ctx.pickLetter(e.target.value);
    try { await ctx.lib(LIBS.zip); let logo = null; try { logo = await (await fetch((window.PLACE || {}).logo || 'data:,')).arrayBuffer(); } catch (er) {}
      st.tpl = await readTemplate(await (await starterBlob(logo)).arrayBuffer(), 'Starter letter.docx'); st.tplId = '__starter';
      ctx.status('Starter letter chosen. Download it to change the words in Word, then add it back in step 1.'); re(); }
    catch (err) { ctx.status('Could not make the starter letter: ' + err.message, true); }
  };
  if (q('#mView')) q('#mView').onclick = () => q('#mThumb') && q('#mThumb').click(); // view-only: the in-map preview, never Google Docs
  if (q('#mGet')) q('#mGet').onclick = async () => {
    if (await ctx.offer(tpl.name.replace(/\.docx$/i, '') + '.docx', new Blob([tpl.raw], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })))
      ctx.status(`"${tpl.name}" saved. Change it in Word, then drag it back into step 1.`); };
  if (q('#mDel')) q('#mDel').onclick = () => ctx.deleteLetter && ctx.deleteLetter(st.tplId);
  if (q('#mReload')) q('#mReload').onclick = () => ctx.reloadLetters && ctx.reloadLetters();
  q('#mLetters').onclick = async () => {
    try { ctx.status(`Making ${n} letters…`);
      if (await ctx.offer(`hoa-letters-${st.group}-${ctx.today()}.docx`, await lettersBlob(st.tpl, sorted))) ctx.status(`${n} letters saved as one Word file, one letter per page, in order by last name. Open it in Word to check and print.`); }
    catch (err) { ctx.status('Could not make the letters: ' + err.message, true); }
  };
  // labels
  const bindCustom = () => el.querySelectorAll('[data-c]').forEach(i => i.onchange = () => { const n = parseFloat(i.value); if (n >= 0) st.custom[i.dataset.c] = ['cols', 'rows'].includes(i.dataset.c) ? Math.max(1, Math.round(n)) : n; });
  bindCustom();
  q('#mSheet').onchange = e => { st.sheet = e.target.value; re(); };
  q('#rSheet').onchange = e => { st.rsheet = e.target.value; re(); };
  q('#mStart').onchange = e => { st.start = Math.max(1, +e.target.value || 1); };
  q('#rStart').onchange = e => { st.rstart = Math.max(1, +e.target.value || 1); };
  q('#rCount').onchange = e => { st.rcount = Math.max(1, +e.target.value || 1); };
  q('#mOutline').onchange = e => { st.outline = e.target.checked; };
  q('#mResident').onchange = e => { st.resident = e.target.checked; };
  q('#rLogo').onchange = e => { st.rlogo = e.target.checked; };
  q('#rText').onchange = e => { st.ret = e.target.value; try { localStorage.setItem(RET_KEY, st.ret); } catch (er) {} };
  q('#mLabels').onclick = async () => {
    try { await ctx.lib(LIBS.pdf);
      const useRes = st.resident ?? st.group === 'newowners';
      const blob = labelsPdf(sorted.map(v => [v.name, ...(useRes && v.atHouse ? ['or Current Resident'] : []), v.street, v.city]), sh, { start: st.start, outline: st.outline });
      if (await ctx.offer(`hoa-labels-${st.group}-${ctx.today()}.pdf`, blob)) ctx.status(`${n} mailing labels saved, in order by last name.`); }
    catch (err) { ctx.status('Could not make the labels: ' + err.message, true); }
  };
  q('#rLabels').onclick = async () => {
    try { await ctx.lib(LIBS.pdf);
      const lines = String(st.ret || '').split('\n').map(sp).filter(Boolean); if (!lines.length) throw new Error('type the return address first');
      let logo = null; if (st.rlogo !== false) { try { const b = await (await fetch((window.PLACE || {}).logo || 'data:,')).blob(); logo = await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(b); }); } catch (e) {} }
      const n = st.rcount || Math.max(1, chosen.length);
      const blob = labelsPdf(Array.from({ length: n }, () => lines), rsh, { start: st.rstart, outline: st.outline, logo, boldFirst: true, max: 9 });
      if (await ctx.offer(`hoa-return-labels-${ctx.today()}.pdf`, blob)) ctx.status(`${n} return labels saved.`); }
    catch (err) { ctx.status('Could not make the return labels: ' + err.message, true); }
  };
  q('#mPages').onclick = async () => {
    try { await ctx.lib(LIBS.pdf); ctx.status(`Making ${chosen.length} pages…`);
      if (await ctx.offer(`hoa-households-${st.group}-${ctx.today()}.pdf`, householdPages(sorted, ctx.years))) ctx.status(`${chosen.length} household pages saved, one per address.`); }
    catch (err) { ctx.status('Could not make the pages: ' + err.message, true); }
  };
}

// one letter-size page per household: every fill-in that has a value, and dues for every year
function householdPages(list, years) {
  const doc = new G.jspdf.jsPDF({ unit: 'pt', format: 'letter' }), W = 612, M = 54, place = (window.PLACE || {}).name || 'HOA';
  const skip = new Set(['Address Block', 'Year', 'Last Year', 'Date', 'Paid This Year', 'Paid Last Year', 'Owner 1 First', 'Owner 1 Last', 'Owner 2 First', 'Owner 2 Last', 'Mail To State', 'Mail To ZIP', 'Street', 'Property Address']);
  const yrs = [...years].sort();
  list.forEach((v, n) => {
    if (n) doc.addPage();
    const BR = window.BRAND || {}; doc.setFillColor(BR.fill || '#ffbd59'); doc.rect(0, 0, W, 6, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(BR.ink || '#9a6410'); doc.text(`${place.toUpperCase()} · HOUSEHOLD ${n + 1} OF ${list.length}`, M, 40);
    doc.setFontSize(24); doc.setTextColor('#1f2933'); doc.text(String(v.prop), M, 72);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(12); doc.setTextColor('#3d4852'); doc.text(ONE() ? String(v.status) : `${v.area} · ${v.status}`, M, 92);
    let y = 122;
    const row = (l, val, bold) => { const lines = doc.setFontSize(11).splitTextToSize(String(val), W - M * 2 - 150);
      if (y + lines.length * 14 > 740) return; doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor('#6b7280'); doc.text(l.toUpperCase(), M, y);
      doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(11); doc.setTextColor('#1f2933'); doc.text(lines, M + 150, y);
      y += lines.length * 14 + 6; doc.setDrawColor('#e5e7eb'); doc.setLineWidth(0.5); doc.line(M, y - 9, W - M, y - 9); };
    const head = t => { y += 8; doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor((window.BRAND || {}).ink || '#9a6410'); doc.text(t.toUpperCase(), M, y); y += 18; };
    head('Household');
    FIELDS.forEach((f, i) => { if (!skip.has(f[0]) && noArea(f) && (v.vals[i] || ['Email', 'Phone', 'Notes'].includes(f[0]))) row(f[0], v.vals[i] || ' ', i < 2); });
    head('Dues by year');
    const w = (W - M * 2) / Math.max(1, Math.min(8, yrs.length));
    yrs.slice(-8).forEach((yr, i) => { const x = M + i * w, amt = v.byYear[yr];
      doc.setFillColor(amt ? '#1f2933' : '#eceef0'); doc.roundedRect(x, y - 4, w - 8, 44, 4, 4, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(amt ? ((window.BRAND && window.BRAND.hi) || '#ffbd59') : '#6b7280'); doc.text(yr, x + 8, y + 10);
      doc.setFontSize(13); doc.setTextColor(amt ? '#ffffff' : '#9aa5b1'); doc.text(amt ? money(amt) : '-', x + 8, y + 30); });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor('#6b7280');
    doc.text(`From the HOA list, ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}. Has names and contact details: keep it within the board.`, M, 760);
  });
  return doc.output('blob');
}

G.MMMail = { LIBS, EXAMPLE, render, cleanName, people, prep, mergeXml, readTemplate, lettersBlob, starterBlob, labelsPdf, householdPages, SHEETS, FIELDS };
if (typeof module !== 'undefined') module.exports = G.MMMail;
})(typeof window !== 'undefined' ? window : globalThis);
