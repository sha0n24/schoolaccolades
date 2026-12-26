(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api, st, lk;
  var THEAD = '<thead><tr><th>Student</th><th>Class</th><th class="d-none d-md-table-cell">Roll</th><th class="d-none d-lg-table-cell">Parent / guardian</th><th>Status</th><th class="text-end">Actions</th></tr></thead>';
  var COLS = [{k: 'who'}, {k: 't'}, {k: 't', c: 'd-none d-md-table-cell'}, {k: 't2', c: 'd-none d-lg-table-cell'}, {k: 'pill'}, {k: 'acts'}];

  SMS.views.students = function () {
    st = {page: 1, q: '', classId: '', sectionId: '', status: ''};
    var wantAdd = SMS.opts.add && SMS.can('students', 'create'), canAdd = SMS.can('students', 'create');
    SMS.view().innerHTML = SMS.sk.listPage(3, canAdd, THEAD, COLS, 8);
    SMS.lookups().then(function (l) {
      lk = l;
      SMS.view().innerHTML = '<section class="panel"><div class="toolbar">' +
        '<div class="search"><i class="bi bi-search"></i><input id="sq" class="form-control" placeholder="Search name, ID or roll no." aria-label="Search students"></div>' +
        '<select id="sc" class="form-select" aria-label="Class">' + SMS.options(l.classes.map(function (c) { return [c.classId, c.name]; }), '', 'All classes') + '</select>' +
        '<select id="ss" class="form-select" aria-label="Section"><option value="">All sections</option></select>' +
        '<select id="sst" class="form-select" aria-label="Status"><option value="">All status</option><option>Active</option><option>Inactive</option></select>' +
        (canAdd ? '<button class="btn btn-primary" id="stAdd"><i class="bi bi-plus-lg"></i> Add student</button>' : '') + '</div>' +
        '<div class="table-responsive"><table class="table sms-table">' + THEAD + '<tbody id="stBody" class="fade-rows"></tbody></table></div><div id="stPager" class="mt-2"></div></section>';
      var $ = function (s) { return document.querySelector(s); };
      $('#sq').oninput = SMS.debounce(function () { if (!$('#sq')) return; st.q = $('#sq').value.trim(); st.page = 1; load(); }, 300);
      $('#sc').onchange = function () {
        st.classId = this.value; st.sectionId = ''; st.page = 1;
        $('#ss').innerHTML = SMS.options(l.sections.filter(function (x) { return x.classId === st.classId; }).map(function (x) { return [x.sectionId, 'Section ' + x.name]; }), '', 'All sections'); load();
      };
      $('#ss').onchange = function () { st.sectionId = this.value; st.page = 1; load(); };
      $('#sst').onchange = function () { st.status = this.value; st.page = 1; load(); };
      if (canAdd) $('#stAdd').onclick = function () { form(null); };
      $('#stBody').onclick = rowClick;
      SMS.reveal(); load();
      if (wantAdd) { SMS.opts.add = false; form(null); }
    }).catch(SMS.fail);
  };

  function load() {
    var tb = document.getElementById('stBody'), pg = document.getElementById('stPager');
    if (tb) tb.innerHTML = SMS.sk.rows(8, COLS); if (pg) pg.innerHTML = SMS.sk.line('140px');
    api('students.list', st).then(function (r) {
      var b = document.getElementById('stBody'); if (!b) return;
      b.innerHTML = r.rows.length ? r.rows.map(row).join('') : '<tr><td colspan="6" class="text-center muted py-4">No students match your search.</td></tr>';
      SMS.pager(document.getElementById('stPager'), r, function (p) { st.page = p; load(); });
    }).catch(function (e) { SMS.toast(e.message); });
  }
  function row(r) {
    var a = '<button class="rb" data-a="view" data-id="' + r.studentId + '" title="View profile" aria-label="View ' + esc(r.name) + '"><i class="bi bi-eye"></i></button>';
    if (SMS.can('comms', 'create')) a += '<button class="rb wa" data-a="wa" data-id="' + r.studentId + '" title="WhatsApp parent" aria-label="WhatsApp parent of ' + esc(r.name) + '"><i class="bi bi-whatsapp"></i></button>';
    if (SMS.can('students', 'edit')) a += '<button class="rb" data-a="edit" data-id="' + r.studentId + '" title="Edit" aria-label="Edit ' + esc(r.name) + '"><i class="bi bi-pencil"></i></button>';
    return '<tr data-id="' + r.studentId + '"><td><div class="who">' + SMS.avatar(r.name) + '<div><b>' + esc(r.name) + '</b><small>' + esc(r.studentId) + '</small></div></div></td><td>' +
      esc(r.className) + ' · ' + esc(r.sectionName) + '</td><td class="d-none d-md-table-cell">' + r.roll + '</td><td class="d-none d-lg-table-cell">' + esc(r.guardian) +
      '<small>' + esc(r.phone) + '</small></td><td>' + SMS.statusPill(r.status) + '</td><td class="text-end nowrap">' + a + '</td></tr>';
  }
  var cache = {};
  function rowClick(e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var id = b.getAttribute('data-id'), a = b.getAttribute('data-a');
    if (a === 'wa') { return wa({studentId: id, name: b.closest('tr').querySelector('b').textContent, whatsapp: null}, b.closest('tr')); }
    // Open the window at once with a skeleton, then fill it in when the data arrives.
    var h = SMS.modal({title: a === 'view' ? 'Student profile' : 'Edit student', size: 'modal-xl', body: SMS.sk.profile(), buttons: [{label: 'Close', onClick: function (m) { m.close(); }}]});
    api('students.get', {studentId: id}).then(function (s) { a === 'view' ? profile(s, h) : form(s, h); }).catch(function (er) { h.close(); SMS.toast(er.message); });
  }
  // Message is only a draft: WhatsApp shows it to the user, who edits it and presses Send.
  function wa(s, tr) {
    var go = function (x) {
      SMS.openWhatsApp({phone: x.whatsapp, targetType: 'student', targetId: x.studentId, category: 'Student contact',
        message: 'Dear Parent/Guardian, this is a message from ' + SMS.school.schoolName + ' regarding ' + x.name + ' of ' + x.className + ' (Section ' + x.sectionName + ').'});
    };
    if (s.whatsapp) return go(s);
    // list rows don't carry the number in the DOM; the cached profile or a fresh fetch supplies it
    api('students.get', {studentId: s.studentId}).then(go).catch(function (er) { SMS.toast(er.message); });
  }

  function profile(s, h) {
    var a = s.attendance, f = s.fees;
    var body = '<div class="prof-head">' + SMS.avatar(s.name, true) + '<div><h4>' + esc(s.name) + '</h4><div class="muted">' + esc(s.studentId) + ' · ' + esc(s.className) + ' · Section ' + esc(s.sectionName) + ' · Roll ' + s.roll + '</div></div><div class="ms-auto">' + SMS.statusPill(s.status) + '</div></div>' +
      '<div class="sec-t"><i class="bi bi-person-vcard"></i>Personal</div><div class="info-grid">' + SMS.info('Gender', s.gender) + SMS.info('Date of birth', s.dob) + SMS.info('Admission date', s.admissionDate) + SMS.info('Previous school', s.prevSchool) + SMS.info('Address', s.address) + '</div>' +
      '<div class="sec-t"><i class="bi bi-people"></i>Family & contact</div><div class="info-grid">' + SMS.info('Parent/guardian', s.guardian) + SMS.info("Father's name", s.father) + SMS.info("Mother's name", s.mother) + SMS.info('Phone', s.phone) + SMS.info('WhatsApp', s.whatsapp) + SMS.info('Emergency contact', s.emergency) + '</div>' +
      '<div class="sec-t"><i class="bi bi-calendar-check"></i>Attendance</div>';
    body += a.total ? '<div class="stat-row mb-2"><div class="kpi"><b>' + a.percent + '%</b><span>Attendance</span></div><div class="kpi"><b>' + a.present + '</b><span>Present</span></div><div class="kpi k-red"><b>' + a.absent + '</b><span>Absent</span></div><div class="kpi k-orange"><b>' + a.late + '</b><span>Late</span></div><div class="kpi k-teal"><b>' + a.leave + '</b><span>Leave</span></div></div>' +
      '<table class="mini"><thead><tr><th>Date</th><th>Status</th></tr></thead><tbody>' + a.recent.map(function (x) { return '<tr><td>' + esc(x.date) + '</td><td>' + esc(x.status) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="muted">No attendance recorded yet.</p>';
    body += '<div class="sec-t"><i class="bi bi-bar-chart"></i>Examination results</div>' + (s.results && s.results.length ? '<table class="mini"><thead><tr><th>Examination</th><th>Total</th><th>%</th><th>GPA</th><th>Grade</th><th>Position</th><th>Result</th></tr></thead><tbody>' +
      s.results.map(function (r) { return '<tr><td>' + esc(r.examName) + '</td><td>' + r.total + '</td><td>' + r.percentage + '%</td><td>' + Number(r.gpa).toFixed(2) + '</td><td>' + esc(r.grade) + '</td><td>' + (r.rank === '' ? '—' : esc(r.rank)) + '</td><td>' + esc(r.outcome) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="muted">No published results yet.</p>');
    if (f) body += '<div class="sec-t"><i class="bi bi-cash-coin"></i>Fees</div><div class="stat-row mb-2"><div class="kpi k-red"><b>' + SMS.taka(f.outstanding) + '</b><span>Outstanding</span></div></div>' +
      (f.items.length ? '<table class="mini"><thead><tr><th>Period</th><th>Fee</th><th>Due</th><th>Paid</th><th>Balance</th></tr></thead><tbody>' + f.items.map(function (x) { return '<tr><td>' + esc(x.period) + '</td><td>' + esc(x.category) + '</td><td>' + SMS.taka(x.due) + '</td><td>' + SMS.taka(x.paid) + '</td><td>' + SMS.taka(x.balance) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="muted">No fees assigned.</p>') +
      (f.payments.length ? '<div class="sec-t"><i class="bi bi-receipt"></i>Payment history</div><table class="mini"><thead><tr><th>Date</th><th>Receipt</th><th>Method</th><th>Amount</th></tr></thead><tbody>' + f.payments.map(function (x) { return '<tr><td>' + esc(x.date) + '</td><td>' + esc(x.receiptNo) + '</td><td>' + esc(x.method) + '</td><td>' + SMS.taka(x.amount) + '</td></tr>'; }).join('') + '</tbody></table>' : '');
    var btn = [{label: 'Close', onClick: function (h) { h.close(); }}];
    if (SMS.can('comms', 'create')) btn.push({label: '<i class="bi bi-whatsapp"></i> WhatsApp parent', cls: 'btn-wa', onClick: function () { wa(s); }});
    if (SMS.can('students', 'edit')) btn.push({label: 'Edit', cls: 'btn-primary', onClick: function (m) { form(s, m); }});
    if (SMS.can('students', 'status')) btn.push({label: s.status === 'Active' ? 'Deactivate' : 'Activate', cls: 'btn-outline-warning', onClick: function (h) {
      var to = s.status === 'Active' ? 'Inactive' : 'Active';
      if (!confirm((to === 'Inactive' ? 'Deactivate ' : 'Activate ') + s.name + '?')) return;
      SMS.submit(h, api('students.setStatus', {studentId: s.studentId, status: to}), 'Student ' + to.toLowerCase(), load); }});
    if (SMS.can('students', 'delete')) btn.push({label: 'Delete', cls: 'btn-outline-danger', onClick: function (h) {
      if (!confirm('Delete ' + s.name + ' (' + s.studentId + ')?\n\nThe record is hidden from all lists and the deletion is logged. Students with payments or marks cannot be deleted.')) return;
      SMS.submit(h, api('students.delete', {studentId: s.studentId}), 'Student deleted', load); }});
    h.set({title: 'Student profile', body: body, buttons: btn});
  }

  function form(s, h) {
    var x = s || {}, today = new Date().toISOString().slice(0, 10);
    var secs = function (cid) { return lk.sections.filter(function (y) { return y.classId === cid; }).map(function (y) { return [y.sectionId, 'Section ' + y.name]; }); };
    var body = '<form class="row g-3" novalidate><div class="col-12 form-sec">Personal</div>' +
      SMS.field('Full name', 'name', x.name, {req: 1, col: 6}) + SMS.field('Gender', 'gender', x.gender, {type: 'select', req: 1, col: 3, options: SMS.options([['Male', 'Male'], ['Female', 'Female'], ['Other', 'Other']], x.gender, 'Select')}) +
      SMS.field('Date of birth', 'dob', x.dob, {type: 'date', req: 1, col: 3, attrs: 'max="' + today + '"'}) +
      '<div class="col-12 form-sec">Class</div>' +
      SMS.field('Class', 'classId', x.classId, {type: 'select', req: 1, col: 3, options: SMS.options(lk.classes.map(function (c) { return [c.classId, c.name]; }), x.classId, 'Select')}) +
      SMS.field('Section', 'sectionId', x.sectionId, {type: 'select', req: 1, col: 3, options: SMS.options(secs(x.classId), x.sectionId, 'Select')}) +
      SMS.field('Roll number', 'roll', x.roll, {type: 'number', req: 1, col: 3, attrs: 'min="1" max="999"'}) +
      SMS.field('Admission date', 'admissionDate', x.admissionDate || today, {type: 'date', req: 1, col: 3, attrs: 'max="' + today + '"'}) +
      SMS.field('Previous school (if any)', 'prevSchool', x.prevSchool, {col: 12}) +
      '<div class="col-12 form-sec">Family & contact</div>' +
      SMS.field('Parent/guardian name', 'guardian', x.guardian, {req: 1, col: 4}) + SMS.field("Father's name", 'father', x.father, {col: 4}) + SMS.field("Mother's name", 'mother', x.mother, {col: 4}) +
      SMS.field('Parent/guardian phone', 'phone', x.phone, {req: 1, type: 'tel', hint: 'e.g. 01712345678 or +8801712345678'}) +
      SMS.field('Parent/guardian WhatsApp', 'whatsapp', x.whatsapp, {req: 1, type: 'tel', hint: 'Used to open WhatsApp chats'}) +
      SMS.field('Emergency contact', 'emergency', x.emergency, {type: 'tel'}) + SMS.field('Address', 'address', x.address, {}) + '</form>';
    var cfg = {title: s ? 'Edit student' : 'Add student', body: body, size: 'modal-xl', buttons: [
      {label: 'Cancel', onClick: function (m) { m.close(); }},
      {label: s ? 'Save changes' : 'Add student', cls: 'btn-primary', onClick: function (m) {
        var d = SMS.formData(m.el); if (s) d.studentId = s.studentId;
        SMS.submit(m, api(s ? 'students.update' : 'students.create', d), s ? 'Student updated' : 'Student added', load); }}]};
    if (h) h.set(cfg); else h = SMS.modal(cfg);
    var cs = h.el.querySelector('#f_classId'), ss = h.el.querySelector('#f_sectionId');
    cs.onchange = function () { ss.innerHTML = SMS.options(secs(cs.value), '', 'Select'); };
  }
})();
