/* Classes & Subjects > Class routine: classes down the side, Sunday to Thursday across.
   It is read from Subject & teacher assignment, so there is nothing to type here. */
(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api;
  var mode = '', who = '', d, box, open, turn = 0, owner = '';

  // openAssign(classId, sectionId) opens the assignment tab for that section.
  function render(el, openAssign) {
    var key = SMS.user.role + ':' + SMS.user.name;
    if (owner !== key) { owner = key; mode = ''; who = ''; }
    box = el; open = openAssign; var my = ++turn;
    return api('routine.get').then(function (r) {
      if (my !== turn || !el.isConnected) return;
      d = r; draw(); SMS.reveal(el);
    }).catch(function (e) { if (my === turn) el.innerHTML = '<div class="soon"><h3>Could not load</h3><p class="muted">' + esc(e.message) + '</p></div>'; });
  }

  function draw() {
    if (!mode) mode = SMS.user.role === 'teacher' ? 'teacher' : 'full';
    var t = mode === 'teacher';
    box.onclick = null;
    box.innerHTML = '<section class="panel rt"><div class="print-only"><h3>' + esc(SMS.school.schoolName) + '</h3><div>Class routine</div></div>' +
      '<div class="rt-top no-print"><div class="rt-switch"><button type="button" data-m="full"' + (t ? '' : ' class="on"') + '>Full routine</button>' +
      '<div class="form-check form-switch"><input class="form-check-input" type="checkbox" role="switch" id="rtMode" aria-label="Show per teacher routine"' + (t ? ' checked' : '') + '></div>' +
      '<button type="button" data-m="teacher"' + (t ? ' class="on"' : '') + '>Per teacher routine</button></div>' +
      '<button class="btn btn-outline-primary ms-auto" id="rtPrint"><i class="bi bi-printer"></i> Print</button></div>' +
      '<p class="muted small mb-2">Made from Subject & teacher assignment. Friday and Saturday are weekly holidays.</p>' +
      '<div id="rtBody"></div></section>';
    var q = function (s) { return box.querySelector(s); };
    var flip = function (m) { mode = m; draw(); };
    q('#rtMode').onchange = function () { flip(this.checked ? 'teacher' : 'full'); };
    box.querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { flip(b.getAttribute('data-m')); }; });
    q('#rtPrint').onclick = function () { window.print(); };
    if (t) teacherView(q('#rtBody')); else fullView(q('#rtBody'));
  }

  // rows: [{head, cells: [html for each day]}]. A table on wide screens, one card per class on phones.
  function grid(rows) {
    var table = '<div class="rt-wide"><div class="table-responsive"><table class="rt-table"><thead><tr><th scope="col">Class</th>' + d.days.map(function (x) { return '<th scope="col">' + x + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr><th scope="row">' + r.head + '</th>' + r.cells.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></div>';
    var cards = '<div class="rt-narrow">' + rows.map(function (r) {
      var days = r.cells.every(function (c) { return c === none; }) ? '<div class="rt-li muted">No subjects assigned yet.</div>' :
        r.cells.map(function (c, i) { return '<div class="rt-li"><div class="rt-day">' + d.days[i] + '</div><div class="rt-what">' + c + '</div></div>'; }).join('');
      return '<div class="rt-card"><div class="rt-card-head">' + r.head + '</div>' + days + '</div>'; }).join('') + '</div>';
    return table + cards + '<div class="rt-holiday"><i class="bi bi-calendar-x"></i> Friday and Saturday: weekly holiday, no classes.</div>';
  }
  var none = '<span class="muted">—</span>';
  var item = function (title, sub, ct) {
    return '<div class="rt-item' + (ct ? ' rt-is-ct' : '') + '"><b>' + (ct ? '<i class="bi bi-star-fill" title="Class teacher"></i> ' : '') + esc(title) + '</b><small>' + esc(sub) + '</small></div>';
  };
  var editBtn = function (x, label) {
    return open && SMS.can('classes', 'edit') ? '<button type="button" class="rb rt-edit no-print" data-cls="' + esc(x.classId) + '" data-sec="' + esc(x.sectionId) + '" title="Change subjects, teachers and days" aria-label="Change ' + esc(label) + '"><i class="bi bi-pencil"></i></button>' : '';
  };

  function fullView(el) {
    var rows = [];
    d.rows.forEach(function (r) {
      if (!r.sections.length) { rows.push({head: '<b>' + esc(r.label) + '</b><small>Not set up yet</small>', cells: d.days.map(function () { return none; })}); return; }
      r.sections.forEach(function (x) {
        var label = r.label + (r.sections.length > 1 ? ' · ' + x.name : '');
        rows.push({
          head: '<div class="rt-hrow"><b>' + esc(label) + '</b>' + editBtn(x, label) + '</div>' +
            (x.classTeacher ? '<small class="rt-ct"><i class="bi bi-star-fill"></i> Class teacher: ' + esc(x.classTeacher) + '</small>' : '<small>No class teacher</small>'),
          cells: d.days.map(function (day, n) {
            return x.items.filter(function (a) { return a.days.indexOf(n) >= 0; }).map(function (a) {
              return item(a.subject, a.teacher || 'Teacher not assigned', !!a.teacherId && a.teacherId === x.classTeacherId); }).join('') || none;
          })
        });
      });
    });
    var add = d.notReady.length && SMS.can('classes', 'create');
    el.innerHTML = (d.notReady.length ? '<div class="rt-warn no-print"><i class="bi bi-info-circle"></i> Not set up yet: ' + d.notReady.map(function (x) { return esc(x.label); }).join(', ') + '.' +
        (add ? ' <button type="button" class="btn btn-sm btn-primary ms-1" id="rtAdd">Add these classes with Section A</button>' : '') + '</div>' : '') +
      (rows.length ? grid(rows) : '<p class="empty">No classes to show.</p>') +
      (d.others.length ? '<p class="muted small mt-2 mb-0 no-print">Not part of this routine: ' + d.others.map(esc).join(', ') + '.</p>' : '');
    if (add) el.querySelector('#rtAdd').onclick = function () { setUp(this); };
    el.onclick = function (e) { var b = e.target.closest('[data-sec]'); if (b) open(b.getAttribute('data-cls'), b.getAttribute('data-sec')); };
  }

  // Creates the missing classes and their first section, only when the button is pressed.
  function setUp(btn) {
    var list = d.notReady.slice();
    if (!confirm('Add ' + list.map(function (x) { return x.label; }).join(', ') + ' with Section A?')) return;
    btn.disabled = true; btn.textContent = 'Adding…';
    list.reduce(function (p, x) {
      return p.then(function () { return x.classId ? {classId: x.classId} : api('classes.create', {name: x.label}); })
        .then(function (c) { return api('sections.create', {classId: c.classId, name: 'A', classTeacherId: ''}); });
    }, Promise.resolve()).then(function () { SMS.toast('Classes added'); }).catch(function (e) { alert(e.message); })
      .then(function () { SMS.lk = null; render(box, open); });
  }

  function teacherView(el) {
    if (!d.people.length) { el.innerHTML = '<p class="empty">Your account is not linked to a teacher, so there is no routine to show.</p>'; return; }
    var has = function (id) { return d.people.some(function (p) { return p.id === id; }); };
    if (!has(who)) who = d.me || d.people[0].id;
    var me = d.people.filter(function (p) { return p.id === who; })[0], rows = [], ctOf = [];
    d.rows.forEach(function (r) {
      r.sections.forEach(function (x) {
        var label = r.label + (r.sections.length > 1 ? ' · ' + x.name : ''), ct = x.classTeacherId === who;
        var mine = x.items.filter(function (a) { return a.teacherId === who; });
        if (ct) ctOf.push(label);
        if (!mine.length && !ct) return;
        rows.push({
          head: '<b>' + esc(label) + '</b>' + (ct ? '<small class="rt-ct"><i class="bi bi-star-fill"></i> Class teacher</small>' : ''),
          cells: d.days.map(function (day, n) {
            return mine.filter(function (a) { return a.days.indexOf(n) >= 0; }).map(function (a) { return item(a.subject, label, ct); }).join('') || '<span class="muted">Free</span>';
          })
        });
      });
    });
    el.innerHTML = (d.people.length > 1 ? '<div class="toolbar no-print"><select id="rtT" class="form-select" aria-label="Teacher">' +
        SMS.options(d.people.map(function (p) { return [p.id, p.name + (p.note ? ' (' + p.note + ')' : '') + (p.id === d.me ? ' - you' : '')]; }), who) + '</select></div>' : '') +
      '<div class="rt-title"><div class="who">' + SMS.avatar(me.name, false, me.id) + '<div><h3>' + esc(me.name) + '</h3></div></div>' +
      (ctOf.length ? '<span class="pill rt-ctpill"><i class="bi bi-star-fill"></i> Class teacher of ' + esc(ctOf.join(', ')) + '</span>' : '') + '</div>' +
      (rows.length ? grid(rows) : '<p class="empty">No classes are assigned in this routine.</p>');
    var sel = el.querySelector('#rtT'); if (sel) sel.onchange = function () { who = this.value; teacherView(el); };
  }

  SMS.routine = {render: render};
})();
