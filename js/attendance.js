(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api, lk, tab, M = {}, cur, marks, dirty, seq = 0;
  document.addEventListener('sms:signout', function () { M = {}; cur = null; marks = {}; dirty = false; });   // do not carry one user's selections to the next
  var STAT = [['Present', 'P'], ['Absent', 'A'], ['Late', 'L'], ['Leave', 'Lv']];
  var PILL = {Present: 'green', Absent: 'red', Late: 'orange', Leave: 'purple'};
  var $ = function (s) { return document.querySelector(s); };
  var canMark = function () { return SMS.can('attendance', 'mark') || SMS.can('attendance', 'correct'); };
  var pad = function (n) { return ('0' + n).slice(-2); };
  var ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  function lastSchoolDay() { var d = new Date(); while (d.getDay() === 5 || d.getDay() === 6) d.setDate(d.getDate() - 1); return ymd(d); }   // Fri/Sat = weekend
  function pretty(date) { return new Date(date + 'T00:00:00').toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'}); }
  function weekday(date) { return new Date(date + 'T00:00:00').toLocaleDateString('en-GB', {weekday: 'short'}); }
  var classWord = function (n) { return /^class\s/i.test(n) ? n : 'Class ' + n; };
  var pctPill = function (p) { return '<span class="pill ' + (p >= 90 ? 'green' : p >= 75 ? '' : 'red') + '">' + p + '%</span>'; };
  var statPill = function (s) { return '<span class="pill ' + (PILL[s] || '') + '">' + esc(s) + '</span>'; };

  SMS.views.attendance = function () {
    tab = ['mark', 'daily', 'monthly', 'hist'].indexOf(SMS.opts.tab) >= 0 ? SMS.opts.tab : 'mark'; dirty = false;
    var tabs = [['mark', canMark() ? 'Take attendance' : 'Class attendance'], ['daily', 'Daily report'], ['monthly', 'Monthly report'], ['hist', 'Student history']];
    SMS.view().innerHTML = '<div class="tabs no-print" role="tablist">' + tabs.map(function (t) { return '<button role="tab" data-t="' + t[0] + '"' + (t[0] === tab ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') +
      '</div><div id="aBody"><section class="panel">' + SMS.sk.toolbar(3, false) + SMS.sk.items(6) + '</section></div>';
    SMS.view().querySelector('.tabs').onclick = function (e) {
      var b = e.target.closest('[data-t]'); if (!b || b.getAttribute('data-t') === tab) return;
      if (dirty && !confirm('Discard unsaved attendance changes?')) return;
      tab = b.getAttribute('data-t'); this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); show();
    };
    SMS.presets.preload();
    SMS.lookups().then(function (l) { lk = l; show(); }).catch(SMS.fail);
  };
  function show() {
    dirty = false; seq++; var b = $('#aBody'); b.classList.remove('reveal');
    if (!lk.sections.length) { b.innerHTML = '<section class="panel"><p class="empty">No classes are available to you yet.</p></section>'; return; }
    ({mark: markTab, daily: dailyTab, monthly: monthlyTab, hist: histTab})[tab](b);
  }

  // ---------- shared pickers ----------
  function secOpts(cid, sel, blank) { return SMS.options(lk.sections.filter(function (x) { return !cid || x.classId === cid; }).map(function (x) { return [x.sectionId, 'Section ' + x.name]; }), sel, blank); }
  function clsOpts(sel, blank) { return SMS.options(lk.classes.map(function (c) { return [c.classId, c.name]; }), sel, blank); }
  function sectionOf(id) { return lk.sections.filter(function (x) { return x.sectionId === id; })[0]; }
  function printHead(title) { return '<div class="print-only"><h3>' + esc(SMS.school.schoolName) + '</h3><div>' + esc(title) + '</div></div>'; }
  function table(head, body) { return '<div class="table-responsive"><table class="table sms-table"><thead><tr>' + head + '</tr></thead><tbody class="fade-rows">' + body + '</tbody></table></div>'; }
  function tableSk(n, cols) { return '<table class="table sms-table"><tbody>' + SMS.sk.rows(n, cols) + '</tbody></table>'; }

  // ---------- take attendance ----------
  function markTab(b) {
    if (!sectionOf(M.sectionId)) M.sectionId = lk.sections[0].sectionId;
    if (!M.date) M.date = lastSchoolDay();
    var sec = sectionOf(M.sectionId);
    b.innerHTML = '<section class="panel"><div class="toolbar no-print"><select id="mc" class="form-select" aria-label="Class">' + clsOpts(sec.classId) + '</select><select id="ms" class="form-select" aria-label="Section">' + secOpts(sec.classId, M.sectionId) +
      '</select><input type="date" id="md" class="form-control" style="width:auto" max="' + ymd(new Date()) + '" value="' + M.date + '" aria-label="Attendance date"></div><div id="mArea"></div></section>';
    var mc = $('#mc'), ms = $('#ms'), md = $('#md');
    var change = function (fn) { if (dirty && !confirm('Discard unsaved attendance changes?')) { var s = sectionOf(M.sectionId); mc.value = s.classId; ms.innerHTML = secOpts(s.classId, M.sectionId); md.value = M.date; return; } fn(); loadMark(); };
    mc.onchange = function () { change(function () { ms.innerHTML = secOpts(mc.value, ''); M.sectionId = ms.value; }); };
    ms.onchange = function () { change(function () { M.sectionId = ms.value; }); };
    md.onchange = function () { if (!md.value) { md.value = M.date; return; } change(function () { M.date = md.value; }); };
    loadMark();
  }
  function loadMark() {
    var a = $('#mArea'), mine = ++seq; a.classList.remove('reveal');
    a.innerHTML = '<div class="att-bar">' + SMS.sk.box(30, '320px') + '</div>' + SMS.sk.items(8);
    api('attendance.get', {sectionId: M.sectionId, date: M.date}).then(function (r) {
      if (mine !== seq) return; cur = r; marks = {}; dirty = false; r.rows.forEach(function (x) { if (x.status) marks[x.studentId] = x.status; }); renderMark();
    }).catch(function (e) { if (mine === seq) a.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
  }
  function rowHtml(x) {
    var wa = SMS.can('comms', 'create') ? '<button class="rb wa' + (marks[x.studentId] === 'Absent' ? '' : ' d-none') + '" data-wa="' + x.studentId + '" title="WhatsApp parent" aria-label="WhatsApp parent of ' + esc(x.name) + '"><i class="bi bi-whatsapp"></i></button>' : '';
    return '<div class="att-row" data-id="' + x.studentId + '"><div class="who">' + SMS.avatar(x.name) + '<div><b>' + esc(x.name) + '</b><small>Roll ' + x.roll + '</small></div></div>' + wa +
      '<div class="seg" role="radiogroup" aria-label="Attendance for ' + esc(x.name) + '">' + STAT.map(function (s) {
        var on = marks[x.studentId] === s[0];
        return '<button type="button" role="radio" aria-checked="' + on + '" data-s="' + s[0] + '" class="' + (on ? 'on' : '') + '" title="' + s[0] + '"' + (cur.canEdit ? '' : ' disabled') + '><span class="w">' + s[0] + '</span><span class="l">' + s[1] + '</span></button>'; }).join('') + '</div></div>';
  }
  function banner() {
    $('#aBan').innerHTML = !cur.canEdit ? '<div class="ro">' + esc(cur.reason) + '</div>' : cur.saved ? '<div class="ro ok"><i class="bi bi-check-circle-fill"></i> Attendance is already saved for this date. Saving again updates it.</div>' : '';
  }
  function sum() {
    var c = {Present: 0, Absent: 0, Late: 0, Leave: 0}, un = 0;
    cur.rows.forEach(function (x) { var s = marks[x.studentId]; if (s) c[s]++; else un++; });
    $('#aSum').innerHTML = '<span class="att-chip p">Present ' + c.Present + '</span><span class="att-chip a">Absent ' + c.Absent + '</span><span class="att-chip l">Late ' + c.Late + '</span><span class="att-chip v">Leave ' + c.Leave + '</span>' + (un ? '<span class="att-chip">Not marked ' + un + '</span>' : '');
    var h = $('#aHint'); if (h) h.textContent = un ? un + ' student' + (un === 1 ? '' : 's') + ' not marked yet' : 'All students marked';
  }
  function renderMark() {
    var a = $('#mArea'), r = cur;
    a.innerHTML = '<div id="aBan"></div><div class="att-bar"><div class="att-sum" id="aSum"></div>' + (r.canEdit && r.rows.length ? '<button class="btn btn-sm btn-outline-success ms-auto" id="allP"><i class="bi bi-check2-all"></i> Mark all present</button>' : '') + '</div>' +
      '<div id="aRows">' + (r.rows.length ? r.rows.map(rowHtml).join('') : '<p class="empty">This section has no active students.</p>') + '</div>' +
      (r.canEdit && r.rows.length ? '<div class="save-bar no-print"><span id="aHint" class="muted"></span><button class="btn btn-primary btn-s" id="aSave"><span class="spin" aria-hidden="true"></span><span>Save attendance</span></button></div>' : '');
    SMS.reveal(a); banner(); sum();
    var rows = $('#aRows');
    rows.onclick = function (e) {
      var s = e.target.closest('[data-s]'), w = e.target.closest('[data-wa]');
      if (s && cur.canEdit) {
        var row = s.closest('.att-row'), id = row.getAttribute('data-id'); marks[id] = s.getAttribute('data-s'); dirty = true; row.classList.remove('miss');
        row.querySelectorAll('[data-s]').forEach(function (x) { var on = x === s; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
        var wb = row.querySelector('.wa'); if (wb) wb.classList.toggle('d-none', marks[id] !== 'Absent'); sum();
      }
      if (w) { var x = cur.rows.filter(function (y) { return y.studentId === w.getAttribute('data-wa'); })[0]; waAbsent(x, cur.className, cur.date, (sectionOf(cur.sectionId) || {}).name); }
    };
    var all = $('#allP'); if (all) all.onclick = function () { cur.rows.forEach(function (x) { marks[x.studentId] = 'Present'; }); dirty = true; rows.innerHTML = cur.rows.map(rowHtml).join(''); sum(); };
    var sv = $('#aSave'); if (sv) sv.onclick = save;
  }
  // Prefilled draft only: WhatsApp opens, the teacher reviews/edits and presses Send. Nothing is sent by the system.
  function waAbsent(x, className, date, section) {
    var standard = 'Dear Parent/Guardian, this is to inform you that your child ' + x.name + ' of ' + classWord(className) + ' was marked absent on ' + pretty(date) + '. Please contact the school if you need any clarification. Thank you.';
    SMS.presets.pick('absence', {student_name: x.name, 'class': classWord(className), section: section || '', roll: x.roll, date: pretty(date)}, standard, function (message) {
      SMS.openWhatsApp({phone: x.whatsapp, targetType: 'student', targetId: x.studentId, category: 'Absence notice', message: message});
    });
  }
  function save() {
    var un = cur.rows.filter(function (x) { return !marks[x.studentId]; });
    if (un.length) {
      un.forEach(function (x) { var r = document.querySelector('.att-row[data-id="' + x.studentId + '"]'); if (r) r.classList.add('miss'); });
      var f = document.querySelector('.att-row.miss'); if (f && f.scrollIntoView) f.scrollIntoView({block: 'center', behavior: 'smooth'});
      return SMS.toast('Mark every student first (' + un.length + ' left).');
    }
    var b = $('#aSave'); b.classList.add('busy'); b.disabled = true; b.setAttribute('aria-busy', 'true');
    api('attendance.save', {sectionId: cur.sectionId, date: cur.date, marks: cur.rows.map(function (x) { return {studentId: x.studentId, status: marks[x.studentId]}; })}).then(function (r) {
      cur.saved = true; dirty = false; banner(); SMS.toast('Attendance saved' + (r.updated ? ' (' + r.updated + ' corrected)' : ''));
    }).catch(function (e) { SMS.toast(e.message); }).then(function () { b.classList.remove('busy'); b.disabled = false; b.setAttribute('aria-busy', 'false'); });
  }

  // ---------- daily report ----------
  function dailyTab(b) {
    M.dDate = M.dDate || lastSchoolDay(); M.dClass = M.dClass || ''; M.dSec = M.dSec || '';
    b.innerHTML = '<section class="panel">' + printHead('Daily attendance report') + '<div class="toolbar no-print"><input type="date" id="dd" class="form-control" style="width:auto" max="' + ymd(new Date()) + '" value="' + M.dDate + '" aria-label="Date">' +
      '<select id="dc" class="form-select" aria-label="Class">' + clsOpts(M.dClass, 'All classes') + '</select><select id="ds" class="form-select" aria-label="Section">' + secOpts(M.dClass, M.dSec, 'All sections') + '</select>' +
      '<span class="ms-auto d-flex gap-2">' + SMS.pdfBtn('xp') + '<button class="btn btn-outline-primary" id="pr"><i class="bi bi-printer"></i> Print</button></span></div><div id="dArea"></div></section>';
    $('#dd').onchange = function () { if (this.value) { M.dDate = this.value; loadDaily(); } };
    $('#dc').onchange = function () { M.dClass = this.value; M.dSec = ''; $('#ds').innerHTML = secOpts(M.dClass, '', 'All sections'); loadDaily(); };
    $('#ds').onchange = function () { M.dSec = this.value; loadDaily(); };
    $('#pr').onclick = function () { window.print(); };
    loadDaily();
  }
  function loadDaily() {
    var a = $('#dArea'), mine = ++seq; a.classList.remove('reveal'); a.innerHTML = tableSk(6, [{k: 't'}, {k: 't'}, {k: 't'}, {k: 't'}, {k: 't'}, {k: 't'}, {k: 't'}, {k: 'pill'}]);
    api('attendance.daily', {date: M.dDate, classId: M.dClass, sectionId: M.dSec}).then(function (r) {
      if (mine !== seq) return;
      var T = r.totals, wa = SMS.can('comms', 'create');
      var xp = $('#xp'); if (xp) xp.onclick = function () { SMS.run(this, function () { SMS.pdf.exportReport({title: 'Daily attendance report', subtitle: ['Date: ' + SMS.pretty(r.date) + (r.weekend ? ' (weekend)' : '')],
        sections: [{head: ['Class', 'Section', 'Students', 'Present', 'Absent', 'Late', 'Leave', '%', 'Status'], align: ['l', 'l', 'r', 'r', 'r', 'r', 'r', 'r', 'l'],
          rows: r.rows.map(function (x) { return [x.className, x.sectionName, x.total, x.present, x.absent, x.late, x.leave, x.marked ? x.percent + '%' : '-', x.done ? 'Done' : x.marked ? 'Partial' : 'Pending']; }), total: ['Total', '', T.total, T.present, T.absent, T.late, T.leave, T.marked ? T.percent + '%' : '-', '']},
          {title: 'Absent students (' + r.absentees.length + ')', head: ['Student', 'ID', 'Class', 'Roll'], widths: [3, 1.4, 1.6, .8], align: ['l', 'l', 'l', 'r'], rows: r.absentees.map(function (x) { return [x.name, x.studentId, x.className + ' ' + x.sectionName, x.roll]; })}]}); }); };
      a.innerHTML = (r.weekend ? '<div class="ro">Friday and Saturday are weekends. No attendance is taken.</div>' : '') +
        table('<th>Class</th><th>Section</th><th>Students</th><th>Present</th><th>Absent</th><th>Late</th><th>Leave</th><th>%</th><th>Status</th>',
          (r.rows.length ? r.rows.map(function (x) { return '<tr><td>' + esc(x.className) + '</td><td>' + esc(x.sectionName) + '</td><td>' + x.total + '</td><td>' + x.present + '</td><td>' + x.absent + '</td><td>' + x.late + '</td><td>' + x.leave + '</td><td>' + (x.marked ? pctPill(x.percent) : '—') + '</td><td>' +
            (x.done ? '<span class="pill green">Done</span>' : x.marked ? '<span class="pill orange">Partial</span>' : '<span class="pill red">Pending</span>') + '</td></tr>'; }).join('') +
            '<tr class="tot"><td colspan="2">Total</td><td>' + T.total + '</td><td>' + T.present + '</td><td>' + T.absent + '</td><td>' + T.late + '</td><td>' + T.leave + '</td><td>' + (T.marked ? pctPill(T.percent) : '—') + '</td><td></td></tr>' : '<tr><td colspan="9" class="text-center muted py-4">No sections to show.</td></tr>')) +
        '<div class="sec-t"><i class="bi bi-person-x"></i>Absent students (' + r.absentees.length + ')</div>' +
        (r.absentees.length ? table('<th>Student</th><th>Class</th><th>Roll</th><th class="no-print text-end"></th>', r.absentees.map(function (x) {
          return '<tr><td><div class="who">' + SMS.avatar(x.name) + '<div><b>' + esc(x.name) + '</b><small>' + esc(x.studentId) + '</small></div></div></td><td>' + esc(x.className) + ' · ' + esc(x.sectionName) + '</td><td>' + x.roll + '</td><td class="no-print text-end">' +
            (wa && x.whatsapp ? '<button class="rb wa" data-abs="' + x.studentId + '" aria-label="WhatsApp parent of ' + esc(x.name) + '" title="WhatsApp parent"><i class="bi bi-whatsapp"></i></button>' : '') + '</td></tr>'; }).join('')) : '<p class="empty">No absent students on this date.</p>');
      SMS.reveal(a);
      a.onclick = function (e) {
        var w = e.target.closest('[data-abs]'); if (!w) return;
        var x = r.absentees.filter(function (y) { return y.studentId === w.getAttribute('data-abs'); })[0]; waAbsent(x, x.className, r.date, x.sectionName);
      };
    }).catch(function (e) { if (mine === seq) a.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
  }

  // ---------- monthly report ----------
  function monthlyTab(b) {
    if (!sectionOf(M.mSec)) M.mSec = lk.sections[0].sectionId;
    M.mMonth = M.mMonth || ymd(new Date()).slice(0, 7);
    var sec = sectionOf(M.mSec);
    b.innerHTML = '<section class="panel"><div id="mHead">' + printHead('Monthly attendance report') + '</div><div class="toolbar no-print"><input type="month" id="mm" class="form-control" style="width:auto" value="' + M.mMonth + '" aria-label="Month">' +
      '<select id="mc2" class="form-select" aria-label="Class">' + clsOpts(sec.classId) + '</select><select id="ms2" class="form-select" aria-label="Section">' + secOpts(sec.classId, M.mSec) + '</select>' +
      '<span class="ms-auto d-flex gap-2">' + SMS.pdfBtn('xp') + '<button class="btn btn-outline-primary" id="pr"><i class="bi bi-printer"></i> Print</button></span></div><div id="dArea"></div></section>';
    $('#mm').onchange = function () { if (this.value) { M.mMonth = this.value; loadMonthly(); } };
    $('#mc2').onchange = function () { $('#ms2').innerHTML = secOpts(this.value, ''); M.mSec = $('#ms2').value; loadMonthly(); };
    $('#ms2').onchange = function () { M.mSec = this.value; loadMonthly(); };
    $('#pr').onclick = function () { window.print(); };
    loadMonthly();
  }
  function loadMonthly() {
    var a = $('#dArea'), mine = ++seq; a.classList.remove('reveal'); a.innerHTML = tableSk(8, [{k: 't'}, {k: 'who'}, {k: 't'}, {k: 't'}, {k: 't'}, {k: 't'}, {k: 't'}, {k: 'pill'}]);
    api('attendance.monthly', {sectionId: M.mSec, month: M.mMonth}).then(function (r) {
      if (mine !== seq) return; var T = r.totals;
      var xp = $('#xp'); if (xp) xp.onclick = function () { SMS.run(this, function () { SMS.pdf.exportReport({title: 'Monthly attendance report', subtitle: [r.className + ' | Section ' + r.sectionName + ' | ' + r.month + ' | ' + r.daysRecorded + ' school days recorded'],
        sections: [{head: ['Roll', 'Student', 'ID', 'Present', 'Absent', 'Late', 'Leave', 'Days', '%'], widths: [.7, 2.6, 1.3, 1, 1, .8, .8, .8, .9], align: ['r', 'l', 'l', 'r', 'r', 'r', 'r', 'r', 'r'],
          rows: r.rows.map(function (x) { return [x.roll, x.name, x.studentId, x.present, x.absent, x.late, x.leave, x.days, x.days ? x.percent + '%' : '-']; }), total: ['', 'Class total', '', T.present, T.absent, T.late, T.leave, '', T.percent + '%']}]}); }); };
      a.innerHTML = '<p class="muted">' + esc(r.className) + ' · Section ' + esc(r.sectionName) + ' · ' + r.daysRecorded + ' school day' + (r.daysRecorded === 1 ? '' : 's') + ' recorded</p>' +
        table('<th>Roll</th><th>Student</th><th>Present</th><th>Absent</th><th>Late</th><th>Leave</th><th>Days</th><th>%</th>',
          r.rows.length ? r.rows.map(function (x) { return '<tr><td>' + x.roll + '</td><td><b>' + esc(x.name) + '</b><small>' + esc(x.studentId) + '</small></td><td>' + x.present + '</td><td>' + x.absent + '</td><td>' + x.late + '</td><td>' + x.leave + '</td><td>' + x.days + '</td><td>' + (x.days ? pctPill(x.percent) : '—') + '</td></tr>'; }).join('') +
            '<tr class="tot"><td colspan="2">Class total</td><td>' + T.present + '</td><td>' + T.absent + '</td><td>' + T.late + '</td><td>' + T.leave + '</td><td></td><td>' + pctPill(T.percent) + '</td></tr>' : '<tr><td colspan="8" class="text-center muted py-4">No students in this section.</td></tr>');
      SMS.reveal(a);
    }).catch(function (e) { if (mine === seq) a.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
  }

  // ---------- student history ----------
  function histTab(b) {
    if (!sectionOf(M.hSec)) M.hSec = lk.sections[0].sectionId;
    var sec = sectionOf(M.hSec); M.hMonth = M.hMonth == null ? ymd(new Date()).slice(0, 7) : M.hMonth;
    b.innerHTML = '<section class="panel"><div class="toolbar no-print"><select id="hc" class="form-select" aria-label="Class">' + clsOpts(sec.classId) + '</select><select id="hs" class="form-select" aria-label="Section">' + secOpts(sec.classId, M.hSec) +
      '</select><select id="hst" class="form-select" aria-label="Student"><option value="">Loading students…</option></select><input type="month" id="hm" class="form-control" style="width:auto" value="' + M.hMonth + '" aria-label="Month (clear for all time)"></div><div id="dArea"><p class="empty">Choose a student to see their attendance history.</p></div></section>';
    var loadStudents = function () {
      api('students.list', {sectionId: $('#hs').value, pageSize: 100}).then(function (r) {
        $('#hst').innerHTML = SMS.options(r.rows.map(function (x) { return [x.studentId, 'Roll ' + x.roll + ' · ' + x.name]; }), '', 'Select student');
      }).catch(function (e) { SMS.toast(e.message); });
    };
    $('#hc').onchange = function () { $('#hs').innerHTML = secOpts(this.value, ''); M.hSec = $('#hs').value; $('#dArea').innerHTML = ''; loadStudents(); };
    $('#hs').onchange = function () { M.hSec = this.value; $('#dArea').innerHTML = ''; loadStudents(); };
    $('#hst').onchange = $('#hm').onchange = function () { M.hMonth = $('#hm').value; if ($('#hst').value) loadHist(); };
    loadStudents();
  }
  function loadHist() {
    var a = $('#dArea'), mine = ++seq; a.classList.remove('reveal'); a.innerHTML = '<div class="stat-row mb-3">' + SMS.sk.box(58) + '</div>' + tableSk(6, [{k: 't'}, {k: 'pill'}]);
    api('attendance.history', {studentId: $('#hst').value, month: M.hMonth}).then(function (r) {
      if (mine !== seq) return; var s = r.summary, st = r.student;
      a.innerHTML = '<p class="muted mb-2">' + esc(st.name) + ' · ' + esc(st.className) + ' · Section ' + esc(st.sectionName) + (M.hMonth ? ' · ' + esc(M.hMonth) : ' · all time') + '</p>' +
        '<div class="stat-row mb-3"><div class="kpi"><b>' + s.percent + '%</b><span>Attendance</span></div><div class="kpi"><b>' + s.present + '</b><span>Present</span></div><div class="kpi k-red"><b>' + s.absent + '</b><span>Absent</span></div><div class="kpi k-orange"><b>' + s.late + '</b><span>Late</span></div><div class="kpi k-teal"><b>' + s.leave + '</b><span>Leave</span></div></div>' +
        (r.rows.length ? table('<th>Date</th><th>Day</th><th>Status</th>', r.rows.map(function (x) { return '<tr><td>' + esc(pretty(x.date)) + '</td><td>' + esc(weekday(x.date)) + '</td><td>' + statPill(x.status) + '</td></tr>'; }).join('')) + (r.truncated ? '<p class="muted mt-2">Showing the latest 100 records. Pick a month to narrow down.</p>' : '') : '<p class="empty">No attendance records for this period.</p>');
      SMS.reveal(a);
    }).catch(function (e) { if (mine === seq) a.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
  }
})();
