/* Settings > Reset Password (Principal and Admin Officer). The server checks every rule again. */
(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api;
  var allowed = function () { return SMS.can('settings', 'edit'); };
  var when = function (t) { return t ? new Date(t).toLocaleString('en-GB', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'}) : 'never'; };

  SMS.settings.sections.push({id: 'passwords', label: 'Reset password', icon: 'key-fill', show: allowed, render: function (b) {
    b.innerHTML = '<section class="panel set-card">' + SMS.sk.items(6) + '</section>';
    var box = b.firstChild;
    api('users.list').then(function (r) {
      if (!box.isConnected) return;
      box.innerHTML = '<h3><i class="bi bi-key-fill"></i>Reset password</h3><p class="muted">Choose an account. The person is signed out everywhere and must use the new password.</p>' +
        '<input type="search" class="form-control mb-2" id="uq" placeholder="Search by name, username or role" aria-label="Search accounts"><div id="uList"></div>';
      var list = box.querySelector('#uList');
      var draw = function (q) {
        var rows = r.rows.filter(function (u) { return !q || (u.name + ' ' + u.username + ' ' + u.roleLabel + ' ' + u.teacherId).toLowerCase().indexOf(q) >= 0; });
        list.innerHTML = rows.length ? rows.map(function (u) {
          return '<div class="li">' + SMS.avatar(u.name, false, u.userId) + '<div class="li-t">' + esc(u.name) + (u.self ? ' (you)' : '') +
            '<small>' + esc(u.roleLabel) + ' · ' + esc(u.username) + (u.teacherId ? ' · ' + esc(u.teacherId) : '') + '</small><small>Last sign in: ' + esc(when(u.lastLogin)) + '</small>' +
            (u.active ? '' : '<small><span class="pill red">Deactivated</span></small>') + (!u.canReset && !u.self ? '<small>' + esc(u.why) + '</small>' : '') + '</div>' +
            (u.canReset ? '<button class="btn btn-sm btn-outline-primary" data-reset="' + esc(u.userId) + '">Reset</button>' : '') + '</div>';
        }).join('') : '<p class="empty">No matching account.</p>';
      };
      draw(''); SMS.reveal(b);
      box.querySelector('#uq').oninput = function () { draw(this.value.trim().toLowerCase()); };
      list.onclick = function (e) {
        var x = e.target.closest('[data-reset]'); if (!x) return;
        confirmReset(r.rows.filter(function (u) { return u.userId === x.getAttribute('data-reset'); })[0]);
      };
    }).catch(function (e) { b.innerHTML = '<section class="panel set-card"><p class="empty">' + esc(e.message) + '</p></section>'; });
  }});

  function confirmReset(u) {
    SMS.modal({title: 'Reset password?', size: '', body: '<p>Reset the password of <b>' + esc(u.name) + '</b> (' + esc(u.roleLabel) + ', ' + esc(u.username) + ')?</p>' +
      '<form class="row g-3" novalidate onsubmit="return false">' + SMS.field('New password (optional)', 'password', '', {col: 12, attrs: 'autocomplete="new-password" maxlength="100"', hint: 'Leave empty to create a temporary password. If you type one, use at least 8 characters.'}) + '</form>',
      buttons: [{label: 'Cancel', onClick: function (m) { m.close(); }}, {label: 'Yes, reset password', cls: 'btn-danger', onClick: function (m) {
        m.busy(true);
        api('users.resetPassword', {userId: u.userId, password: SMS.formData(m.el).password}).then(function (res) {
          m.set({title: 'Password reset', body: res.password ?
            '<p>Give this temporary password to <b>' + esc(res.name) + '</b>. It is shown only once.</p><div class="note">Username: <b>' + esc(res.username) + '</b><br>Password: <b class="user-select-all">' + esc(res.password) + '</b></div><p class="muted mb-0">Ask them to change it under Settings &gt; My account.</p>' :
            '<p class="mb-0">The new password for <b>' + esc(res.name) + '</b> (' + esc(res.username) + ') is saved.</p>',
            buttons: [{label: 'Done', cls: 'btn-primary', onClick: function (z) { z.close(); }}]});
          m.busy(false);
        }).catch(function (e) { m.busy(false); m.error(e.message); });
      }}]});
  }
})();
