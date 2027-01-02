/* Preset messages: the Settings screen, and the chooser used when an absence or result message is sent. */
(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api;
  var CATS = [['absence', 'Absence Messages'], ['result', 'Result Card Messages']];
  var LABEL = {student_name: 'Student name', 'class': 'Class', section: 'Section', roll: 'Roll', date: 'Date', exam_name: 'Examination name',
    result: 'Result summary', total: 'Total marks', percentage: 'Percentage', gpa: 'GPA', grade: 'Grade', school_name: 'School name'};
  var saved = null, loading = null;
  document.addEventListener('sms:signout', function () { saved = null; loading = null; });

  function load() {
    loading = api('templates.list').then(function (r) { saved = r.rows; return saved; }).catch(function (e) { loading = null; throw e; });
    return loading;
  }
  function fill(body, data) {
    var d = Object.assign({school_name: (SMS.school || {}).schoolName || ''}, data);
    return body.replace(/\{(\w+)\}/g, function (m, k) { return d[k] === undefined || d[k] === '' ? '-' : d[k]; });
  }
  SMS.presets = {
    // Call when a screen with message buttons opens, so the list is ready before the click.
    preload: function () { if (SMS.can('comms', 'create')) load().catch(function () {}); },
    // category, data for the placeholders, the built-in message, and send(text). send() runs inside a click so WhatsApp is not blocked.
    pick: function (category, data, standard, send) {
      var mine = function (rows) { return rows.filter(function (t) { return t.category === category; }); };
      if (saved && !mine(saved).length) return send(standard);   // nothing saved: same one-click behaviour as before
      var h = SMS.modal({title: 'Choose a message', size: '', body: SMS.sk.items(3), buttons: [{label: 'Cancel', onClick: function (m) { m.close(); }}]});
      var show = function (rows) {
        var list = [{name: 'Standard message', text: standard}].concat(mine(rows).map(function (t) { return {name: t.name, text: fill(t.body, data)}; }));
        h.set({body: '<div class="d-grid gap-2">' + list.map(function (t, i) {
          return '<button type="button" class="btn btn-outline-primary text-start" data-m="' + i + '"><b class="d-block">' + esc(t.name) + '</b><span class="small" style="white-space:pre-wrap">' + esc(t.text) + '</span></button>'; }).join('') + '</div>'});
        h.el.querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { h.close(); send(list[Number(b.getAttribute('data-m'))].text); }; });
      };
      if (saved) show(saved);
      else (loading || load()).then(show).catch(function () { show([]); });
    }
  };

  // ---------- Settings > Preset messages ----------
  SMS.settings.sections.push({id: 'messages', label: 'Preset messages', icon: 'chat-square-text-fill', show: function () { return SMS.can('settings', 'edit'); }, render: function (b) {
    b.innerHTML = '<section class="panel set-card">' + SMS.sk.items(5) + '</section>';
    var box = b.firstChild, info;
    api('templates.manage').then(function (r) { if (!box.isConnected) return; info = r; draw(r.rows); SMS.reveal(b); })
      .catch(function (e) { b.innerHTML = '<section class="panel set-card"><p class="empty">' + esc(e.message) + '</p></section>'; });

    function changed(rows) { saved = rows; info.rows = rows; if (b.isConnected) draw(rows); }
    function draw(rows) {
      b.innerHTML = '<div class="note set-card"><i class="bi bi-info-circle"></i> These messages can be chosen when you send an absence or result message on WhatsApp. They are shared by the whole school.</div>' +
        CATS.map(function (c) {
          var mine = rows.filter(function (t) { return t.category === c[0]; });
          return '<section class="panel set-card"><h3><i class="bi bi-chat-square-text-fill"></i>' + c[1] + '</h3>' + (mine.length ? mine.map(function (t) {
            return '<div class="li"><div class="li-t">' + esc(t.name) + '<small style="white-space:pre-wrap;overflow-wrap:anywhere">' + esc(t.body) + '</small></div>' +
              '<button class="rb" data-edit="' + esc(t.id) + '" title="Edit" aria-label="Edit ' + esc(t.name) + '"><i class="bi bi-pencil"></i></button>' +
              '<button class="rb" data-del="' + esc(t.id) + '" title="Delete" aria-label="Delete ' + esc(t.name) + '"><i class="bi bi-trash"></i></button></div>';
          }).join('') : '<p class="empty">No saved messages yet. The standard message is used.</p>') +
            '<button class="btn btn-primary mt-2" data-new="' + c[0] + '"><i class="bi bi-plus-lg"></i> New message</button></section>';
        }).join('');
      b.querySelectorAll('[data-new]').forEach(function (x) { x.onclick = function () { edit({category: x.getAttribute('data-new'), name: '', body: ''}); }; });
      var by = function (id) { return rows.filter(function (t) { return t.id === id; })[0]; };
      b.querySelectorAll('[data-edit]').forEach(function (x) { x.onclick = function () { edit(by(x.getAttribute('data-edit'))); }; });
      b.querySelectorAll('[data-del]').forEach(function (x) {
        x.onclick = function () {
          var t = by(x.getAttribute('data-del')); if (!confirm('Delete the message "' + t.name + '"?')) return;
          x.disabled = true;
          api('templates.delete', {id: t.id}).then(function (r) { SMS.toast('Message deleted'); changed(r.rows); }).catch(function (e) { x.disabled = false; SMS.toast(e.message); });
        };
      });
    }
    function edit(t) {
      var title = CATS.filter(function (c) { return c[0] === t.category; })[0][1];
      var h = SMS.modal({title: (t.id ? 'Edit message' : 'New message') + ' · ' + title, body:
        '<form class="row g-3" novalidate onsubmit="return false">' + SMS.field('Name', 'name', t.name, {col: 12, req: 1, attrs: 'maxlength="60"'}) +
        SMS.field('Message', 'body', t.body, {type: 'textarea', col: 12, rows: 6, req: 1, hint: 'Tap a button below to insert a placeholder.'}) +
        '<div class="col-12 d-flex flex-wrap gap-1">' + info.fields[t.category].map(function (f) { return '<button type="button" class="btn btn-sm btn-outline-secondary" data-ph="' + f + '">' + esc(LABEL[f] || f) + '</button>'; }).join('') + '</div></form>',
        buttons: [{label: 'Cancel', onClick: function (m) { m.close(); }}, {label: 'Save', cls: 'btn-primary', onClick: function (m) {
          var d = SMS.formData(m.el);
          SMS.submit(m, api('templates.save', {id: t.id || '', category: t.category, name: d.name, body: d.body}), 'Message saved', function (r) { changed(r.rows); });
        }}]});
      var ta = h.el.querySelector('[name=body]'); ta.maxLength = info.length;
      h.el.querySelectorAll('[data-ph]').forEach(function (x) {
        x.onclick = function () { ta.setRangeText('{' + x.getAttribute('data-ph') + '}', ta.selectionStart, ta.selectionEnd, 'end'); ta.focus(); };
      });
    }
  }});
})();
