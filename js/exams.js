(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api, lk, tab, X = {}, dirty = false;
  var $ = function (s) { return document.querySelector(s); };
  document.addEventListener('sms:signout', function () { X = {}; dirty = false; });
  var SCHED = {Upcoming: '', Ongoing: 'orange', Completed: 'green', Unscheduled: ''}, WF = {Open: '', Approved: 'orange', Published: 'green'};
  var pill = function (t, c) { return '<span class="pill ' + (c || '') + '">' + esc(t) + '</span>'; };
  var range = function (a, b) { return a ? (a === b || !b ? SMS.pretty(a) : SMS.pretty(a) + ' – ' + SMS.pretty(b)) : '—'; };
  var THEAD = '<thead><tr><th>Examination</th><th>Class</th><th class="d-none d-md-table-cell">Dates</th><th class="d-none d-md-table-cell">Subjects</th><th>Schedule</th><th>Results</th><th class="text-end">Actions</th></tr></thead>';
  var COLS = [{k: 't2'}, {k: 't'}, {k: 't', c: 'd-none d-md-table-cell'}, {k: 't', c: 'd-none d-md-table-cell'}, {k: 'pill'}, {k: 'pill'}, {k: 'acts'}];

  SMS.views.exams = function () {
    tab = 'sched'; dirty = false;
    var tabs = [['sched', 'Schedule']]; if (SMS.can('marks', 'view')) tabs.push(['marks', 'Marks entry']);
    SMS.view().innerHTML = '<div class="tabs no-print" role="tablist">' + tabs.map(function (t) { return '<button role="tab" data-t="' + t[0] + '"' + (t[0] === tab ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') +
      '</div><div id="xBody">' + SMS.sk.listPage(2, SMS.can('exams', 'create'), THEAD, COLS, 5) + '</div>';
    SMS.view().querySelector('.tabs').onclick = function (e) {
      var b = e.target.closest('[data-t]'); if (!b || b.getAttribute('data-t') === tab) return;
      if (dirty && !confirm('Discard unsaved marks?')) return;
      tab = b.getAttribute('data-t'); dirty = false; this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); show();
    };
    SMS.lookups().then(function (l) { lk = l; show(); if (SMS.opts.add && SMS.can('exams', 'create')) { SMS.opts.add = false; form(null); } }).catch(SMS.fail);
  };
  function show() { var b = $('#xBody'); b.classList.remove('reveal'); (tab === 'sched' ? schedTab : marksTab)(b); }

  // ================= schedule =================
  function schedTab(b) {
    var add = SMS.can('exams', 'create');
    b.innerHTML = '<section class="panel"><div class="toolbar"><select id="xc" class="form-select" aria-label="Class">' + SMS.options(lk.classes.map(function (c) { return [c.classId, c.name]; }), X.cls || '', 'All classes') + '</select>' +
      '<select id="xw" class="form-select" aria-label="Results status">' + SMS.options([['Open', 'Marking open'], ['Approved', 'Approved'], ['Published', 'Published']], X.wf || '', 'All results status') + '</select>' +
      (add ? '<button class="btn btn-primary ms-auto" id="xAdd"><i class="bi bi-plus-lg"></i> Create exam</button>' : '') + '</div>' +
      '<div class="table-responsive"><table class="table sms-table">' + THEAD + '<tbody id="xRows" class="fade-rows"></tbody></table></div></section>';
    $('#xc').onchange = function () { X.cls = this.value; load(); }; $('#xw').onchange = function () { X.wf = this.value; load(); };
    if (add) $('#xAdd').onclick = function () { form(null); };
    $('#xRows').onclick = rowClick; SMS.reveal(b); load();
  }
  function load() {
    var tb = $('#xRows'); tb.innerHTML = SMS.sk.rows(5, COLS);
    api('exams.list', {classId: X.cls || '', workflow: X.wf || ''}).then(function (r) {
      tb.innerHTML = r.rows.length ? r.rows.map(function (e) {
        var a = '<button class="rb" data-a="view" data-id="' + e.examId + '" title="View schedule" aria-label="View ' + esc(e.name) + '"><i class="bi bi-eye"></i></button>';
        if (e.workflow === 'Open' && SMS.can('exams', 'edit')) a += '<button class="rb" data-a="edit" data-id="' + e.examId + '" title="Edit" aria-label="Edit ' + esc(e.name) + '"><i class="bi bi-pencil"></i></button>';
        if (e.workflow === 'Open' && SMS.can('exams', 'delete')) a += '<button class="rb" data-a="del" data-id="' + e.examId + '" data-nm="' + esc(e.name) + '" title="Delete" aria-label="Delete ' + esc(e.name) + '"><i class="bi bi-trash"></i></button>';
        return '<tr><td><b>' + esc(e.name) + '</b><small>' + esc(e.examId) + '</small></td><td>' + esc(e.className) + '</td><td class="d-none d-md-table-cell">' + esc(range(e.start, e.end)) + '</td><td class="d-none d-md-table-cell">' + e.subjects + '</td><td>' +
          pill(e.sched, SCHED[e.sched]) + '</td><td>' + pill(e.workflow === 'Open' ? 'Marking' : e.workflow, WF[e.workflow]) + '</td><td class="text-end nowrap">' + a + '</td></tr>'; }).join('') :
        '<tr><td colspan="7" class="text-center muted py-4">No examinations found.</td></tr>';
    }).catch(function (e) { tb.innerHTML = '<tr><td colspan="7" class="text-center muted py-4">' + esc(e.message) + '</td></tr>'; });
  }
  function rowClick(e) {
    var b = e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a'), id = b.getAttribute('data-id');
    if (a === 'del') {
      if (!confirm('Delete "' + b.getAttribute('data-nm') + '"?\n\nThe schedule is removed and the deletion is logged. Examinations that have marks cannot be deleted.')) return;
      return api('exams.delete', {examId: id}).then(function () { SMS.toast('Examination deleted'); load(); }).catch(function (er) { alert(er.message); });
    }
    var h = SMS.modal({title: a === 'view' ? 'Examination schedule' : 'Edit examination', size: a === 'view' ? 'modal-lg' : 'modal-xl', body: SMS.sk.profile(), buttons: [{label: 'Close', onClick: function (m) { m.close(); }}]});
    api('exams.get', {examId: id}).then(function (x) { a === 'view' ? view(x, h) : form(x, h); }).catch(function (er) { h.close(); SMS.toast(er.message); });
  }
  function view(x, h) {
    var body = '<div class="prof-head"><div><h4>' + esc(x.name) + '</h4><div class="muted">' + esc(x.className) + ' · ' + esc(range(x.start, x.end)) + '</div></div><div class="ms-auto">' + pill(x.sched, SCHED[x.sched]) + ' ' + pill(x.workflow === 'Open' ? 'Marking' : x.workflow, WF[x.workflow]) + '</div></div>' +
      '<table class="mini"><thead><tr><th>Date</th><th>Subject</th><th>Full marks</th><th>Pass marks</th></tr></thead><tbody>' +
      x.subjects.map(function (s) { return '<tr><td>' + esc(SMS.pretty(s.date)) + '</td><td>' + esc(s.name) + '</td><td>' + s.maxMarks + '</td><td>' + s.passMarks + '</td></tr>'; }).join('') + '</tbody></table>';
    h.set({title: 'Examination schedule', body: body, buttons: [{label: 'Close', onClick: function (m) { m.close(); }}]});
  }

  function form(ex, h) {
    var x = ex || {subjects: []}, cls = lk.classes;
    var body = '<form class="row g-3" novalidate>' + SMS.field('Examination name', 'name', x.name, {req: 1, col: 7, hint: 'e.g. Half-Yearly Examination'}) +
      SMS.field('Class', 'classId', x.classId, {type: 'select', req: 1, col: 5, options: SMS.options(cls.map(function (c) { return [c.classId, c.name]; }), x.classId, 'Select class'), attrs: ex && ex.hasMarks ? 'disabled' : ''}) +
      '<div class="col-12"><div class="d-flex gap-2 align-items-end flex-wrap"><div><label class="form-label" for="xs">First exam date</label><input type="date" id="xs" class="form-control"></div>' +
      '<button type="button" class="btn btn-outline-primary" id="xfill"><i class="bi bi-calendar-range"></i> Fill dates</button><span class="hint">Puts the ticked subjects on consecutive school days (Friday and Saturday skipped).</span></div></div>' +
      '<div class="col-12" id="xsub"><p class="empty">Choose a class to list its subjects.</p></div></form>';
    var cfg = {title: ex ? 'Edit examination' : 'Create examination', body: body, size: 'modal-xl', buttons: [{label: 'Cancel', onClick: function (m) { m.close(); }},
      {label: ex ? 'Save changes' : 'Create examination', cls: 'btn-primary', onClick: function (m) {
        var d = SMS.formData(m.el); d.classId = ex && ex.hasMarks ? ex.classId : d.classId; if (ex) d.examId = ex.examId;
        d.subjects = [].slice.call(m.el.querySelectorAll('tr[data-sub]')).filter(function (tr) { return tr.querySelector('[data-k=on]').checked; }).map(function (tr) {
          return {subjectId: tr.getAttribute('data-sub'), date: tr.querySelector('[data-k=date]').value, maxMarks: tr.querySelector('[data-k=max]').value, passMarks: tr.querySelector('[data-k=pass]').value}; });
        SMS.submit(m, api(ex ? 'exams.update' : 'exams.create', d), ex ? 'Examination updated' : 'Examination created', load); }}]};
    if (h) h.set(cfg); else h = SMS.modal(cfg);
    var sel = h.el.querySelector('#f_classId');
    function subjects(cid) {
      var box = h.el.querySelector('#xsub'); if (!cid) { box.innerHTML = '<p class="empty">Choose a class to list its subjects.</p>'; return; }
      box.innerHTML = SMS.sk.items(3);
      api('exams.options', {classId: cid}).then(function (list) {
        var cur = {}; x.subjects.forEach(function (s) { cur[s.subjectId] = s; });
        box.innerHTML = list.length ? '<div class="table-responsive"><table class="table sms-table sub-rows"><thead><tr><th></th><th>Subject</th><th>Exam date</th><th>Full marks</th><th>Pass marks</th></tr></thead><tbody>' + list.map(function (s) {
          var c = cur[s.subjectId], on = ex ? !!c : true;
          return '<tr data-sub="' + s.subjectId + '"><td><input type="checkbox" class="form-check-input" data-k="on" aria-label="Include ' + esc(s.name) + '"' + (on ? ' checked' : '') + '></td><td><b>' + esc(s.name) + '</b></td>' +
            '<td><input type="date" class="form-control form-control-sm" data-k="date" aria-label="' + esc(s.name) + ' date" value="' + (c ? c.date : '') + '"></td>' +
            '<td><input type="number" min="1" max="1000" class="form-control form-control-sm" data-k="max" aria-label="' + esc(s.name) + ' full marks" value="' + (c ? c.maxMarks : 100) + '"></td>' +
            '<td><input type="number" min="0" max="1000" class="form-control form-control-sm" data-k="pass" aria-label="' + esc(s.name) + ' pass marks" value="' + (c ? c.passMarks : 33) + '"></td></tr>'; }).join('') + '</tbody></table></div>' :
          '<p class="empty">No subjects are assigned to this class yet. Assign them under Classes & Subjects first.</p>';
        SMS.reveal(box);
      }).catch(function (e) { box.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
    }
    sel.onchange = function () { x = {subjects: []}; subjects(sel.value); };
    h.el.querySelector('#xfill').onclick = function () {
      var s = h.el.querySelector('#xs').value; if (!s) return SMS.toast('Choose the first exam date.');
      var d = SMS.nextSchoolDay(s);
      h.el.querySelectorAll('tr[data-sub]').forEach(function (tr) {
        if (!tr.querySelector('[data-k=on]').checked) return; tr.querySelector('[data-k=date]').value = d;
        var n = new Date(d + 'T00:00:00'); n.setDate(n.getDate() + 1); d = SMS.nextSchoolDay(SMS.ymd(n)); });
    };
    subjects(ex ? ex.classId : '');
  }

  // ================= marks entry =================
  function marksTab(b) {
    b.innerHTML = '<section class="panel"><div class="toolbar"><select id="me" class="form-select" aria-label="Examination" style="min-width:260px"><option>Loading…</option></select></div><div id="pArea">' + SMS.sk.items(5) + '</div></section>';
    api('exams.list', {}).then(function (r) {
      X.exams = r.rows; var sel = $('#me');
      if (!r.rows.length) { sel.innerHTML = '<option>No examinations</option>'; $('#pArea').innerHTML = '<p class="empty">No examinations to show yet.</p>'; return; }
      if (!r.rows.some(function (e) { return e.examId === X.exam; })) { var f = r.rows.filter(function (e) { return e.sched !== 'Upcoming' && e.workflow === 'Open'; })[0] || r.rows[0]; X.exam = f.examId; }
      sel.innerHTML = SMS.options(r.rows.map(function (e) { return [e.examId, e.name + ' · ' + e.className + (e.sched === 'Upcoming' ? ' (upcoming)' : '')]; }), X.exam);
      sel.onchange = function () { X.exam = this.value; pairs(); }; pairs();
    }).catch(function (e) { $('#pArea').innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
  }
  function pairs() {
    var a = $('#pArea'); a.classList.remove('reveal'); a.innerHTML = SMS.sk.items(5);
    api('marks.pairs', {examId: X.exam}).then(function (r) {
      a.innerHTML = (r.exam.workflow !== 'Open' ? '<div class="ro">Results are ' + esc(r.exam.workflow.toLowerCase()) + '. Marks are locked.</div>' : '') +
        (r.rows.length ? '<div class="table-responsive"><table class="table sms-table"><thead><tr><th>Subject</th><th>Section</th><th class="d-none d-md-table-cell">Teacher</th><th class="d-none d-md-table-cell">Exam date</th><th>Progress</th><th>Status</th><th class="text-end"></th></tr></thead><tbody class="fade-rows">' +
          r.rows.map(function (p, i) {
            var pc = p.total ? Math.round(p.entered / p.total * 100) : 0;
            return '<tr><td><b>' + esc(p.subjectName) + '</b></td><td>' + esc(p.sectionName) + '</td><td class="d-none d-md-table-cell">' + esc(p.teacherName || '—') + '</td><td class="d-none d-md-table-cell">' + esc(SMS.pretty(p.date)) + '</td>' +
              '<td><div class="pbar' + (p.status === 'Submitted' ? ' ok' : '') + '"><i style="width:' + pc + '%"></i></div><small>' + p.entered + ' of ' + p.total + '</small></td><td>' + pill(p.status, p.status === 'Submitted' ? 'green' : p.status === 'Draft' ? 'orange' : '') + '</td>' +
              '<td class="text-end nowrap"><button class="btn btn-sm ' + (p.canEdit ? 'btn-primary' : 'btn-outline-primary') + '" data-i="' + i + '" title="' + esc(p.reason || '') + '">' + (p.canEdit ? 'Enter marks' : 'Open') + '</button></td></tr>'; }).join('') + '</tbody></table></div>' :
          '<p class="empty">' + (SMS.user.role === 'teacher' ? 'No subjects are assigned to you for this examination.' : 'No subjects or sections to show.') + '</p>');
      SMS.reveal(a);
      a.onclick = function (e) { var b = e.target.closest('[data-i]'); if (b) sheet(r.rows[Number(b.getAttribute('data-i'))]); };
    }).catch(function (e) { a.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
  }

  function sheet(p) {
    var b = $('#xBody'); b.classList.remove('reveal'); dirty = false;
    b.innerHTML = '<section class="panel"><div class="sheet-head">' + SMS.sk.line('260px', 'lg') + '</div>' + SMS.sk.items(8) + '</section>';
    api('marks.sheet', {examId: X.exam, subjectId: p.subjectId, sectionId: p.sectionId}).then(function (r) {
      var max = r.subject.maxMarks, pass = r.subject.passMarks, sc = r.scale;
      function grade(v) {
        v = String(v).trim().toUpperCase(); if (v === '') return {t: '', c: ''};
        if (v === 'AB' || v === 'A') return {t: 'F', c: 'f'};
        var n = Number(v); if (isNaN(n) || n < 0 || n > max) return {t: '!', c: 'bad'};
        if (n < pass) return {t: 'F', c: 'f'};
        var pct = n / max * 100, g = sc.filter(function (x) { return pct >= x.min; })[0] || sc[sc.length - 1]; return {t: g.grade, c: g.point >= 4 ? 'a' : ''};
      }
      b.innerHTML = '<button class="btn btn-outline-secondary btn-sm back-btn" id="mBack"><i class="bi bi-arrow-left"></i> Back to subjects</button><section class="panel"><div class="sheet-head"><h3>' + esc(r.subject.name) + ' · ' + esc(r.exam.className) + ' Section ' + esc(r.section.name) + '</h3>' +
        pill(r.status, r.status === 'Submitted' ? 'green' : r.status === 'Draft' ? 'orange' : '') + '<span class="muted ms-auto">' + esc(r.exam.name) + ' · Full marks ' + max + ' · Pass ' + pass + ' · ' + esc(SMS.pretty(r.subject.date)) + '</span></div>' +
        (r.canEdit ? '<div class="hint mb-2">Type marks from 0 to ' + max + ', or AB if the student was absent. Press Enter to move to the next student.</div>' : '<div class="ro">' + esc(r.reason) + '</div>') +
        '<div class="table-responsive"><table class="table sms-table"><thead><tr><th>Roll</th><th>Student</th><th>Marks</th><th>Grade</th></tr></thead><tbody class="fade-rows">' + r.rows.map(function (s) {
          return '<tr><td>' + s.roll + '</td><td><b>' + esc(s.name) + '</b><small>' + esc(s.studentId) + '</small></td><td><input class="form-control form-control-sm mk" data-id="' + s.studentId + '" inputmode="decimal" autocomplete="off" maxlength="6" value="' + esc(s.marks) + '"' + (r.canEdit ? '' : ' disabled') + ' aria-label="Marks for ' + esc(s.name) + '"></td><td><span class="gchip" data-g="' + s.studentId + '"></span></td></tr>'; }).join('') + '</tbody></table></div>' +
        '<div class="wf-bar"><span id="mSum" class="muted"></span>' + (r.canEdit ? '<span class="ms-auto d-flex gap-2"><button class="btn btn-outline-primary btn-s" id="mSave"><span class="spin" aria-hidden="true"></span><span>Save draft</span></button><button class="btn btn-primary btn-s" id="mSub"><span class="spin" aria-hidden="true"></span><span>Submit for review</span></button></span>' : '') + '</div></section>';
      SMS.reveal(b);
      var inputs = [].slice.call(b.querySelectorAll('.mk'));
      function refresh() {
        var filled = 0, fails = 0;
        inputs.forEach(function (i) { var g = grade(i.value), chip = b.querySelector('[data-g="' + i.getAttribute('data-id') + '"]'); chip.textContent = g.t; chip.className = 'gchip ' + (g.c === 'bad' ? 'f' : g.c); i.classList.toggle('is-invalid', g.c === 'bad'); if (g.t && g.c !== 'bad') filled++; if (g.t === 'F') fails++; });
        $('#mSum').textContent = filled + ' of ' + inputs.length + ' entered' + (fails ? ' · ' + fails + ' failing' : '');
      }
      refresh();
      inputs.forEach(function (i, k) {
        i.oninput = function () { dirty = true; refresh(); };
        i.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); (inputs[k + 1] || i).focus(); } };
      });
      b.querySelector('#mBack').onclick = function () { if (dirty && !confirm('Discard unsaved marks?')) return; dirty = false; show(); };
      if (!r.canEdit) return;
      var busy = function (btn, on) { btn.classList.toggle('busy', on); btn.disabled = on; btn.setAttribute('aria-busy', on); };
      var collect = function () { return inputs.map(function (i) { return {studentId: i.getAttribute('data-id'), value: i.value.trim()}; }); };
      var bad = function () { return inputs.some(function (i) { return i.classList.contains('is-invalid'); }); };
      var save = function () { return api('marks.save', {examId: X.exam, subjectId: p.subjectId, sectionId: p.sectionId, marks: collect()}); };
      $('#mSave').onclick = function () {
        if (bad()) return SMS.toast('Fix the highlighted marks first.'); var btn = this; busy(btn, true);
        save().then(function () { dirty = false; SMS.toast('Draft saved'); }).catch(function (e) { SMS.toast(e.message); }).then(function () { busy(btn, false); });
      };
      $('#mSub').onclick = function () {
        if (bad()) return SMS.toast('Fix the highlighted marks first.');
        var empty = inputs.filter(function (i) { return !i.value.trim(); }); if (empty.length) { empty[0].focus(); return SMS.toast('Enter marks for every student (' + empty.length + ' left).'); }
        if (!confirm('Submit these marks for review?\n\nYou will not be able to change them unless the Principal reopens them.')) return;
        var btn = this; busy(btn, true); busy($('#mSave'), true);
        save().then(function () { return api('marks.submit', {examId: X.exam, subjectId: p.subjectId, sectionId: p.sectionId}); })
          .then(function () { dirty = false; SMS.toast('Marks submitted for review'); show(); })
          .catch(function (e) { SMS.toast(e.message); busy(btn, false); busy($('#mSave'), false); });
      };
    }).catch(function (e) { b.innerHTML = '<button class="btn btn-outline-secondary btn-sm back-btn" id="mBack">Back</button><section class="panel"><p class="empty">' + esc(e.message) + '</p></section>'; $('#mBack').onclick = show; });
  }
})();
