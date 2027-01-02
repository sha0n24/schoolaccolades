/* Settings > My profile (every user) and Settings > Manage users (Principal only). */
(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api;
  var $ = function (s) { return document.querySelector(s); };

  function showAvatar(photo) {
    var a = $('#av'); if (!a) return;
    a.innerHTML = photo ? '<img src="' + esc(photo) + '" alt="">' : esc(SMS.user.name.charAt(0));
  }
  var signedIn = false;
  document.addEventListener('sms:start', function () { signedIn = true; api('profile.photo').then(function (r) { if (signedIn) showAvatar(r.photo); }).catch(function () {}); });
  document.addEventListener('sms:signout', function () { signedIn = false; });

  // Cuts the middle square of any picture and shrinks it.
  function shrink(file) {
    return new Promise(function (ok, bad) {
      if (!/^image\/(png|jpeg)$/.test(file.type)) return bad(new Error('Choose a PNG or JPG picture.'));
      var url = URL.createObjectURL(file), img = new Image();
      img.onerror = function () { URL.revokeObjectURL(url); bad(new Error('This picture could not be read.')); };
      img.onload = function () {
        URL.revokeObjectURL(url);
        var side = Math.min(img.width, img.height), out = '';
        for (var size = 240; size >= 80; size -= 40) {
          var c = document.createElement('canvas'); c.width = c.height = size;
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, size, size);
          x.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
          out = c.toDataURL('image/jpeg', .85); if (out.length <= 45000) return ok(out);
        }
        bad(new Error('This picture is too large. Choose another one.'));
      };
      img.src = url;
    });
  }
  var failed = function (b) { return function (e) { b.innerHTML = '<section class="panel set-card"><p class="empty">' + esc(e.message) + '</p></section>'; }; };
  var saveBtn = '<button class="btn btn-primary btn-s" id="pfGo"><span class="spin" aria-hidden="true"></span><span>Save profile</span></button>';

  // ---------- My profile ----------
  var profile = {id: 'profile', label: 'My profile', icon: 'person-vcard-fill', render: function (b) {
    b.innerHTML = '<section class="panel set-card">' + SMS.sk.items(6) + '</section>';
    var box = b.firstChild;
    api('profile.get').then(function (r) {
      if (!box.isConnected) return;
      var photo = null, req = r.isTeacher ? 1 : 0;   // null = unchanged, '' = remove, text = new picture
      box.innerHTML = '<h3><i class="bi bi-person-vcard-fill"></i>My profile</h3><form class="row g-3" id="pfForm" novalidate>' +
        '<div class="col-12 d-flex align-items-center gap-3 flex-wrap"><div class="pf-photo" id="pfPrev"></div><div style="flex:1 1 200px;min-width:0"><label class="form-label" for="pfFile">Profile picture</label>' +
        '<input type="file" class="form-control" id="pfFile" accept="image/png,image/jpeg"><button type="button" class="btn btn-link btn-sm text-danger px-0" id="pfDel">Remove picture</button></div></div>' +
        SMS.field('Full name', 'fullName', r.fullName, {col: 12, req: 1, attrs: 'maxlength="100"'}) +
        SMS.field('Username', 'username', r.username, {col: 12, req: 1, attrs: 'maxlength="30" autocomplete="username" autocapitalize="none"', hint: 'You sign in with this.'}) +
        '<div class="col-12 d-none" id="pfCur">' + '<div class="row">' + SMS.field('Current password', 'current', '', {type: 'password', col: 12, req: 1, attrs: 'autocomplete="current-password"', hint: 'Needed to change your username.'}) + '</div></div>' +
        SMS.field('Gender', 'gender', '', {type: 'select', col: 4, req: req, options: SMS.options([['Male', 'Male'], ['Female', 'Female'], ['Other', 'Other']], r.gender, 'Select')}) +
        SMS.field('Date of birth', 'dob', r.dob, {type: 'date', col: 4, req: req, attrs: 'min="1900-01-01" max="' + SMS.ymd(new Date()) + '"'}) +
        SMS.field('Joining date', 'joiningDate', r.joiningDate, {type: 'date', col: 4, req: req, attrs: 'min="1900-01-01" max="' + SMS.ymd(new Date()) + '"'}) +
        SMS.field('Phone number', 'phone', r.phone, {col: 6, req: req, attrs: 'inputmode="tel" maxlength="20"'}) +
        SMS.field('WhatsApp number', 'whatsapp', r.whatsapp, {col: 6, req: req, attrs: 'inputmode="tel" maxlength="20"'}) +
        SMS.field('Email address', 'email', r.email, {type: 'email', col: 12, attrs: 'maxlength="120" autocomplete="email"', hint: 'Password reset codes go to the recovery email under My account, not to this one.'}) +
        SMS.field('Present address', 'address', r.address, {type: 'textarea', col: 12, rows: 2}) +
        SMS.field('Educational qualifications', 'education', r.education, {type: 'textarea', col: 12, rows: 2, req: req}) +
        '<div class="col-12"><div class="err" id="pfErr" role="alert"></div>' + saveBtn + '</div></form>';
      var f = box.querySelector('#pfForm'), q = function (s) { return box.querySelector(s); };
      var preview = function (src) { q('#pfPrev').innerHTML = src ? '<img src="' + esc(src) + '" alt="Your picture">' : '<i class="bi bi-person-fill"></i>'; q('#pfDel').classList.toggle('d-none', !src); };
      preview(r.photo); SMS.reveal(b);
      q('#pfFile').onchange = function () {
        var file = this.files[0]; q('#pfErr').textContent = ''; if (!file) return;
        shrink(file).then(function (d) { photo = d; preview(d); }).catch(function (e) { q('#pfErr').textContent = e.message; q('#pfFile').value = ''; });
      };
      q('#pfDel').onclick = function () { photo = ''; q('#pfFile').value = ''; preview(''); };
      f.querySelector('[name=username]').oninput = function () { q('#pfCur').classList.toggle('d-none', this.value.trim().toLowerCase() === String(r.username).toLowerCase()); };
      f.onsubmit = function (e) {
        e.preventDefault(); var btn = q('#pfGo'), d = SMS.formData(f), p = {};
        ['fullName', 'username', 'current', 'gender', 'dob', 'joiningDate', 'phone', 'whatsapp', 'email', 'address', 'education'].forEach(function (k) { p[k] = d[k]; });
        if (photo !== null) p.photo = photo;
        q('#pfErr').textContent = ''; btn.classList.add('busy'); btn.disabled = true;
        api('profile.save', p).then(function (s) {
          var oldKey = 'sms_theme:' + SMS.user.role + ':' + SMS.user.name;
          SMS.user.name = s.fullName;
          try { var t = localStorage.getItem(oldKey); if (t) localStorage.setItem('sms_theme:' + SMS.user.role + ':' + s.fullName, t); } catch (x) {}
          r = s; photo = null;
          ['fullName', 'username', 'gender', 'dob', 'joiningDate', 'phone', 'whatsapp', 'email', 'address', 'education'].forEach(function (k) { f.querySelector('[name=' + k + ']').value = s[k]; });
          f.querySelector('[name=current]').value = ''; q('#pfCur').classList.add('d-none'); q('#pfFile').value = '';
          preview(s.photo); showAvatar(s.photo); SMS.photos.reload(); $('#whoName').textContent = s.fullName; $('#pgSub').textContent = s.fullName + ' · ' + SMS.user.roleLabel;
          SMS.lk = null; SMS.toast('Profile saved');
        }).catch(function (er) { q('#pfErr').textContent = er.message; }).then(function () { btn.classList.remove('busy'); btn.disabled = false; });
      };
    }).catch(failed(b));
  }};
  SMS.settings.sections.splice(1, 0, profile);   // right after "My account"

  // ---------- Manage users (Principal) ----------
  SMS.settings.sections.splice(2, 0, {id: 'users', label: 'Manage users', icon: 'people-fill', show: function () { return SMS.user.role === 'principal'; }, render: function (b) {
    b.innerHTML = '<section class="panel set-card">' + SMS.sk.items(5) + '</section>';
    var box = b.firstChild, roles = [];
    api('manage.list').then(function (r) { if (!box.isConnected) return; roles = r.roles; draw(r.rows); SMS.reveal(b); }).catch(failed(b));

    function draw(rows) {
      b.innerHTML = '<section class="panel set-card"><h3><i class="bi bi-people-fill"></i>Manage users</h3><p class="muted">Chairman, Admin Officer and Coordinator accounts. Teacher logins are created on the Teachers page.</p>' +
        '<button class="btn btn-primary mb-2" id="uNew"><i class="bi bi-plus-lg"></i> New user</button>' +
        roles.map(function (role) {
          var mine = rows.filter(function (u) { return u.role === role[0]; });
          return '<div class="sec-t">' + esc(role[1]) + ' (' + mine.length + ')</div>' + (mine.length ? mine.map(function (u) {
            return '<div class="li">' + SMS.avatar(u.name, false, u.userId) + '<div class="li-t">' + esc(u.name) + '<small>' + esc(u.username) + '</small>' + (u.active ? '' : '<small><span class="pill red">Deactivated</span></small>') + '</div>' +
              '<button class="rb" data-edit="' + esc(u.userId) + '" title="Edit" aria-label="Edit ' + esc(u.name) + '"><i class="bi bi-pencil"></i></button></div>';
          }).join('') : '<p class="empty">No account yet.</p>');
        }).join('') + '</section>';
      b.querySelector('#uNew').onclick = create;
      b.querySelectorAll('[data-edit]').forEach(function (x) { x.onclick = function () { edit(rows.filter(function (u) { return u.userId === x.getAttribute('data-edit'); })[0]); }; });
    }
    var options = function (cur) { return '<div class="col-12"><label class="form-label" for="mRole">Role *</label><select class="form-select" id="mRole" name="role">' +
      roles.map(function (r) { return '<option value="' + r[0] + '"' + (r[0] === cur ? ' selected' : '') + '>' + esc(r[1]) + '</option>'; }).join('') + '</select></div>'; };
    var form = function (inner) { return '<form class="row g-3" novalidate onsubmit="return false">' + inner + '</form>'; };
    var cancel = {label: 'Cancel', onClick: function (m) { m.close(); }};
    function create() {
      SMS.modal({title: 'New user', size: '', body: form(SMS.field('Full name', 'fullName', '', {col: 12, req: 1, attrs: 'maxlength="100"'}) +
        SMS.field('Username', 'username', '', {col: 12, req: 1, attrs: 'maxlength="30" autocapitalize="none" autocomplete="off"', hint: 'Used to sign in. Example: office.karim'}) + options('admin')),
        buttons: [cancel, {label: 'Create user', cls: 'btn-primary', onClick: function (m) {
          m.busy(true); var d = SMS.formData(m.el);
          api('manage.create', {fullName: d.fullName, username: d.username, role: d.role}).then(function (r) {
            m.set({title: 'User created', body: '<p>Give these sign-in details to the person. The password is shown only once.</p><div class="note">Username: <b>' + esc(r.username) + '</b><br>Password: <b class="user-select-all">' + esc(r.password) + '</b></div><p class="muted mb-0">Ask them to change the password and save a recovery email under Settings &gt; My account.</p>',
              buttons: [{label: 'Done', cls: 'btn-primary', onClick: function (z) { z.close(); }}]});
            m.busy(false); draw(r.rows);
          }).catch(function (e) { m.busy(false); m.error(e.message); });
        }}]});
    }
    function edit(u) {
      SMS.modal({title: 'Edit user · ' + u.username, size: '', body: form(SMS.field('Full name', 'fullName', u.name, {col: 12, req: 1, attrs: 'maxlength="100"'}) + options(u.role) +
        '<div class="col-12"><div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="mActive"' + (u.active ? ' checked' : '') + '><label class="form-check-label" for="mActive">Account is active</label></div>' +
        '<div class="hint">A deactivated user cannot sign in. Changes sign the user out.</div></div>'),
        buttons: [cancel, {label: 'Save', cls: 'btn-primary', onClick: function (m) {
          var d = SMS.formData(m.el);
          SMS.submit(m, api('manage.update', {userId: u.userId, fullName: d.fullName, role: d.role, active: m.el.querySelector('#mActive').checked}), 'User saved', function (r) { draw(r.rows); });
        }}]});
    }
  }});
})();
