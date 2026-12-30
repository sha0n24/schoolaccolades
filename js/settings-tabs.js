/* Settings > Dashboard tabs: on/off switches per role. Saved on the server, which also enforces them. */
(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api;

  SMS.settings.sections.push({id: 'tabs', label: 'Dashboard tabs', icon: 'toggles', show: function () { return SMS.can('settings', 'edit'); }, render: function (b) {
    b.innerHTML = '<section class="panel set-card">' + SMS.sk.items(6) + '</section>';
    var box = b.firstChild;
    api('tabs.get').then(function (r) {
      if (!box.isConnected) return;
      b.innerHTML = '<div class="note set-card"><i class="bi bi-info-circle"></i> A tab that is switched off is hidden and its data is not loaded. Each role has its own switches, and changes are saved at once.</div>' +
        r.roles.map(function (role) {
          return '<section class="panel set-card"><h3><i class="bi bi-toggles"></i>' + esc(role.label) + ' dashboard</h3>' + role.tabs.map(function (t) {
            var id = 'tab_' + role.role + '_' + t.id;
            return '<div class="li"><label class="li-t" for="' + id + '">' + esc(t.label) + (t.available ? '' : '<small>This role has no access to this tab.</small>') + '</label>' +
              '<div class="form-check form-switch m-0"><input class="form-check-input" type="checkbox" role="switch" id="' + id + '" data-role="' + role.role + '" data-tab="' + t.id + '"' +
              (t.enabled ? ' checked' : '') + (t.available ? '' : ' disabled') + '></div></div>';
          }).join('') + '</section>';
        }).join('');
      SMS.reveal(b);
      var switches = [].slice.call(b.querySelectorAll('[data-tab]'));
      switches.forEach(function (x) {
        x.onchange = function () {
          var locked = switches.filter(function (y) { return !y.disabled; });   // one change at a time
          locked.forEach(function (y) { y.disabled = true; });
          api('tabs.set', {role: x.getAttribute('data-role'), tab: x.getAttribute('data-tab'), enabled: x.checked})
            .then(function (res) { SMS.session.apply(res); SMS.toast('Saved'); })
            .catch(function (e) { x.checked = !x.checked; SMS.toast(e.message); })
            .then(function () { locked.forEach(function (y) { y.disabled = false; }); });
        };
      });
    }).catch(function (e) { b.innerHTML = '<section class="panel set-card"><p class="empty">' + esc(e.message) + '</p></section>'; });
  }});
})();
