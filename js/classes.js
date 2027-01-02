(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api, tab = 'cls', ov, lk, pick = null;
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'];

  SMS.views.classes = function () {
    tab = 'cls'; pick = null;
    SMS.view().innerHTML = '<div class="tabs" role="tablist"><button data-t="cls" class="on">Classes & sections</button><button data-t="sub">Subjects</button><button data-t="asg">Subject & teacher assignment</button><button data-t="rtn">Class routine</button></div><div id="cBody"></div>';
    SMS.view().querySelector('.tabs').onclick = function (e) {
      var b = e.target.closest('[data-t]'); if (!b) return; tab = b.getAttribute('data-t');
      this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); render();
    };
    render();
  };

  function refresh() { SMS.lookups(true); render(); }
  function render() {
    var body = document.getElementById('cBody'); if (!body) return;
    body.classList.remove('reveal'); body.onclick = null;
    body.innerHTML = '<div class="row g-3">' + SMS.sk.panel(12, false) + SMS.sk.panel(12, false) + '</div>';
    if (tab === 'rtn') return SMS.routine.render(body, function (classId, sectionId) {
      pick = {classId: classId, sectionId: sectionId}; SMS.view().querySelector('.tabs [data-t=asg]').click();
    });
    Promise.all([api('classes.overview'), SMS.lookups(true)]).then(function (r) {
      if (tab === 'rtn') return;
      ov = r[0]; lk = r[1];
      if (tab === 'cls') classesTab(body); else if (tab === 'sub') subjectsTab(body); else assignTab(body);
      SMS.reveal(body);
    }).catch(function (e) { body.innerHTML = '<div class="soon"><h3>Could not load</h3><p class="muted">' + esc(e.message) + '</p></div>'; });
  }
  function simple(title, body, label, save, okMsg) {
    SMS.modal({title: title, size: '', body: '<form class="row g-3" novalidate>' + body + '</form>', buttons: [{label: 'Cancel', onClick: function (m) { m.close(); }},
      {label: label, cls: 'btn-primary', onClick: function (m) { SMS.submit(m, save(SMS.formData(m.el)), okMsg, refresh); }}]});
  }
  function del(msg, call, ok) { if (confirm(msg)) call().then(function () { SMS.toast(ok); refresh(); }).catch(function (e) { alert(e.message); }); }
  // Teachers plus Principal/Coordinator accounts. keep = the current holder, listed even if inactive.
  var people = function (keep) {
    var ok = function (t) { return t.status === 'Active' || (keep && t.teacherId === keep); };
    return (lk.teachers || []).filter(ok).map(function (t) { return [t.teacherId, t.name]; })
      .concat((lk.staff || []).filter(ok).map(function (t) { return [t.teacherId, t.name + ' (' + t.designation + ')']; }));
  };
  var teacherOpts = function (sel) { return SMS.options(people(), sel, 'No class teacher'); };

  function classesTab(el) {
    var edit = SMS.can('classes', 'edit'), add = SMS.can('classes', 'create'), rm = SMS.can('classes', 'delete');
    el.innerHTML = (add ? '<div class="mb-3"><button class="btn btn-primary" data-a="addClass"><i class="bi bi-plus-lg"></i> Add class</button></div>' : '') +
      (ov.classes.length ? ov.classes.map(function (c) {
        var n = c.sections.reduce(function (t, s) { return t + s.students; }, 0);
        return '<section class="panel mb-3"><div class="cls-head"><h3>' + esc(c.name) + '</h3><span class="pill">' + n + ' students</span><div class="ms-auto nowrap">' +
          (add ? '<button class="btn btn-sm btn-outline-primary" data-a="addSec" data-id="' + c.classId + '"><i class="bi bi-plus"></i> Section</button> ' : '') +
          (edit ? '<button class="rb" data-a="editClass" data-id="' + c.classId + '" data-nm="' + esc(c.name) + '" title="Rename class" aria-label="Rename ' + esc(c.name) + '"><i class="bi bi-pencil"></i></button>' : '') +
          (rm ? '<button class="rb" data-a="delClass" data-id="' + c.classId + '" data-nm="' + esc(c.name) + '" title="Delete class" aria-label="Delete ' + esc(c.name) + '"><i class="bi bi-trash"></i></button>' : '') + '</div></div>' +
          '<div class="table-responsive"><table class="table sms-table"><thead><tr><th>Section</th><th>Class teacher</th><th>Students</th><th></th></tr></thead><tbody>' +
          (c.sections.length ? c.sections.map(function (s) {
            return '<tr><td><b>' + esc(s.name) + '</b></td><td>' + (s.classTeacherName ? '<div class="who">' + SMS.avatar(s.classTeacherName, 'sm', s.classTeacherId) + '<div>' + esc(s.classTeacherName) + '</div></div>' : '<span class="muted">Not assigned</span>') + '</td><td>' + s.students + '</td><td class="text-end nowrap">' +
              (edit ? '<button class="rb" data-a="editSec" data-id="' + s.sectionId + '" data-nm="' + esc(s.name) + '" data-ct="' + esc(s.classTeacherId) + '" title="Edit section" aria-label="Edit section ' + esc(s.name) + '"><i class="bi bi-pencil"></i></button>' : '') +
              (rm ? '<button class="rb" data-a="delSec" data-id="' + s.sectionId + '" data-nm="' + esc(c.name + ' ' + s.name) + '" title="Delete section" aria-label="Delete section ' + esc(s.name) + '"><i class="bi bi-trash"></i></button>' : '') + '</td></tr>'; }).join('') :
            '<tr><td colspan="4" class="muted">No sections yet.</td></tr>') + '</tbody></table></div></section>';
      }).join('') : '<section class="panel"><p class="empty">No classes yet.</p></section>');
    el.onclick = function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a'), id = b.getAttribute('data-id'), nm = b.getAttribute('data-nm');
      if (a === 'addClass') simple('Add class', SMS.field('Class name', 'name', '', {req: 1, col: 12, hint: 'e.g. Class 11'}), 'Add class', function (d) { return api('classes.create', d); }, 'Class added');
      if (a === 'editClass') simple('Rename class', SMS.field('Class name', 'name', nm, {req: 1, col: 12}), 'Save', function (d) { d.classId = id; return api('classes.update', d); }, 'Class renamed');
      if (a === 'delClass') del('Delete ' + nm + '? This is logged. A class with sections cannot be deleted.', function () { return api('classes.delete', {classId: id}); }, 'Class deleted');
      if (a === 'addSec') simple('Add section', SMS.field('Section name', 'name', '', {req: 1, col: 12, hint: 'e.g. A'}) + SMS.field('Class teacher', 'classTeacherId', '', {type: 'select', col: 12, options: teacherOpts('')}), 'Add section',
        function (d) { d.classId = id; return api('sections.create', d); }, 'Section added');
      if (a === 'editSec') simple('Edit section', SMS.field('Section name', 'name', nm, {req: 1, col: 12}) + SMS.field('Class teacher', 'classTeacherId', '', {type: 'select', col: 12, options: teacherOpts(b.getAttribute('data-ct'))}), 'Save',
        function (d) { d.sectionId = id; return api('sections.update', d); }, 'Section updated');
      if (a === 'delSec') del('Delete section ' + nm + '? Its subject assignments are removed too. Sections with students cannot be deleted.', function () { return api('sections.delete', {sectionId: id}); }, 'Section deleted');
    };
  }

  function subjectsTab(el) {
    var edit = SMS.can('classes', 'edit'), add = SMS.can('classes', 'create'), rm = SMS.can('classes', 'delete');
    el.innerHTML = '<section class="panel">' + (add ? '<div class="mb-3"><button class="btn btn-primary" data-a="addSub"><i class="bi bi-plus-lg"></i> Add subject</button></div>' : '') +
      '<div class="table-responsive"><table class="table sms-table"><thead><tr><th>Subject</th><th>Code</th><th>Sections offering it</th><th></th></tr></thead><tbody>' +
      (ov.subjects.length ? ov.subjects.map(function (s) {
        return '<tr><td><b>' + esc(s.name) + '</b></td><td>' + esc(s.code) + '</td><td>' + s.sections + '</td><td class="text-end nowrap">' +
          (edit ? '<button class="rb" data-a="editSub" data-id="' + s.subjectId + '" data-nm="' + esc(s.name) + '" data-cd="' + esc(s.code) + '" title="Edit" aria-label="Edit ' + esc(s.name) + '"><i class="bi bi-pencil"></i></button>' : '') +
          (rm ? '<button class="rb" data-a="delSub" data-id="' + s.subjectId + '" data-nm="' + esc(s.name) + '" title="Delete" aria-label="Delete ' + esc(s.name) + '"><i class="bi bi-trash"></i></button>' : '') + '</td></tr>'; }).join('') :
        '<tr><td colspan="4" class="muted">No subjects yet.</td></tr>') + '</tbody></table></div></section>';
    el.onclick = function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a'), id = b.getAttribute('data-id'), nm = b.getAttribute('data-nm');
      var f = function (n, c) { return SMS.field('Subject name', 'name', n, {req: 1, col: 12}) + SMS.field('Code', 'code', c, {req: 1, col: 12, hint: 'Letters and numbers, e.g. MAT'}); };
      if (a === 'addSub') simple('Add subject', f('', ''), 'Add subject', function (d) { return api('subjects.create', d); }, 'Subject added');
      if (a === 'editSub') simple('Edit subject', f(nm, b.getAttribute('data-cd')), 'Save', function (d) { d.subjectId = id; return api('subjects.update', d); }, 'Subject updated');
      if (a === 'delSub') del('Delete subject ' + nm + '? A subject that is assigned to classes cannot be deleted.', function () { return api('subjects.delete', {subjectId: id}); }, 'Subject deleted');
    };
  }

  // One small on/off button per school day.
  function dayBoxes(r, edit) {
    return DAYS.map(function (name, i) {
      var id = 'd_' + r.subjectId + '_' + i, on = r.days.indexOf(i) >= 0;
      return '<input type="checkbox" class="btn-check" data-day="' + i + '" id="' + id + '" autocomplete="off"' + (on ? ' checked' : '') + (edit && r.offered ? '' : ' disabled') + '>' +
        '<label class="btn btn-outline-primary" for="' + id + '">' + name + '</label>';
    }).join('');
  }

  function assignTab(el) {
    var edit = SMS.can('classes', 'edit');
    if (!lk.sections.length) { el.innerHTML = '<section class="panel"><p class="empty">No classes available.</p></section>'; return; }
    el.onclick = null;
    el.innerHTML = '<section class="panel"><div class="toolbar"><select id="ac" class="form-select" aria-label="Class">' + SMS.options(lk.classes.map(function (c) { return [c.classId, c.name]; }), pick ? pick.classId : lk.classes[0].classId) + '</select>' +
      '<select id="as" class="form-select" aria-label="Section"></select></div><div id="aBody"></div></section>';
    var ac = el.querySelector('#ac'), as = el.querySelector('#as');
    var fill = function () { as.innerHTML = SMS.options(lk.sections.filter(function (x) { return x.classId === ac.value; }).map(function (x) { return [x.sectionId, 'Section ' + x.name]; }), pick ? pick.sectionId : ''); pick = null; loadRows(); };
    function loadRows() {
      var box = el.querySelector('#aBody'); if (!as.value) { box.innerHTML = '<p class="empty">This class has no sections.</p>'; return; }
      box.classList.remove('reveal'); box.innerHTML = '<table class="table sms-table"><tbody>' + SMS.sk.rows(6, [{k: 't'}, {k: 't2'}, {k: 't'}]) + '</tbody></table>';
      api('assignments.get', {sectionId: as.value}).then(function (rows) {
        box.innerHTML = '<div class="table-responsive"><table class="table sms-table rt-asg"><thead><tr><th>Offered</th><th>Subject</th><th>Teacher</th><th>Days</th></tr></thead><tbody>' + rows.map(function (r) {
          return '<tr data-sub="' + r.subjectId + '"><td><input type="checkbox" class="form-check-input" data-k="off" aria-label="Offer ' + esc(r.name) + '"' + (r.offered ? ' checked' : '') + (edit ? '' : ' disabled') + '></td><td><b>' + esc(r.name) + '</b><small>' + esc(r.code) + '</small></td><td>' +
            (edit ? '<div class="who"><span data-av>' + (r.teacherName ? SMS.avatar(r.teacherName, 'sm', r.teacherId) : '') + '</span><select class="form-select form-select-sm" data-k="tch" aria-label="Teacher for ' + esc(r.name) + '"' + (r.offered ? '' : ' disabled') + '>' + SMS.options(people(r.teacherId), r.teacherId, 'Teacher not assigned') + '</select></div>' : (r.teacherName ? '<div class="who">' + SMS.avatar(r.teacherName, 'sm', r.teacherId) + '<div>' + esc(r.teacherName) + '</div></div>' : '<span class="muted">—</span>')) + '</td><td><div class="rt-days' + (r.offered ? '' : ' off') + '">' + dayBoxes(r, edit) + '</div></td></tr>'; }).join('') + '</tbody></table></div>';
        SMS.reveal(box);
        if (!edit) return;
        box.onchange = function (e) {
          var tr = e.target.closest('tr'); if (!tr) return;
          var on = tr.querySelector('[data-k=off]').checked, sel = tr.querySelector('[data-k=tch]'); sel.disabled = !on;
          var boxes = Array.prototype.slice.call(tr.querySelectorAll('[data-day]'));
          boxes.forEach(function (x) { x.disabled = !on; });
          tr.querySelector('.rt-days').classList.toggle('off', !on);
          var days = boxes.filter(function (x) { return x.checked; }).map(function (x) { return Number(x.getAttribute('data-day')); });
          if (!days.length) { e.target.checked = true; return SMS.toast('Choose at least one day'); }
          tr.querySelector('[data-av]').innerHTML = sel.value ? SMS.avatar(sel.options[sel.selectedIndex].text.replace(/ \([^)]*\)$/, ''), 'sm', sel.value) : '';
          api('assignments.set', {sectionId: as.value, subjectId: tr.getAttribute('data-sub'), offered: on, teacherId: on ? sel.value : '', days: days})
            .then(function () { SMS.toast('Saved'); }).catch(function (er) { SMS.toast(er.message); loadRows(); });
        };
      }).catch(function (er) { box.innerHTML = '<p class="empty">' + esc(er.message) + '</p>'; });
    }
    ac.onchange = fill; as.onchange = loadRows; fill();
  }
})();
