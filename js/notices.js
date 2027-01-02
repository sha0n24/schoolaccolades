(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api, f = {page: 1}, types = ['General', 'Examination', 'Holiday'];
  var $ = function (s) { return document.querySelector(s); };
  var TYPE = {General: '', Examination: 'purple', Holiday: 'green'};
  var pill = function (t, c) { return '<span class="pill ' + (c || '') + '">' + esc(t) + '</span>'; };
  document.addEventListener('sms:signout', function () { f = {page: 1}; });
  var skCards = function (n) { var o = ''; for (var i = 0; i < n; i++) o += '<div class="ncard">' + SMS.sk.line('90px', 'sm') + '<div style="height:10px"></div>' + SMS.sk.line('55%', 'lg') + '<div style="height:10px"></div>' + SMS.sk.line('95%') + '<div style="height:6px"></div>' + SMS.sk.line('70%') + '</div>'; return o; };

  SMS.views.notices = function () {
    var canAdd = SMS.can('notices', 'create'), canEdit = SMS.can('notices', 'edit'), canDel = SMS.can('notices', 'delete'), rows = [];
    SMS.view().innerHTML = '<section class="panel"><div class="toolbar"><div class="search"><i class="bi bi-search"></i><input id="nq" class="form-control" placeholder="Search notices" aria-label="Search notices" value="' + esc(f.q || '') + '"></div>' +
      '<select id="nt" class="form-select" aria-label="Type">' + SMS.options(types.map(function (t) { return [t, t]; }), f.type || '', 'All types') + '</select>' +
      (canAdd ? '<select id="ns" class="form-select" aria-label="Status">' + SMS.options([['Published', 'Published'], ['Scheduled', 'Scheduled']], f.status || '', 'All status') + '</select><button class="btn btn-primary ms-auto" id="nAdd"><i class="bi bi-plus-lg"></i> Publish notice</button>' : '') +
      '</div><div id="nList">' + skCards(3) + '</div><div id="nPg" class="mt-2"></div></section>';
    var go = function () { if (!$('#nq')) return; f.q = $('#nq').value.trim(); f.type = $('#nt').value; f.status = canAdd ? $('#ns').value : ''; f.page = 1; load(); };
    $('#nq').oninput = SMS.debounce(go, 300); $('#nt').onchange = go; if (canAdd) { $('#ns').onchange = go; $('#nAdd').onclick = function () { form(null); }; }
    $('#nList').onclick = function (e) {
      var rm = e.target.closest('[data-rm]'), ed = e.target.closest('[data-ed]'), dl = e.target.closest('[data-dl]');
      if (rm) { var b = rm.previousElementSibling; var open = b.classList.toggle('clamp'); rm.textContent = open ? 'Read more' : 'Show less'; }
      if (ed) form(rows[Number(ed.getAttribute('data-ed'))]);
      if (dl) { var n = rows[Number(dl.getAttribute('data-dl'))]; if (confirm('Delete the notice "' + n.title + '"?\n\nIt disappears from every dashboard and list. The deletion is logged.')) api('notices.delete', {noticeId: n.noticeId}).then(function () { SMS.toast('Notice deleted'); load(); }).catch(function (er) { alert(er.message); }); }
    };
    function form(n) {
      var x = n || {};
      SMS.modal({title: n ? 'Edit notice' : 'Publish notice', size: 'modal-lg', body: '<form class="row g-3" novalidate>' + SMS.field('Title', 'title', x.title, {req: 1, col: 12}) +
        SMS.field('Type', 'type', x.type || 'General', {type: 'select', req: 1, col: 6, options: SMS.options(types.map(function (t) { return [t, t]; }), x.type || 'General')}) +
        SMS.field('Publication date', 'publishDate', x.publishDate || SMS.ymd(new Date()), {type: 'date', req: 1, col: 6, hint: 'A future date schedules the notice. It appears for everyone on that day.'}) +
        SMS.field('Notice text', 'body', x.body, {type: 'textarea', req: 1, col: 12, rows: 6}) + '</form>',
        buttons: [{label: 'Cancel', onClick: function (m) { m.close(); }}, {label: n ? 'Save changes' : 'Publish', cls: 'btn-primary', onClick: function (m) { var d = SMS.formData(m.el); if (n) d.noticeId = n.noticeId; SMS.submit(m, api(n ? 'notices.update' : 'notices.create', d), n ? 'Notice updated' : 'Notice saved', load); }}]});
    }
    load();
    if (SMS.opts.add && canAdd) { SMS.opts.add = false; form(null); }
    function load() {
      var l = $('#nList'); if (!l) return; l.classList.remove('reveal'); l.innerHTML = skCards(3); $('#nPg').innerHTML = SMS.sk.line('140px');
      api('notices.list', {q: f.q, type: f.type, status: f.status, page: f.page}).then(function (r) {
        rows = r.rows;
        l.innerHTML = r.rows.length ? r.rows.map(function (n, i) {
          var long = n.body.length > 220 || n.body.split('\n').length > 3;
          return '<article class="ncard"><div class="d-flex align-items-center gap-2 flex-wrap">' + pill(n.type, TYPE[n.type]) + (n.status === 'Scheduled' ? pill('Scheduled', 'orange') : '') + '<span class="meta ms-auto">' + esc(SMS.pretty(n.publishDate)) + '</span></div>' +
            '<h4>' + esc(n.title) + '</h4><div class="body' + (long ? ' clamp' : '') + '">' + esc(n.body) + '</div>' + (long ? '<button class="rm" data-rm>Read more</button>' : '') +
            '<div class="d-flex align-items-center mt-2"><span class="meta">' + (n.createdBy ? 'By ' + esc(n.createdBy) : '') + '</span><span class="ms-auto nowrap">' +
            (canEdit ? '<button class="rb" data-ed="' + i + '" title="Edit" aria-label="Edit ' + esc(n.title) + '"><i class="bi bi-pencil"></i></button>' : '') + (canDel ? '<button class="rb" data-dl="' + i + '" title="Delete" aria-label="Delete ' + esc(n.title) + '"><i class="bi bi-trash"></i></button>' : '') + '</span></div></article>'; }).join('') :
          '<p class="empty">No notices found.</p>';
        SMS.reveal(l); SMS.pager($('#nPg'), r, function (p) { f.page = p; load(); });
      }).catch(function (e) { l.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; });
    }
  };
})();
