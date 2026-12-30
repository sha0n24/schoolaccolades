(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api, lk, tab, F = {}, chart = null, cats = null;
  var METHODS = ['Cash', 'bKash', 'Nagad', 'Rocket', 'Bank transfer', 'Cheque', 'Card'];
  var $ = function (s) { return document.querySelector(s); };
  var COL = {Paid: 'green', Partial: 'orange', Unpaid: 'red', Valid: 'green', Voided: 'red'};
  var pill = function (t) { return '<span class="pill ' + (COL[t] || '') + '">' + esc(t) + '</span>'; };
  var taka = function (n) { return SMS.taka(n); };
  var canC = function () { return SMS.can('fees', 'create'); };
  document.addEventListener('sms:signout', function () { F = {}; cats = null; if (chart) { chart.destroy(); chart = null; } });

  SMS.views.fees = function () {
    var tabs = []; if (canC()) tabs.push(['collect', 'Collect fee']);
    tabs.push(['payments', 'Payments'], ['due', 'Outstanding'], ['setup', canC() || SMS.can('fees', 'edit') ? 'Fee setup' : 'Fee categories'], ['report', 'Collection reports']);
    tab = tabs.some(function (t) { return t[0] === SMS.opts.tab; }) ? SMS.opts.tab : tabs[0][0]; F.pay = F.pay || {}; F.due = F.due || {};
    SMS.view().innerHTML = '<div class="tabs no-print" role="tablist">' + tabs.map(function (t) { return '<button role="tab" data-t="' + t[0] + '"' + (t[0] === tab ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') +
      '</div><div id="fBody"><section class="panel">' + SMS.sk.toolbar(2, false) + SMS.sk.items(6) + '</section></div>';
    SMS.view().querySelector('.tabs').onclick = function (e) {
      var b = e.target.closest('[data-t]'); if (!b || b.getAttribute('data-t') === tab) return;
      tab = b.getAttribute('data-t'); this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); show();
    };
    SMS.lookups().then(function (l) { lk = l; show(); }).catch(SMS.fail);
  };
  function show() { if (chart) { chart.destroy(); chart = null; } var b = $('#fBody'); b.classList.remove('reveal'); ({collect: collectTab, payments: paymentsTab, due: dueTab, setup: setupTab, report: reportTab})[tab](b); }
  var clsOpts = function (sel, blank) { return SMS.options(lk.classes.map(function (c) { return [c.classId, c.name]; }), sel || '', blank); };
  var secOpts = function (cid, sel, blank) { return SMS.options(lk.sections.filter(function (x) { return x.classId === cid; }).map(function (x) { return [x.sectionId, 'Section ' + x.name]; }), sel || '', blank); };
  var methodOpts = function (sel) { return SMS.options(METHODS.map(function (m) { return [m, m]; }), sel || 'Cash'); };
  function getCats() { return cats ? Promise.resolve(cats) : api('fees.categories').then(function (c) { cats = c; return c; }); }

  // ---------- receipt preview + download/print ----------
  function rcptHtml(d) {
    return (d.status === 'Voided' ? '<div class="ro">This receipt was cancelled' + (d.voidReason ? ': ' + esc(d.voidReason) : '') + '.</div>' : '') + '<div class="rcpt"><div class="d-flex justify-content-between flex-wrap gap-2 mb-2"><div class="tt">' + esc(d.receiptNo) + '</div><div class="muted">' + esc(SMS.pretty(d.date)) + '</div></div>' +
      '<div class="info-grid">' + SMS.info('Student', d.student.name) + SMS.info('Student ID', d.student.studentId) + SMS.info('Class', d.student.className + ' · ' + d.student.sectionName) + SMS.info('Fee', d.category + (d.period ? ' (' + d.period + ')' : '')) +
      SMS.info('Previous balance', taka(d.prevBalance)) + SMS.info('Amount paid', taka(d.amount)) + SMS.info('Remaining balance', taka(d.remaining)) + SMS.info('Method', d.method + (d.reference ? ' · ' + d.reference : '')) + SMS.info('Received by', d.receivedBy) + '</div>' +
      '<div class="muted mt-2">' + esc(SMS.words(d.amount)) + '</div></div>';
  }
  function rcptButtons(d) {
    var safe = function (fn) { return function () { try { fn(d); } catch (e) { SMS.toast(e.message); } }; };
    return [{label: 'Close', onClick: function (m) { m.close(); }}, {label: '<i class="bi bi-printer"></i> Print', cls: 'btn-outline-primary', onClick: safe(SMS.pdf.printReceipt)},
      {label: '<i class="bi bi-file-earmark-pdf"></i> Download PDF', cls: 'btn-primary', onClick: safe(SMS.pdf.downloadReceipt)}];
  }
  function receiptModal(pid) {
    var h = SMS.modal({title: 'Receipt', size: '', body: SMS.sk.profile(), buttons: [{label: 'Close', onClick: function (m) { m.close(); }}]});
    api('fees.receipt', {paymentId: pid}).then(function (d) { h.set({body: rcptHtml(d), buttons: rcptButtons(d)}); }).catch(function (e) { h.close(); SMS.toast(e.message); });
  }

  // ---------- collect a payment ----------
  function collectModal(it, stu, done) {
    var bal = it.balance;
    var body = '<div class="info-grid mb-2">' + SMS.info('Student', stu.name) + SMS.info('Fee', it.category + (it.note ? ' - ' + it.note : '') + ' (' + it.period + ')') + SMS.info('Outstanding', taka(bal)) + '</div><form class="row g-3" novalidate>' +
      SMS.field('Amount (৳)', 'amount', bal, {type: 'number', req: 1, col: 6, attrs: 'min="0.01" step="0.01" max="' + bal + '" inputmode="decimal"', hint: 'Part payments are allowed.'}) + SMS.field('Payment date', 'date', SMS.ymd(new Date()), {type: 'date', req: 1, col: 6, attrs: 'max="' + SMS.ymd(new Date()) + '"'}) +
      SMS.field('Payment method', 'method', 'Cash', {type: 'select', req: 1, col: 6, options: methodOpts()}) + SMS.field('Reference / transaction ID', 'reference', '', {col: 6, hint: 'Optional'}) + SMS.field('Note', 'note', '', {col: 12}) +
      '<div class="col-12"><div class="info"><small>Remaining after this payment</small><div id="cRem" style="font-weight:800"></div></div></div></form>';
    var h = SMS.modal({title: 'Collect fee', size: '', body: body, buttons: [{label: 'Cancel', onClick: function (m) { m.close(); }}, {label: 'Record payment', cls: 'btn-primary', onClick: function (m) {
      var d = SMS.formData(m.el); d.feeId = it.feeId; m.busy(true);
      api('fees.collect', d).then(function (r) {
        done();
        m.set({title: 'Payment recorded', body: '<div class="done"><i class="bi bi-check-circle-fill"></i><h4>Payment recorded</h4><div class="muted">Receipt ' + esc(r.receiptNo) + '</div></div>' + rcptHtml(r), buttons: rcptButtons(r)});
      }).catch(function (e) { m.busy(false); m.error(e.message); }); }}]});
    var amt = h.el.querySelector('#f_amount'), rem = h.el.querySelector('#cRem');
    var upd = function () { var v = Number(amt.value); rem.textContent = isNaN(v) || v <= 0 ? taka(bal) : v > bal ? 'More than the outstanding balance' : taka(Math.round((bal - v) * 100) / 100); }; amt.oninput = upd; upd();
  }

  // ---------- tab: collect ----------
  function collectTab(b) {
    b.innerHTML = '<div class="split"><section class="panel"><h3><i class="bi bi-search"></i>Find student</h3><div class="toolbar"><div class="search"><i class="bi bi-search"></i><input id="cq" class="form-control" placeholder="Name, ID or roll no." aria-label="Search students" value="' + esc(F.cq || '') + '"></div>' +
      '<select id="cc" class="form-select" aria-label="Class">' + clsOpts(F.cc, 'All classes') + '</select></div><div id="cList"></div></section><section class="panel" id="cStu"><p class="empty">Select a student to see their fees.</p></section></div>';
    SMS.reveal(b);
    var find = function () {
      if (!$('#cq')) return; F.cq = $('#cq').value.trim(); F.cc = $('#cc').value; var box = $('#cList');
      if (!F.cq && !F.cc) { box.innerHTML = '<p class="empty">Type a name, ID or roll number, or pick a class.</p>'; return; }
      box.innerHTML = SMS.sk.items(4);
      api('students.list', {q: F.cq, classId: F.cc, pageSize: 8}).then(function (r) {
        box.innerHTML = r.rows.length ? r.rows.map(function (s) { return '<button class="pick" data-id="' + s.studentId + '">' + SMS.avatar(s.name) + '<div><b>' + esc(s.name) + '</b><small>' + esc(s.studentId) + ' · ' + esc(s.className) + ' ' + esc(s.sectionName) + ' · Roll ' + s.roll + '</small></div></button>'; }).join('') +
          (r.total > r.rows.length ? '<p class="muted">Showing ' + r.rows.length + ' of ' + r.total + '. Type more to narrow it down.</p>' : '') : '<p class="empty">No students found.</p>';
        SMS.reveal(box);
      }).catch(function (e) { box.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
    };
    $('#cq').oninput = SMS.debounce(find, 250); $('#cc').onchange = find;
    $('#cList').onclick = function (e) { var p = e.target.closest('[data-id]'); if (!p) return; F.stu = p.getAttribute('data-id'); loadStudent(); var el = $('#cStu'); if (el.scrollIntoView && window.innerWidth < 992) el.scrollIntoView({behavior: 'smooth', block: 'start'}); };
    find(); if (F.stu) loadStudent();
  }
  function loadStudent() {
    var el = $('#cStu'); el.classList.remove('reveal'); el.innerHTML = '<div class="stu-head"><span class="sk sk-circle" style="width:64px;height:64px"></span><div class="flex-grow-1">' + SMS.sk.line('40%', 'lg') + '<div style="height:8px"></div>' + SMS.sk.line('60%') + '</div></div>' + SMS.sk.items(4);
    api('fees.student', {studentId: F.stu}).then(function (r) {
      var st = r.student;
      el.innerHTML = '<div class="stu-head">' + SMS.avatar(st.name, true) + '<div><h4>' + esc(st.name) + '</h4><div class="muted">' + esc(st.studentId) + ' · ' + esc(st.className) + ' · Section ' + esc(st.sectionName) + ' · Roll ' + st.roll + '</div><div class="muted">Guardian: ' + esc(st.guardian) + '</div></div>' +
        '<div class="ms-auto d-flex gap-2 align-items-center flex-wrap"><div class="kpi k-red"><b>' + taka(r.outstanding) + '</b><span>Outstanding</span></div><button class="btn btn-outline-primary" id="asg"><i class="bi bi-plus-lg"></i> Assign fee</button></div></div>' +
        '<div class="table-responsive"><table class="table sms-table"><thead><tr><th>Fee</th><th>Period</th><th class="num">Due</th><th class="num">Paid</th><th class="num">Balance</th><th>Status</th><th></th></tr></thead><tbody class="fade-rows">' +
        (r.items.length ? r.items.map(function (i, k) { return '<tr><td><b>' + esc(i.category) + '</b>' + (i.note ? '<small>' + esc(i.note) + '</small>' : '') + '</td><td>' + esc(i.period) + '</td><td class="num">' + taka(i.due) + '</td><td class="num">' + taka(i.paid) + '</td><td class="num"><b>' + taka(i.balance) + '</b></td><td>' + pill(i.status) + '</td><td class="text-end">' +
          (i.balance > 0 ? '<button class="btn btn-sm btn-primary" data-k="' + k + '">Collect</button>' : '') + '</td></tr>'; }).join('') : '<tr><td colspan="7" class="muted text-center py-3">No fees assigned yet. Use "Assign fee".</td></tr>') + '</tbody></table></div>' +
        '<div class="sec-t"><i class="bi bi-receipt"></i>Recent payments</div>' + (r.payments.length ? '<div class="table-responsive"><table class="table sms-table"><thead><tr><th>Receipt</th><th>Date</th><th>Fee</th><th class="num">Amount</th><th>Method</th><th>Status</th><th></th></tr></thead><tbody>' +
        r.payments.map(function (p) { return '<tr><td>' + esc(p.receiptNo) + '</td><td>' + esc(SMS.pretty(p.date)) + '</td><td>' + esc(p.category) + '</td><td class="num">' + taka(p.amount) + '</td><td>' + esc(p.method) + '</td><td>' + pill(p.status) + '</td><td class="text-end"><button class="rb" data-rc="' + p.paymentId + '" title="Receipt" aria-label="Receipt ' + esc(p.receiptNo) + '"><i class="bi bi-file-earmark-text"></i></button></td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="empty">No payments yet.</p>');
      SMS.reveal(el);
      el.onclick = function (e) {
        var c = e.target.closest('[data-k]'), rc = e.target.closest('[data-rc]');
        if (c) collectModal(r.items[Number(c.getAttribute('data-k'))], st, loadStudent); if (rc) receiptModal(rc.getAttribute('data-rc'));
        if (e.target.closest('#asg')) assignModal(st, loadStudent);
      };
    }).catch(function (e) { el.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
  }
  function assignModal(st, done) {
    getCats().then(function (cs) {
      var h = SMS.modal({title: 'Assign fee to ' + st.name, size: '', body: '<form class="row g-3" novalidate>' + SMS.field('Fee category', 'catId', '', {type: 'select', req: 1, col: 12, options: SMS.options(cs.map(function (c) { return [c.catId, c.name + ' (' + SMS.taka(c.amount) + ')']; }), '', 'Select')}) +
        SMS.field('For month', 'period', SMS.ymd(new Date()).slice(0, 7), {type: 'month', req: 1, col: 6}) + SMS.field('Amount (৳)', 'amount', '', {type: 'number', col: 6, attrs: 'min="1" step="0.01"', hint: 'Leave empty to use the category amount.'}) +
        SMS.field('Note', 'note', '', {col: 12, hint: 'Needed to tell apart several "Other" fees in a month.'}) + '</form>', buttons: [{label: 'Cancel', onClick: function (m) { m.close(); }},
        {label: 'Assign fee', cls: 'btn-primary', onClick: function (m) { var d = SMS.formData(m.el); d.studentId = st.studentId; SMS.submit(m, api('fees.assign', d), 'Fee assigned', done); }}]});
    });
  }

  // ---------- tab: payments ----------
  var PH = '<thead><tr><th>Receipt</th><th>Date</th><th>Student</th><th class="d-none d-md-table-cell">Fee</th><th class="num">Amount</th><th class="d-none d-md-table-cell">Method</th><th>Status</th><th class="text-end">Actions</th></tr></thead>';
  var PC = [{k: 't'}, {k: 't'}, {k: 't2'}, {k: 't', c: 'd-none d-md-table-cell'}, {k: 't'}, {k: 't', c: 'd-none d-md-table-cell'}, {k: 'pill'}, {k: 'acts'}];
  function paymentsTab(b) {
    var f = F.pay; f.page = f.page || 1;
    b.innerHTML = '<section class="panel"><div class="toolbar"><div class="search"><i class="bi bi-search"></i><input id="pq" class="form-control" placeholder="Student name, ID or receipt no." aria-label="Search payments" value="' + esc(f.q || '') + '"></div>' +
      '<input type="date" id="pf" class="form-control" style="width:auto" value="' + esc(f.from || '') + '" aria-label="From date"><input type="date" id="pt" class="form-control" style="width:auto" value="' + esc(f.to || '') + '" aria-label="To date">' +
      '<select id="pm" class="form-select" aria-label="Method">' + SMS.options(METHODS.map(function (m) { return [m, m]; }), f.method || '', 'All methods') + '</select>' +
      '<select id="ps" class="form-select" aria-label="Status">' + SMS.options([['Valid', 'Valid'], ['Voided', 'Voided']], f.status || '', 'All status') + '</select></div>' +
      '<div id="pStrip" class="mb-2 muted">&nbsp;</div><div class="table-responsive"><table class="table sms-table">' + PH + '<tbody id="pRows" class="fade-rows"></tbody></table></div><div id="pPg" class="mt-2"></div></section>';
    SMS.reveal(b);
    var go = function () { if (!$('#pq')) return; f.q = $('#pq').value.trim(); f.from = $('#pf').value; f.to = $('#pt').value; f.method = $('#pm').value; f.status = $('#ps').value; f.page = 1; load(); };
    $('#pq').oninput = SMS.debounce(go, 300); ['#pf', '#pt', '#pm', '#ps'].forEach(function (s) { $(s).onchange = go; });
    $('#pRows').onclick = function (e) {
      var r = e.target.closest('[data-rc]'), v = e.target.closest('[data-void]');
      if (r) receiptModal(r.getAttribute('data-rc'));
      if (v) reasonModal('Void payment ' + v.getAttribute('data-no'), 'Reason for voiding', 'The fee balance is restored and the receipt stays on record marked VOID.', function (t) { return api('fees.void', {paymentId: v.getAttribute('data-void'), reason: t}); }, load);
    };
    load();
    function load() {
      var tb = $('#pRows'); tb.innerHTML = SMS.sk.rows(8, PC); $('#pPg').innerHTML = SMS.sk.line('140px');
      api('fees.payments', {q: f.q, from: f.from, to: f.to, method: f.method, status: f.status, page: f.page}).then(function (r) {
        $('#pStrip').innerHTML = 'Collected (valid payments): <b>' + taka(r.totalAmount) + '</b> from ' + r.validCount + ' payment' + (r.validCount === 1 ? '' : 's');
        tb.innerHTML = r.rows.length ? r.rows.map(function (p) {
          return '<tr class="' + (p.status === 'Voided' ? 'muted' : '') + '"><td><b>' + esc(p.receiptNo) + '</b></td><td>' + esc(SMS.pretty(p.date)) + '</td><td><b>' + esc(p.studentName) + '</b><small>' + esc(p.studentId) + ' · ' + esc(p.className) + ' ' + esc(p.sectionName) + '</small></td><td class="d-none d-md-table-cell">' + esc(p.category) + (p.period ? '<small>' + esc(p.period) + '</small>' : '') + '</td>' +
            '<td class="num"><b>' + taka(p.amount) + '</b></td><td class="d-none d-md-table-cell">' + esc(p.method) + '</td><td>' + pill(p.status) + '</td><td class="text-end nowrap"><button class="rb" data-rc="' + p.paymentId + '" title="Receipt" aria-label="Receipt ' + esc(p.receiptNo) + '"><i class="bi bi-file-earmark-text"></i></button>' +
            (SMS.can('fees', 'void') && p.status === 'Valid' ? '<button class="rb" data-void="' + p.paymentId + '" data-no="' + esc(p.receiptNo) + '" title="Void payment" aria-label="Void ' + esc(p.receiptNo) + '"><i class="bi bi-x-octagon"></i></button>' : '') + '</td></tr>'; }).join('') :
          '<tr><td colspan="8" class="text-center muted py-4">No payments match your search.</td></tr>';
        SMS.pager($('#pPg'), r, function (pg) { f.page = pg; load(); });
      }).catch(function (e) { tb.innerHTML = '<tr><td colspan="8" class="text-center muted py-4">' + esc(e.message) + '</td></tr>'; });
    }
  }
  function reasonModal(title, label, hint, go, after) {
    SMS.modal({title: title, size: '', body: '<p class="muted">' + esc(hint) + '</p><form class="row g-3" novalidate>' + SMS.field(label, 'reason', '', {type: 'textarea', col: 12, req: 1}) + '</form>',
      buttons: [{label: 'Cancel', onClick: function (m) { m.close(); }}, {label: 'Confirm', cls: 'btn-danger', onClick: function (m) { SMS.submit(m, go(SMS.formData(m.el).reason), 'Done', after); }}]});
  }

  // ---------- tab: outstanding ----------
  var DH = '<thead><tr><th>Student</th><th class="d-none d-md-table-cell">Class</th><th>Fee</th><th class="d-none d-md-table-cell">Period</th><th class="num d-none d-md-table-cell">Due</th><th class="num">Balance</th><th>Status</th><th></th></tr></thead>';
  var DC = [{k: 't2'}, {k: 't', c: 'd-none d-md-table-cell'}, {k: 't'}, {k: 't', c: 'd-none d-md-table-cell'}, {k: 't', c: 'd-none d-md-table-cell'}, {k: 't'}, {k: 'pill'}, {k: 'acts'}];
  function dueTab(b) {
    var f = F.due; f.page = f.page || 1;
    getCats().then(function (cs) {
      b.innerHTML = '<section class="panel"><div class="print-only"><h3>' + esc(SMS.school.schoolName) + '</h3><div>Outstanding fees</div></div><div class="toolbar"><div class="search"><i class="bi bi-search"></i><input id="dq" class="form-control" placeholder="Student name or ID" aria-label="Search" value="' + esc(f.q || '') + '"></div>' +
        '<select id="dc" class="form-select" aria-label="Class">' + clsOpts(f.classId, 'All classes') + '</select><select id="ds" class="form-select" aria-label="Section">' + (f.classId ? secOpts(f.classId, f.sectionId, 'All sections') : '<option value="">All sections</option>') + '</select>' +
        '<select id="dk" class="form-select" aria-label="Fee category">' + SMS.options(cs.map(function (c) { return [c.catId, c.name]; }), f.catId || '', 'All fees') + '</select>' +
        '<input type="month" id="dp" class="form-control" style="width:auto" value="' + esc(f.period || '') + '" aria-label="Month"><span class="ms-auto d-flex gap-2 no-print">' + SMS.pdfBtn('dPdf') + '<button class="btn btn-outline-primary" id="dPr"><i class="bi bi-printer"></i> Print</button></span></div>' +
        '<div id="dStrip" class="mb-2 muted">&nbsp;</div><div class="table-responsive"><table class="table sms-table">' + DH + '<tbody id="dRows" class="fade-rows"></tbody></table></div><div id="dPg" class="mt-2"></div></section>';
      SMS.reveal(b);
      var go = function () { if (!$('#dq')) return; f.q = $('#dq').value.trim(); f.classId = $('#dc').value; f.sectionId = $('#ds').value; f.catId = $('#dk').value; f.period = $('#dp').value; f.page = 1; load(); };
      $('#dq').oninput = SMS.debounce(go, 300); $('#dc').onchange = function () { $('#ds').innerHTML = this.value ? secOpts(this.value, '', 'All sections') : '<option value="">All sections</option>'; go(); };
      ['#ds', '#dk', '#dp'].forEach(function (s) { $(s).onchange = go; }); $('#dPr').onclick = function () { window.print(); };
      $('#dPdf').onclick = function () { SMS.run(this, function () { return SMS.fetchAll('fees.outstanding', {q: f.q, classId: f.classId, sectionId: f.sectionId, catId: f.catId, period: f.period}, 30).then(function (r) {
        SMS.pdf.exportReport({title: 'Outstanding fees', subtitle: ['Total outstanding ' + SMS.bdt(r.first.totalBalance) + ' | ' + r.first.total + ' fee items | ' + r.first.students + ' students' + (r.truncated ? ' (first 3000 shown)' : '')],
          sections: [{head: ['Student', 'ID', 'Class', 'Fee', 'Period', 'Due', 'Paid', 'Balance'], widths: [2.4, 1.2, 1.5, 2, 1, 1.2, 1.2, 1.3], align: ['l', 'l', 'l', 'l', 'l', 'r', 'r', 'r'],
            rows: r.rows.map(function (x) { return [x.studentName, x.studentId, x.className + ' ' + x.sectionName, x.category + (x.note ? ' - ' + x.note : ''), x.period, SMS.bdt(x.due), SMS.bdt(x.paid), SMS.bdt(x.balance)]; }), total: ['Total', '', '', '', '', '', '', SMS.bdt(r.first.totalBalance)]}]}); }); }); };
      var rows = [];
      $('#dRows').onclick = function (e) { var c = e.target.closest('[data-k]'); if (!c) return; var i = rows[Number(c.getAttribute('data-k'))]; collectModal(i, {name: i.studentName, studentId: i.studentId}, load); };
      load();
      function load() {
        var tb = $('#dRows'); tb.innerHTML = SMS.sk.rows(8, DC); $('#dPg').innerHTML = SMS.sk.line('140px');
        api('fees.outstanding', {q: f.q, classId: f.classId, sectionId: f.sectionId, catId: f.catId, period: f.period, page: f.page}).then(function (r) {
          rows = r.rows; $('#dStrip').innerHTML = 'Total outstanding: <b>' + taka(r.totalBalance) + '</b> · ' + r.total + ' fee item' + (r.total === 1 ? '' : 's') + ' · ' + r.students + ' student' + (r.students === 1 ? '' : 's');
          tb.innerHTML = r.rows.length ? r.rows.map(function (i, k) {
            return '<tr><td><b>' + esc(i.studentName) + '</b><small>' + esc(i.studentId) + '</small></td><td class="d-none d-md-table-cell">' + esc(i.className) + ' ' + esc(i.sectionName) + '</td><td>' + esc(i.category) + (i.note ? '<small>' + esc(i.note) + '</small>' : '') + '</td><td class="d-none d-md-table-cell">' + esc(i.period) + '</td><td class="num d-none d-md-table-cell">' + taka(i.due) + '</td><td class="num"><b>' + taka(i.balance) + '</b></td><td>' + pill(i.status) + '</td>' +
              '<td class="text-end no-print">' + (canC() ? '<button class="btn btn-sm btn-primary" data-k="' + k + '">Collect</button>' : '') + '</td></tr>'; }).join('') : '<tr><td colspan="8" class="text-center muted py-4">No outstanding fees. 🎉</td></tr>';
          SMS.pager($('#dPg'), r, function (pg) { f.page = pg; load(); });
        }).catch(function (e) { tb.innerHTML = '<tr><td colspan="8" class="text-center muted py-4">' + esc(e.message) + '</td></tr>'; });
      }
    });
  }

  // ---------- tab: setup (categories + bulk assign) ----------
  function setupTab(b) {
    b.innerHTML = '<section class="panel">' + SMS.sk.items(4) + '</section>';
    api('fees.categories').then(function (cs) {
      cats = cs; var edit = SMS.can('fees', 'edit'), add = canC();
      b.innerHTML = '<section class="panel mb-3"><div class="cls-head"><h3><i class="bi bi-tags"></i>Fee categories</h3>' + (add ? '<button class="btn btn-primary btn-sm ms-auto" id="cAdd"><i class="bi bi-plus-lg"></i> Add category</button>' : '') + '</div>' +
        '<div class="table-responsive"><table class="table sms-table"><thead><tr><th>Category</th><th class="num">Default amount</th><th></th></tr></thead><tbody class="fade-rows">' + cs.map(function (c) {
          return '<tr><td><b>' + esc(c.name) + '</b></td><td class="num">' + taka(c.amount) + '</td><td class="text-end">' + (edit ? '<button class="rb" data-e="' + c.catId + '" data-nm="' + esc(c.name) + '" data-am="' + c.amount + '" title="Edit" aria-label="Edit ' + esc(c.name) + '"><i class="bi bi-pencil"></i></button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div></section>' +
        (add ? '<section class="panel"><h3><i class="bi bi-people"></i>Assign fees to many students</h3><p class="muted">Creates one fee record per student. Students who already have that fee for the month are skipped, so it is safe to run twice.</p><form class="row g-3" id="bk" novalidate>' +
          SMS.field('Fee category', 'catId', '', {id: 'bk_catId', type: 'select', req: 1, col: 3, options: SMS.options(cs.map(function (c) { return [c.catId, c.name]; }), '', 'Select')}) + SMS.field('For month', 'period', SMS.ymd(new Date()).slice(0, 7), {id: 'bk_period', type: 'month', req: 1, col: 3}) +
          SMS.field('Class', 'classId', '', {id: 'bk_classId', type: 'select', req: 1, col: 3, options: clsOpts('', 'Select') .replace('</option>', '</option><option value="ALL">All classes</option>')}) + SMS.field('Section', 'sectionId', '', {id: 'bk_sectionId', type: 'select', col: 3, options: '<option value="">All sections</option>'}) +
          SMS.field('Amount (৳)', 'amount', '', {id: 'bk_amount', type: 'number', col: 3, attrs: 'min="1" step="0.01"', hint: 'Empty = category amount'}) + SMS.field('Note', 'note', '', {id: 'bk_note', col: 6, hint: 'Optional'}) +
          '<div class="col-12 col-md-3 d-flex align-items-end"><button type="button" class="btn btn-primary btn-s w-100" id="bkGo"><span class="spin" aria-hidden="true"></span><span>Assign fees</span></button></div></form></section>' : '');
      SMS.reveal(b);
      var catForm = function (c) {
        SMS.modal({title: c ? 'Edit fee category' : 'Add fee category', size: '', body: '<form class="row g-3" novalidate>' + SMS.field('Name', 'name', c ? c.nm : '', {req: 1, col: 12}) + SMS.field('Default amount (৳)', 'amount', c ? c.am : '', {type: 'number', req: 1, col: 12, attrs: 'min="0" step="0.01"'}) + '</form>',
          buttons: [{label: 'Cancel', onClick: function (m) { m.close(); }}, {label: 'Save', cls: 'btn-primary', onClick: function (m) { var d = SMS.formData(m.el); if (c) d.catId = c.id; SMS.submit(m, api(c ? 'fees.categoryUpdate' : 'fees.categoryCreate', d), 'Category saved', function () { cats = null; setupTab(b); }); }}]});
      };
      if (add) $('#cAdd').onclick = function () { catForm(null); };
      b.querySelector('tbody').onclick = function (e) { var x = e.target.closest('[data-e]'); if (x) catForm({id: x.getAttribute('data-e'), nm: x.getAttribute('data-nm'), am: x.getAttribute('data-am')}); };
      if (add) {
        $('#bk [name=classId]').onchange = function () { $('#bk [name=sectionId]').innerHTML = this.value && this.value !== 'ALL' ? secOpts(this.value, '', 'All sections') : '<option value="">All sections</option>'; };
        $('#bkGo').onclick = function () {
          var d = SMS.formData($('#bk')), btn = this; if (!d.catId || !d.classId) return SMS.toast('Choose a fee category and a class.');
          var who = d.classId === 'ALL' ? 'ALL active students' : 'the selected ' + (d.sectionId ? 'section' : 'class');
          if (!confirm('Assign ' + cs.filter(function (c) { return c.catId === d.catId; })[0].name + ' for ' + d.period + ' to ' + who + '?')) return;
          btn.classList.add('busy'); btn.disabled = true;
          api('fees.assign', d).then(function (r) { SMS.toast(r.created + ' fee record' + (r.created === 1 ? '' : 's') + ' created' + (r.skipped ? ', ' + r.skipped + ' skipped (already assigned)' : '')); }).catch(function (e) { alert(e.message); }).then(function () { btn.classList.remove('busy'); btn.disabled = false; });
        };
      }
    }).catch(function (e) { b.innerHTML = '<section class="panel"><p class="empty">' + esc(e.message) + '</p></section>'; });
  }

  // ---------- tab: collection reports ----------
  function reportTab(b) {
    F.rep = F.rep || {type: 'daily', value: ''};
    b.innerHTML = '<section class="panel"><div class="print-only"><h3>' + esc(SMS.school.schoolName) + '</h3><div>Fee collection report</div></div><div class="toolbar no-print"><span id="rpC" class="d-flex gap-2 flex-wrap"></span><span class="ms-auto d-flex gap-2">' + SMS.pdfBtn('rpPdf') + '<button class="btn btn-outline-primary" id="rpPr"><i class="bi bi-printer"></i> Print</button></span></div><div id="rpA"></div></section>';
    SMS.reveal(b); $('#rpPr').onclick = function () { window.print(); };
    SMS.periodControls($('#rpC'), F.rep, ['daily', 'monthly', 'yearly'], load); load();
    function load() {
      var a = $('#rpA'); a.classList.remove('reveal'); if (chart) { chart.destroy(); chart = null; }
      a.innerHTML = '<div class="stat-row mb-3">' + SMS.sk.box(58) + '</div>' + SMS.sk.items(4);
      api('fees.report', F.rep).then(function (r) {
        var tbl = function (title, rows) { return '<div class="sec-t">' + title + '</div>' + (rows.length ? '<table class="mini"><thead><tr><th>Name</th><th class="num">Payments</th><th class="num">Amount</th></tr></thead><tbody>' + rows.map(function (x) { return '<tr><td>' + esc(x.name) + '</td><td class="num">' + x.count + '</td><td class="num">' + taka(x.amount) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="empty">No payments.</p>'); };
        a.innerHTML = '<div class="stat-row mb-2"><div class="kpi k-teal"><b>' + taka(r.total) + '</b><span>Total collected</span></div><div class="kpi"><b>' + r.count + '</b><span>Payments</span></div></div>' +
          (r.series.labels.length ? '<div class="chartbox" style="height:230px"><canvas id="rpCh"></canvas></div>' : '') + '<div class="two">' + '<div>' + tbl('By fee category', r.byCategory) + '</div><div>' + tbl('By payment method', r.byMethod) + '</div></div>' +
          (r.rows.length ? '<div class="sec-t">Payments</div><div class="table-responsive"><table class="table sms-table"><thead><tr><th>Date</th><th>Receipt</th><th>Student</th><th>Fee</th><th class="num">Amount</th><th>Method</th></tr></thead><tbody class="fade-rows">' +
            r.rows.map(function (x) { return '<tr><td>' + esc(SMS.pretty(x.date)) + '</td><td>' + esc(x.receiptNo) + '</td><td>' + esc(x.studentName) + '<small>' + esc(x.className) + ' ' + esc(x.sectionName) + '</small></td><td>' + esc(x.category) + '</td><td class="num">' + taka(x.amount) + '</td><td>' + esc(x.method) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
            (r.truncated ? '<p class="muted">Showing the first 500 payments.</p>' : '') : '');
        SMS.reveal(a);
        $('#rpPdf').onclick = function () { SMS.run(this, function () { SMS.pdf.exportReport({title: 'Fee collection report', subtitle: [(r.type === 'daily' ? 'Date ' : r.type === 'monthly' ? 'Month ' : 'Year ') + r.value + ' | Total ' + SMS.bdt(r.total) + ' | ' + r.count + ' payments'],
          sections: [{title: 'By fee category', head: ['Category', 'Payments', 'Amount'], widths: [3, 1, 1.6], align: ['l', 'r', 'r'], rows: r.byCategory.map(function (x) { return [x.name, x.count, SMS.bdt(x.amount)]; })},
            {title: 'By payment method', head: ['Method', 'Payments', 'Amount'], widths: [3, 1, 1.6], align: ['l', 'r', 'r'], rows: r.byMethod.map(function (x) { return [x.name, x.count, SMS.bdt(x.amount)]; })},
            {title: 'Payments' + (r.truncated ? ' (first 500)' : ''), head: ['Date', 'Receipt', 'Student', 'Class', 'Fee', 'Amount', 'Method'], widths: [1.3, 1.5, 2.4, 1.3, 1.6, 1.4, 1.2], align: ['l', 'l', 'l', 'l', 'l', 'r', 'l'],
              rows: r.rows.map(function (x) { return [SMS.pretty(x.date), x.receiptNo, x.studentName, x.className + ' ' + x.sectionName, x.category, SMS.bdt(x.amount), x.method]; })}]}); }); };
        if (r.series.labels.length && $('#rpCh')) chart = new Chart($('#rpCh'), {type: 'bar', data: {labels: r.series.labels, datasets: [{label: 'Collected (৳)', data: r.series.data, backgroundColor: '#1565e8', borderRadius: 6}]},
          options: {maintainAspectRatio: false, plugins: {legend: {display: false}}, scales: {y: {beginAtZero: true, grid: {color: '#eef2fb'}}, x: {grid: {display: false}}}}});
      }).catch(function (e) { a.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
    }
  }
})();
