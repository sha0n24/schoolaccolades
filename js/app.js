(function () {
  var $ = function (s) { return document.querySelector(s); };
  // The session token lives in sessionStorage: it survives a refresh or minimising the window, is private to this browser tab,
  // and disappears when the tab is closed. Signing out removes it at once.
  var KEY = 'sms_session', RKEY = 'sms_route', PING_MS = 4 * 60 * 1000;
  var keep = {
    get: function (k) { try { return window.sessionStorage.getItem(k || KEY); } catch (e) { return null; } },
    set: function (v, k) { try { window.sessionStorage.setItem(k || KEY, v); } catch (e) {} },
    del: function (k) { try { window.sessionStorage.removeItem(k || KEY); } catch (e) {} }
  };
  var pingTimer = null;
  var S = {token: null, user: null, nav: [], charts: [], route: 'dashboard', notices: []};
  var esc = function (x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); };
  var fmt = function (n) { return Number(n).toLocaleString('en-IN'); };
  var TAB_OF = {fees: 'fees', salaries: 'finance', expenses: 'finance', notices: 'notices', comms: 'comms', reports: 'reports', logs: 'logs'};
  function can(mod, act) {
    if ((S.off || []).indexOf(TAB_OF[mod]) >= 0) return false;   // tab switched off in Settings
    return (S.perms || []).some(function (p) { var x = p.split(':'); return (x[0] === '*' || x[0] === mod) && (x[1] === '*' || x[1] === act); });
  }
  // Shared with the module files (students.js, teachers.js, ...). Hoisted functions below are safe to reference here.
  var SMS = window.SMS = {views: {}, opts: {}, esc: esc, fmt: fmt, toast: toast, api: api, go: go, can: can, lk: null};
  SMS.route = function () { return S.route; };
  SMS.setBell = function (list) { S.notices = list || []; bell(); };
  SMS.session = {apply: applyAccess, check: check, last: function () { return S.lastPing; }, signOut: function () { signOut(); }};
  Object.defineProperty(SMS, 'school', {get: function () { return S.school || {schoolName: 'the school'}; }});
  Object.defineProperty(SMS, 'user', {get: function () { return S.user; }});

  // Sends a request to the backend. With SMS_CONFIG.BACKEND_URL set, it goes to the Google Apps Script web app;
  // otherwise it uses the local test layer (client/dev).
  function call(fn) {
    var a = [].slice.call(arguments, 1), url = (window.SMS_CONFIG || {}).BACKEND_URL;
    if (url) {
      // text/plain keeps this a "simple" request, so the browser sends no CORS preflight (Apps Script cannot answer one).
      return fetch(url, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify({fn: fn, args: a})})
        .catch(function () { throw new Error('Cannot reach the server. Check your internet connection and the backend URL in js/config.js.'); })
        .then(function (r) { return r.json(); })
        .then(function (r) { if (r.__error) throw new Error(r.__error); return r.result; });
    }
    return new Promise(function (ok, bad) { var r = google.script.run.withSuccessHandler(ok).withFailureHandler(bad); r[fn].apply(r, a); });
  }
  SMS.publicCall = call;   // for the login screen (forgot.js)
  function api(action, payload) {
    return call('api', S.token, action, payload || {}).then(function (r) {
      if (r.ok) return r.data;
      if (r.code === 'AUTH') signOut(true);
      if (r.code === 'FORBIDDEN') check();   // a tab may have been switched off: refresh the menu
      throw new Error(r.error);
    });
  }
  function toast(m) { var t = $('#toast'); t.textContent = m; t.classList.add('show'); setTimeout(function () { t.classList.remove('show'); }, 2800); }

  // ---------- sign in / out ----------
  // School name, tagline and logo, used on the login screen, the menu and in PDFs.
  SMS.setSchool = function (c) {
    S.school = c; $('#lgName').textContent = c.schoolName; $('#lgTag').textContent = c.tagline; $('#brandName').textContent = c.schoolName;
    document.querySelectorAll('.login-card>.logo, .brand>.logo').forEach(function (el) {
      el.innerHTML = c.logo ? '<img src="' + esc(c.logo) + '" alt="">' : '<i class="bi bi-book-half"></i>';
    });
  };
  call('getPublicConfig').then(SMS.setSchool).catch(function () {});
  var saved = keep.get(); if (saved) resume(saved);
  $('#loginForm').addEventListener('submit', function (e) {
    e.preventDefault(); $('#lgErr').textContent = ''; busy(true);
    call('login', $('#u').value, $('#p').value).then(function (r) {
      if (!r.ok) throw new Error(r.error);
      S.token = r.token; keep.set(r.token); S.user = r.user; S.nav = r.nav; S.perms = r.perms; S.off = r.off || []; SMS.dashPlan = r.dash; $('#p').value = '';
      // Start loading the app right away; the login screen just fades out on top of it (no waiting).
      var lg = $('#login'); lg.classList.add('leaving'); start();
      setTimeout(function () { if (S.token) { lg.classList.add('gone'); lg.classList.remove('leaving'); } busy(false); }, 360);   // not if the person already signed out
    }).catch(function (er) {
      $('#lgErr').textContent = er.message || 'Could not sign in. Check your connection and try again.'; busy(false);
      var c = $('#loginForm'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
    });
  });
  $('#loginForm').addEventListener('animationend', function (e) { if (e.animationName === 'shake') this.classList.remove('shake'); });
  function busy(on) {
    var b = $('#lgBtn'); b.disabled = on; b.classList.toggle('loading', on); b.setAttribute('aria-busy', on ? 'true' : 'false'); b.querySelector('.lbl').textContent = on ? 'Signing in…' : 'Sign in';
  }
  function signOut(expired) {
    if (S.token) call('logout', S.token).catch(function () {});
    keep.del(); keep.del(RKEY); stopKeepAlive(); S.token = null; SMS.lk = null; document.dispatchEvent(new Event('sms:signout')); $('#shell').classList.add('d-none'); $('#shell').classList.remove('enter'); var lg = $('#login'); lg.classList.remove('gone', 'leaving'); var c = $('#loginForm'); c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
    $('#login').classList.remove('resuming');
    if (expired) $('#lgErr').textContent = 'Your session has ended. Please sign in again.';
  }

  // ---------- keeping the session alive while the tab is open ----------
  function check() {
    if (!S.token) return Promise.resolve(false);
    return call('resumeSession', S.token).then(function (r) {
      if (!r.ok && r.code === 'AUTH') { signOut(true); return false; }
      if (r.ok) { S.lastPing = Date.now(); applyAccess(r); }
      return !!r.ok;
    }).catch(function () { return false; });   // a network hiccup must never sign anyone out
  }
  function startKeepAlive() { stopKeepAlive(); pingTimer = setInterval(check, PING_MS); }
  function stopKeepAlive() { if (pingTimer) { clearInterval(pingTimer); pingTimer = null; } }
  // Coming back to the tab (after minimising or switching away) re-checks the session straight away.
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.token) check(); });

  // ---------- picking the session back up after a refresh ----------
  function resume(t) {
    var lg = $('#login'); lg.classList.add('resuming');
    call('resumeSession', t).then(function (r) {
      if (!r.ok) { keep.del(); keep.del(RKEY); lg.classList.remove('resuming'); if (r.code === 'AUTH') $('#lgErr').textContent = 'Your session has ended. Please sign in again.'; return; }
      S.token = t; S.user = r.user; S.nav = r.nav; S.perms = r.perms; S.off = r.off || []; SMS.dashPlan = r.dash; S.lastPing = Date.now();
      lg.classList.remove('resuming'); lg.classList.add('leaving'); start();
      setTimeout(function () { if (S.token) { lg.classList.add('gone'); lg.classList.remove('leaving'); } }, 360);
    }).catch(function () {
      // Server not reachable: keep the token so a later refresh can try again.
      lg.classList.remove('resuming'); $('#lgErr').textContent = 'Could not reach the server. Check your connection, then refresh the page.';
    });
  }
  if (keep.get()) $('#login').classList.add('resuming');
  $('#signout').onclick = $('#signout2').onclick = function () { signOut(); };

  function start() {
    $('#shell').classList.remove('d-none'); $('#shell').classList.add('enter');
    $('#whoRole').textContent = S.user.roleLabel; $('#whoName').textContent = S.user.name; $('#av').textContent = S.user.name.charAt(0);
    $('#today').textContent = new Date().toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'});
    document.dispatchEvent(new Event('sms:start'));
    renderNav();
    startKeepAlive();
    var back = keep.get(RKEY), ok = back && (back === 'dashboard' || back === 'settings' || S.nav.some(function (n) { return n.id === back; }));
    go(ok ? back : 'dashboard');
  }
  function renderNav() {
    $('#nav').innerHTML = S.nav.map(function (n) { return '<button class="navitem" data-go="' + n.id + '"><i class="bi bi-' + n.icon + '"></i><span>' + esc(n.label) + '</span></button>'; }).join('')
      + '<button class="navitem" data-go="settings"><i class="bi bi-gear-fill"></i><span>Settings</span></button>';
    var has = function (id) { return S.nav.some(function (n) { return n.id === id; }); };
    $('#bottomnav').innerHTML = [['dashboard', 'house-door-fill', 'Home'], ['reports', 'bar-chart-fill', 'Reports'], ['notices', 'bell-fill', 'Notices'], ['settings', 'gear-fill', 'Settings']]
      .filter(function (b) { return b[0] === 'settings' || has(b[0]); })
      .map(function (b) { return '<button data-go="' + b[0] + '"><i class="bi bi-' + b[1] + '"></i>' + b[2] + '</button>'; }).join('');
    $('#bell').classList.toggle('d-none', !has('notices'));
    if (!has('notices')) SMS.setBell([]);
    markNav();
  }
  function markNav() {
    document.querySelectorAll('#nav [data-go], #bottomnav [data-go]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-go') === S.route); });
  }
  // Applies switched tabs without signing in again. Only the dashboard is redrawn, so unsaved work elsewhere is kept.
  function applyAccess(r) {
    if (!r.nav || String(r.off || []) === String(S.off || [])) return;
    S.off = r.off || []; S.nav = r.nav; SMS.dashPlan = r.dash;
    document.dispatchEvent(new Event('sms:access'));
    renderNav();
    var allowed = S.route === 'dashboard' || S.route === 'settings' || S.nav.some(function (n) { return n.id === S.route; });
    if (!allowed || S.route === 'dashboard') go('dashboard');
  }

  // ---------- navigation ----------
  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-go]'); if (g) { go(g.getAttribute('data-go'), {add: g.getAttribute('data-add') === '1', tab: g.getAttribute('data-tab') || ''}); document.body.classList.remove('menu'); }
  });
  document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('a.more[data-go]')) { e.preventDefault(); e.target.click(); } });
  $('#burger').onclick = function () { document.body.classList.add('menu'); };
  $('#scrim').onclick = function () { document.body.classList.remove('menu'); };
  $('#bell').onclick = function () { go('notices'); };

  function go(route, opts) {
    S.route = route; SMS.opts = opts || {}; keep.set(route, RKEY);
    document.querySelectorAll('[data-go]').forEach(function (b) { if (b.closest('#nav') || b.closest('#bottomnav')) b.classList.toggle('on', b.getAttribute('data-go') === route); });
    $('#view').classList.remove('reveal');
    var v = $('#view'), item = S.nav.filter(function (n) { return n.id === route; })[0];
    if (item && SMS.views[route]) { $('#pgTitle').textContent = item.label; $('#pgSub').textContent = ''; v.innerHTML = ''; return SMS.views[route](); }
    if (route === 'dashboard') { $('#pgTitle').textContent = 'Dashboard'; $('#pgSub').textContent = 'Welcome back, ' + S.user.roleLabel + '!'; return SMS.dashboard.load(); }
    if (route === 'settings') { if (SMS.views.settings) { $('#pgTitle').textContent = 'Settings'; $('#pgSub').textContent = S.user.name + ' · ' + S.user.roleLabel; v.innerHTML = ''; return SMS.views.settings(); } return settings(); }
    $('#pgTitle').textContent = item ? item.label : 'Not available'; $('#pgSub').textContent = '';
    v.innerHTML = item ? '<div class="soon"><i class="bi bi-hammer"></i><h3 class="mt-3">' + esc(item.label) + ' is not built yet</h3><p class="muted mb-0">This module is scheduled for Phase ' + item.phase + '. Nothing on this page is functional yet.</p></div>'
      : '<div class="soon"><h3>You do not have access to this page.</h3></div>';
  }

  // ---------- dashboard ----------
  function bell() { var cut = new Date(Date.now() - 7 * 864e5), cs = cut.getFullYear() + '-' + ('0' + (cut.getMonth() + 1)).slice(-2) + '-' + ('0' + cut.getDate()).slice(-2); var n = S.notices.filter(function (x) { return x.time >= cs; }).length; $('#bellN').textContent = n; $('#bellN').classList.toggle('d-none', !n); }


  // ---------- notices (read-only list from dashboard data) ----------

  // ---------- settings: change password ----------
  function settings() {
    $('#pgTitle').textContent = 'Settings'; $('#pgSub').textContent = S.user.name + ' · ' + S.user.roleLabel;
    $('#view').innerHTML = '<section class="panel" style="max-width:460px"><h3><i class="bi bi-shield-lock-fill"></i>Change password</h3><form id="pwForm">'
      + '<label class="form-label" for="cp">Current password</label><input id="cp" type="password" class="form-control mb-3" autocomplete="current-password" required>'
      + '<label class="form-label" for="np">New password (at least 8 characters)</label><input id="np" type="password" class="form-control mb-3" minlength="8" autocomplete="new-password" required>'
      + '<div id="pwErr" class="err" role="alert"></div><button class="btn btn-primary">Save new password</button></form></section>';
    $('#pwForm').onsubmit = function (e) {
      e.preventDefault(); $('#pwErr').textContent = '';
      api('auth.changePassword', {current: $('#cp').value, next: $('#np').value}).then(function () { toast('Password changed'); $('#pwForm').reset(); })
        .catch(function (er) { $('#pwErr').textContent = er.message; });
    };
  }
})();
