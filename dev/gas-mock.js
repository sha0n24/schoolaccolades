/* Local stand-in for Google Apps Script services. Lets the real server/*.gs code run in the browser.
   Data lives in this browser's localStorage. For testing only; never used on Google. */
(function (g) {
  'use strict';
  var ls = g.localStorage, P = 'sms_';
  function jget(k, d) { try { var v = ls.getItem(P + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function jset(k, v) { ls.setItem(P + k, JSON.stringify(v)); }

  // ---- synchronous SHA-256 (Apps Script's digest is synchronous; Web Crypto is not) ----
  function sha256(msg) {
    var H = [], K = [], p = 0, c = {}, i, cand;
    for (cand = 2; p < 64; cand++) if (!c[cand]) {
      for (i = 0; i < 313; i += cand) c[i] = cand;
      if (p < 8) H[p] = (Math.pow(cand, .5) % 1) * 4294967296 | 0;
      K[p++] = (Math.pow(cand, 1 / 3) % 1) * 4294967296 | 0;
    }
    var len = msg.length, n = ((len + 9 + 63) >>> 6) << 6, b = new Uint8Array(n);
    b.set(msg); b[len] = 0x80;
    var bits = len * 8, hi = Math.floor(bits / 4294967296), lo = bits >>> 0;
    b[n - 8] = hi >>> 24; b[n - 7] = hi >>> 16; b[n - 6] = hi >>> 8; b[n - 5] = hi;
    b[n - 4] = lo >>> 24; b[n - 3] = lo >>> 16; b[n - 2] = lo >>> 8; b[n - 1] = lo;
    var ror = function (x, k) { return (x >>> k) | (x << (32 - k)); }, w = new Array(64);
    for (var o = 0; o < n; o += 64) {
      for (i = 0; i < 16; i++) w[i] = (b[o + i * 4] << 24) | (b[o + i * 4 + 1] << 16) | (b[o + i * 4 + 2] << 8) | b[o + i * 4 + 3];
      for (i = 16; i < 64; i++) {
        var s0 = ror(w[i - 15], 7) ^ ror(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = ror(w[i - 2], 17) ^ ror(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var a = H[0], bb = H[1], cc = H[2], d = H[3], e = H[4], f = H[5], gg = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var t1 = (h + (ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)) + ((e & f) ^ (~e & gg)) + K[i] + w[i]) | 0;
        var t2 = ((ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)) + ((a & bb) ^ (a & cc) ^ (bb & cc))) | 0;
        h = gg; gg = f; f = e; e = (d + t1) | 0; d = cc; cc = bb; bb = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + bb) | 0; H[2] = (H[2] + cc) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + gg) | 0; H[7] = (H[7] + h) | 0;
    }
    var out = new Uint8Array(32);
    for (i = 0; i < 8; i++) { out[i * 4] = H[i] >>> 24; out[i * 4 + 1] = H[i] >>> 16; out[i * 4 + 2] = H[i] >>> 8; out[i * 4 + 3] = H[i]; }
    return out;
  }

  var logs = [];
  g.Logger = {log: function (m) { logs.push(String(m)); if (g.console) console.log(m); }, getLog: function () { return logs.join('\n'); }};
  g.Utilities = {
    DigestAlgorithm: {SHA_256: 'SHA_256'},
    computeDigest: function (alg, input) { return Array.prototype.map.call(sha256(new TextEncoder().encode(String(input))), function (x) { return (x << 24) >> 24; }); },
    base64Encode: function (bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i] & 255); return btoa(s); },
    getUuid: function () { return (g.crypto && g.crypto.randomUUID) ? g.crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }); },
    formatDate: function (d, tz, f) {
      var parts = {};
      new Intl.DateTimeFormat('en-US', {timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short'}).formatToParts(d).forEach(function (p) { parts[p.type] = p.value; });
      var mon = new Intl.DateTimeFormat('en-US', {timeZone: tz, month: 'short'}).format(d);
      var u = {Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7}[parts.weekday];
      return f.replace(/yyyy|MMM|MM|dd|EEE|u/g, function (t) { return {yyyy: parts.year, MMM: mon, MM: parts.month, dd: parts.day, EEE: parts.weekday, u: u}[t]; });
    }
  };
  g.CacheService = {getScriptCache: function () { return {
    get: function (k) { var o = jget('c:' + k, null); if (!o) return null; if (o.e < Date.now()) { ls.removeItem(P + 'c:' + k); return null; } return o.v; },
    put: function (k, v, s) { jset('c:' + k, {v: String(v), e: Date.now() + (s || 600) * 1000}); },
    remove: function (k) { ls.removeItem(P + 'c:' + k); }}; }};
  g.PropertiesService = {getScriptProperties: function () { return {
    getProperty: function (k) { return jget('p:' + k, null); }, setProperty: function (k, v) { jset('p:' + k, String(v)); }}; }};
  g.LockService = {getScriptLock: function () { return {waitLock: function () {}, releaseLock: function () {}}; }};

  // ---- Spreadsheet stand-in: sheets are 2-D arrays saved in localStorage ----
  var DB = jget('db', null), save = function () { jset('db', DB); };
  function Range(sh, r, c, nr, nc) { this.sh = sh; this.r = r; this.c = c; this.nr = nr; this.nc = nc; }
  Range.prototype.getValues = function () {
    var out = [];
    for (var i = 0; i < this.nr; i++) { var row = this.sh.rows()[this.r - 1 + i] || [], o = [];
      for (var j = 0; j < this.nc; j++) { var v = row[this.c - 1 + j]; o.push(v === undefined || v === null ? '' : v); } out.push(o); }
    return out;
  };
  Range.prototype.setValues = function (vals) {
    var rows = this.sh.rows(), self = this;
    vals.forEach(function (vr, i) { var ri = self.r - 1 + i; while (rows.length <= ri) rows.push([]); vr.forEach(function (v, j) { rows[ri][self.c - 1 + j] = v; }); });
    save(); return this;
  };
  Range.prototype.setValue = function (v) { return this.setValues([[v]]); };
  ['setFontWeight', 'setBackground', 'setFontColor', 'setNumberFormat'].forEach(function (m) { Range.prototype[m] = function () { return this; }; });
  function Sheet(name) { this.name = name; }
  Sheet.prototype.rows = function () { return DB.sheets[this.name]; };
  Sheet.prototype.getLastRow = function () { return this.rows().length; };
  Sheet.prototype.getRange = function (r, c, nr, nc) { return new Range(this, r, c, nr || 1, nc || 1); };
  Sheet.prototype.getDataRange = function () { var cols = 1; this.rows().forEach(function (r) { cols = Math.max(cols, r.length); }); return new Range(this, 1, 1, Math.max(this.rows().length, 1), cols); };
  Sheet.prototype.setFrozenRows = function () {};
  Sheet.prototype.getLastColumn = function () { var c = 1; this.rows().forEach(function (r) { c = Math.max(c, r.length); }); return c; };
  Sheet.prototype.getMaxRows = function () { return this.rows().length + 1000; };
  Sheet.prototype.deleteRow = function (n) { this.rows().splice(n - 1, 1); save(); };
  function ss() { return {
    getId: function () { return 'local-browser-db'; }, getUrl: function () { return 'this browser (localStorage)'; },
    getSheetByName: function (n) { return DB.sheets[n] ? new Sheet(n) : null; },
    insertSheet: function (n) { DB.sheets[n] = []; save(); return new Sheet(n); },
    getSheets: function () { return Object.keys(DB.sheets).map(function (n) { return new Sheet(n); }); },
    deleteSheet: function (s) { delete DB.sheets[s.name]; save(); }}; }
  g.SpreadsheetApp = {
    create: function () { DB = {sheets: {Sheet1: []}}; save(); return ss(); },
    openById: function () { if (!DB) throw new Error('Spreadsheet not found.'); return ss(); }};

  // ---- email: nothing is sent in local testing; messages are printed in the browser console ----
  g.SMS_OUTBOX = [];
  g.MailApp = {sendEmail: function (m) { g.SMS_OUTBOX.push(m); console.log('[local email] to ' + m.to + ' | ' + m.subject + '\n' + m.body); }, getRemainingDailyQuota: function () { return 100; }};

  // ---- google.script.run: calls the global server functions asynchronously, like Apps Script does ----
  function runner(ok, bad) {
    return new Proxy({}, {get: function (_, name) {
      if (name === 'withSuccessHandler') return function (f) { return runner(f, bad); };
      if (name === 'withFailureHandler') return function (f) { return runner(ok, f); };
      return function () {
        var args = [].slice.call(arguments);
        setTimeout(function () {
          try {
            if (String(name).slice(-1) === '_' || typeof g[name] !== 'function') throw new Error('Unknown server function: ' + String(name));
            var r = g[name].apply(null, args);
            if (ok) ok(JSON.parse(JSON.stringify(r === undefined ? null : r)));
          } catch (e) { if (bad) bad(e); else if (g.console) console.error(e); }
        }, 25);
      };
    }});
  }
  g.google = {script: {run: runner()}};
  g.devReset = function () {
    Object.keys(ls).filter(function (k) { return k.indexOf(P) === 0; }).forEach(function (k) { ls.removeItem(k); });
    g.location.reload();
  };
})(globalThis);
