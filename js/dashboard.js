/* Progressive dashboard. The page appears at once with a skeleton for every section; each section is its own request and
   replaces its own skeleton the moment its data arrives. Order: summary cards first, then attendance overview and upcoming exams
   (in parallel), then everything else in parallel. A slow or failing section never holds back the others. */
(function () {
  var SMS = window.SMS, esc = SMS.esc, api = SMS.api, fmt = SMS.fmt, runId = 0, charts = {}, seen = {};   // seen: last data per section, so a return visit paints instantly
  var $ = function (s) { return document.querySelector(s); };
  document.addEventListener('sms:signout', function () { seen = {}; killCharts(); runId++; });
  document.addEventListener('sms:access', function () { seen = {}; runId++; });   // tabs switched: forget old section data
  function killCharts() { Object.keys(charts).forEach(function (k) { charts[k].destroy(); }); charts = {}; }
  var stale = function (my) { return my !== runId || SMS.route() !== 'dashboard'; };

  // ---------- markup ----------
  function li(i) {
    var lead = i.pid ? SMS.avatar(i.title, false, i.pid) : i.badge ? '<div class="date-badge"><small>' + esc(i.badge[0]) + '</small><b>' + esc(i.badge[1]) + '</b></div>' : '<span class="ico c-' + (i.color || 'blue') + '"><i class="bi bi-' + (i.icon || 'dot') + '"></i></span>';
    var end = i.pill ? '<span class="pill ' + (i.pillClass || '') + '">' + esc(i.pill) + '</span>' : i.time ? '<small class="muted">' + esc(i.time) + '</small>' : '';
    return '<div class="li">' + lead + '<div class="li-t">' + esc(i.title) + (i.sub ? '<small>' + esc(i.sub) + '</small>' : '') + '</div>' + end + '</div>';
  }
  function stat(c) {
    return '<div class="col-6 col-lg"><div class="stat g-' + c.color + '"><i class="bi bi-' + c.icon + ' big"></i><div><b>' + esc(c.value) + '</b><span>' + esc(c.label) + '</span></div>' + (c.chip ? '<em class="chip">' + esc(c.chip) + '</em>' : '') + '</div></div>';
  }
  var head = function (p) { return '<h3><i class="bi bi-' + esc(p.icon) + '"></i>' + esc(p.title) + (p.more ? '<a class="more" data-go="' + esc(p.more.route || p.more) + '" role="button" tabindex="0">View all <i class="bi bi-arrow-right"></i></a>' : '') + '</h3>'; };
  // finished section
  function inner(b) {
    if (b.type === 'kpis') return '<div class="kpis">' + b.items.map(function (x) { return '<div class="kpi k-' + x.color + '"><b>' + esc(x.value) + '</b><span>' + esc(x.label) + '</span></div>'; }).join('') + '</div>';
    var body = '';
    if (b.type === 'line' || b.type === 'bar') body = '<div class="chartbox"><canvas id="ch_' + b.id + '"></canvas></div>';
    else if (b.type === 'donut') body = '<div class="donut"><canvas id="ch_' + b.id + '"></canvas><div class="donut-c">' + esc(b.center) + '</div></div><div class="legend">' + b.legend.map(function (l) { return '<span><i style="background:' + l.color + '"></i>' + esc(l.label) + ' <b>' + esc(l.value) + '</b></span>'; }).join('') + '</div><p class="text-center fw-bold mt-2 mb-0">' + esc(b.foot) + '</p>';
    else if (b.type === 'list') body = b.items.length ? b.items.map(li).join('') : '<p class="empty">' + esc(b.empty) + '</p>';
    else if (b.type === 'actions') body = '<div class="acts">' + b.items.map(function (a) { return '<button class="act t-' + a.color + '" data-go="' + a.route + '"' + (a.add ? ' data-add="1"' : '') + '><i class="bi bi-' + a.icon + '"></i>' + esc(a.label) + '</button>'; }).join('') + '</div>';
    return '<section class="panel dsec dsec-' + b.type + '">' + head(b) + body + '</section>';
  }
  // skeleton for a section that is still loading: the real heading, a placeholder body of the same size
  function skeleton(p) {
    if (p.kind === 'kpis') return '<div class="kpis">' + [1, 2, 3, 4].map(function () { return '<div class="kpi sk-kpi">' + SMS.sk.line('50%', 'lg') + '<div style="height:8px"></div>' + SMS.sk.line('75%', 'sm') + '</div>'; }).join('') + '</div>';
    var body = p.kind === 'line' || p.kind === 'bar' ? SMS.sk.box(250) :
      p.kind === 'donut' ? '<div class="donut"><span class="sk sk-circle" style="width:170px;height:170px"></span></div><div class="legend">' + SMS.sk.line('120px') + SMS.sk.line('120px') + '</div>' + '<div class="text-center mt-2">' + SMS.sk.line('110px', 'lg') + '</div>' : SMS.sk.items(4);
    return '<section class="panel dsec dsec-' + p.kind + '">' + head(p) + body + '</section>';
  }
  function failed(p, msg) {
    var inside = '<p class="empty">Could not load this section. ' + esc(msg || '') + ' <button class="btn btn-sm btn-outline-primary ms-1" data-retry="' + p.id + '">Try again</button></p>';
    return p.id === 'cards' ? '<div class="col-12"><div class="panel">' + inside + '</div></div>' : '<section class="panel dsec dsec-' + p.kind + '">' + (p.title ? head(p) : '') + inside + '</section>';
  }
  function chart(b) {
    var el = document.getElementById('ch_' + b.id); if (!el) return; if (charts[b.id]) charts[b.id].destroy();
    Chart.defaults.font.family = "'Plus Jakarta Sans', sans-serif";
    if (b.type === 'line') charts[b.id] = new Chart(el, {type: 'line', data: {labels: b.labels, datasets: b.series.map(function (s) { return {label: s.name, data: s.data, borderColor: s.color, backgroundColor: s.color, tension: .3, pointRadius: 4}; })},
      options: {maintainAspectRatio: false, plugins: {legend: {position: 'top'}}, scales: {y: {beginAtZero: true, grid: {color: '#eef2fb'}}, x: {grid: {display: false}}}}});
    if (b.type === 'bar') charts[b.id] = new Chart(el, {type: 'bar', data: {labels: b.labels, datasets: [{label: 'Students', data: b.data, backgroundColor: '#1565e8', borderRadius: 6}]},
      options: {maintainAspectRatio: false, plugins: {legend: {display: false}}, scales: {y: {beginAtZero: true, grid: {color: '#eef2fb'}}, x: {grid: {display: false}}}}});
    if (b.type === 'donut') charts[b.id] = new Chart(el, {type: 'doughnut', data: {labels: b.labels, datasets: [{data: b.data, backgroundColor: b.colors, borderWidth: 0}]},
      options: {cutout: '70%', plugins: {legend: {display: false}, tooltip: {callbacks: {label: function (c) { return c.label + ': ৳ ' + fmt(c.parsed); }}}}}});
  }
  // put a section's real content into its own slot (the slot never changes size class, so nothing around it moves)
  function fill(p, d) {
    var slot = document.querySelector('[data-sec="' + p.id + '"]'); if (!slot) return;
    if (p.id === 'cards') { slot.innerHTML = d.cards.map(stat).join(''); SMS.setBell(d.bell); }
    else { slot.innerHTML = inner(d); chart(d); }
    slot.classList.remove('is-loading'); SMS.reveal(slot);
  }

  // ---------- loading ----------
  function shell(plan) {
    var cards = plan.filter(function (p) { return p.id === 'cards'; })[0], rest = plan.filter(function (p) { return p.id !== 'cards'; });
    return (SMS.user.role === 'chairman' ? '<div class="ro"><i class="bi bi-eye-fill"></i> Read-only access. You can monitor everything but cannot change records.</div>' : '') +
      (cards ? '<div class="row g-3 mb-3 is-loading" data-sec="cards">' + [1, 2, 3, 4, 5].map(SMS.sk.stat).join('') + '</div>' : '') +
      '<div class="row g-3">' + rest.map(function (p) {
        return p.kind === 'kpis' ? '<div class="col-12 is-loading" data-sec="kpis">' + skeleton(p) + '</div>' :
          '<div class="col-12 col-xl-' + p.span + (p.static ? '' : ' is-loading') + '" data-sec="' + p.id + '">' + (p.static ? inner(Object.assign({}, p, {type: p.kind})) : skeleton(p)) + '</div>'; }).join('') + '</div>';
  }
  function load() {
    var my = ++runId, view = SMS.view(); killCharts(); view.classList.remove('reveal');
    var plan = SMS.dashPlan;
    if (!plan) { view.innerHTML = SMS.sk.dash(); return api('dashboard.plan').then(function (r) { SMS.dashPlan = r.plan; if (!stale(my)) load(); }).catch(legacy); }
    view.innerHTML = shell(plan);
    // a return visit paints the last known data straight away; fresh data replaces it if it differs
    plan.forEach(function (p) { if (seen[p.id]) fill(p, JSON.parse(seen[p.id])); });
    var todo = plan.filter(function (p) { return !p.static; }), p3started = false;
    function fetchOne(p) {
      return api('dashboard.section', {id: p.id}).then(function (d) {
        if (stale(my)) return; var j = JSON.stringify(d); if (seen[p.id] !== j) { seen[p.id] = j; fill(p, d); }
      }).catch(function (e) {
        if (stale(my) || seen[p.id]) return;
        var slot = document.querySelector('[data-sec="' + p.id + '"]'); if (slot) { slot.innerHTML = failed(p, e.message); slot.classList.remove('is-loading'); }
      });
    }
    function startRest() { if (p3started || stale(my)) return; p3started = true; todo.filter(function (p) { return p.prio >= 3; }).forEach(fetchOne); }
    var first = todo.filter(function (p) { return p.prio === 1; }).map(function (p) { return fetchOne(p).then(function () {}); });
    todo.filter(function (p) { return p.prio === 2; }).forEach(fetchOne);          // starts together with the cards
    if (first.length) { Promise.all(first).then(startRest); setTimeout(startRest, 1200); } else startRest();   // the rest follows the cards, or goes anyway after 1.2 s
    view.onclick = function (e) { var r = e.target.closest('[data-retry]'); if (!r) return; var p = plan.filter(function (x) { return x.id === r.getAttribute('data-retry'); })[0], slot = document.querySelector('[data-sec="' + p.id + '"]');
      slot.classList.add('is-loading'); slot.innerHTML = p.id === 'cards' ? [1, 2, 3, 4, 5].map(SMS.sk.stat).join('') : skeleton(p); fetchOne(p); };
  }
  // Only if the server is an older version without the section API: one combined request, drawn the old way.
  function legacy() {
    var my = runId; api('dashboard.get').then(function (d) {
      if (stale(my)) return; var plan = [{id: 'cards', kind: 'cards'}].concat(d.blocks.map(function (b, i) { b.id = 'b' + i; return {id: b.id, kind: b.type, span: b.span, title: b.title, icon: b.icon, more: b.more}; }));
      SMS.view().innerHTML = shell(plan); fill(plan[0], d); d.blocks.forEach(function (b, i) { fill(plan[i + 1], b); });
    }).catch(SMS.fail);
  }
  SMS.dashboard = {load: load};
})();
