/* Activity logs (Principal, Chairman) and communication history. */
(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api, L = {page: 1}, C = {page: 1};
  var $ = function (s) { return document.querySelector(s); };
  document.addEventListener('sms:signout', function () { L = {page: 1}; C = {page: 1}; });
  var when = function (iso) { var d = new Date(iso); return d.toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'}) + ' ' + d.toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit'}); };
  var json = function (t) { try { var o = JSON.parse(t); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } };

  // ================= activity logs =================
  var LH = '<thead><tr><th>When</th><th>User</th><th>Action</th><th class="d-none d-md-table-cell">Module</th><th class="text-end">Details</th></tr></thead>';
  var LC = [{k: 't'}, {k: 't2'}, {k: 't2'}, {k: 't', c: 'd-none d-md-table-cell'}, {k: 'acts'}];
  SMS.views.logs = function () {
    SMS.view().innerHTML = '<section class="panel"><div class="toolbar"><div class="search"><i class="bi bi-search"></i><input id="lq" class="form-control" placeholder="Search action, user or record" aria-label="Search logs" value="' + esc(L.q || '') + '"></div>' +
      '<select id="lm" class="form-select" aria-label="Module"><option value="">All modules</option></select><select id="lr" class="form-select" aria-label="Role"><option value="">All roles</option></select><select id="lu" class="form-select" aria-label="User"><option value="">All users</option></select>' +
      '<input type="date" id="lf" class="form-control" style="width:auto" value="' + esc(L.from || '') + '" aria-label="From date"><input type="date" id="lt" class="form-control" style="width:auto" value="' + esc(L.to || '') + '" aria-label="To date">' + SMS.pdfBtn('lPdf') + '</div>' +
      '<div class="table-responsive"><table class="table sms-table">' + LH + '<tbody id="lRows" class="fade-rows"></tbody></table></div><div id="lPg" class="mt-2"></div></section>';
    var rows = [], opts = false;
    var go = function () { if (!$('#lq')) return; L.q = $('#lq').value.trim(); L.module = $('#lm').value; L.role = $('#lr').value; L.userId = $('#lu').value; L.from = $('#lf').value; L.to = $('#lt').value; L.page = 1; load(); };
    $('#lq').oninput = SMS.debounce(go, 300); ['#lm', '#lr', '#lu', '#lf', '#lt'].forEach(function (s) { $(s).onchange = go; });
    $('#lRows').onclick = function (e) { var b = e.target.closest('[data-i]'); if (b) detail(rows[Number(b.getAttribute('data-i'))]); };
    $('#lPdf').onclick = function () {
      SMS.run(this, function () {
        return SMS.fetchAll('logs.list', {q: L.q, module: L.module, role: L.role, userId: L.userId, from: L.from, to: L.to}, 5).then(function (r) {
          SMS.pdf.exportReport({title: 'Activity log', subtitle: [(L.from || L.to ? 'Dates: ' + (L.from || 'start') + ' to ' + (L.to || 'today') : 'All dates') + (L.module ? ' | Module: ' + L.module : ''), r.rows.length + ' entries' + (r.truncated ? ' (latest 500 shown)' : '')],
            sections: [{head: ['When', 'User', 'Role', 'Action', 'Module'], widths: [2.2, 2, 1.4, 5, 1.4], rows: r.rows.map(function (x) { return [when(x.time), x.userName, x.role, x.action, x.module]; })}]});
        });
      });
    };
    function detail(x) {
      var b = json(x.before), a = json(x.after), keys = {}; [b, a].forEach(function (o) { if (o) Object.keys(o).forEach(function (k) { keys[k] = 1; }); });
      var ks = Object.keys(keys), val = function (v) { return v === undefined ? '<span class="muted">—</span>' : esc(typeof v === 'object' ? JSON.stringify(v) : v); };
      SMS.modal({title: 'Log entry', size: '', body: '<div class="info-grid mb-2">' + SMS.info('When', when(x.time)) + SMS.info('User', x.userName + ' (' + x.role + ')') + SMS.info('Module', x.module) + SMS.info('Record', x.recordId) + '</div><div class="info mb-2"><small>Action</small><div>' + esc(x.action) + '</div></div>' +
        (ks.length ? '<table class="mini diff"><thead><tr><th>Field</th><th>Before</th><th>After</th></tr></thead><tbody>' + ks.map(function (k) { return '<tr><td>' + esc(k) + '</td><td class="old">' + val(b ? b[k] : undefined) + '</td><td class="new">' + val(a ? a[k] : undefined) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="muted">No before/after values were recorded for this action.</p>'),
        buttons: [{label: 'Close', cls: 'btn-primary', onClick: function (m) { m.close(); }}]});
    }
    load();
    function load() {
      var tb = $('#lRows'); if (!tb) return; tb.innerHTML = SMS.sk.rows(8, LC); $('#lPg').innerHTML = SMS.sk.line('140px');
      api('logs.list', {q: L.q, module: L.module, role: L.role, userId: L.userId, from: L.from, to: L.to, page: L.page}).then(function (r) {
        rows = r.rows;
        if (!opts) { opts = true; $('#lm').innerHTML = SMS.options(r.modules.map(function (m) { return [m, m]; }), L.module || '', 'All modules'); $('#lr').innerHTML = SMS.options(r.roles.map(function (m) { return [m, m]; }), L.role || '', 'All roles'); $('#lu').innerHTML = SMS.options(r.users.map(function (u) { return [u.userId, u.name]; }), L.userId || '', 'All users'); }
        tb.innerHTML = r.rows.length ? r.rows.map(function (x, i) {
          var has = x.before || x.after;
          return '<tr><td class="nowrap">' + esc(when(x.time)) + '</td><td><div class="who">' + SMS.avatar(x.userName || '?', 'sm', x.userId) + '<div><b>' + esc(x.userName) + '</b><small>' + esc(x.role) + '</small></div></div></td><td>' + esc(x.action) + (x.recordId ? '<small>' + esc(x.recordId) + '</small>' : '') + '</td><td class="d-none d-md-table-cell"><span class="pill">' + esc(x.module) + '</span></td>' +
            '<td class="text-end">' + (has ? '<button class="rb" data-i="' + i + '" title="View changes" aria-label="View details"><i class="bi bi-eye"></i></button>' : '') + '</td></tr>'; }).join('') : '<tr><td colspan="5" class="text-center muted py-4">No log entries match.</td></tr>';
        SMS.pager($('#lPg'), r, function (p) { L.page = p; load(); });
      }).catch(function (e) { tb.innerHTML = '<tr><td colspan="5" class="text-center muted py-4">' + esc(e.message) + '</td></tr>'; });
    }
  };

  // ================= communication history =================
  var CH = '<thead><tr><th>When</th><th>Contact</th><th class="d-none d-md-table-cell">Phone</th><th>Category</th><th class="d-none d-md-table-cell">Opened by</th><th>Status</th></tr></thead>';
  var CC = [{k: 't'}, {k: 't2'}, {k: 't', c: 'd-none d-md-table-cell'}, {k: 'pill'}, {k: 't', c: 'd-none d-md-table-cell'}, {k: 'pill'}];
  SMS.views.comms = function () {
    SMS.view().innerHTML = '<section class="panel"><div class="note"><i class="bi bi-info-circle"></i> This list records when a WhatsApp chat was <b>opened</b> from the system. WhatsApp messages are sent manually, so the system cannot know whether a message was sent, delivered or read.</div>' +
      '<div class="toolbar"><div class="search"><i class="bi bi-search"></i><input id="cq" class="form-control" placeholder="Search contact, phone or user" aria-label="Search" value="' + esc(C.q || '') + '"></div><select id="cc" class="form-select" aria-label="Category"><option value="">All categories</option></select>' +
      '<input type="date" id="cf" class="form-control" style="width:auto" value="' + esc(C.from || '') + '" aria-label="From date"><input type="date" id="ct" class="form-control" style="width:auto" value="' + esc(C.to || '') + '" aria-label="To date">' + SMS.pdfBtn('cPdf') + '</div>' +
      '<div id="cStrip" class="mb-2 muted">&nbsp;</div><div class="table-responsive"><table class="table sms-table">' + CH + '<tbody id="cRows" class="fade-rows"></tbody></table></div><div id="cPg" class="mt-2"></div></section>';
    var opts = false;
    var go = function () { if (!$('#cq')) return; C.q = $('#cq').value.trim(); C.category = $('#cc').value; C.from = $('#cf').value; C.to = $('#ct').value; C.page = 1; load(); };
    $('#cq').oninput = SMS.debounce(go, 300); ['#cc', '#cf', '#ct'].forEach(function (s) { $(s).onchange = go; });
    $('#cPdf').onclick = function () {
      SMS.run(this, function () {
        return SMS.fetchAll('comms.list', {q: C.q, category: C.category, from: C.from, to: C.to}, 5).then(function (r) {
          SMS.pdf.exportReport({title: 'Communication history', subtitle: ['Records that a WhatsApp chat was opened. Not a delivery or read report.', r.rows.length + ' entries'],
            sections: [{head: ['When', 'Contact', 'Phone', 'Category', 'Opened by', 'Status'], widths: [2.2, 2.4, 1.8, 1.6, 1.8, 1.6], rows: r.rows.map(function (x) { return [when(x.time), x.targetName + ' (' + x.targetId + ')', x.phone, x.category, x.openedBy, x.label]; })}]});
        });
      });
    };
    load();
    function load() {
      var tb = $('#cRows'); if (!tb) return; tb.innerHTML = SMS.sk.rows(8, CC); $('#cPg').innerHTML = SMS.sk.line('140px');
      api('comms.list', {q: C.q, category: C.category, from: C.from, to: C.to, page: C.page}).then(function (r) {
        if (!opts) { opts = true; $('#cc').innerHTML = SMS.options(r.categories.map(function (c) { return [c, c]; }), C.category || '', 'All categories'); }
        $('#cStrip').innerHTML = (r.mine ? 'Showing your own communications. ' : '') + '<b>' + r.total + '</b> entr' + (r.total === 1 ? 'y' : 'ies') + (Object.keys(r.counts).length ? ' · ' + Object.keys(r.counts).map(function (k) { return esc(k) + ': ' + r.counts[k]; }).join(' · ') : '');
        tb.innerHTML = r.rows.length ? r.rows.map(function (x) {
          return '<tr><td class="nowrap">' + esc(when(x.time)) + '</td><td><b>' + esc(x.targetName) + '</b><small>' + esc(x.targetType) + ' · ' + esc(x.targetId) + '</small></td><td class="d-none d-md-table-cell">' + esc(x.phone) + '</td><td><span class="pill ' + (x.category === 'Absence notice' ? 'orange' : x.category === 'Result sharing' ? 'purple' : '') + '">' + esc(x.category) + '</span></td><td class="d-none d-md-table-cell">' + esc(x.openedBy) + '</td><td><span class="pill green">' + esc(x.label) + '</span></td></tr>'; }).join('') :
          '<tr><td colspan="6" class="text-center muted py-4">No communication recorded yet.</td></tr>';
        SMS.pager($('#cPg'), r, function (p) { C.page = p; load(); });
      }).catch(function (e) { tb.innerHTML = '<tr><td colspan="6" class="text-center muted py-4">' + esc(e.message) + '</td></tr>'; });
    }
  };
})();
