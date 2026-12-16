(function () {
  var $ = function (s) { return document.querySelector(s); };
  var S = {token: null, user: null, nav: [], charts: [], route: 'dashboard', notices: []};
  var esc = function (x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); };
  var fmt = function (n) { return Number(n).toLocaleString('en-IN'); };
  function can(mod, act) {
    return (S.perms || []).some(function (p) { var x = p.split(':'); return (x[0] === '*' || x[0] === mod) && (x[1] === '*' || x[1] === act); });
  }
  // Shared with the module files (students.js, teachers.js, ...). Hoisted functions below are safe to reference here.
  var SMS = window.SMS = {views: {}, opts: {}, esc: esc, fmt: fmt, toast: toast, api: api, go: go, can: can, lk: null};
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
  function api(action, payload) {
    return call('api', S.token, action, payload || {}).then(function (r) {
      if (r.ok) return r.data;
      if (r.code === 'AUTH') signOut(true);
      throw new Error(r.error);
    });
  }
  function toast(m) { var t = $('#toast'); t.textContent = m; t.classList.add('show'); setTimeout(function () { t.classList.remove('show'); }, 2800); }

  // ---------- sign in / out ----------
  call('getPublicConfig').then(function (c) {
    $('#lgName').textContent = c.schoolName; $('#lgTag').textContent = c.tagline; $('#brandName').textContent = c.schoolName; S.school = c;
  }).catch(function () {});
  $('#loginForm').addEventListener('submit', function (e) {
    e.preventDefault(); $('#lgErr').textContent = ''; busy(true);
    call('login', $('#u').value, $('#p').value).then(function (r) {
      if (!r.ok) throw new Error(r.error);
      S.token = r.token; S.user = r.user; S.nav = r.nav; S.perms = r.perms; $('#p').value = '';
      // Start loading the app right away; the login screen just fades out on top of it (no waiting).
      var lg = $('#login'); lg.classList.add('leaving'); start();
      setTimeout(function () { lg.classList.add('gone'); lg.classList.remove('leaving'); busy(false); }, 360);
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
    S.token = null; SMS.lk = null; document.dispatchEvent(new Event('sms:signout')); $('#shell').classList.add('d-none'); $('#shell').classList.remove('enter'); var lg = $('#login'); lg.classList.remove('gone', 'leaving'); var c = $('#loginForm'); c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
    if (expired) $('#lgErr').textContent = 'Your session has ended. Please sign in again.';
  }
  $('#signout').onclick = $('#signout2').onclick = function () { signOut(); };

  function start() {
    $('#shell').classList.remove('d-none'); $('#shell').classList.add('enter');
    $('#whoRole').textContent = S.user.roleLabel; $('#whoName').textContent = S.user.name; $('#av').textContent = S.user.name.charAt(0);
    $('#today').textContent = new Date().toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'});
    $('#nav').innerHTML = S.nav.map(function (n) { return '<button class="navitem" data-go="' + n.id + '"><i class="bi bi-' + n.icon + '"></i><span>' + esc(n.label) + '</span></button>'; }).join('')
      + '<button class="navitem" data-go="settings"><i class="bi bi-gear-fill"></i><span>Settings</span></button>';
    var has = function (id) { return S.nav.some(function (n) { return n.id === id; }); };
    $('#bottomnav').innerHTML = [['dashboard', 'house-door-fill', 'Home'], ['reports', 'bar-chart-fill', 'Reports'], ['notifications', 'bell-fill', 'Notifications'], ['settings', 'gear-fill', 'Settings']]
      .filter(function (b) { return b[0] === 'notifications' || b[0] === 'settings' || has(b[0]); })
      .map(function (b) { return '<button data-go="' + b[0] + '"><i class="bi bi-' + b[1] + '"></i>' + b[2] + '</button>'; }).join('');
    go('dashboard');
  }

  // ---------- navigation ----------
  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-go]'); if (g) { go(g.getAttribute('data-go'), {add: g.getAttribute('data-add') === '1'}); document.body.classList.remove('menu'); }
  });
  $('#burger').onclick = function () { document.body.classList.add('menu'); };
  $('#scrim').onclick = function () { document.body.classList.remove('menu'); };
  $('#bell').onclick = function () { go('notifications'); };

  function go(route, opts) {
    S.route = route; SMS.opts = opts || {};
    document.querySelectorAll('[data-go]').forEach(function (b) { if (b.closest('#nav') || b.closest('#bottomnav')) b.classList.toggle('on', b.getAttribute('data-go') === route); });
    $('#view').classList.remove('reveal');
    var v = $('#view'), item = S.nav.filter(function (n) { return n.id === route; })[0];
    if (item && SMS.views[route]) { $('#pgTitle').textContent = item.label; $('#pgSub').textContent = ''; v.innerHTML = ''; return SMS.views[route](); }
    if (route === 'dashboard') return loadDash();
    if (route === 'settings') return settings();
    if (route === 'notifications') return notices();
    $('#pgTitle').textContent = item ? item.label : 'Not available'; $('#pgSub').textContent = '';
    v.innerHTML = item ? '<div class="soon"><i class="bi bi-hammer"></i><h3 class="mt-3">' + esc(item.label) + ' is not built yet</h3><p class="muted mb-0">This module is scheduled for Phase ' + item.phase + '. Nothing on this page is functional yet.</p></div>'
      : '<div class="soon"><h3>You do not have access to this page.</h3></div>';
  }

  // ---------- dashboard ----------
  function loadDash() {
    $('#pgTitle').textContent = 'Dashboard'; $('#pgSub').textContent = 'Welcome back, ' + S.user.roleLabel + '!';
    $('#view').classList.remove('reveal'); $('#view').innerHTML = SMS.sk.dash();
    api('dashboard.get').then(function (d) { S.notices = d.notices; bell(); if (S.route === 'dashboard') renderDash(d); })
      .catch(function (e) { $('#view').innerHTML = '<div class="soon"><h3>Could not load the dashboard</h3><p class="muted">' + esc(e.message) + '</p><button class="btn btn-primary" data-go="dashboard">Try again</button></div>'; });
  }
  function bell() { var n = S.notices.length; $('#bellN').textContent = n; $('#bellN').classList.toggle('d-none', !n); }

  function li(i) {
    var lead = i.badge ? '<div class="date-badge"><small>' + esc(i.badge[0]) + '</small><b>' + esc(i.badge[1]) + '</b></div>'
      : '<span class="ico c-' + (i.color || 'blue') + '"><i class="bi bi-' + (i.icon || 'dot') + '"></i></span>';
    var end = i.pill ? '<span class="pill ' + (i.pillClass || '') + '">' + esc(i.pill) + '</span>' : i.time ? '<small class="muted">' + esc(i.time) + '</small>' : '';
    return '<div class="li">' + lead + '<div class="li-t">' + esc(i.title) + (i.sub ? '<small>' + esc(i.sub) + '</small>' : '') + '</div>' + end + '</div>';
  }
  function block(b, k) {
    var head = '<h3><i class="bi bi-' + b.icon + '"></i>' + esc(b.title) + '</h3>', body = '';
    if (b.type === 'line' || b.type === 'bar') body = '<div class="chartbox"><canvas id="ch' + k + '"></canvas></div>';
    else if (b.type === 'donut') body = '<div class="donut"><canvas id="ch' + k + '"></canvas><div class="donut-c">' + esc(b.center) + '</div></div><div class="legend">'
      + b.legend.map(function (l) { return '<span><i style="background:' + l.color + '"></i>' + esc(l.label) + ' <b>' + esc(l.value) + '</b></span>'; }).join('') + '</div><p class="text-center fw-bold mt-2 mb-0">' + esc(b.foot) + '</p>';
    else if (b.type === 'list') body = b.items.length ? b.items.map(li).join('') : '<p class="empty">' + esc(b.empty) + '</p>';
    else if (b.type === 'actions') body = '<div class="acts">' + b.items.map(function (a) { return '<button class="act t-' + a.color + '" data-go="' + a.route + '"' + (a.add ? ' data-add="1"' : '') + '><i class="bi bi-' + a.icon + '"></i>' + esc(a.label) + '</button>'; }).join('') + '</div>';
    else if (b.type === 'kpis') return '<div class="col-12"><div class="kpis">' + b.items.map(function (x) { return '<div class="kpi k-' + x.color + '"><b>' + esc(x.value) + '</b><span>' + esc(x.label) + '</span></div>'; }).join('') + '</div></div>';
    return '<div class="col-12 col-xl-' + b.span + '"><section class="panel">' + head + body + '</section></div>';
  }
  function renderDash(d) {
    S.charts.forEach(function (c) { c.destroy(); }); S.charts = [];
    $('#view').innerHTML = (d.readOnly ? '<div class="ro"><i class="bi bi-eye-fill"></i> Read-only access. You can monitor everything but cannot change records.</div>' : '')
      + '<div class="row g-3 mb-3">' + d.cards.map(function (c) {
        return '<div class="col-6 col-lg"><div class="stat g-' + c.color + '"><i class="bi bi-' + c.icon + ' big"></i><div><b>' + esc(c.value) + '</b><span>' + esc(c.label) + '</span></div>'
          + (c.chip ? '<em class="chip">' + esc(c.chip) + '</em>' : '') + '</div></div>'; }).join('') + '</div>'
      + '<div class="row g-3">' + d.blocks.map(block).join('') + '</div>';
    SMS.reveal();
    d.blocks.forEach(function (b, k) {
      var el = document.getElementById('ch' + k); if (!el) return;
      Chart.defaults.font.family = "'Plus Jakarta Sans', sans-serif";
      if (b.type === 'line') S.charts.push(new Chart(el, {type: 'line', data: {labels: b.labels, datasets: b.series.map(function (s) {
        return {label: s.name, data: s.data, borderColor: s.color, backgroundColor: s.color, tension: .3, pointRadius: 4}; })},
        options: {maintainAspectRatio: false, plugins: {legend: {position: 'top'}}, scales: {y: {beginAtZero: true, grid: {color: '#eef2fb'}}, x: {grid: {display: false}}}}}));
      if (b.type === 'bar') S.charts.push(new Chart(el, {type: 'bar', data: {labels: b.labels, datasets: [{label: 'Students', data: b.data, backgroundColor: '#1565e8', borderRadius: 6}]},
        options: {maintainAspectRatio: false, plugins: {legend: {display: false}}, scales: {y: {beginAtZero: true, grid: {color: '#eef2fb'}}, x: {grid: {display: false}}}}}));
      if (b.type === 'donut') S.charts.push(new Chart(el, {type: 'doughnut', data: {labels: b.labels, datasets: [{data: b.data, backgroundColor: b.colors, borderWidth: 0}]},
        options: {cutout: '70%', plugins: {legend: {display: false}, tooltip: {callbacks: {label: function (c) { return c.label + ': ৳ ' + fmt(c.parsed); }}}}}}));
    });
  }

  // ---------- notices (read-only list from dashboard data) ----------
  function notices() {
    $('#pgTitle').textContent = 'Notifications'; $('#pgSub').textContent = 'Recent school notices';
    $('#view').innerHTML = '<section class="panel">' + (S.notices.length ? S.notices.map(li).join('') : '<p class="empty">No notices yet.</p>') + '</section>';
  }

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
