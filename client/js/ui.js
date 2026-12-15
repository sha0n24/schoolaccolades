/* Shared UI helpers and the WhatsApp Click-to-Chat helper. */
(function () {
  var SMS = window.SMS, esc = SMS.esc;

  SMS.view = function () { return document.getElementById('view'); };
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
    o = o || {}; var id = 'f_' + name, v = val == null ? '' : val, type = o.type || 'text', ctl;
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
      busy: function (b) { foot.querySelectorAll('button').forEach(function (x) { x.disabled = b; }); }};
    (o.buttons || []).forEach(function (b) {
      var bt = document.createElement('button'); bt.type = 'button'; bt.className = 'btn ' + (b.cls || 'btn-outline-secondary'); bt.innerHTML = b.label;
      bt.onclick = function () { h.error(''); b.onClick(h); }; foot.appendChild(bt);
    });
    el.addEventListener('hidden.bs.modal', function () { inst.dispose(); el.remove(); });
    document.body.appendChild(el); inst.show(); return h;
  };
  // Runs a save call from a modal: shows the server's message in the modal if it fails.
  SMS.submit = function (h, promise, okMsg, after) {
    h.busy(true);
    promise.then(function (r) { h.close(); SMS.toast(okMsg); if (after) after(r); })
      .catch(function (e) { h.busy(false); h.error(e.message); });
  };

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
    var d = String(o.phone || '').replace(/\D/g, '');
    var ok = /^880/.test(d) ? /^8801[3-9]\d{8}$/.test(d) : /^[1-9]\d{9,14}$/.test(d);
    if (!ok) { SMS.toast('This WhatsApp number is not valid. Edit the profile and correct it.'); return; }
    window.open('https://wa.me/' + d + '?text=' + encodeURIComponent(o.message || ''), '_blank', 'noopener');
    SMS.toast('WhatsApp opened. Review the message and press Send there.');
    SMS.api('comms.logOpened', {targetType: o.targetType, targetId: o.targetId, category: o.category}).catch(function () {});
  };
})();
