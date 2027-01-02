(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api, tab, S = {}, chart = null;
  var METHODS = ['Cash', 'bKash', 'Nagad', 'Rocket', 'Bank transfer', 'Cheque', 'Card'];
  var $ = function (s) { return document.querySelector(s); };
  var taka = function (n) { return SMS.taka(n); };
  var pill = function (t, c) { return '<span class="pill ' + (c || '') + '">' + esc(t) + '</span>'; };
  var curMonth = function () { return SMS.ymd(new Date()).slice(0, 7); };
  var methodOpts = function (sel) { return SMS.options(METHODS.map(function (m) { return [m, m]; }), sel || 'Cash'); };
  document.addEventListener('sms:signout', function () { S = {}; if (chart) { chart.destroy(); chart = null; } });

  SMS.views.finance = function () {
    var tabs = [['summary', 'Income & expenditure'], ['salary', 'Salaries'], ['salrep', 'Salary report'], ['exp', 'Expenses'], ['exprep', 'Expense report']];
    tab = tabs.some(function (t) { return t[0] === SMS.opts.tab; }) ? SMS.opts.tab : SMS.opts.add && SMS.can('salaries', 'create') ? 'salary' : 'summary'; SMS.opts.add = false;
    S.sum = S.sum || {type: 'monthly', value: ''}; S.sr = S.sr || {type: 'monthly', value: ''}; S.er = S.er || {type: 'monthly', value: ''}; S.month = S.month || curMonth(); S.ex = S.ex || {page: 1};
    SMS.view().innerHTML = '<div class="tabs no-print" role="tablist">' + tabs.map(function (t) { return '<button role="tab" data-t="' + t[0] + '"' + (t[0] === tab ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') +
      '</div><div id="nBody"><section class="panel">' + SMS.sk.toolbar(2, false) + SMS.sk.items(6) + '</section></div>';
    SMS.view().querySelector('.tabs').onclick = function (e) {
      var b = e.target.closest('[data-t]'); if (!b || b.getAttribute('data-t') === tab) return;
      tab = b.getAttribute('data-t'); this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); show();
    };
    show();
  };
  function show() { if (chart) { chart.destroy(); chart = null; } var b = $('#nBody'); b.classList.remove('reveal'); ({summary: summaryTab, salary: salaryTab, salrep: salRepTab, exp: expTab, exprep: expRepTab})[tab](b); }
  function line(canvas, labels, sets) {
    return new Chart(canvas, {type: 'bar', data: {labels: labels, datasets: sets.map(function (s) { return {label: s[0], data: s[1], backgroundColor: s[2], borderRadius: 5}; })},
      options: {maintainAspectRatio: false, plugins: {legend: {display: sets.length > 1, position: 'top'}}, scales: {y: {beginAtZero: true, grid: {color: '#eef2fb'}}, x: {grid: {display: false}}}}});
  }
  function shell(b, title, types, st, load, extra) {
    b.innerHTML = '<section class="panel"><div class="print-only"><h3>' + esc(SMS.school.schoolName) + '</h3><div>' + esc(title) + '</div></div><div class="toolbar no-print"><span id="pc" class="d-flex gap-2 flex-wrap"></span>' + (extra || '') + '<span class="ms-auto d-flex gap-2">' + SMS.pdfBtn('xp') + '<button class="btn btn-outline-primary" id="prt"><i class="bi bi-printer"></i> Print</button></span></div><div id="nA"></div></section>';
    SMS.reveal(b); $('#prt').onclick = function () { window.print(); };
    if (types) SMS.periodControls($('#pc'), st, types, load);
  }
  var bindXp = function (fn) { var b = $('#xp'); if (b) b.onclick = function () { SMS.run(this, fn); }; };
  var per = function (st) { return (st.type === 'daily' ? 'Date ' : st.type === 'monthly' ? 'Month ' : 'Year ') + st.value; };
  var skBlock = function (a) { a.classList.remove('reveal'); if (chart) { chart.destroy(); chart = null; } a.innerHTML = '<div class="stat-row mb-3">' + SMS.sk.box(58) + '</div>' + SMS.sk.box(200) + '<div style="height:12px"></div>' + SMS.sk.items(3); };
  var catTable = function (title, rows) { return '<div class="sec-t">' + title + '</div>' + (rows.length ? '<table class="mini"><thead><tr><th>Category</th><th class="num">Entries</th><th class="num">Amount</th></tr></thead><tbody>' + rows.map(function (x) { return '<tr><td>' + esc(x.name) + '</td><td class="num">' + x.count + '</td><td class="num">' + taka(x.amount) + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="empty">Nothing recorded.</p>'); };

  // ================= income & expenditure =================
  function summaryTab(b) {
    shell(b, 'Income and expenditure', ['monthly', 'yearly'], S.sum, load); load();
    function load() {
      var a = $('#nA'); skBlock(a);
      api('finance.summary', S.sum).then(function (r) {
        bindXp(function () { SMS.pdf.exportReport({title: 'Income and expenditure', subtitle: [per(S.sum)], sections: [
          {head: ['Item', 'Amount'], widths: [3, 1.6], align: ['l', 'r'], rows: [['Income (fees collected)', SMS.bdt(r.income)], ['Salaries paid', SMS.bdt(r.salaries)], ['Other expenses', SMS.bdt(r.expenses)], ['Total expenditure', SMS.bdt(r.expenditure)]], total: [r.net < 0 ? 'Deficit' : 'Surplus', SMS.bdt(Math.abs(r.net))]},
          {title: 'Income by fee category', head: ['Category', 'Payments', 'Amount'], widths: [3, 1, 1.6], align: ['l', 'r', 'r'], rows: r.incomeByCategory.map(function (x) { return [x.name, x.count, SMS.bdt(x.amount)]; })},
          {title: 'Expenses by category', head: ['Category', 'Entries', 'Amount'], widths: [3, 1, 1.6], align: ['l', 'r', 'r'], rows: r.expenseByCategory.map(function (x) { return [x.name, x.count, SMS.bdt(x.amount)]; })}]}); });
        a.innerHTML = '<div class="stat-row mb-3"><div class="kpi k-teal"><b>' + taka(r.income) + '</b><span>Income (fees collected)</span></div><div class="kpi k-orange"><b>' + taka(r.salaries) + '</b><span>Salaries paid</span></div><div class="kpi k-red"><b>' + taka(r.expenses) + '</b><span>Other expenses</span></div>' +
          '<div class="kpi ' + (r.net < 0 ? 'k-red' : '') + '"><b>' + (r.net < 0 ? '−' : '') + taka(Math.abs(r.net)) + '</b><span>' + (r.net < 0 ? 'Deficit' : 'Surplus') + '</span></div></div><div class="chartbox" style="height:230px"><canvas id="sCh"></canvas></div>' +
          '<div class="two">' + '<div>' + catTable('Income by fee category', r.incomeByCategory) + '</div><div>' + catTable('Expenditure', (r.salaries ? [{name: 'Teacher salaries', count: '', amount: r.salaries}] : []).concat(r.expenseByCategory)) + '</div></div>';
        SMS.reveal(a);
        chart = line($('#sCh'), r.incomeSeries.labels, [['Income (৳)', r.incomeSeries.data, '#1fa463'], ['Expenditure (৳)', r.spendSeries.data, '#ee4258']]);
      }).catch(function (e) { a.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
    }
  }

  // ================= salaries =================
  var SH = '<thead><tr><th>Teacher</th><th class="d-none d-md-table-cell">Designation</th><th class="num">Base salary</th><th>Status</th><th class="d-none d-md-table-cell">Paid on</th><th class="text-end no-print">Actions</th></tr></thead>';
  var SC = [{k: 'who'}, {k: 't', c: 'd-none d-md-table-cell'}, {k: 't'}, {k: 'pill'}, {k: 't', c: 'd-none d-md-table-cell'}, {k: 'acts'}];
  function salaryTab(b) {
    b.innerHTML = '<section class="panel"><div class="toolbar no-print"><input type="month" id="sm" class="form-control" style="width:auto" value="' + esc(S.month) + '" aria-label="Month"></div><div id="sStrip" class="stat-row mb-3">' + SMS.sk.box(58) + '</div>' +
      '<div class="table-responsive"><table class="table sms-table">' + SH + '<tbody id="sRows" class="fade-rows"></tbody></table></div></section>';
    SMS.reveal(b); $('#sm').onchange = function () { if (this.value) { S.month = this.value; load(); } else this.value = S.month; };
    var rows = [], canPay = SMS.can('salaries', 'create'), canBase = SMS.can('salaries', 'edit'), canVoid = SMS.can('salaries', 'void');
    $('#sRows').onclick = function (e) {
      var x = e.target.closest('[data-a]'); if (!x) return; var t = rows[Number(x.getAttribute('data-i'))], a = x.getAttribute('data-a');
      if (a === 'pay') payModal(t); if (a === 'hist') historyModal(t); if (a === 'base') baseModal(t);
      if (a === 'void') reason('Void salary payment', t.name + ' (' + S.month + ')', function (r) { return api('salaries.void', {spId: t.spId, reason: r}); });
    };
    function reason(title, hint, go) {
      SMS.modal({title: title, size: '', body: '<p class="muted">' + esc(hint) + '. The month becomes unpaid again and the change is logged.</p><form class="row g-3" novalidate>' + SMS.field('Reason', 'reason', '', {type: 'textarea', col: 12, req: 1}) + '</form>',
        buttons: [{label: 'Cancel', onClick: function (m) { m.close(); }}, {label: 'Confirm', cls: 'btn-danger', onClick: function (m) { SMS.submit(m, go(SMS.formData(m.el).reason), 'Salary payment voided', load); }}]});
    }
    function payModal(t) {
      SMS.modal({title: 'Pay salary: ' + t.name, size: '', body: '<div class="info-grid mb-2">' + SMS.info('Month', S.month) + SMS.info('Base salary', taka(t.baseSalary)) + '</div><form class="row g-3" novalidate>' +
        SMS.field('Amount paid (৳)', 'amount', t.baseSalary, {type: 'number', req: 1, col: 6, attrs: 'min="1" step="0.01"', hint: 'Change it for bonuses or deductions.'}) + SMS.field('Payment date', 'date', SMS.ymd(new Date()), {type: 'date', req: 1, col: 6, attrs: 'max="' + SMS.ymd(new Date()) + '"'}) +
        SMS.field('Method', 'method', 'Bank transfer', {type: 'select', req: 1, col: 6, options: methodOpts('Bank transfer')}) + SMS.field('Note', 'note', '', {col: 6}) + '</form>',
        buttons: [{label: 'Cancel', onClick: function (m) { m.close(); }}, {label: 'Record payment', cls: 'btn-primary', onClick: function (m) { var d = SMS.formData(m.el); d.teacherId = t.teacherId; d.month = S.month; SMS.submit(m, api('salaries.pay', d), 'Salary payment recorded', load); }}]});
    }
    function baseModal(t) {
      SMS.modal({title: 'Base salary: ' + t.name, size: '', body: '<form class="row g-3" novalidate>' + SMS.field('Monthly base salary (৳)', 'amount', t.baseSalary, {type: 'number', req: 1, col: 12, attrs: 'min="0" step="0.01"'}) + '</form>',
        buttons: [{label: 'Cancel', onClick: function (m) { m.close(); }}, {label: 'Save', cls: 'btn-primary', onClick: function (m) { var d = SMS.formData(m.el); d.teacherId = t.teacherId; SMS.submit(m, api('salaries.setBase', d), 'Base salary updated', load); }}]});
    }
    function historyModal(t) {
      var h = SMS.modal({title: 'Salary history: ' + t.name, size: 'modal-lg', body: SMS.sk.items(5), buttons: [{label: 'Close', onClick: function (m) { m.close(); }}]});
      api('salaries.history', {teacherId: t.teacherId}).then(function (r) {
        h.set({body: '<div class="info-grid mb-2">' + SMS.info('Designation', r.teacher.designation) + SMS.info('Base salary', taka(r.teacher.baseSalary)) + '</div>' + (r.rows.length ? '<table class="mini"><thead><tr><th>Month</th><th>Paid on</th><th class="num">Amount</th><th>Method</th><th>Status</th></tr></thead><tbody>' +
          r.rows.map(function (x) { return '<tr><td>' + esc(x.month) + '</td><td>' + esc(SMS.pretty(x.date)) + '</td><td class="num">' + taka(x.amount) + '</td><td>' + esc(x.method) + '</td><td>' + pill(x.status, x.status === 'Paid' ? 'green' : 'red') + (x.voidReason ? '<small>' + esc(x.voidReason) + '</small>' : '') + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="empty">No salary payments yet.</p>')});
      }).catch(function (e) { h.close(); SMS.toast(e.message); });
    }
    load();
    function load() {
      var tb = $('#sRows'); tb.innerHTML = SMS.sk.rows(8, SC);
      api('salaries.month', {month: S.month}).then(function (r) {
        rows = r.rows;
        $('#sStrip').innerHTML = '<div class="kpi k-teal"><b>' + r.paidCount + '</b><span>Paid</span></div><div class="kpi k-red"><b>' + r.unpaidCount + '</b><span>Unpaid</span></div><div class="kpi"><b>' + taka(r.paidTotal) + '</b><span>Paid total</span></div><div class="kpi k-orange"><b>' + taka(r.unpaidTotal) + '</b><span>Still to pay (base)</span></div>';
        tb.innerHTML = r.rows.length ? r.rows.map(function (t, i) {
          var a = '<button class="rb" data-a="hist" data-i="' + i + '" title="Salary history" aria-label="History of ' + esc(t.name) + '"><i class="bi bi-clock-history"></i></button>';
          if (canBase) a += '<button class="rb" data-a="base" data-i="' + i + '" title="Edit base salary" aria-label="Edit base salary of ' + esc(t.name) + '"><i class="bi bi-pencil"></i></button>';
          a = (canPay && !t.paid && t.status === 'Active' ? '<button class="btn btn-sm btn-primary me-1" data-a="pay" data-i="' + i + '">Pay</button>' : '') + a;
          if (canVoid && t.paid) a += '<button class="rb" data-a="void" data-i="' + i + '" title="Void payment" aria-label="Void salary of ' + esc(t.name) + '"><i class="bi bi-x-octagon"></i></button>';
          return '<tr><td><div class="who">' + SMS.avatar(t.name, false, t.teacherId) + '<div><b>' + esc(t.name) + '</b><small>' + esc(t.teacherId) + '</small></div></div></td><td class="d-none d-md-table-cell">' + esc(t.designation) + '</td><td class="num">' + taka(t.baseSalary) + '</td><td>' + (t.paid ? pill('Paid ' + taka(t.amount), 'green') : pill('Unpaid', 'red')) + '</td><td class="d-none d-md-table-cell">' + (t.paid ? esc(SMS.pretty(t.date)) + '<small>' + esc(t.method) + '</small>' : '—') + '</td><td class="text-end nowrap no-print">' + a + '</td></tr>'; }).join('') :
          '<tr><td colspan="6" class="text-center muted py-4">No teachers.</td></tr>';
      }).catch(function (e) { tb.innerHTML = '<tr><td colspan="6" class="text-center muted py-4">' + esc(e.message) + '</td></tr>'; });
    }
  }

  // ================= salary report =================
  function salRepTab(b) {
    shell(b, 'Salary report', ['monthly', 'yearly'], S.sr, load); load();
    function load() {
      var a = $('#nA'); skBlock(a);
      api('salaries.report', S.sr).then(function (r) {
        bindXp(function () {
          if (r.type === 'monthly') SMS.pdf.exportReport({title: 'Salary report', subtitle: ['Month ' + r.value + ' | Paid ' + r.paidCount + ' | Unpaid ' + r.unpaidCount + ' | Paid total ' + SMS.bdt(r.paidTotal)],
            sections: [{head: ['Teacher', 'Designation', 'Base salary', 'Paid', 'Paid on', 'Status'], widths: [2.4, 1.8, 1.4, 1.4, 1.3, .9], align: ['l', 'l', 'r', 'r', 'l', 'l'], rows: r.rows.map(function (t) { return [t.name, t.designation, SMS.bdt(t.baseSalary), t.paid ? SMS.bdt(t.amount) : '-', t.paid ? SMS.pretty(t.date) : '-', t.paid ? 'Paid' : 'Unpaid']; })}]});
          else SMS.pdf.exportReport({title: 'Salary report', subtitle: ['Year ' + r.value + ' | Total paid ' + SMS.bdt(r.total) + ' | ' + r.count + ' payments'],
            sections: [{head: ['Teacher'].concat(r.labels).concat(['Total']), widths: [2.4].concat(r.labels.map(function () { return 1; })).concat([1.2]), align: ['l'].concat(r.labels.map(function () { return 'r'; })).concat(['r']),
              rows: r.rows.map(function (t) { return [t.name].concat(t.months.map(function (v) { return v ? SMS.fmt(v) : '-'; })).concat([SMS.fmt(t.total)]); }), total: ['Total'].concat(r.monthTotals.map(function (m) { return m.paid ? SMS.fmt(m.paid) : '-'; })).concat([SMS.fmt(r.total)])}]});
        });
        if (r.type === 'monthly') {
          a.innerHTML = '<div class="stat-row mb-3"><div class="kpi k-teal"><b>' + r.paidCount + '</b><span>Paid</span></div><div class="kpi k-red"><b>' + r.unpaidCount + '</b><span>Unpaid</span></div><div class="kpi"><b>' + taka(r.paidTotal) + '</b><span>Paid total</span></div><div class="kpi k-orange"><b>' + taka(r.unpaidTotal) + '</b><span>Still to pay (base)</span></div></div>' +
            '<div class="table-responsive"><table class="table sms-table"><thead><tr><th>Teacher</th><th>Designation</th><th class="num">Base salary</th><th class="num">Paid</th><th>Paid on</th><th>Status</th></tr></thead><tbody class="fade-rows">' + r.rows.map(function (t) {
              return '<tr><td><b>' + esc(t.name) + '</b></td><td>' + esc(t.designation) + '</td><td class="num">' + taka(t.baseSalary) + '</td><td class="num">' + (t.paid ? taka(t.amount) : '—') + '</td><td>' + (t.paid ? esc(SMS.pretty(t.date)) : '—') + '</td><td>' + (t.paid ? pill('Paid', 'green') : pill('Unpaid', 'red')) + '</td></tr>'; }).join('') + '</tbody></table></div>';
        } else {
          a.innerHTML = '<div class="stat-row mb-3"><div class="kpi k-teal"><b>' + taka(r.total) + '</b><span>Total paid in ' + esc(r.value) + '</span></div><div class="kpi"><b>' + r.count + '</b><span>Payments</span></div></div><div class="chartbox" style="height:220px"><canvas id="sCh"></canvas></div>' +
            '<div class="table-responsive mt-3"><table class="table sms-table res-tbl"><thead><tr><th>Teacher</th>' + r.labels.map(function (l) { return '<th class="num">' + l + '</th>'; }).join('') + '<th class="num">Total</th></tr></thead><tbody class="fade-rows">' +
            r.rows.map(function (t) { return '<tr><td><b>' + esc(t.name) + '</b></td>' + t.months.map(function (v) { return '<td class="num">' + (v ? SMS.fmt(v) : '<span class="muted">—</span>') + '</td>'; }).join('') + '<td class="num"><b>' + SMS.fmt(t.total) + '</b></td></tr>'; }).join('') +
            '<tr class="tot"><td>Total</td>' + r.monthTotals.map(function (m) { return '<td class="num">' + (m.paid ? SMS.fmt(m.paid) : '—') + '</td>'; }).join('') + '<td class="num">' + SMS.fmt(r.total) + '</td></tr></tbody></table></div>';
          chart = line($('#sCh'), r.labels, [['Salaries paid (৳)', r.monthTotals.map(function (m) { return m.paid; }), '#0aa58f']]);
        }
        SMS.reveal(a);
      }).catch(function (e) { a.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
    }
  }

  // ================= expenses =================
  var EH = '<thead><tr><th>Date</th><th>Expense</th><th class="d-none d-md-table-cell">Category</th><th class="d-none d-lg-table-cell">Responsible</th><th class="num">Amount</th><th class="text-end">Actions</th></tr></thead>';
  var EC = [{k: 't'}, {k: 't2'}, {k: 't', c: 'd-none d-md-table-cell'}, {k: 't', c: 'd-none d-lg-table-cell'}, {k: 't'}, {k: 'acts'}];
  function expTab(b) {
    var f = S.ex, canAdd = SMS.can('expenses', 'create'), canEdit = SMS.can('expenses', 'edit'), canDel = SMS.can('expenses', 'delete'), rows = [], cats = [];
    b.innerHTML = '<section class="panel"><div class="toolbar"><div class="search"><i class="bi bi-search"></i><input id="eq" class="form-control" placeholder="Search title, category or person" aria-label="Search expenses" value="' + esc(f.q || '') + '"></div>' +
      '<select id="ec" class="form-select" aria-label="Category"><option value="">All categories</option></select><input type="date" id="ef" class="form-control" style="width:auto" value="' + esc(f.from || '') + '" aria-label="From date"><input type="date" id="et" class="form-control" style="width:auto" value="' + esc(f.to || '') + '" aria-label="To date">' +
      (canAdd ? '<button class="btn btn-primary ms-auto" id="eAdd"><i class="bi bi-plus-lg"></i> Add expense</button>' : '') + '</div><div id="eStrip" class="mb-2 muted">&nbsp;</div><div class="table-responsive"><table class="table sms-table">' + EH + '<tbody id="eRows" class="fade-rows"></tbody></table></div><div id="ePg" class="mt-2"></div></section>';
    SMS.reveal(b);
    var go = function () { if (!$('#eq')) return; f.q = $('#eq').value.trim(); f.category = $('#ec').value; f.from = $('#ef').value; f.to = $('#et').value; f.page = 1; load(); };
    $('#eq').oninput = SMS.debounce(go, 300); ['#ec', '#ef', '#et'].forEach(function (s) { $(s).onchange = go; });
    if (canAdd) $('#eAdd').onclick = function () { form(null); };
    $('#eRows').onclick = function (e) {
      var x = e.target.closest('[data-a]'); if (!x) return; var r = rows[Number(x.getAttribute('data-i'))];
      if (x.getAttribute('data-a') === 'edit') form(r);
      else SMS.modal({title: 'Delete expense', size: '', body: '<p class="muted">"' + esc(r.title) + '" (' + taka(r.amount) + ') is removed from lists and reports. The deletion and your reason are logged.</p><form class="row g-3" novalidate>' + SMS.field('Reason', 'reason', '', {type: 'textarea', col: 12, req: 1}) + '</form>',
        buttons: [{label: 'Cancel', onClick: function (m) { m.close(); }}, {label: 'Delete', cls: 'btn-danger', onClick: function (m) { SMS.submit(m, api('expenses.delete', {expenseId: r.expenseId, reason: SMS.formData(m.el).reason}), 'Expense deleted', load); }}]});
    };
    function form(r) {
      var x = r || {};
      SMS.modal({title: r ? 'Edit expense' : 'Add expense', size: 'modal-lg', body: '<form class="row g-3" novalidate>' + SMS.field('Title', 'title', x.title, {req: 1, col: 8}) + SMS.field('Amount (৳)', 'amount', x.amount, {type: 'number', req: 1, col: 4, attrs: 'min="0.01" step="0.01"'}) +
        SMS.field('Category', 'category', x.category, {req: 1, col: 4, attrs: 'list="exCats"'}) + SMS.field('Date', 'date', x.date || SMS.ymd(new Date()), {type: 'date', req: 1, col: 4, attrs: 'max="' + SMS.ymd(new Date()) + '"'}) + SMS.field('Person responsible', 'responsible', x.responsible || SMS.user.name, {req: 1, col: 4}) +
        SMS.field('Description', 'description', x.description, {type: 'textarea', col: 12}) + '<datalist id="exCats">' + ['Utilities', 'Maintenance', 'Supplies', 'Academic', 'Events', 'Transport', 'Other'].concat(cats).filter(function (v, i, a) { return a.indexOf(v) === i; }).map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</datalist></form>',
        buttons: [{label: 'Cancel', onClick: function (m) { m.close(); }}, {label: r ? 'Save changes' : 'Add expense', cls: 'btn-primary', onClick: function (m) { var d = SMS.formData(m.el); if (r) d.expenseId = r.expenseId; SMS.submit(m, api(r ? 'expenses.update' : 'expenses.create', d), r ? 'Expense updated' : 'Expense added', load); }}]});
    }
    load();
    function load() {
      var tb = $('#eRows'); tb.innerHTML = SMS.sk.rows(8, EC); $('#ePg').innerHTML = SMS.sk.line('140px');
      api('expenses.list', {q: f.q, category: f.category, from: f.from, to: f.to, page: f.page}).then(function (r) {
        rows = r.rows; cats = r.categories; var sel = $('#ec'); if (sel.options.length <= 1) sel.innerHTML = SMS.options(r.categories.map(function (c) { return [c, c]; }), f.category || '', 'All categories');
        $('#eStrip').innerHTML = 'Total: <b>' + taka(r.totalAmount) + '</b> · ' + r.total + ' expense' + (r.total === 1 ? '' : 's');
        tb.innerHTML = r.rows.length ? r.rows.map(function (x, i) {
          var a = (canEdit ? '<button class="rb" data-a="edit" data-i="' + i + '" title="Edit" aria-label="Edit ' + esc(x.title) + '"><i class="bi bi-pencil"></i></button>' : '') + (canDel ? '<button class="rb" data-a="del" data-i="' + i + '" title="Delete" aria-label="Delete ' + esc(x.title) + '"><i class="bi bi-trash"></i></button>' : '');
          return '<tr><td class="nowrap">' + esc(SMS.pretty(x.date)) + '</td><td><b>' + esc(x.title) + '</b>' + (x.description ? '<small>' + esc(x.description) + '</small>' : '') + '</td><td class="d-none d-md-table-cell">' + esc(x.category) + '</td><td class="d-none d-lg-table-cell">' + esc(x.responsible) + '</td><td class="num"><b>' + taka(x.amount) + '</b></td><td class="text-end nowrap">' + a + '</td></tr>'; }).join('') :
          '<tr><td colspan="6" class="text-center muted py-4">No expenses match your search.</td></tr>';
        SMS.pager($('#ePg'), r, function (p) { f.page = p; load(); });
      }).catch(function (e) { tb.innerHTML = '<tr><td colspan="6" class="text-center muted py-4">' + esc(e.message) + '</td></tr>'; });
    }
  }

  // ================= expense report =================
  function expRepTab(b) {
    shell(b, 'Expense report', ['daily', 'monthly', 'yearly'], S.er, load); load();
    function load() {
      var a = $('#nA'); skBlock(a);
      api('expenses.report', S.er).then(function (r) {
        bindXp(function () { SMS.pdf.exportReport({title: 'Expense report', subtitle: [per(S.er) + ' | Total ' + SMS.bdt(r.total) + ' | ' + r.count + ' entries'], sections: [
          {title: 'By category', head: ['Category', 'Entries', 'Amount'], widths: [3, 1, 1.6], align: ['l', 'r', 'r'], rows: r.byCategory.map(function (x) { return [x.name, x.count, SMS.bdt(x.amount)]; })},
          {title: 'Entries', head: ['Date', 'Expense', 'Category', 'Responsible', 'Amount'], widths: [1.3, 2.8, 1.5, 1.8, 1.4], align: ['l', 'l', 'l', 'l', 'r'], rows: r.rows.map(function (x) { return [SMS.pretty(x.date), x.title, x.category, x.responsible, SMS.bdt(x.amount)]; })}]}); });
        a.innerHTML = '<div class="stat-row mb-3"><div class="kpi k-red"><b>' + taka(r.total) + '</b><span>Total expenses</span></div><div class="kpi"><b>' + r.count + '</b><span>Entries</span></div></div>' + (r.series.labels.length ? '<div class="chartbox" style="height:230px"><canvas id="sCh"></canvas></div>' : '') +
          catTable('By category', r.byCategory) + (r.rows.length ? '<div class="sec-t">Entries</div><div class="table-responsive"><table class="table sms-table"><thead><tr><th>Date</th><th>Expense</th><th>Category</th><th>Responsible</th><th class="num">Amount</th></tr></thead><tbody class="fade-rows">' +
            r.rows.map(function (x) { return '<tr><td>' + esc(SMS.pretty(x.date)) + '</td><td>' + esc(x.title) + '</td><td>' + esc(x.category) + '</td><td>' + esc(x.responsible) + '</td><td class="num">' + taka(x.amount) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '');
        SMS.reveal(a);
        if (r.series.labels.length && $('#sCh')) chart = line($('#sCh'), r.series.labels, [['Expenses (৳)', r.series.data, '#ee4258']]);
      }).catch(function (e) { a.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
    }
  }
})();
