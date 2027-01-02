/* "Forgot password?" on the login screen, and the recovery email under Settings > My account. Both are for every role. */
(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api;

  // ---------- login screen ----------
  var row = document.createElement('div');
  row.innerHTML = '<button type="button" class="btn btn-link btn-sm mt-2" id="forgot">Forgot password?</button>';
  document.getElementById('loginForm').appendChild(row);
  row.firstChild.onclick = askUsername;

  var cancel = {label: 'Cancel', onClick: function (m) { m.close(); }};
  var form = function (inner) { return '<form class="row g-3" novalidate onsubmit="return false">' + inner + '</form>'; };
  function send(m, fn, args, done) {
    m.busy(true);
    SMS.publicCall.apply(null, [fn].concat(args)).then(function (r) {
      m.busy(false); if (!r.ok) return m.error(r.error); done();
    }).catch(function (e) { m.busy(false); m.error(e.message); });
  }
  function askUsername() {
    SMS.modal({title: 'Forgot password', size: '', body: '<p>A 6-digit code will be sent to the recovery email of your account.</p>' +
      form(SMS.field('Username', 'username', document.getElementById('u').value.trim(), {col: 12, req: 1, attrs: 'autocomplete="username" maxlength="60"'})),
      buttons: [cancel, {label: 'Send code', cls: 'btn-primary', onClick: function (m) {
        var name = SMS.formData(m.el).username; if (!name) return m.error('Enter your username.');
        send(m, 'requestResetCode', [name], function () { askCode(m, name); });
      }}]});
  }
  function askCode(m, name) {
    m.set({title: 'Enter the code', body: '<div class="note">If <b>' + esc(name) + '</b> has a recovery email, a code is on its way. Check the spam folder too. It works for 10 minutes.</div>' +
      '<p class="hint">No email arrived? Ask the Principal or Admin Officer to reset your password.</p>' +
      form(SMS.field('6-digit code', 'code', '', {col: 12, req: 1, attrs: 'inputmode="numeric" autocomplete="one-time-code" maxlength="6"'}) +
        SMS.field('New password (at least 8 characters)', 'pw', '', {type: 'password', col: 12, req: 1, attrs: 'autocomplete="new-password" maxlength="100"'}) +
        SMS.field('Repeat new password', 'pw2', '', {type: 'password', col: 12, req: 1, attrs: 'autocomplete="new-password" maxlength="100"'})),
      buttons: [cancel, {label: 'Set new password', cls: 'btn-primary', onClick: function (m) {
        var d = SMS.formData(m.el);
        if (!/^\d{6}$/.test(d.code)) return m.error('Enter the 6-digit code.');
        if (d.pw.length < 8) return m.error('The new password must be at least 8 characters.');
        if (d.pw !== d.pw2) return m.error('The two passwords do not match.');
        send(m, 'resetWithCode', [name, d.code, d.pw], function () {
          m.set({title: 'Password changed', body: '<p class="mb-0">You can now sign in with your new password.</p>', buttons: [{label: 'Sign in', cls: 'btn-primary', onClick: function (z) {
            z.close(); document.getElementById('u').value = name; var p = document.getElementById('p'); p.value = ''; p.focus();
          }}]});
        });
      }}]});
  }

  // ---------- Settings > My account: add the recovery email card below the existing ones ----------
  var account = SMS.settings.sections.filter(function (x) { return x.id === 'account'; })[0], base = account.render;
  account.render = function (b) {
    base(b);
    var box = document.createElement('section'); box.className = 'panel set-card'; box.innerHTML = SMS.sk.items(2); b.appendChild(box);
    api('auth.recoveryGet').then(function (r) {
      if (!box.isConnected) return;
      box.innerHTML = '<h3><i class="bi bi-envelope-check-fill"></i>Recovery email</h3>' +
        '<p class="muted">If you forget your password, the reset code is sent here.' + (r.email ? '' : ' <b>No email is saved yet.</b>') + '</p>' +
        '<form class="row g-3" id="recForm" novalidate>' + SMS.field('Email', 'email', r.email, {type: 'email', col: 12, attrs: 'maxlength="100" autocomplete="email"'}) +
        SMS.field('Current password', 'current', '', {type: 'password', col: 12, req: 1, attrs: 'autocomplete="current-password"'}) +
        '<div class="col-12"><div class="err" id="recErr" role="alert"></div><button class="btn btn-primary btn-s" id="recGo"><span class="spin" aria-hidden="true"></span><span>Save email</span></button></div></form>';
      var f = box.querySelector('#recForm'), err = box.querySelector('#recErr'), btn = box.querySelector('#recGo');
      f.onsubmit = function (e) {
        e.preventDefault(); err.textContent = ''; var d = SMS.formData(f); btn.classList.add('busy'); btn.disabled = true;
        api('auth.recoverySave', {email: d.email, current: d.current}).then(function (s) {
          f.querySelector('[name=current]').value = ''; SMS.toast(s.email ? 'Recovery email saved' : 'Recovery email removed');
        }).catch(function (er) { err.textContent = er.message; }).then(function () { btn.classList.remove('busy'); btn.disabled = false; });
      };
    }).catch(function (e) { box.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
  };
})();
