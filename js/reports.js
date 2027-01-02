/* Reports hub: a catalogue of every report. New reports are built here; existing ones open on their own page. */
(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api, charts = [], R = {}, lk;
  var $ = function (s) { return document.querySelector(s); };
  var pill = function (t, c) { return '<span class="pill ' + (c || '') + '">' + esc(t) + '</span>'; };
  document.addEventListener('sms:signout', function () { R = {}; dc(); });
  function dc() { charts.forEach(function (c) { c.destroy(); }); charts = []; }
  var bar = function (id, labels, sets, stacked) {
    var el = $(id); if (!el) return;
    charts.push(new Chart(el, {type: 'bar', data: {labels: labels, datasets: sets.map(function (s) { return {label: s[0], data: s[1], backgroundColor: s[2], borderRadius: 5}; })},
      options: {maintainAspectRatio: false, plugins: {legend: {display: sets.length > 1, position: 'top'}}, scales: {y: {beginAtZero: true, stacked: !!stacked, grid: {color: '#eef2fb'}}, x: {stacked: !!stacked, grid: {display: false}}}}}));
  };
  var kpis = function (a) { return '<div class="stat-row mb-3">' + a.map(function (k) { return '<div class="kpi ' + (k[2] ? 'k-' + k[2] : '') + '"><b>' + esc(k[0]) + '</b><span>' + esc(k[1]) + '</span></div>'; }).join('') + '</div>'; };
  var table = function (head, rows, o) {
    o = o || {}; return '<div class="table-responsive"><table class="table sms-table' + (o.cls ? ' ' + o.cls : '') + '"><thead><tr>' + head.map(function (h, i) { return '<th' + ((o.num || []).indexOf(i) >= 0 ? ' class="num"' : '') + '>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody class="fade-rows">' +
      (rows.length ? rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td' + ((o.num || []).indexOf(i) >= 0 ? ' class="num"' : '') + '>' + c + '</td>'; }).join('') + '</tr>'; }).join('') : '<tr><td colspan="' + head.length + '" class="text-center muted py-4">Nothing to show.</td></tr>') + (o.total || '') + '</tbody></table></div>';
  };
  var skArea = function (a) { dc(); a.classList.remove('reveal'); a.innerHTML = '<div class="stat-row mb-3">' + SMS.sk.box(58) + '</div>' + SMS.sk.box(200) + '<div style="height:12px"></div>' + SMS.sk.items(3); };
  var skTable = function (n) { return '<table class="table sms-table"><tbody>' + SMS.sk.rows(n || 6, [{k: 't'}, {k: 'who'}, {k: 't'}, {k: 't'}, {k: 't'}, {k: 'pill'}]) + '</tbody></table>'; };

  var CATALOG = [
    {g: 'Students & staff', id: 'enrollment', t: 'Student enrollment', d: 'Students by class, section, gender and status.', i: 'people-fill', c: 'blue', ok: function () { return SMS.can('reports', 'view'); }},
    {g: 'Students & staff', id: 'distribution', t: 'Class-wise distribution', d: 'Number of students in every class and section.', i: 'diagram-3-fill', c: 'teal', ok: function () { return SMS.can('reports', 'view'); }},
    {g: 'Students & staff', id: 'teachers', t: 'Teacher directory', d: 'Teachers with contact details, classes and subjects.', i: 'person-badge-fill', c: 'purple', ok: function () { return SMS.can('teachers', 'view'); }},
    {g: 'Attendance & exams', link: 'attendance', tab: 'daily', t: 'Daily attendance', d: 'Present and absent by class for any date.', i: 'calendar-check-fill', c: 'orange', ok: function () { return SMS.can('attendance', 'view'); }},
    {g: 'Attendance & exams', link: 'attendance', tab: 'monthly', t: 'Monthly attendance', d: 'Attendance percentage for each student.', i: 'calendar-month', c: 'orange', ok: function () { return SMS.can('attendance', 'view'); }},
    {g: 'Attendance & exams', link: 'attendance', tab: 'hist', t: 'Student attendance history', d: 'One student, day by day.', i: 'clock-history', c: 'orange', ok: function () { return SMS.can('attendance', 'view'); }},
    {g: 'Attendance & exams', link: 'results', tab: 'class', t: 'Examination results', d: 'Marks, grades, positions and result cards.', i: 'award-fill', c: 'purple', ok: function () { return SMS.can('results', 'view'); }},
    {g: 'Attendance & exams', id: 'performance', t: 'Class performance', d: 'Pass rate, averages, subjects and top students.', i: 'graph-up-arrow', c: 'blue', ok: function () { return SMS.can('results', 'view'); }},
    {g: 'Finance', link: 'fees', tab: 'report', t: 'Fee collection', d: 'Daily, monthly and yearly collection.', i: 'cash-coin', c: 'green', ok: function () { return SMS.can('fees', 'view'); }},
    {g: 'Finance', link: 'fees', tab: 'due', t: 'Outstanding fees', d: 'Unpaid and part-paid fees by student.', i: 'exclamation-circle-fill', c: 'red', ok: function () { return SMS.can('fees', 'view'); }},
    {g: 'Finance', link: 'finance', tab: 'salrep', t: 'Salary payments', d: 'Paid and unpaid salaries, monthly and yearly.', i: 'wallet2', c: 'teal', ok: function () { return SMS.can('salaries', 'view'); }},
    {g: 'Finance', link: 'finance', tab: 'exprep', t: 'School expenses', d: 'Expenses by category and period.', i: 'receipt', c: 'orange', ok: function () { return SMS.can('expenses', 'view'); }},
    {g: 'Finance', link: 'finance', tab: 'summary', t: 'Income & expenditure', d: 'What came in, what went out, and the balance.', i: 'bar-chart-fill', c: 'green', ok: function () { return SMS.can('expenses', 'view'); }},
    {g: 'System', id: 'activity', t: 'User activity', d: 'Who did what, and how often.', i: 'activity', c: 'blue', ok: function () { return SMS.can('logs', 'view'); }}
  ];

  SMS.views.reports = function () {
    dc(); SMS.view().innerHTML = '<div id="rHub"></div>';
    SMS.lookups().then(function (l) { lk = l; if (R.open) open(R.open); else catalog(); }).catch(SMS.fail);
  };
  function catalog() {
    dc(); R.open = null; var h = $('#rHub'), last = '', out = '';
    CATALOG.filter(function (x) { return x.ok(); }).forEach(function (x) {
      if (x.g !== last) { out += (last ? '</div>' : '') + '<div class="rgroup">' + esc(x.g) + '</div><div class="rcat">'; last = x.g; }
      out += '<button class="rcard" ' + (x.link ? 'data-go="' + x.link + '" data-tab="' + x.tab + '"' : 'data-r="' + x.id + '"') + '><span class="ico c-' + x.c + '"><i class="bi bi-' + x.i + '"></i></span><span><b>' + esc(x.t) + '</b><small>' + esc(x.d) + '</small></span></button>';
    });
    h.innerHTML = out + '</div>'; SMS.reveal(h);
    h.onclick = function (e) { var c = e.target.closest('[data-r]'); if (c) open(c.getAttribute('data-r')); };
  }
  function open(id) {
    dc(); R.open = id; var item = CATALOG.filter(function (x) { return x.id === id; })[0]; if (!item || !item.ok()) return catalog();
    var h = $('#rHub'); h.classList.remove('reveal');
    h.innerHTML = '<button class="btn btn-outline-secondary btn-sm back-btn no-print" id="rBack"><i class="bi bi-arrow-left"></i> All reports</button><section class="panel"><div class="print-only"><h3>' + esc(SMS.school.schoolName) + '</h3><div>' + esc(item.t) + '</div></div>' +
      '<div class="cls-head no-print"><h3><i class="bi bi-' + item.i + '"></i>' + esc(item.t) + '</h3></div><div class="toolbar no-print" id="rBar"></div><div id="rA"></div></section>';
    $('#rBack').onclick = catalog; SMS.reveal(h);
    ({enrollment: enrollment, distribution: distribution, teachers: teachers, performance: performance, activity: activity})[id]();
  }
  var actions = function () { return SMS.pdfBtn('rPdf') + '<button class="btn btn-outline-primary no-print" id="rPr"><i class="bi bi-printer"></i> Print</button>'; };
  var wirePrint = function () { $('#rPr').onclick = function () { window.print(); }; };
  var clsOpts = function (sel, blank) { return SMS.options(lk.classes.map(function (c) { return [c.classId, c.name]; }), sel || '', blank); };
  var secOpts = function (cid, sel) { return SMS.options(lk.sections.filter(function (x) { return x.classId === cid; }).map(function (x) { return [x.sectionId, 'Section ' + x.name]; }), sel || '', 'All sections'); };

  // ---------- student enrollment ----------
  function enrollment() {
    var f = R.en = R.en || {page: 1}; f.page = f.page || 1;
    $('#rBar').innerHTML = '<div class="search"><i class="bi bi-search"></i><input id="eq" class="form-control" placeholder="Search name or ID" aria-label="Search students" value="' + esc(f.q || '') + '"></div><select id="ec" class="form-select" aria-label="Class">' + clsOpts(f.classId, 'All classes') + '</select>' +
      '<select id="es" class="form-select" aria-label="Section">' + (f.classId ? secOpts(f.classId, f.sectionId) : '<option value="">All sections</option>') + '</select><select id="et" class="form-select" aria-label="Status">' + SMS.options([['Active', 'Active'], ['Inactive', 'Inactive']], f.status || '', 'All status') + '</select><span class="ms-auto d-flex gap-2">' + actions() + '</span>';
    wirePrint();
    var go = function () { if (!$('#eq')) return; f.q = $('#eq').value.trim(); f.classId = $('#ec').value; f.sectionId = $('#es').value; f.status = $('#et').value; f.page = 1; load(); };
    $('#eq').oninput = SMS.debounce(go, 300); $('#ec').onchange = function () { $('#es').innerHTML = this.value ? secOpts(this.value) : '<option value="">All sections</option>'; go(); }; ['#es', '#et'].forEach(function (s) { $(s).onchange = go; });
    $('#rPdf').onclick = function () {
      SMS.run(this, function () { return SMS.fetchAll('reports.enrollment', f, 60).then(function (r) { var s = r.first.summary;
        SMS.pdf.exportReport({title: 'Student enrollment', subtitle: ['Total ' + s.total + ' | Active ' + s.active + ' | Inactive ' + s.inactive + ' | Male ' + s.male + ' | Female ' + s.female],
          sections: [{title: 'Summary by class', head: ['Class', 'Total', 'Active', 'Male', 'Female'], align: ['l', 'r', 'r', 'r', 'r'], rows: r.first.byClass.map(function (x) { return [x.className, x.total, x.active, x.male, x.female]; })},
            {title: 'Students', head: ['ID', 'Name', 'Class', 'Section', 'Roll', 'Gender', 'Status', 'Guardian', 'Phone'], widths: [1.2, 2.4, 1.2, 1, .8, 1, 1, 2.2, 1.8], align: ['l', 'l', 'l', 'l', 'r'],
              rows: r.rows.map(function (x) { return [x.studentId, x.name, x.className, x.sectionName, x.roll, x.gender, x.status, x.guardian, x.phone]; })}]}); }); });
    };
    load();
    function load() {
      var a = $('#rA'); skArea(a); a.insertAdjacentHTML('beforeend', '');
      api('reports.enrollment', f).then(function (r) {
        var s = r.summary;
        a.innerHTML = kpis([[s.total, 'Students'], [s.active, 'Active', 'teal'], [s.inactive, 'Inactive', 'red'], [s.male, 'Male'], [s.female, 'Female', 'orange']]) + (r.byClass.length ? '<div class="chartbox" style="height:230px"><canvas id="eCh"></canvas></div>' : '') +
          '<div class="sec-t"><i class="bi bi-list-ul"></i>Students</div>' + table(['ID', 'Student', 'Class', 'Roll', 'Gender', 'Status'], r.rows.map(function (x) { return [esc(x.studentId), '<b>' + esc(x.name) + '</b>', esc(x.className) + ' · ' + esc(x.sectionName), x.roll, esc(x.gender), pill(x.status, x.status === 'Active' ? 'green' : 'red')]; })) + '<div id="ePg" class="mt-2 no-print"></div>';
        SMS.reveal(a); SMS.pager($('#ePg'), r, function (p) { f.page = p; load(); });
        bar('#eCh', r.byClass.map(function (x) { return x.className; }), [['Male', r.byClass.map(function (x) { return x.male; }), '#1565e8'], ['Female', r.byClass.map(function (x) { return x.female; }), '#f08a00']], true);
      }).catch(function (e) { a.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
    }
  }

  // ---------- class-wise distribution ----------
  function distribution() {
    $('#rBar').innerHTML = '<span class="ms-auto d-flex gap-2">' + actions() + '</span>'; wirePrint();
    var a = $('#rA'); skArea(a);
    api('reports.distribution').then(function (r) {
      var T = r.totals;
      a.innerHTML = kpis([[T.total, 'Active students'], [r.rows.length, 'Sections', 'teal'], [T.male, 'Male'], [T.female, 'Female', 'orange']]) + '<div class="chartbox" style="height:230px"><canvas id="dCh"></canvas></div>' +
        table(['Class', 'Section', 'Class teacher', 'Students', 'Male', 'Female'], r.rows.map(function (x) { return [esc(x.className), esc(x.sectionName), x.classTeacher ? '<div class="who">' + SMS.avatar(x.classTeacher, 'sm', x.classTeacherId) + '<div>' + esc(x.classTeacher) + '</div></div>' : '<span class="muted">—</span>', x.total, x.male, x.female]; }),
          {num: [3, 4, 5], total: '<tr class="tot"><td colspan="3">Total</td><td class="num">' + T.total + '</td><td class="num">' + T.male + '</td><td class="num">' + T.female + '</td></tr>'});
      SMS.reveal(a); bar('#dCh', r.rows.map(function (x) { return x.className.replace(/^Class\s*/i, '') + '-' + x.sectionName; }), [['Students', r.rows.map(function (x) { return x.total; }), '#0aa58f']]);
      $('#rPdf').onclick = function () { SMS.run(this, function () { SMS.pdf.exportReport({title: 'Class-wise student distribution', subtitle: ['Active students only'], sections: [{head: ['Class', 'Section', 'Class teacher', 'Students', 'Male', 'Female'], widths: [1.4, 1, 2.6, 1, 1, 1], align: ['l', 'l', 'l', 'r', 'r', 'r'],
        rows: r.rows.map(function (x) { return [x.className, x.sectionName, x.classTeacher, x.total, x.male, x.female]; }), total: ['Total', '', '', T.total, T.male, T.female]}]}); }); };
    }).catch(function (e) { a.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
  }

  // ---------- teacher directory ----------
  function teachers() {
    var f = R.tc = R.tc || {page: 1}; f.page = f.page || 1;
    $('#rBar').innerHTML = '<div class="search"><i class="bi bi-search"></i><input id="tq" class="form-control" placeholder="Search name or ID" aria-label="Search teachers" value="' + esc(f.q || '') + '"></div><select id="td" class="form-select" aria-label="Designation"><option value="">All designations</option></select>' +
      '<select id="tc" class="form-select" aria-label="Class">' + clsOpts(f.classId, 'All classes') + '</select><select id="tj" class="form-select" aria-label="Subject">' + SMS.options(lk.subjects.map(function (s) { return [s.subjectId, s.name]; }), f.subjectId || '', 'All subjects') + '</select>' +
      '<select id="tst" class="form-select" aria-label="Status">' + SMS.options([['Active', 'Active'], ['Inactive', 'Inactive']], f.status || '', 'All status') + '</select><span class="ms-auto d-flex gap-2">' + actions() + '</span>'; wirePrint();
    var go = function () { if (!$('#tq')) return; f.q = $('#tq').value.trim(); f.designation = $('#td').value; f.classId = $('#tc').value; f.subjectId = $('#tj').value; f.status = $('#tst').value; f.page = 1; load(); };
    $('#tq').oninput = SMS.debounce(go, 300); ['#td', '#tc', '#tj', '#tst'].forEach(function (s) { $(s).onchange = go; });
    $('#rPdf').onclick = function () {
      SMS.run(this, function () { return SMS.fetchAll('reports.teachers', f, 20).then(function (r) { var sal = r.first.showSalary;
        SMS.pdf.exportReport({title: 'Teacher directory', subtitle: [r.first.summary.total + ' teachers'], sections: [{head: ['ID', 'Name', 'Designation', 'Phone', 'Email', 'Qualification', 'Joined', 'Classes', 'Subjects'].concat(sal ? ['Salary'] : []).concat(['Status']),
          widths: [1, 2, 1.6, 1.6, 2.2, 1.4, 1.3, 1.8, 1.8].concat(sal ? [1.1] : []).concat([.9]), align: ['l', 'l', 'l', 'l', 'l', 'l', 'l', 'l', 'l'].concat(sal ? ['r'] : []),
          rows: r.rows.map(function (x) { return [x.teacherId, x.name, x.designation, x.phone, x.email, x.qualification, SMS.pretty(x.joiningDate), x.sections.join(', '), x.subjects.join(', ')].concat(sal ? [SMS.bdt(x.baseSalary)] : []).concat([x.status]); })}]}); }); });
    };
    load();
    function load() {
      var a = $('#rA'); skArea(a);
      api('reports.teachers', f).then(function (r) {
        var d = $('#td'); if (d.options.length <= 1) d.innerHTML = SMS.options(r.designations.map(function (x) { return [x, x]; }), f.designation || '', 'All designations');
        var ch = function (arr) { return arr.length ? '<div class="chips">' + arr.map(function (x) { return '<span class="chip2">' + esc(x) + '</span>'; }).join('') + '</div>' : '<span class="muted">—</span>'; };
        a.innerHTML = kpis([[r.summary.total, 'Teachers'], [r.summary.active, 'Active', 'teal']]) + table(['Teacher', 'Designation', 'Contact', 'Classes', 'Subjects'].concat(r.showSalary ? ['Base salary'] : []).concat(['Status']), r.rows.map(function (x) {
          return ['<div class="who">' + SMS.avatar(x.name, 'sm', x.teacherId) + '<div><b>' + esc(x.name) + '</b><small>' + esc(x.teacherId) + ' · ' + esc(x.qualification) + '</small></div></div>', esc(x.designation), esc(x.phone) + '<small>' + esc(x.email) + '</small>', ch(x.sections), ch(x.subjects)].concat(r.showSalary ? [SMS.taka(x.baseSalary)] : []).concat([pill(x.status, x.status === 'Active' ? 'green' : 'red')]); }),
          {num: r.showSalary ? [5] : []}) + '<div id="tPg" class="mt-2 no-print"></div>';
        SMS.reveal(a); SMS.pager($('#tPg'), r, function (p) { f.page = p; load(); });
      }).catch(function (e) { a.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
    }
  }

  // ---------- class performance ----------
  function performance() {
    $('#rBar').innerHTML = '<select id="pe" class="form-select" aria-label="Examination" style="min-width:260px"><option>Loading…</option></select><span class="ms-auto d-flex gap-2">' + actions() + '</span>'; wirePrint();
    var a = $('#rA'); skArea(a);
    api('exams.list', {}).then(function (r) {
      var rows = r.rows.filter(function (e) { return SMS.user.role === 'teacher' ? e.workflow === 'Published' : e.subjects > 0 && e.sched !== 'Upcoming'; });
      if (!rows.length) { $('#pe').innerHTML = '<option>None</option>'; a.innerHTML = '<p class="empty">' + (SMS.user.role === 'teacher' ? 'No results have been published for your classes yet.' : 'No examinations with marks yet.') + '</p>'; return; }
      if (!rows.some(function (e) { return e.examId === R.exam; })) R.exam = rows[0].examId;
      $('#pe').innerHTML = SMS.options(rows.map(function (e) { return [e.examId, e.name + ' · ' + e.className + (e.workflow !== 'Published' ? ' (' + (e.workflow === 'Open' ? 'provisional' : 'approved') + ')' : '')]; }), R.exam);
      $('#pe').onchange = function () { R.exam = this.value; load(); }; load();
    }).catch(function (e) { a.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
    function load() {
      skArea(a);
      api('reports.performance', {examId: R.exam}).then(function (r) {
        var s = r.summary, pc = function (v) { return v === '' ? '—' : v + '%'; };
        a.innerHTML = (r.exam.provisional ? '<div class="ro">Provisional: based on the marks entered so far. Results are not approved.</div>' : '') +
          kpis([[s.appeared + ' / ' + s.students, 'Students with full marks'], [pc(s.passRate), 'Pass rate', 'teal'], [pc(s.avgPct), 'Average percentage'], [s.avgGpa === '' ? '—' : s.avgGpa, 'Average GPA', 'orange']]) +
          '<div class="two"><div class="chartbox" style="height:220px"><canvas id="pCh1"></canvas></div><div class="chartbox" style="height:220px"><canvas id="pCh2"></canvas></div></div>' +
          '<div class="sec-t"><i class="bi bi-diagram-3"></i>By section</div>' + table(['Section', 'Students', 'Appeared', 'Passed', 'Failed', 'Pass rate', 'Avg %', 'Avg GPA'], r.bySection.map(function (x) { return [esc(x.sectionName), x.students, x.appeared, x.passed, x.failed, pc(x.passRate), pc(x.avgPct), x.avgGpa === '' ? '—' : x.avgGpa]; }), {num: [1, 2, 3, 4, 5, 6, 7]}) +
          '<div class="sec-t"><i class="bi bi-book"></i>By subject</div>' + table(['Subject', 'Marks entered', 'Average', 'Highest', 'Pass rate'], r.bySubject.map(function (x) { return [esc(x.name), x.entered, x.average === '' ? '—' : x.average + ' / ' + x.maxMarks, x.highest === '' ? '—' : x.highest, pc(x.passRate)]; }), {num: [1, 2, 3, 4]}) +
          '<div class="sec-t"><i class="bi bi-trophy"></i>Top students</div>' + table(['Position', 'Student', 'Section', 'Total', '%', 'GPA', 'Grade'], r.top.map(function (x) { return ['<b>' + x.rank + '</b>', esc(x.name), esc(x.sectionName), x.total, x.percentage + '%', Number(x.gpa).toFixed(2), esc(x.grade)]; }), {num: [3, 4, 5]});
        SMS.reveal(a);
        bar('#pCh1', r.bySubject.map(function (x) { return x.name; }), [['Average % of full marks', r.bySubject.map(function (x) { return x.average === '' ? 0 : Math.round(x.average / x.maxMarks * 1000) / 10; }), '#1565e8']]);
        bar('#pCh2', r.grades.map(function (g) { return g.grade; }), [['Students', r.grades.map(function (g) { return g.count; }), '#7b4df0']]);
        $('#rPdf').onclick = function () { SMS.run(this, function () {
          SMS.pdf.exportReport({title: 'Class performance: ' + r.exam.name + ' (' + r.exam.className + ')', subtitle: [(r.exam.provisional ? 'PROVISIONAL (not approved) | ' : '') + 'Appeared ' + s.appeared + ' of ' + s.students + ' | Pass rate ' + pc(s.passRate) + ' | Average ' + pc(s.avgPct) + ' | Average GPA ' + (s.avgGpa === '' ? '-' : s.avgGpa)],
            sections: [{title: 'By section', head: ['Section', 'Students', 'Appeared', 'Passed', 'Failed', 'Pass rate', 'Avg %', 'Avg GPA'], align: ['l', 'r', 'r', 'r', 'r', 'r', 'r', 'r'], rows: r.bySection.map(function (x) { return [x.sectionName, x.students, x.appeared, x.passed, x.failed, pc(x.passRate), pc(x.avgPct), x.avgGpa]; })},
              {title: 'By subject', head: ['Subject', 'Marks entered', 'Average', 'Highest', 'Pass rate'], align: ['l', 'r', 'r', 'r', 'r'], rows: r.bySubject.map(function (x) { return [x.name, x.entered, x.average === '' ? '-' : x.average + ' / ' + x.maxMarks, x.highest, pc(x.passRate)]; })},
              {title: 'Grade distribution', head: ['Grade', 'Students'], align: ['l', 'r'], widths: [1, 1], rows: r.grades.map(function (g) { return [g.grade, g.count]; })},
              {title: 'Top students', head: ['Position', 'Student', 'Section', 'Total', '%', 'GPA', 'Grade'], align: ['l', 'l', 'l', 'r', 'r', 'r', 'l'], rows: r.top.map(function (x) { return [x.rank, x.name, x.sectionName, x.total, x.percentage + '%', Number(x.gpa).toFixed(2), x.grade]; })}]}); }); };
      }).catch(function (e) { a.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
    }
  }

  // ---------- user activity ----------
  function activity() {
    R.act = R.act || {type: 'monthly', value: ''};
    $('#rBar').innerHTML = '<span id="rPc" class="d-flex gap-2 flex-wrap"></span><span class="ms-auto d-flex gap-2">' + actions() + '</span>'; wirePrint();
    SMS.periodControls($('#rPc'), R.act, ['daily', 'monthly', 'yearly'], load); load();
    function load() {
      var a = $('#rA'); skArea(a);
      api('reports.activity', R.act).then(function (r) {
        a.innerHTML = kpis([[r.total, 'Actions recorded'], [r.byUser.length, 'Active users', 'teal'], [r.byModule.length, 'Modules used', 'orange']]) + (r.series.labels.length ? '<div class="chartbox" style="height:220px"><canvas id="aCh"></canvas></div>' : '') +
          '<div class="two"><div><div class="sec-t">By user</div>' + table(['User', 'Role', 'Actions', 'Last activity'], r.byUser.map(function (x) { return ['<div class="who">' + SMS.avatar(x.name, 'sm', x.userId) + '<div><b>' + esc(x.name) + '</b></div></div>', esc(x.role), x.count, '<small style="display:block">' + esc(x.lastAction || '') + '</small>']; }), {num: [2]}) +
          '</div><div><div class="sec-t">By module</div>' + table(['Module', 'Actions'], r.byModule.map(function (x) { return [esc(x.name), x.count]; }), {num: [1]}) + '</div></div>';
        SMS.reveal(a); if (r.series.labels.length) bar('#aCh', r.series.labels, [['Actions', r.series.data, '#1565e8']]);
        $('#rPdf').onclick = function () { SMS.run(this, function () { SMS.pdf.exportReport({title: 'User activity', subtitle: [(R.act.type === 'daily' ? 'Date ' : R.act.type === 'monthly' ? 'Month ' : 'Year ') + R.act.value + ' | ' + r.total + ' actions'],
          sections: [{title: 'By user', head: ['User', 'Role', 'Actions', 'Last action'], widths: [2, 1.2, .8, 3.5], align: ['l', 'l', 'r', 'l'], rows: r.byUser.map(function (x) { return [x.name, x.role, x.count, x.lastAction || '']; })},
            {title: 'By module', head: ['Module', 'Actions'], widths: [3, 1], align: ['l', 'r'], rows: r.byModule.map(function (x) { return [x.name, x.count]; })}]}); }); };
      }).catch(function (e) { a.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
    }
  }
})();
