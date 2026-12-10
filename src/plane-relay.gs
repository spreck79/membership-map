// Plane relay for the HOA membership map's Easter egg.
// Plane-tracking sites don't answer web pages directly, so the page asks this script and this script asks adsb.lol.
// It passes on only where planes are: no HOA data goes through it.
function doGet(e) {
  var p = e.parameter || {}, lat = Number(p.lat), lon = Number(p.lon), d = Math.min(Math.max(Number(p.d) || 10, 1), 25);
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return json_({ error: 'lat and lon needed' });
  var cache = CacheService.getScriptCache(), key = [lat.toFixed(2), lon.toFixed(2), d].join(','), hit = cache.get(key);
  if (hit) return text_(hit);
  var ac = [];
  try {
    var r = UrlFetchApp.fetch('https://api.adsb.lol/v2/point/' + lat.toFixed(4) + '/' + lon.toFixed(4) + '/' + d, { muteHttpExceptions: true });
    var j = JSON.parse(r.getContentText() || '{}');
    ac = (j.ac || []).filter(function (a) { return a.lat != null && a.lon != null; }).map(function (a) {
      return { id: a.hex, f: String(a.flight || a.r || '').trim(), t: a.t || '', lat: a.lat, lon: a.lon, alt: a.alt_baro, trk: a.track, gs: a.gs };
    });
  } catch (err) { return json_({ error: String(err) }); }
  var s = JSON.stringify({ ac: ac, at: Date.now() });
  cache.put(key, s, 8);
  return text_(s);
}
function json_(o) { return text_(JSON.stringify(o)); }
function text_(s) { return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.JSON); }
