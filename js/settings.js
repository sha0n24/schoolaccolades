/* Settings page. Sections register themselves in SMS.settings.sections, so later parts can add theirs without touching this file. */
(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api, cur;
  var $ = function (s) { return document.querySelector(s); };
  SMS.settings = {sections: []};
  var S = SMS.settings.sections;

  SMS.views.settings = function () {
    var list = S.filter(function (x) { return !x.show || x.show(); });
    if (!list.some(function (x) { return x.id === cur; })) cur = list[0].id;
    SMS.view().innerHTML = '<div class="set-wrap"><nav class="set-menu no-print" role="tablist" aria-label="Settings sections">' + list.map(function (x) {
      return '<button role="tab" data-s="' + x.id + '"' + (x.id === cur ? ' class="on"' : '') + '><i class="bi bi-' + x.icon + '"></i>' + esc(x.label) + '</button>'; }).join('') + '</nav><div id="setBody"></div></div>';
    SMS.view().querySelector('.set-menu').onclick = function (e) {
      var b = e.target.closest('[data-s]'); if (!b) return; cur = b.getAttribute('data-s');
      this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); render();
    };
    render();
  };
  function render() {
    var b = $('#setBody'); b.classList.remove('reveal');
    S.filter(function (x) { return x.id === cur; })[0].render(b); SMS.reveal(b);
  }
  var rel = function (t) { if (!t) return 'not yet'; var s = Math.round((Date.now() - t) / 1000); return s < 10 ? 'just now' : s < 60 ? s + ' seconds ago' : Math.round(s / 60) + ' minutes ago'; };

  // ---------- My account: password + session ----------
  S.push({id: 'account', label: 'My account', icon: 'person-circle', render: function (b) {
    var u = SMS.user, mgr = SMS.can('settings', 'edit');
    b.innerHTML =
      '<section class="panel set-card"><div class="stu-head">' + SMS.avatar(u.name, true) + '<div><h4>' + esc(u.name) + '</h4><div class="muted">' + esc(u.roleLabel) + '</div></div></div></section>' +
      '<section class="panel set-card"><h3><i class="bi bi-shield-lock-fill"></i>Change password</h3><form id="pwForm" novalidate>' +
        field('cp', 'Current password', 'current-password') + field('np', 'New password (at least 8 characters)', 'new-password') + field('np2', 'Repeat new password', 'new-password') +
        '<div id="pwErr" class="err" role="alert"></div><button class="btn btn-primary btn-s" id="pwGo"><span class="spin" aria-hidden="true"></span><span>Save new password</span></button>' +
        '<p class="hint mt-2 mb-0">Changing your password signs you out everywhere else.</p></form></section>' +
      '<section class="panel set-card"><h3><i class="bi bi-clock-history"></i>Your session</h3>' +
        '<p><span class="status-chip"><i></i>Signed in</span> <span class="muted" id="seen">Last checked ' + esc(rel(SMS.session.last())) + '</span></p>' +
        '<p class="muted">You stay signed in while this browser tab is open, including after a refresh or when the window is minimised. Closing the tab ends your session. A session also ends after 6 hours without any activity.</p>' +
        '<div class="d-flex gap-2 flex-wrap"><button class="btn btn-outline-primary btn-s" id="chk"><span class="spin" aria-hidden="true"></span><span>Check now</span></button>' +
        '<button class="btn btn-outline-primary btn-s" id="others"><span class="spin" aria-hidden="true"></span><span>Sign out other sessions</span></button>' +
        '<button class="btn btn-outline-danger" id="out"><i class="bi bi-box-arrow-left"></i> Sign out</button></div></section>' +
      (mgr ? '<div class="note set-card"><i class="bi bi-info-circle"></i> More settings are being added step by step: dashboard tabs, password reset for staff, preset messages, school name and logo, and appearance (dark mode).</div>' : '');
    b.querySelectorAll('.pw-eye').forEach(function (e) { e.onclick = function () { var i = document.getElementById(e.getAttribute('data-for')); var show = i.type === 'password'; i.type = show ? 'text' : 'password'; e.firstChild.className = 'bi bi-eye' + (show ? '-slash' : ''); }; });
    $('#pwForm').onsubmit = function (e) {
      e.preventDefault(); var err = $('#pwErr'), btn = $('#pwGo'); err.textContent = '';
      if ($('#np').value !== $('#np2').value) { err.textContent = 'The two new passwords do not match.'; return; }
      btn.classList.add('busy'); btn.disabled = true;
      api('auth.changePassword', {current: $('#cp').value, next: $('#np').value}).then(function () { SMS.toast('Password changed. Other sessions were signed out.'); $('#pwForm').reset(); })
        .catch(function (er) { err.textContent = er.message; }).then(function () { btn.classList.remove('busy'); btn.disabled = false; });
    };
    var busy = function (btn, on) { btn.classList.toggle('busy', on); btn.disabled = on; };
    $('#chk').onclick = function () { var x = this; busy(x, true); SMS.session.check().then(function (ok) { if (ok && $('#seen')) $('#seen').textContent = 'Last checked just now'; }).then(function () { busy(x, false); }); };
    $('#others').onclick = function () {
      if (!confirm('Sign out every other session of your account (other tabs and devices)? This tab stays signed in.')) return;
      var x = this; busy(x, true); api('auth.signOutOthers').then(function () { SMS.toast('Other sessions signed out'); }).catch(function (e) { SMS.toast(e.message); }).then(function () { busy(x, false); });
    };
    $('#out').onclick = function () { SMS.session.signOut(); };
    function field(id, label, ac) {
      return '<div class="mb-3"><label class="form-label" for="' + id + '">' + label + '</label><div class="pw-wrap"><input id="' + id + '" type="password" class="form-control" autocomplete="' + ac + '" required><button type="button" class="pw-eye" data-for="' + id + '" aria-label="Show or hide password"><i class="bi bi-eye"></i></button></div></div>';
    }
  }});
})();
