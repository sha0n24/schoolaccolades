(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api, st, lk;
  var THEAD = '<thead><tr><th>Teacher</th><th class="d-none d-md-table-cell">Designation</th><th class="d-none d-lg-table-cell">Classes</th><th class="d-none d-lg-table-cell">Subjects</th><th>Status</th><th class="text-end">Actions</th></tr></thead>';
  var COLS = [{k: 'who'}, {k: 't', c: 'd-none d-md-table-cell'}, {k: 'chips', c: 'd-none d-lg-table-cell'}, {k: 'chips', c: 'd-none d-lg-table-cell'}, {k: 'pill'}, {k: 'acts'}];

  SMS.views.teachers = function () {
    st = {page: 1, q: '', designation: '', classId: '', subjectId: '', status: ''};
    var canAdd = SMS.can('teachers', 'create'), wantAdd = SMS.opts.add && canAdd;
    SMS.view().innerHTML = SMS.sk.listPage(4, canAdd, THEAD, COLS, 8);
    SMS.lookups().then(function (l) {
      lk = l;
      SMS.view().innerHTML = '<section class="panel"><div class="toolbar">' +
        '<div class="search"><i class="bi bi-search"></i><input id="tq" class="form-control" placeholder="Search name or ID" aria-label="Search teachers"></div>' +
        '<select id="td" class="form-select" aria-label="Designation"><option value="">All designations</option></select>' +
        '<select id="tc" class="form-select" aria-label="Class">' + SMS.options(l.classes.map(function (c) { return [c.classId, c.name]; }), '', 'All classes') + '</select>' +
        '<select id="tsub" class="form-select" aria-label="Subject">' + SMS.options(l.subjects.map(function (c) { return [c.subjectId, c.name]; }), '', 'All subjects') + '</select>' +
        '<select id="tst" class="form-select" aria-label="Status"><option value="">All status</option><option>Active</option><option>Inactive</option></select>' +
        (canAdd ? '<button class="btn btn-primary" id="tAdd"><i class="bi bi-plus-lg"></i> Add teacher</button>' : '') + '</div>' +
        '<div class="table-responsive"><table class="table sms-table">' + THEAD + '<tbody id="tBody" class="fade-rows"></tbody></table></div><div id="tPager" class="mt-2"></div></section>';
      var $ = function (s) { return document.querySelector(s); };
      $('#tq').oninput = SMS.debounce(function () { if (!$('#tq')) return; st.q = $('#tq').value.trim(); st.page = 1; load(); }, 300);
      [['td', 'designation'], ['tc', 'classId'], ['tsub', 'subjectId'], ['tst', 'status']].forEach(function (p) { $('#' + p[0]).onchange = function () { st[p[1]] = this.value; st.page = 1; load(); }; });
      if (canAdd) $('#tAdd').onclick = function () { form(null); };
      $('#tBody').onclick = rowClick;
      SMS.reveal(); load(true);
      if (wantAdd) { SMS.opts.add = false; form(null); }
    }).catch(SMS.fail);
  };

  function chips(a, max) {
    if (!a.length) return '<span class="muted">—</span>';
    return '<div class="chips">' + a.slice(0, max).map(function (x) { return '<span class="chip2">' + esc(x) + '</span>'; }).join('') + (a.length > max ? '<span class="chip2">+' + (a.length - max) + '</span>' : '') + '</div>';
  }
  function load(first) {
    var tb = document.getElementById('tBody'), pg = document.getElementById('tPager');
    if (tb) tb.innerHTML = SMS.sk.rows(8, COLS); if (pg) pg.innerHTML = SMS.sk.line('140px');
    api('teachers.list', st).then(function (r) {
      var b = document.getElementById('tBody'); if (!b) return;
      if (first) document.getElementById('td').innerHTML = SMS.options(r.designations.map(function (d) { return [d, d]; }), '', 'All designations');
      b.innerHTML = r.rows.length ? r.rows.map(function (t) {
        var a = '<button class="rb" data-a="view" data-id="' + t.teacherId + '" title="View profile" aria-label="View ' + esc(t.name) + '"><i class="bi bi-eye"></i></button>';
        if (SMS.can('comms', 'create')) a += '<button class="rb wa" data-a="wa" data-id="' + t.teacherId + '" data-ph="' + esc(t.whatsapp) + '" data-nm="' + esc(t.name) + '" title="WhatsApp" aria-label="WhatsApp ' + esc(t.name) + '"><i class="bi bi-whatsapp"></i></button>';
        if (SMS.can('teachers', 'edit')) a += '<button class="rb" data-a="edit" data-id="' + t.teacherId + '" title="Edit" aria-label="Edit ' + esc(t.name) + '"><i class="bi bi-pencil"></i></button>';
        return '<tr><td><div class="who">' + SMS.avatar(t.name, false, t.teacherId) + '<div><b>' + esc(t.name) + '</b><small>' + esc(t.teacherId) + '</small></div></div></td><td class="d-none d-md-table-cell">' + esc(t.designation) +
          '</td><td class="d-none d-lg-table-cell">' + chips(t.sections, 4) + '</td><td class="d-none d-lg-table-cell">' + chips(t.subjects, 3) + '</td><td>' + SMS.statusPill(t.status) + '</td><td class="text-end nowrap">' + a + '</td></tr>';
      }).join('') : '<tr><td colspan="6" class="text-center muted py-4">No teachers match your search.</td></tr>';
      SMS.pager(document.getElementById('tPager'), r, function (p) { st.page = p; load(); });
    }).catch(function (e) { SMS.toast(e.message); });
  }
  function wa(id, name, phone) {
    SMS.openWhatsApp({phone: phone, targetType: 'teacher', targetId: id, category: 'Teacher contact', message: 'Hello ' + name + ', this is a message from ' + SMS.school.schoolName + '.'});
  }
  function rowClick(e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var id = b.getAttribute('data-id'), a = b.getAttribute('data-a');
    if (a === 'wa') return wa(id, b.getAttribute('data-nm'), b.getAttribute('data-ph'));
    var h = SMS.modal({title: a === 'view' ? 'Teacher profile' : 'Edit teacher', size: 'modal-xl', body: SMS.sk.profile(), buttons: [{label: 'Close', onClick: function (m) { m.close(); }}]});
    api('teachers.get', {teacherId: id}).then(function (t) { a === 'view' ? profile(t, h) : form(t, h); }).catch(function (er) { h.close(); SMS.toast(er.message); });
  }

  function profile(t, h) {
    var body = '<div class="prof-head">' + SMS.avatar(t.name, true, t.teacherId) + '<div><h4>' + esc(t.name) + '</h4><div class="muted">' + esc(t.teacherId) + ' · ' + esc(t.designation) + '</div></div><div class="ms-auto">' + SMS.statusPill(t.status) + '</div></div>' +
      '<div class="sec-t"><i class="bi bi-person-vcard"></i>Personal & contact</div><div class="info-grid">' + SMS.info('Gender', t.gender) + SMS.info('Date of birth', t.dob) + SMS.info('Phone', t.phone) + SMS.info('WhatsApp', t.whatsapp) + SMS.info('Email', t.email) + SMS.info('Address', t.address) + '</div>' +
      '<div class="sec-t"><i class="bi bi-briefcase"></i>Employment</div><div class="info-grid">' + SMS.info('Qualification', t.qualification) + SMS.info('Designation', t.designation) + SMS.info('Joining date', t.joiningDate) +
      (t.baseSalary !== undefined ? SMS.info('Base salary', SMS.taka(t.baseSalary)) : '') + SMS.info('Class teacher of', t.classTeacherOf.join(', ')) + SMS.info('Login account', t.hasLogin ? (t.loginActive ? 'Active' : 'Disabled') : 'None') + '</div>' +
      '<div class="sec-t"><i class="bi bi-diagram-3"></i>Assigned classes and subjects</div>' +
      (t.assignments.length ? '<table class="mini"><thead><tr><th>Class</th><th>Section</th><th>Subject</th></tr></thead><tbody>' + t.assignments.map(function (a) { return '<tr><td>' + esc(a.className) + '</td><td>' + esc(a.sectionName) + '</td><td>' + esc(a.subjectName) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="muted">No assignments yet. Assign subjects under Classes & Subjects.</p>');
    var btn = [{label: 'Close', onClick: function (h) { h.close(); }}];
    if (SMS.can('comms', 'create')) btn.push({label: '<i class="bi bi-whatsapp"></i> WhatsApp', cls: 'btn-wa', onClick: function () { wa(t.teacherId, t.name, t.whatsapp); }});
    if (SMS.can('users', 'create') && !t.hasLogin && t.status === 'Active') btn.push({label: 'Create login', cls: 'btn-outline-primary', onClick: function (h) {
      if (!confirm('Create a sign-in account for ' + t.name + '?')) return;
      h.busy(true);
      api('teachers.createLogin', {teacherId: t.teacherId}).then(function (r) { h.close(); setTimeout(function () {
        SMS.modal({title: 'Login created', size: '', body: '<p>Share these details with ' + esc(t.name) + '. <b>The password is shown only once.</b></p><div class="info-grid">' + SMS.info('Username', r.username) + SMS.info('Password', r.password) + '</div>', buttons: [{label: 'Done', cls: 'btn-primary', onClick: function (m) { m.close(); }}]}); }, 250); })
        .catch(function (e) { h.busy(false); h.error(e.message); }); }});
    if (SMS.can('teachers', 'edit')) btn.push({label: 'Edit', cls: 'btn-primary', onClick: function (m) { form(t, m); }});
    if (SMS.can('teachers', 'status')) btn.push({label: t.status === 'Active' ? 'Deactivate' : 'Activate', cls: 'btn-outline-warning', onClick: function (h) {
      var to = t.status === 'Active' ? 'Inactive' : 'Active';
      if (!confirm((to === 'Inactive' ? 'Deactivate ' : 'Activate ') + t.name + '? Their sign-in account will be ' + (to === 'Inactive' ? 'disabled.' : 'enabled.'))) return;
      SMS.submit(h, api('teachers.setStatus', {teacherId: t.teacherId, status: to}), 'Teacher ' + to.toLowerCase(), function () { load(); }); }});
    if (SMS.can('teachers', 'delete')) btn.push({label: 'Delete', cls: 'btn-outline-danger', onClick: function (h) {
      if (!confirm('Delete ' + t.name + ' (' + t.teacherId + ')?\n\nThe record is hidden and the deletion is logged. Teachers with assignments or salary records cannot be deleted.')) return;
      SMS.submit(h, api('teachers.delete', {teacherId: t.teacherId}), 'Teacher deleted', function () { load(); }); }});
    h.set({title: 'Teacher profile', body: body, buttons: btn});
  }

  function form(t, h) {
    var x = t || {}, today = new Date().toISOString().slice(0, 10), canSal = SMS.can('salaries', 'edit');
    var body = '<form class="row g-3" novalidate><div class="col-12 form-sec">Personal</div>' +
      SMS.field('Full name', 'name', x.name, {req: 1, col: 6}) + SMS.field('Gender', 'gender', x.gender, {type: 'select', req: 1, col: 3, options: SMS.options([['Male', 'Male'], ['Female', 'Female'], ['Other', 'Other']], x.gender, 'Select')}) +
      SMS.field('Date of birth', 'dob', x.dob, {type: 'date', req: 1, col: 3, attrs: 'max="' + today + '"'}) +
      '<div class="col-12 form-sec">Contact</div>' +
      SMS.field('Phone', 'phone', x.phone, {req: 1, type: 'tel', hint: 'e.g. 01712345678 or +8801712345678'}) + SMS.field('WhatsApp number', 'whatsapp', x.whatsapp, {req: 1, type: 'tel'}) +
      SMS.field('Email', 'email', x.email, {type: 'email'}) + SMS.field('Address', 'address', x.address, {}) +
      '<div class="col-12 form-sec">Employment</div>' +
      SMS.field('Qualification', 'qualification', x.qualification, {req: 1, col: 4}) + SMS.field('Designation', 'designation', x.designation, {req: 1, col: 4, attrs: 'list="desList"'}) +
      SMS.field('Joining date', 'joiningDate', x.joiningDate || today, {type: 'date', req: 1, col: 4, attrs: 'max="' + today + '"'}) +
      (canSal ? SMS.field('Base salary (৳)', 'baseSalary', x.baseSalary, {type: 'number', col: 4, attrs: 'min="0" step="1"'}) : '') +
      '<datalist id="desList"><option>Head Teacher</option><option>Senior Teacher</option><option>Assistant Teacher</option><option>Junior Teacher</option></datalist></form>';
    var cfg = {title: t ? 'Edit teacher' : 'Add teacher', body: body, size: 'modal-xl', buttons: [
      {label: 'Cancel', onClick: function (m) { m.close(); }},
      {label: t ? 'Save changes' : 'Add teacher', cls: 'btn-primary', onClick: function (m) {
        var d = SMS.formData(m.el); if (t) d.teacherId = t.teacherId;
        SMS.submit(m, api(t ? 'teachers.update' : 'teachers.create', d), t ? 'Teacher updated' : 'Teacher added', function () { SMS.lookups(true); load(); }); }}]};
    if (h) h.set(cfg); else h = SMS.modal(cfg);
  }
})();
