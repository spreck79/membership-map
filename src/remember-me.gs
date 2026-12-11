// "Remember me" helper for the HOA membership map.
// A web page on its own only gets a one-hour pass from Google. When someone ticks "Remember me", the page sends
// this script a one-time code from Google (via signed-in.html); the script trades it for a long-lasting sign-in (a refresh token),
// keeps that here, and gives the page a fresh one-hour pass whenever it asks. It lasts until the person presses
// "Sign out" or Google ends it (for example a password change, or removing the app's access in their Google account).
// No HOA data goes through this script: only Google passes.
//
// Setup (docs/moving-it.md, "Remember me"): Project Settings > Script properties:
//   CLIENT_ID      the same sign-in key as site/config.js (clientId)
//   CLIENT_SECRET  that key's client secret, from Google Cloud > Credentials (a secret: never put it in the site)
// Then Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone. Put the Web app URL in site/config.js (rememberMe).

var DAYS_UNUSED = 180; // a sign-in nobody has used for this long is forgotten

function doPost(e) {
  var q = {};
  try { q = JSON.parse((e.postData && e.postData.contents) || '{}'); } catch (err) { return out_({ error: 'bad request' }); }
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (q.op === 'start') return out_(start_(String(q.code || ''), String(q.redirect || '')));
    if (q.op === 'token') return out_(token_(String(q.sid || '')));
    if (q.op === 'end') return out_(end_(String(q.sid || '')));
    return out_({ error: 'unknown op' });
  } catch (err) { return out_({ error: String(err && err.message || err) }); }
  finally { lock.releaseLock(); }
}
function doGet() { return out_({ ok: true, what: 'HOA map remember-me helper' }); }

function start_(code, redirect) {
  if (!code || !/^(https:\/\/[^\/]+|http:\/\/localhost(:\d+)?)\/.*signed-in\.html$/.test(redirect)) return { error: 'no code' };
  var t = google_({ code: code, grant_type: 'authorization_code', redirect_uri: redirect });
  if (t.error) return { error: t.error_description || t.error };
  if (!t.refresh_token) return { error: 'Google did not allow staying signed in' };
  var sid = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  props_().setProperty('s_' + sid, JSON.stringify({ rt: t.refresh_token, used: Date.now() }));
  tidy_();
  return { sid: sid, access_token: t.access_token, expires_in: t.expires_in, scope: t.scope };
}

function token_(sid) {
  var P = props_(), raw = sid && P.getProperty('s_' + sid);
  if (!raw) return { error: 'signed_out' };
  var s = JSON.parse(raw), t = google_({ refresh_token: s.rt, grant_type: 'refresh_token' });
  if (t.error === 'invalid_grant') { P.deleteProperty('s_' + sid); return { error: 'signed_out' }; }
  if (t.error) return { error: t.error_description || t.error };
  s.used = Date.now(); P.setProperty('s_' + sid, JSON.stringify(s));
  return { access_token: t.access_token, expires_in: t.expires_in, scope: t.scope };
}

function end_(sid) {
  var P = props_(), raw = sid && P.getProperty('s_' + sid);
  if (raw) {
    try { UrlFetchApp.fetch('https://oauth2.googleapis.com/revoke', { method: 'post', payload: { token: JSON.parse(raw).rt }, muteHttpExceptions: true }); } catch (err) {}
    P.deleteProperty('s_' + sid);
  }
  return { ok: true };
}

function google_(form) {
  var P = props_();
  form.client_id = P.getProperty('CLIENT_ID'); form.client_secret = P.getProperty('CLIENT_SECRET');
  if (!form.client_id || !form.client_secret) return { error: 'The helper is missing CLIENT_ID or CLIENT_SECRET in its Script properties' };
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post', payload: form, muteHttpExceptions: true });
  try { return JSON.parse(r.getContentText()); } catch (err) { return { error: 'Google answered ' + r.getResponseCode() }; }
}

function tidy_() { // forget sign-ins nobody has used for a long time
  var P = props_(), all = P.getProperties(), old = Date.now() - DAYS_UNUSED * 864e5;
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('s_') !== 0) return;
    try { if (JSON.parse(all[k]).used < old) P.deleteProperty(k); } catch (err) { P.deleteProperty(k); }
  });
}
function props_() { return PropertiesService.getScriptProperties(); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
