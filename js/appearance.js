/* Settings > School profile (Principal and Admin Officer) and Settings > Appearance (everyone: light or dark). */
(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api, root = document.documentElement;

  // ---------- dark mode: each user's own choice, saved on this device ----------
  var store = {
    get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  };
  var key = function () { return 'sms_theme:' + SMS.user.role + ':' + SMS.user.name; };
  function paint(dark) {
    if (dark) root.setAttribute('data-bs-theme', 'dark'); else root.removeAttribute('data-bs-theme');
    if (window.Chart) Chart.defaults.color = dark ? '#a9b8d4' : '#666';
  }
  var isDark = function () { return root.getAttribute('data-bs-theme') === 'dark'; };
  if (window.Chart) Chart.register({id: 'smsDarkGrid', beforeUpdate: function (c) {
    if (!isDark()) return;
    Object.keys(c.options.scales || {}).forEach(function (k) { var g = c.config.options.scales && c.config.options.scales[k]; if (g) { g.grid = g.grid || {}; g.grid.color = '#263555'; } });
  }});
  document.addEventListener('sms:start', function () { var t = store.get(key()) || 'light'; store.set('sms_theme_now', t); paint(t === 'dark'); });
  document.addEventListener('sms:signout', function () { store.set('sms_theme_now', 'light'); paint(false); });
  // Printing is always light.
  var wasDark = false;
  window.addEventListener('beforeprint', function () { wasDark = isDark(); if (wasDark) root.removeAttribute('data-bs-theme'); });
  window.addEventListener('afterprint', function () { if (wasDark) root.setAttribute('data-bs-theme', 'dark'); });

  // ---------- Settings > School profile ----------
  var LOGO_MAX = 45000;
  // Shrinks any picture to a small one that fits in the database.
  function shrink(file) {
    return new Promise(function (ok, bad) {
      if (!/^image\/(png|jpeg)$/.test(file.type)) return bad(new Error('Choose a PNG or JPG picture.'));
      var url = URL.createObjectURL(file), img = new Image();
      img.onerror = function () { URL.revokeObjectURL(url); bad(new Error('This picture could not be read.')); };
      img.onload = function () {
        URL.revokeObjectURL(url);
        var draw = function (max, white) {
          var k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
          var x = c.getContext('2d'); if (white) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
          x.drawImage(img, 0, 0, c.width, c.height); return c;
        };
        var out = draw(240).toDataURL('image/png');
        for (var max = 240; out.length > LOGO_MAX && max >= 80; max -= 40) out = draw(max, true).toDataURL('image/jpeg', .85);
        if (out.length > LOGO_MAX) return bad(new Error('This picture is too detailed. Choose a simpler logo.'));
        ok(out);
      };
      img.src = url;
    });
  }
  SMS.settings.sections.push({id: 'school', label: 'School profile', icon: 'building', show: function () { return SMS.can('settings', 'edit'); }, render: function (b) {
    b.innerHTML = '<section class="panel set-card">' + SMS.sk.items(4) + '</section>';
    var box = b.firstChild;
    api('school.get').then(function (r) {
      if (!box.isConnected) return;
      var logo = null;   // null = unchanged, '' = remove, text = new picture
      box.innerHTML = '<h3><i class="bi bi-building"></i>School profile</h3><form class="row g-3" id="scForm" novalidate>' +
        SMS.field('School name', 'schoolName', r.schoolName, {col: 12, req: 1, attrs: 'maxlength="80"', hint: 'PDF files can print English letters only.'}) +
        SMS.field('Tagline', 'tagline', r.tagline, {col: 12, attrs: 'maxlength="100"'}) +
        '<div class="col-12"><label class="form-label" for="scFile">Logo (PNG or JPG)</label><div class="d-flex gap-3 align-items-center flex-wrap"><div class="logo-prev" id="scPrev"></div>' +
        '<input type="file" class="form-control" style="flex:1 1 200px;width:auto;min-width:0" id="scFile" accept="image/png,image/jpeg"><button type="button" class="btn btn-outline-danger btn-sm" id="scDel">Remove logo</button></div></div>' +
        '<div class="col-12"><div id="scErr" class="err" role="alert"></div><button class="btn btn-primary btn-s" id="scGo"><span class="spin" aria-hidden="true"></span><span>Save</span></button></div></form>';
      var q = function (s) { return box.querySelector(s); };
      var preview = function (src) { q('#scPrev').innerHTML = src ? '<img src="' + esc(src) + '" alt="School logo">' : '<i class="bi bi-book-half"></i>'; q('#scDel').classList.toggle('d-none', !src); };
      preview(r.logo); SMS.reveal(b);
      q('#scFile').onchange = function () {
        var f = this.files[0]; q('#scErr').textContent = ''; if (!f) return;
        shrink(f).then(function (d) { logo = d; preview(d); }).catch(function (e) { q('#scErr').textContent = e.message; q('#scFile').value = ''; });
      };
      q('#scDel').onclick = function () { logo = ''; q('#scFile').value = ''; preview(''); };
      q('#scForm').onsubmit = function (e) {
        e.preventDefault(); var btn = q('#scGo'), d = SMS.formData(q('#scForm')); q('#scErr').textContent = '';
        btn.classList.add('busy'); btn.disabled = true;
        var p = {schoolName: d.schoolName, tagline: d.tagline}; if (logo !== null) p.logo = logo;
        api('school.save', p).then(function (s) { logo = null; q('#scFile').value = ''; SMS.setSchool(s); preview(s.logo); SMS.toast('Saved'); })
          .catch(function (er) { q('#scErr').textContent = er.message; })
          .then(function () { btn.classList.remove('busy'); btn.disabled = false; });
      };
    }).catch(function (e) { b.innerHTML = '<section class="panel set-card"><p class="empty">' + esc(e.message) + '</p></section>'; });
  }});

  // ---------- Settings > Appearance ----------
  SMS.settings.sections.push({id: 'appearance', label: 'Appearance', icon: 'moon-stars-fill', render: function (b) {
    b.innerHTML = '<section class="panel set-card"><h3><i class="bi bi-moon-stars-fill"></i>Appearance</h3><div class="li"><label class="li-t" for="darkSw">Dark mode<small>Only for you, on this device.</small></label>' +
      '<div class="form-check form-switch m-0"><input class="form-check-input" type="checkbox" role="switch" id="darkSw"' + (isDark() ? ' checked' : '') + '></div></div></section>';
    b.querySelector('#darkSw').onchange = function () { var t = this.checked ? 'dark' : 'light'; store.set(key(), t); store.set('sms_theme_now', t); paint(this.checked); };
  }});
})();
