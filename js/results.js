(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api, lk, tab, R = {}, cur;
  var $ = function (s) { return document.querySelector(s); };
  var pill = function (t, c) { return '<span class="pill ' + (c || '') + '">' + esc(t) + '</span>'; };
  document.addEventListener('sms:signout', function () { R = {}; cur = null; });
  var WF = {Open: '', Approved: 'orange', Published: 'green'};

  SMS.views.results = function () {
    var tabs = [['class', 'Class results']];
    if (SMS.user.role !== 'teacher') tabs.push(['review', 'Review & approval']);
    tab = tabs.some(function (t) { return t[0] === SMS.opts.tab; }) ? SMS.opts.tab : 'class';
    SMS.view().innerHTML = '<div class="tabs no-print" role="tablist">' + tabs.map(function (t) { return '<button role="tab" data-t="' + t[0] + '"' + (t[0] === tab ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') +
      '</div><div id="rBody"><section class="panel">' + SMS.sk.toolbar(2, false) + SMS.sk.items(6) + '</section></div>';
    SMS.view().querySelector('.tabs').onclick = function (e) {
      var b = e.target.closest('[data-t]'); if (!b || b.getAttribute('data-t') === tab) return;
      tab = b.getAttribute('data-t'); this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); show();
    };
    SMS.presets.preload();
    SMS.lookups().then(function (l) { lk = l; show(); }).catch(SMS.fail);
  };
  function show() { var b = $('#rBody'); b.classList.remove('reveal'); (tab === 'class' ? classTab : reviewTab)(b); }

  // Loads the exams this user may look at and calls back with them (teachers only see published ones).
  function withExams(b, cb) {
    api('exams.list', {}).then(function (r) {
      var rows = r.rows.filter(function (e) { return SMS.user.role === 'teacher' ? e.workflow === 'Published' : e.subjects > 0; });
      if (!rows.length) { b.innerHTML = '<section class="panel"><p class="empty">' + (SMS.user.role === 'teacher' ? 'No results have been published for your classes yet.' : 'No examinations with subjects yet.') + '</p></section>'; return; }
      // Default to the most recent exam that has started (that is the one being marked or reviewed).
      if (!rows.some(function (e) { return e.examId === R.exam; })) R.exam = (rows.filter(function (e) { return e.sched !== 'Upcoming'; })[0] || rows[0]).examId;
      cb(rows);
    }).catch(function (e) { b.innerHTML = '<section class="panel"><p class="empty">' + esc(e.message) + '</p></section>'; });
  }
  var examOpts = function (rows) { return SMS.options(rows.map(function (e) { return [e.examId, e.name + ' · ' + e.className + (e.workflow !== 'Published' ? ' (' + (e.workflow === 'Open' ? 'provisional' : 'approved') + ')' : '')]; }), R.exam); };

  // ================= class results =================
  function classTab(b) {
    withExams(b, function (rows) {
      b.innerHTML = '<section class="panel"><div class="print-only"><h3>' + esc(SMS.school.schoolName) + '</h3><div>Class results</div></div><div class="toolbar no-print"><select id="re" class="form-select" aria-label="Examination" style="min-width:260px">' + examOpts(rows) +
        '</select><select id="rs" class="form-select" aria-label="Section"></select><span class="ms-auto d-flex gap-2">' + SMS.pdfBtn('rXp') + '<button class="btn btn-outline-primary" id="rPr"><i class="bi bi-printer"></i> Print</button><button class="btn btn-primary d-none" id="rAll"><i class="bi bi-file-earmark-pdf"></i> Download all cards</button></span></div><div id="rArea"></div></section>';
      var fillSec = function () {
        var e = rows.filter(function (x) { return x.examId === R.exam; })[0];
        $('#rs').innerHTML = SMS.options(lk.sections.filter(function (s) { return s.classId === e.classId; }).map(function (s) { return [s.sectionId, 'Section ' + s.name]; }), R.sec || '', 'All sections');
      };
      fillSec();
      $('#re').onchange = function () { R.exam = this.value; R.sec = ''; fillSec(); load(); };
      $('#rs').onchange = function () { R.sec = this.value; load(); };
      $('#rPr').onclick = function () { window.print(); };
      SMS.reveal(b); load();
    });
  }
  function load() {
    var a = $('#rArea'); a.classList.remove('reveal'); $('#rAll').classList.add('d-none');
    a.innerHTML = '<table class="table sms-table"><tbody>' + SMS.sk.rows(8, [{k: 't'}, {k: 't'}, {k: 'who'}, {k: 't'}, {k: 't'}, {k: 't'}, {k: 'pill'}]) + '</tbody></table>';
    api('results.view', {examId: R.exam, sectionId: R.sec || ''}).then(function (r) {
      cur = r; var pub = r.exam.workflow === 'Published', wa = SMS.can('comms', 'create');
      $('#rXp').onclick = function () { SMS.run(this, function () {
        SMS.pdf.exportReport({title: 'Class results: ' + r.exam.name + ' (' + r.exam.className + ')', subtitle: [(r.exam.provisional ? 'PROVISIONAL (not approved) | ' : r.exam.workflow + ' | ') + r.students.length + ' students' + (R.sec ? ' | one section' : '')],
          sections: [{head: (r.rankOn ? ['Pos'] : []).concat(['Roll', 'Student', 'Sec']).concat(r.subjects.map(function (s) { return s.code || s.name; })).concat(['Total', '%', 'GPA', 'Grade', 'Result']),
            widths: (r.rankOn ? [.6] : []).concat([.6, 2.4, .5]).concat(r.subjects.map(function () { return .8; })).concat([.9, .8, .7, .7, .9]),
            align: (r.rankOn ? ['r'] : []).concat(['r', 'l', 'l']).concat(r.subjects.map(function () { return 'r'; })).concat(['r', 'r', 'r', 'l', 'l']),
            rows: r.students.map(function (s) { return (r.rankOn ? [s.rank === '' ? '-' : s.rank] : []).concat([s.roll, s.name, s.sectionName]).concat(s.marks.map(function (m) { return m.marks === '' ? '-' : m.marks + ' ' + m.grade; })).concat([s.complete ? s.total : '-', s.complete ? s.percentage + '%' : '-', s.complete ? Number(s.gpa).toFixed(2) : '-', s.grade || '-', s.outcome]); })}]}); }); };
      var head = (r.rankOn ? '<th>Rank</th>' : '') + '<th>Roll</th><th>Student</th><th>Sec</th>' + r.subjects.map(function (s) { return '<th title="' + esc(s.name) + '">' + esc(s.code || s.name) + '<small class="d-block muted">/' + s.maxMarks + '</small></th>'; }).join('') + '<th>Total</th><th>%</th><th>GPA</th><th>Grade</th><th>Result</th>' + (pub ? '<th class="no-print text-end">Card</th>' : '');
      var body = r.students.length ? r.students.map(function (s, i) {
        var cells = s.marks.map(function (m, k) {
          if (m.marks === '') return '<td class="muted">—</td>';
          var bad = m.passed === false; return '<td class="' + (bad ? 'fail' : '') + '">' + esc(m.marks) + '<small class="' + (bad ? 'fail' : 'muted') + '">' + esc(m.grade) + '</small></td>'; }).join('');
        var act = '';
        if (pub && s.complete) act = '<button class="rb" data-card="' + i + '" title="Download result card (PDF)" aria-label="Download result card of ' + esc(s.name) + '"><i class="bi bi-file-earmark-pdf"></i></button>' +
          (wa && s.whatsapp ? '<button class="rb wa" data-rwa="' + i + '" title="WhatsApp parent" aria-label="WhatsApp parent of ' + esc(s.name) + '"><i class="bi bi-whatsapp"></i></button>' : '');
        return '<tr>' + (r.rankOn ? '<td><b>' + (s.rank === '' ? '—' : s.rank) + '</b></td>' : '') + '<td>' + s.roll + '</td><td><b>' + esc(s.name) + '</b></td><td>' + esc(s.sectionName) + '</td>' + cells +
          '<td><b>' + (s.complete ? s.total : '—') + '</b><small class="muted">/' + s.totalMax + '</small></td><td>' + (s.complete ? s.percentage + '%' : '—') + '</td><td>' + (s.complete ? Number(s.gpa).toFixed(2) : '—') + '</td><td>' + (s.complete ? '<span class="gchip ' + (s.grade === 'F' ? 'f' : '') + '">' + esc(s.grade) + '</span>' : '—') + '</td>' +
          '<td>' + pill(s.outcome, s.outcome === 'Pass' ? 'green' : s.outcome === 'Fail' ? 'red' : 'orange') + '</td>' + (pub ? '<td class="no-print text-end nowrap">' + act + '</td>' : '') + '</tr>'; }).join('') :
        '<tr><td colspan="30" class="text-center muted py-4">No students to show.</td></tr>';
      a.innerHTML = '<p class="muted mb-2">' + esc(r.exam.className) + ' · ' + pill(r.exam.workflow === 'Open' ? 'Provisional' : r.exam.workflow, WF[r.exam.workflow]) + '</p>' +
        (r.exam.provisional ? '<div class="ro">Provisional: these are the marks entered so far. They are not approved, and result cards are not available yet.</div>' : r.exam.workflow === 'Approved' ? '<div class="ro">Approved but not published yet. Result cards become available once the Principal publishes.</div>' : '') +
        '<div class="table-responsive"><table class="table sms-table res-tbl"><thead><tr>' + head + '</tr></thead><tbody class="fade-rows">' + body + '</tbody></table></div>' +
        '<div class="sec-t"><i class="bi bi-graph-up"></i>Subject-wise performance</div><div class="table-responsive"><table class="table sms-table"><thead><tr><th>Subject</th><th>Marks entered</th><th>Average</th><th>Highest</th><th>Passed</th><th>Failed</th></tr></thead><tbody>' +
        r.subjects.map(function (s, i) { var t = r.stats[i]; return '<tr><td><b>' + esc(s.name) + '</b></td><td>' + t.entered + '</td><td>' + (t.average === '' ? '—' : t.average + ' / ' + s.maxMarks) + '</td><td>' + (t.highest === '' ? '—' : t.highest) + '</td><td>' + t.passed + '</td><td>' + t.failed + '</td></tr>'; }).join('') + '</tbody></table></div>';
      SMS.reveal(a);
      var all = $('#rAll'); if (pub && r.students.some(function (s) { return s.complete; })) all.classList.remove('d-none');
      all.onclick = function () { try { SMS.pdf.downloadAll(r.students.filter(function (s) { return s.complete; }).map(function (s) { return SMS.cardData(r, s); }), r.exam.name + '_' + r.exam.className); SMS.toast('Result cards downloaded'); } catch (e) { SMS.toast(e.message); } };
      a.onclick = function (e) {
        var c = e.target.closest('[data-card]'), w = e.target.closest('[data-rwa]');
        try {
          if (c) { SMS.pdf.download(SMS.cardData(r, r.students[Number(c.getAttribute('data-card'))])); SMS.toast('Result card downloaded'); }
          if (w) {
            // The PDF is generated and saved first; WhatsApp then opens with a draft message. The user attaches the PDF and presses Send.
            var s = r.students[Number(w.getAttribute('data-rwa'))];
            var standard = "Dear Parent/Guardian, the result of " + s.name + ', ' + r.exam.className + ', for ' + r.exam.name + " has been published. Please find the student's result card attached. Thank you.";
            var gpa = Number(s.gpa).toFixed(2), data = {student_name: s.name, 'class': r.exam.className, section: s.sectionName, roll: s.roll, date: SMS.pretty(SMS.ymd(new Date())), exam_name: r.exam.name,
              total: s.total + '/' + s.totalMax, percentage: s.percentage + '%', gpa: gpa, grade: s.grade,
              result: 'Total ' + s.total + '/' + s.totalMax + ', ' + s.percentage + '%, GPA ' + gpa + ', Grade ' + s.grade + ', ' + s.outcome};
            SMS.presets.pick('result', data, standard, function (message) {
              try { SMS.pdf.download(SMS.cardData(r, s)); } catch (er) { SMS.toast(er.message); return; }
              SMS.openWhatsApp({phone: s.whatsapp, targetType: 'student', targetId: s.studentId, category: 'Result sharing',
                toast: 'Result card downloaded. In WhatsApp, attach the PDF, review the message and press Send.', message: message});
            });
          }
        } catch (er) { SMS.toast(er.message); }
      };
    }).catch(function (e) { a.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
  }

  // ================= review & approval =================
  function reviewTab(b) {
    withExams(b, function (rows) {
      b.innerHTML = '<section class="panel"><div class="toolbar"><select id="re" class="form-select" aria-label="Examination" style="min-width:260px">' + examOpts(rows) + '</select></div><div id="rArea"></div></section>';
      $('#re').onchange = function () { R.exam = this.value; review(); }; SMS.reveal(b); review();
    });
  }
  function reason(title, label, go) {
    SMS.modal({title: title, size: '', body: '<form class="row g-3" novalidate>' + SMS.field(label, 'reason', '', {type: 'textarea', col: 12, req: 1, hint: 'This is recorded in the activity log.'}) + '</form>',
      buttons: [{label: 'Cancel', onClick: function (m) { m.close(); }}, {label: 'Confirm', cls: 'btn-primary', onClick: function (m) { SMS.submit(m, go(SMS.formData(m.el).reason), 'Done', review); }}]});
  }
  function review() {
    var a = $('#rArea'); a.classList.remove('reveal'); a.innerHTML = SMS.sk.box(54) + '<div style="height:12px"></div>' + SMS.sk.items(6);
    api('results.review', {examId: R.exam}).then(function (r) {
      var wf = r.exam.workflow, pc = r.total ? Math.round(r.submitted / r.total * 100) : 0, boss = SMS.can('results', 'approve');
      var acts = '';
      if (boss && wf === 'Open') acts += '<button class="btn btn-primary btn-s" id="rAp"' + (r.ready ? '' : ' disabled') + '><span class="spin" aria-hidden="true"></span><span>Approve results</span></button>';
      if (SMS.can('results', 'publish') && wf === 'Approved') acts += '<button class="btn btn-success btn-s" id="rPu"><span class="spin" aria-hidden="true"></span><span>Publish results</span></button>';
      if (SMS.can('results', 'revoke') && wf !== 'Open') acts += '<button class="btn btn-outline-danger" id="rRv">' + (wf === 'Published' ? 'Unpublish & reopen' : 'Revoke approval') + '</button>';
      a.innerHTML = '<div class="wf-bar"><b>' + esc(r.exam.name) + '</b><span class="muted">' + esc(r.exam.className) + '</span>' + pill(wf === 'Open' ? 'Marking' : wf, WF[wf]) + '<span class="ms-auto d-flex gap-2 flex-wrap">' + acts + '</span></div>' +
        '<div class="mb-2"><div class="pbar' + (r.ready ? ' ok' : '') + '"><i style="width:' + pc + '%"></i></div><small class="muted">' + r.submitted + ' of ' + r.total + ' subject sheets submitted</small></div>' +
        (r.uncovered.length ? '<div class="ro">No teacher is assigned for: ' + esc(r.uncovered.join(', ')) + '. Assign teachers under Classes & Subjects.</div>' : '') +
        (wf === 'Open' && !r.ready && boss ? '<div class="ro">Approval unlocks when every subject sheet below is submitted.</div>' : '') +
        '<div class="table-responsive"><table class="table sms-table"><thead><tr><th>Subject</th><th>Section</th><th class="d-none d-md-table-cell">Teacher</th><th>Entered</th><th>Status</th><th class="text-end"></th></tr></thead><tbody class="fade-rows">' + r.pairs.map(function (p, i) {
          return '<tr><td><b>' + esc(p.subjectName) + '</b></td><td>' + esc(p.sectionName) + '</td><td class="d-none d-md-table-cell">' + esc(p.teacherName || '—') + '</td><td>' + p.entered + ' / ' + p.total + '</td><td>' + pill(p.status, p.status === 'Submitted' ? 'green' : p.status === 'Draft' ? 'orange' : '') + '</td><td class="text-end">' +
            (boss && wf === 'Open' && p.status === 'Submitted' ? '<button class="btn btn-sm btn-outline-secondary" data-ro="' + i + '">Reopen</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
      SMS.reveal(a);
      var busy = function (btn, on) { btn.classList.toggle('busy', on); btn.disabled = on; };
      if ($('#rAp')) $('#rAp').onclick = function () {
        if (!confirm('Approve results for ' + r.exam.name + ' (' + r.exam.className + ')?\n\nMarks will be locked. You can still revoke approval later.')) return;
        var btn = this; busy(btn, true); api('results.approve', {examId: R.exam}).then(function (x) { SMS.toast('Results approved for ' + x.students + ' students'); review(); }).catch(function (e) { busy(btn, false); alert(e.message); });
      };
      if ($('#rPu')) $('#rPu').onclick = function () {
        if (!confirm('Publish results for ' + r.exam.name + ' (' + r.exam.className + ')?\n\nTeachers will be able to see them and share result cards with parents.')) return;
        var btn = this; busy(btn, true); api('results.publish', {examId: R.exam}).then(function () { SMS.toast('Results published'); review(); }).catch(function (e) { busy(btn, false); alert(e.message); });
      };
      if ($('#rRv')) $('#rRv').onclick = function () { reason(wf === 'Published' ? 'Unpublish and reopen marking' : 'Revoke approval', 'Reason', function (t) { return api('results.revoke', {examId: R.exam, reason: t}); }); };
      a.onclick = function (e) {
        var b = e.target.closest('[data-ro]'); if (!b) return; var p = r.pairs[Number(b.getAttribute('data-ro'))];
        reason('Reopen ' + p.subjectName + ' (' + p.sectionName + ')', 'Reason for reopening', function (t) { return api('marks.reopen', {examId: R.exam, subjectId: p.subjectId, sectionId: p.sectionId, reason: t}); });
      };
    }).catch(function (e) { a.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
  }
})();
