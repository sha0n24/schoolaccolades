/* Shared UI helpers and the WhatsApp Click-to-Chat helper. */
(function () {
  var SMS = window.SMS, esc = SMS.esc;

  var p2 = function (n) { return ('0' + n).slice(-2); };
  SMS.ymd = function (d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
  SMS.pretty = function (date) { return date ? new Date(date + 'T00:00:00').toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'}) : ''; };
  SMS.nextSchoolDay = function (date) { var d = new Date(date + 'T00:00:00'); while (d.getDay() === 5 || d.getDay() === 6) d.setDate(d.getDate() + 1); return SMS.ymd(d); };  // Fri/Sat = weekend
  SMS.view = function () { return document.getElementById('view'); };
  // Re-plays the gentle fade/rise on an element's children after real content replaces a skeleton.
  SMS.reveal = function (el) { el = el || SMS.view(); if (!el) return; el.classList.remove('reveal'); void el.offsetWidth; el.classList.add('reveal'); };

  // ---- Skeleton placeholders: same sizes/structure as the real content, so nothing jumps when data arrives. ----
  var sk = SMS.sk = {};
  sk.line = function (w, c) { return '<span class="sk sk-line ' + (c || '') + '" style="width:' + (w || '100%') + '"></span>'; };
  sk.box = function (h, w) { return '<span class="sk" style="height:' + h + 'px;width:' + (w || '100%') + '"></span>'; };
  sk.stat = function () { return '<div class="col-6 col-lg"><div class="stat-sk"><span class="sk sk-circle" style="width:46px;height:46px"></span><div class="flex-grow-1">' + sk.line('55%', 'lg') + '<div style="height:9px"></div>' + sk.line('80%') + '</div></div></div>'; };
  sk.items = function (n) { var o = ''; for (var i = 0; i < n; i++) o += '<div class="sk-row"><span class="sk sk-circle" style="width:34px;height:34px"></span><div class="flex-grow-1">' + sk.line(70 - (i % 3) * 10 + '%') + '<div style="height:6px"></div>' + sk.line('40%', 'sm') + '</div><span class="sk sk-pill"></span></div>'; return o; };
  sk.panel = function (span, tall, body) { return '<div class="col-12 col-xl-' + span + '"><section class="panel sk-panel' + (tall ? ' tall' : '') + '">' + sk.line('42%', 'lg') + '<div style="height:14px"></div>' + (body || sk.items(4)) + '</section></div>'; };
  sk.dash = function () { return '<div class="row g-3 mb-3">' + sk.stat() + sk.stat() + sk.stat() + sk.stat() + sk.stat() + '</div><div class="row g-3">' + sk.panel(8, true, sk.box(250)) + sk.panel(4, true) + sk.panel(4) + sk.panel(4) + sk.panel(4) + '</div>'; };
  sk.toolbar = function (selects, btn) {
    var o = '<div class="sk-tb"><span class="sk" style="height:38px;flex:1 1 220px;min-width:180px"></span>';
    for (var i = 0; i < selects; i++) o += '<span class="sk" style="height:38px;width:130px"></span>';
    return o + (btn ? '<span class="sk" style="height:38px;width:130px"></span>' : '') + '</div>';
  };
  // cols: array of {k: who|t|t2|pill|acts|chips, c: responsive class}
  sk.rows = function (n, cols) {
    var cell = {who: '<div class="who"><span class="sk sk-circle" style="width:38px;height:38px"></span><div class="flex-grow-1">' + sk.line('70%') + '<div style="height:6px"></div>' + sk.line('40%', 'sm') + '</div></div>',
      t: sk.line('60%'), t2: sk.line('75%') + '<div style="height:6px"></div>' + sk.line('45%', 'sm'), pill: '<span class="sk sk-pill"></span>', chips: sk.line('80%'),
      acts: '<div class="d-flex justify-content-end gap-1"><span class="sk sk-sq"></span><span class="sk sk-sq"></span></div>'};
    var o = ''; for (var i = 0; i < n; i++) o += '<tr>' + cols.map(function (c) { return '<td class="' + (c.c || '') + '">' + cell[c.k] + '</td>'; }).join('') + '</tr>';
    return o;
  };
  sk.profile = function () {
    var grid = function (n) { var g = ''; for (var i = 0; i < n; i++) g += '<div>' + sk.line('40%', 'sm') + '<div style="height:6px"></div>' + sk.line('75%') + '</div>'; return '<div class="info-grid">' + g + '</div>'; };
    return '<div class="prof-head"><span class="sk sk-circle" style="width:64px;height:64px"></span><div class="flex-grow-1">' + sk.line('35%', 'lg') + '<div style="height:8px"></div>' + sk.line('55%') + '</div></div>' +
      sk.line('22%', 'lg') + '<div style="height:12px"></div>' + grid(5) + '<div style="height:10px"></div>' + sk.line('22%', 'lg') + '<div style="height:12px"></div>' + grid(6) + '<div style="height:10px"></div>' + sk.line('22%', 'lg') + '<div style="height:12px"></div>' + sk.box(120);
  };
  // Whole list page (toolbar + header + rows) while filters/lookups load
  sk.listPage = function (selects, btn, thead, cols, n) {
    return '<section class="panel">' + sk.toolbar(selects, btn) + '<div class="table-responsive"><table class="table sms-table">' + thead + '<tbody>' + sk.rows(n, cols) + '</tbody></table></div></section>';
  };

  SMS.avatar = function (n, big) { return '<span class="avatar' + (big ? ' big' : '') + '">' + esc(String(n).split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase()) + '</span>'; };
  SMS.statusPill = function (s) { return '<span class="pill ' + (s === 'Active' ? 'green' : 'red') + '">' + esc(s) + '</span>'; };
  SMS.info = function (label, val) { return '<div class="info"><small>' + esc(label) + '</small><div>' + (val || val === 0 ? esc(val) : '<span class="muted">—</span>') + '</div></div>'; };
  SMS.taka = function (n) { return '৳ ' + SMS.fmt(Math.round(n || 0)); };
  SMS.debounce = function (f, ms) { var t; return function () { var a = arguments, me = this; clearTimeout(t); t = setTimeout(function () { f.apply(me, a); }, ms); }; };
  SMS.lookups = function (force) {
    if (force || !SMS.lk) SMS.lk = SMS.api('lookups.get').catch(function (e) { SMS.lk = null; throw e; });
    return SMS.lk;
  };
  SMS.fail = function (e) { SMS.view().innerHTML = '<div class="soon"><h3>Something went wrong</h3><p class="muted">' + esc(e.message) + '</p></div>'; };

  // <option> list: items = [[value, label], ...]
  SMS.options = function (items, sel, blank) {
    return (blank ? '<option value="">' + esc(blank) + '</option>' : '') + items.map(function (i) {
      return '<option value="' + esc(i[0]) + '"' + (String(i[0]) === String(sel) ? ' selected' : '') + '>' + esc(i[1]) + '</option>'; }).join('');
  };
  // Form field. o: {col, type, req, options, hint, rows, attrs}
  SMS.field = function (label, name, val, o) {
    o = o || {}; var id = o.id || 'f_' + name, v = val == null ? '' : val, type = o.type || 'text', ctl;
    if (type === 'select') ctl = '<select class="form-select" id="' + id + '" name="' + name + '">' + o.options + '</select>';
    else if (type === 'textarea') ctl = '<textarea class="form-control" id="' + id + '" name="' + name + '" rows="' + (o.rows || 2) + '">' + esc(v) + '</textarea>';
    else ctl = '<input class="form-control" id="' + id + '" name="' + name + '" type="' + type + '" value="' + esc(v) + '"' + (o.attrs ? ' ' + o.attrs : '') + '>';
    return '<div class="col-12 col-md-' + (o.col || 6) + '"><label class="form-label" for="' + id + '">' + esc(label) + (o.req ? ' *' : '') + '</label>' + ctl + (o.hint ? '<div class="hint">' + esc(o.hint) + '</div>' : '') + '</div>';
  };
  SMS.formData = function (root) {
    var d = {}; root.querySelectorAll('[name]').forEach(function (e) { d[e.name] = e.type === 'checkbox' ? e.checked : String(e.value).trim(); }); return d;
  };

  // Modal with footer buttons: [{label, cls, onClick(handle)}]. handle: {el, close, error(msg), busy(bool)}
  SMS.modal = function (o) {
    var el = document.createElement('div'); el.className = 'modal fade'; el.tabIndex = -1;
    el.innerHTML = '<div class="modal-dialog modal-dialog-scrollable ' + (o.size || 'modal-lg') + '"><div class="modal-content"><div class="modal-header"><h5 class="modal-title">' + esc(o.title) +
      '</h5><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div><div class="modal-body">' + o.body +
      '</div><div class="modal-footer"><div class="err" role="alert"></div></div></div></div>';
    var inst = new bootstrap.Modal(el), foot = el.querySelector('.modal-footer');
    var h = {el: el, close: function () { inst.hide(); },
      error: function (m) { el.querySelector('.modal-footer .err').textContent = m || ''; },
      busy: function (b) { foot.querySelectorAll('button').forEach(function (x) { x.disabled = b; }); },
      // Swap title/body/buttons in place (used to replace a skeleton with real content without closing the modal).
      set: function (n) {
        if (n.title != null) el.querySelector('.modal-title').textContent = n.title;
        if (n.body != null) { var mb = el.querySelector('.modal-body'); mb.innerHTML = n.body; SMS.reveal(mb); }
        if (n.buttons) addButtons(n.buttons);
        h.error('');
      }};
    function addButtons(list) {
      foot.querySelectorAll('button').forEach(function (x) { x.remove(); });
      list.forEach(function (b) {
        var bt = document.createElement('button'); bt.type = 'button'; bt.className = 'btn ' + (b.cls || 'btn-outline-secondary'); bt.innerHTML = b.label;
        bt.onclick = function () { h.error(''); b.onClick(h); }; foot.appendChild(bt);
      });
    }
    addButtons(o.buttons || []);
    el.addEventListener('hidden.bs.modal', function () { inst.dispose(); el.remove(); });
    document.body.appendChild(el); inst.show(); return h;
  };
  // Runs a save call from a modal: shows the server's message in the modal if it fails.
  SMS.submit = function (h, promise, okMsg, after) {
    h.busy(true);
    promise.then(function (r) { h.close(); SMS.toast(okMsg); if (after) after(r); })
      .catch(function (e) { h.busy(false); h.error(e.message); });
  };

  // Report period selector (type + date/month/year). st = {type, value}; calls onChange() after any change.
  SMS.periodControls = function (el, st, types, onChange) {
    var names = {daily: 'Daily', monthly: 'Monthly', yearly: 'Yearly'}, now = SMS.ymd(new Date());
    var dflt = function (t) { return t === 'daily' ? now : t === 'monthly' ? now.slice(0, 7) : now.slice(0, 4); };
    if (types.indexOf(st.type) < 0) { st.type = types[0]; st.value = dflt(st.type); }
    if (!st.value) st.value = dflt(st.type);
    el.innerHTML = '<select class="form-select" id="pcT" aria-label="Report type" style="width:auto">' + types.map(function (t) { return '<option value="' + t + '"' + (t === st.type ? ' selected' : '') + '>' + names[t] + '</option>'; }).join('') + '</select>' +
      (st.type === 'daily' ? '<input type="date" id="pcV" class="form-control" style="width:auto" max="' + now + '" value="' + esc(st.value) + '" aria-label="Date">' :
       st.type === 'monthly' ? '<input type="month" id="pcV" class="form-control" style="width:auto" value="' + esc(st.value) + '" aria-label="Month">' :
       '<input type="number" id="pcV" class="form-control" style="width:110px" min="2000" max="2100" value="' + esc(st.value) + '" aria-label="Year">');
    el.querySelector('#pcT').onchange = function () { st.type = this.value; st.value = dflt(st.type); SMS.periodControls(el, st, types, onChange); onChange(); };
    el.querySelector('#pcV').onchange = function () { if (!this.value) { this.value = st.value; return; } st.value = this.value; onChange(); };
  };
  // Loads every page of a paged list (for PDF export). maxPages stops runaway exports.
  SMS.fetchAll = function (action, params, maxPages) {
    var out = [], page = 1, first = null;
    function next() {
      return SMS.api(action, Object.assign({}, params, {page: page, pageSize: 100})).then(function (r) {
        first = first || r; out = out.concat(r.rows);
        if (page >= r.pages || page >= (maxPages || 60)) return {rows: out, first: first, truncated: page < r.pages};
        page++; return next();
      });
    }
    return next();
  };
  // Runs an async job behind a busy button (used by Export PDF buttons).
  SMS.run = function (btn, fn) {
    btn.classList.add('busy'); btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    Promise.resolve().then(fn).catch(function (e) { SMS.toast((e && e.message) || 'Export failed'); })
      .then(function () { btn.classList.remove('busy'); btn.disabled = false; btn.setAttribute('aria-busy', 'false'); });
  };
  SMS.pdfBtn = function (id) { return '<button class="btn btn-outline-primary btn-s no-print" id="' + (id || 'xp') + '"><span class="spin" aria-hidden="true"></span><i class="bi bi-filetype-pdf"></i>&nbsp;PDF</button>'; };
  SMS.pager = function (el, r, go) {
    var n = r.total + ' record' + (r.total === 1 ? '' : 's');
    if (r.pages <= 1) { el.innerHTML = '<small class="muted">' + n + '</small>'; return; }
    el.innerHTML = '<div class="d-flex justify-content-between align-items-center flex-wrap gap-2"><small class="muted">' + n + ' · page ' + r.page + ' of ' + r.pages +
      '</small><div class="btn-group"><button class="btn btn-sm btn-outline-primary" data-pg="' + (r.page - 1) + '"' + (r.page <= 1 ? ' disabled' : '') + '>Previous</button><button class="btn btn-sm btn-outline-primary" data-pg="' +
      (r.page + 1) + '"' + (r.page >= r.pages ? ' disabled' : '') + '>Next</button></div></div>';
    el.querySelectorAll('[data-pg]').forEach(function (b) { b.onclick = function () { go(Number(b.getAttribute('data-pg'))); }; });
  };

  // ---- WhatsApp Click-to-Chat only. Opens wa.me with the number and a prefilled message; the user presses Send.
  // No API, no automatic sending, and we never claim a message was delivered or read.
  SMS.openWhatsApp = function (o) {
    if (!SMS.can('comms', 'create')) { SMS.toast('Communication is turned off.'); return; }
    var d = String(o.phone || '').replace(/\D/g, '');
    var ok = /^880/.test(d) ? /^8801[3-9]\d{8}$/.test(d) : /^[1-9]\d{9,14}$/.test(d);
    if (!ok) { SMS.toast('This WhatsApp number is not valid. Edit the profile and correct it.'); return; }
    window.open('https://wa.me/' + d + '?text=' + encodeURIComponent(o.message || ''), '_blank', 'noopener');
    SMS.toast(o.toast || 'WhatsApp opened. Review the message and press Send there.');
    SMS.api('comms.logOpened', {targetType: o.targetType, targetId: o.targetId, category: o.category}).catch(function () {});
  };
})();
