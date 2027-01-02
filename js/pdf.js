/* Result card PDF (A4). Generated in the browser with jsPDF, so it works instantly and offline from the data on screen.
   Standard PDF fonts only: names are printed in English letters. */
(function () {
  var SMS = window.SMS;
  var NAVY = [10, 47, 134], BLUE = [21, 101, 232], LIGHT = [228, 238, 255], RED = [209, 40, 61], GREEN = [20, 128, 63], GREY = [90, 100, 120];
  var clean = function (t) { return String(t == null ? '' : t).replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '?'); };
  var safe = function (t) { return clean(t).replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, ''); };
  var ord = function (n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  function lib() { var j = window.jspdf && window.jspdf.jsPDF; if (!j) throw new Error('The PDF library did not load. Check your internet connection and refresh.'); return j; }
  function col(doc, kind, c) { doc[kind].apply(doc, c); }
  // Draws the school logo inside a box, keeping its shape. Returns false when there is no logo (or it cannot be read).
  function logo(doc, cx, cy, size) {
    var src = (SMS.school || {}).logo; if (!src) return false;
    try {
      var p = doc.getImageProperties(src), k = size / Math.max(p.width, p.height), w = p.width * k, h = p.height * k;
      doc.addImage(src, p.fileType, cx - w / 2, cy - h / 2, w, h); return true;
    } catch (e) { return false; }
  }

  function page(doc, d) {
    var L = 15, R = 195, W = 210, y;
    col(doc, 'setDrawColor', NAVY); doc.setLineWidth(.7); doc.rect(8, 8, 194, 281); doc.setLineWidth(.2); doc.rect(9.5, 9.5, 191, 278);
    // header: school logo (initials when none is uploaded) + school name
    var ini = clean(d.school).split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase();
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14);
    if (!logo(doc, 28, 29, 20)) { col(doc, 'setFillColor', NAVY); doc.circle(28, 29, 10, 'F'); doc.setTextColor(255, 212, 90); doc.text(ini, 28, 31, {align: 'center'}); }
    col(doc, 'setTextColor', NAVY); doc.setFontSize(19); doc.text(clean(d.school), W / 2 + 6, 26, {align: 'center'});
    doc.setFont('helvetica', 'normal'); doc.setFontSize(11); col(doc, 'setTextColor', GREY); doc.text('ACADEMIC RESULT CARD', W / 2 + 6, 33, {align: 'center'});
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); col(doc, 'setTextColor', BLUE); doc.text(clean(d.exam), W / 2 + 6, 41, {align: 'center'});
    col(doc, 'setDrawColor', BLUE); doc.setLineWidth(.5); doc.line(L, 46, R, 46);
    // student block
    var info = [['Student name', d.student.name, 'Student ID', d.student.id], ['Class', d.className, 'Section', d.sectionName], ['Roll no.', d.student.roll, 'Issued on', d.issued]];
    info.forEach(function (r, i) {
      y = 55 + i * 8; doc.setFontSize(8.5); doc.setFont('helvetica', 'normal'); col(doc, 'setTextColor', GREY); doc.text(r[0], L, y); doc.text(r[2], 112, y);
      doc.setFontSize(10.5); doc.setFont('helvetica', 'bold'); doc.setTextColor(20, 30, 60); doc.text(clean(r[1]), L + 28, y); doc.text(clean(r[3]), 112 + 24, y);
    });
    // marks table
    var X = [L, L + 62, L + 87, L + 112, L + 142, L + 162], Wd = [62, 25, 25, 30, 20, 18], n = d.subjects.length, rh = n > 12 ? 6.5 : 8;
    y = 82; col(doc, 'setFillColor', LIGHT); doc.rect(L, y, 180, rh, 'F'); col(doc, 'setDrawColor', BLUE); doc.setLineWidth(.3); doc.rect(L, y, 180, rh);
    doc.setFontSize(9); col(doc, 'setTextColor', NAVY);
    ['Subject', 'Full marks', 'Pass marks', 'Marks obtained', 'Grade', 'GP'].forEach(function (h, i) { doc.text(h, i ? X[i] + Wd[i] / 2 : X[i] + 2, y + rh - 2.3, {align: i ? 'center' : 'left'}); });
    d.subjects.forEach(function (s, k) {
      y += rh; doc.setLineWidth(.15); col(doc, 'setDrawColor', [190, 200, 220]); doc.rect(L, y, 180, rh);
      var fail = s.marks === 'AB' || (s.marks !== '' && Number(s.marks) < s.pass);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(20, 30, 60); doc.text(clean(s.name), X[0] + 2, y + rh - 2.3);
      [s.max, s.pass].forEach(function (v, i) { doc.text(String(v), X[i + 1] + Wd[i + 1] / 2, y + rh - 2.3, {align: 'center'}); });
      doc.setFont('helvetica', 'bold'); if (fail) col(doc, 'setTextColor', RED);
      doc.text(String(s.marks), X[3] + Wd[3] / 2, y + rh - 2.3, {align: 'center'}); doc.text(String(s.grade), X[4] + Wd[4] / 2, y + rh - 2.3, {align: 'center'}); doc.text(Number(s.point).toFixed(2), X[5] + Wd[5] / 2, y + rh - 2.3, {align: 'center'});
    });
    y += rh; col(doc, 'setFillColor', LIGHT); doc.rect(L, y, 180, rh, 'F'); col(doc, 'setDrawColor', BLUE); doc.setLineWidth(.3); doc.rect(L, y, 180, rh);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); col(doc, 'setTextColor', NAVY); doc.text('Total', X[0] + 2, y + rh - 2.3);
    doc.text(String(d.totalMax), X[1] + Wd[1] / 2, y + rh - 2.3, {align: 'center'}); doc.text(String(d.total), X[3] + Wd[3] / 2, y + rh - 2.3, {align: 'center'});
    // summary boxes
    var box = [['Percentage', d.percentage + '%'], ['GPA', Number(d.gpa).toFixed(2)], ['Final grade', d.grade]];
    if (d.rankOn && d.rank !== '') box.push(['Position', ord(d.rank)]);
    box.push(['Result', d.outcome.toUpperCase()]);
    y += rh + 8;
    box.forEach(function (b, i) {
      var bx = L + (i % 3) * 61, by = y + Math.floor(i / 3) * 19; col(doc, 'setDrawColor', BLUE); doc.setLineWidth(.3); doc.roundedRect(bx, by, 58, 16, 2, 2);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); col(doc, 'setTextColor', GREY); doc.text(b[0], bx + 4, by + 5.5);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(14); if (b[0] === 'Result') col(doc, 'setTextColor', d.outcome === 'Pass' ? GREEN : RED); else col(doc, 'setTextColor', NAVY);
      doc.text(clean(b[1]), bx + 4, by + 13);
    });
    y += Math.ceil(box.length / 3) * 19 + 4;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); col(doc, 'setTextColor', NAVY); doc.text('Remarks', L, y);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(20, 30, 60); doc.text(doc.splitTextToSize(clean(d.remarks), 180), L, y + 6);
    // grading legend
    doc.setFontSize(7.5); col(doc, 'setTextColor', GREY);
    doc.text(doc.splitTextToSize('Grading scale (marks %): ' + d.scale.map(function (g) { return g.grade + ' ' + g.min + '+ = ' + Number(g.point).toFixed(2); }).join('   |   ') + '.  A subject below its pass mark is graded F.', 180), L, 246);
    // signatures
    col(doc, 'setDrawColor', [60, 70, 100]); doc.setLineWidth(.3);
    [['Class Teacher', 20], ['Parent / Guardian', 82], ['Principal', 145]].forEach(function (s) { doc.line(s[1], 272, s[1] + 45, 272); doc.setFontSize(9); col(doc, 'setTextColor', NAVY); doc.text(s[0], s[1] + 22.5, 277, {align: 'center'}); });
    doc.setFontSize(7); col(doc, 'setTextColor', GREY); doc.text('Computer-generated result card.', W / 2, 284, {align: 'center'});
  }

  // ---- fee receipt (A5). Standard fonts have no taka sign, so amounts are printed as "BDT". ----
  var money = function (n) { n = Number(n) || 0; return n.toLocaleString('en-IN', {minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2}); };
  var ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  var TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function below100(n) { return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : ''); }
  function below1000(n) { return (n >= 100 ? ONES[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' : '') : '') + (n % 100 ? below100(n % 100) : ''); }
  // Indian grouping: crore, lakh, thousand
  SMS.words = function (amount) {
    amount = Math.round(Number(amount) * 100) / 100; var taka = Math.floor(amount), paisa = Math.round((amount - taka) * 100);
    if (!taka && !paisa) return 'Zero Taka Only';
    var parts = [[Math.floor(taka / 1e7), 'Crore'], [Math.floor(taka % 1e7 / 1e5), 'Lakh'], [Math.floor(taka % 1e5 / 1e3), 'Thousand'], [taka % 1e3, '']]
      .filter(function (x) { return x[0]; }).map(function (x) { return (x[0] < 1000 ? below1000(x[0]) : String(x[0])) + (x[1] ? ' ' + x[1] : ''); });
    return (parts.join(' ') || 'Zero') + ' Taka' + (paisa ? ' and ' + below100(paisa) + ' Paisa' : '') + ' Only';
  };
  function receiptPage(doc, d) {
    var W = 148, L = 12, R = 136, y;
    col(doc, 'setDrawColor', NAVY); doc.setLineWidth(.6); doc.rect(6, 6, 136, 198); doc.setLineWidth(.2); doc.rect(7.5, 7.5, 133, 195);
    var ini = clean(d.school).split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase();
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11);
    if (!logo(doc, 24, 24, 17)) { col(doc, 'setFillColor', NAVY); doc.circle(24, 24, 8, 'F'); doc.setTextColor(255, 212, 90); doc.text(ini, 24, 26, {align: 'center'}); }
    col(doc, 'setTextColor', NAVY); doc.setFontSize(15); doc.text(clean(d.school), W / 2 + 6, 22, {align: 'center'});
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); col(doc, 'setTextColor', GREY); doc.text('FEE RECEIPT', W / 2 + 6, 29, {align: 'center'});
    col(doc, 'setDrawColor', BLUE); doc.setLineWidth(.4); doc.line(L, 36, R, 36);
    var row = function (label, val, x, yy, bold) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); col(doc, 'setTextColor', GREY); doc.text(label, x, yy); doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(10); doc.setTextColor(20, 30, 60); doc.text(clean(val), x + 26, yy); };
    row('Receipt no.', d.receiptNo, L, 44, true); row('Date', SMS.pretty(d.date), 80, 44);
    row('Student name', d.student.name, L, 52); row('Student ID', d.student.studentId, 80, 52);
    row('Class', d.student.className + ' - ' + d.student.sectionName, L, 59); row('Roll no.', d.student.roll, 80, 59);
    y = 68; col(doc, 'setFillColor', LIGHT); doc.rect(L, y, 124, 7, 'F'); col(doc, 'setDrawColor', BLUE); doc.setLineWidth(.3); doc.rect(L, y, 124, 7);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); col(doc, 'setTextColor', NAVY); doc.text('Fee', L + 2, y + 5); doc.text('Amount (BDT)', R - 2, y + 5, {align: 'right'});
    y += 7; doc.rect(L, y, 124, 10); doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(20, 30, 60);
    doc.text(clean(d.category + (d.period ? '  (' + d.period + ')' : '')), L + 2, y + 5); if (d.note) { doc.setFontSize(8); col(doc, 'setTextColor', GREY); doc.text(clean(d.note), L + 2, y + 8.6); }
    doc.setFontSize(10); doc.setTextColor(20, 30, 60); doc.text(money(d.amount), R - 2, y + 6, {align: 'right'});
    y += 18;
    [['Previous balance', money(d.prevBalance), false], ['Amount paid', money(d.amount), true], ['Remaining balance', money(d.remaining), false]].forEach(function (r) {
      doc.setFont('helvetica', r[2] ? 'bold' : 'normal'); doc.setFontSize(r[2] ? 11 : 10); doc.setTextColor(20, 30, 60); doc.text(r[0], 80, y); doc.text('BDT ' + r[1], R - 2, y, {align: 'right'}); y += r[2] ? 8 : 7;
    });
    col(doc, 'setDrawColor', BLUE); doc.line(80, y - 14.5, R, y - 14.5);
    y += 2; row('Payment method', d.method + (d.reference ? ' (' + d.reference + ')' : ''), L, y); y += 9;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); col(doc, 'setTextColor', GREY); doc.text('Amount in words', L, y);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(20, 30, 60); doc.text(doc.splitTextToSize(SMS.words(d.amount), 100), L + 26, y); y += 14;
    row('Received by', d.receivedBy, L, y);
    col(doc, 'setDrawColor', [60, 70, 100]); doc.setLineWidth(.3); doc.line(94, 186, 134, 186); doc.setFontSize(8.5); col(doc, 'setTextColor', NAVY); doc.text('Authorized signature', 114, 190, {align: 'center'});
    doc.setFontSize(7); col(doc, 'setTextColor', GREY); doc.text('Computer-generated receipt. Please keep it for your records.', W / 2, 198, {align: 'center'});
    if (d.status === 'Voided') {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(64); doc.setTextColor(240, 160, 168); doc.text('VOID', 42, 150, {angle: 30});
      doc.setFontSize(9); col(doc, 'setTextColor', RED); doc.text(doc.splitTextToSize('This receipt has been cancelled' + (d.voidReason ? ': ' + clean(d.voidReason) : '.'), 124), L, 178);
    }
  }
  var safeName = safe;


  SMS.pdf = {
    receipt: function (d) { var doc = new (lib())({unit: 'mm', format: 'a5'}); receiptPage(doc, Object.assign({school: SMS.school.schoolName}, d)); return doc; },
    receiptFile: function (d) { return 'Receipt_' + safeName(d.receiptNo) + '.pdf'; },
    downloadReceipt: function (d) { SMS.pdf.receipt(d).save(SMS.pdf.receiptFile(d)); },
    printReceipt: function (d) { var doc = SMS.pdf.receipt(d); doc.autoPrint(); window.open(doc.output('bloburl'), '_blank'); },
    make: function (list) { var doc = new (lib())({unit: 'mm', format: 'a4'}); list.forEach(function (d, i) { if (i) doc.addPage(); page(doc, d); }); return doc; },
    file: function (d) { return 'ResultCard_' + safe(d.student.id) + '_' + safe(d.exam) + '.pdf'; },
    download: function (d) { SMS.pdf.make([d]).save(SMS.pdf.file(d)); },
    downloadAll: function (list, name) { SMS.pdf.make(list).save('ResultCards_' + safe(name) + '.pdf'); }
  };
  SMS.bdt = function (n) { n = Number(n) || 0; return 'BDT ' + n.toLocaleString('en-IN', {minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2}); };

  // Generic table report. o = {title, subtitle: [lines], sections: [{title, head: [], rows: [[]], widths: [], align: ['l'|'r'|'c'], total: []}]}
  // A4, switches to landscape for wide tables, repeats the header row on every page and numbers the pages.
  function report(o) {
    var wide = o.sections.some(function (s) { return s.head.length > 8; });
    var doc = new (lib())({unit: 'mm', format: 'a4', orientation: wide ? 'landscape' : 'portrait'});
    var W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 12, y;
    function top() {
      y = M + 4; doc.setFont('helvetica', 'bold'); doc.setFontSize(14); col(doc, 'setTextColor', NAVY); doc.text(clean(SMS.school.schoolName), M, y);
      logo(doc, W - M - 8, M + 8, 16);
      doc.setFontSize(11); col(doc, 'setTextColor', BLUE); y += 6; doc.text(clean(o.title), M, y);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); col(doc, 'setTextColor', GREY);
      (o.subtitle || []).forEach(function (l) { y += 4.5; doc.text(clean(l), M, y); });
      y += 3; col(doc, 'setDrawColor', BLUE); doc.setLineWidth(.4); doc.line(M, y, W - M, y); y += 5;
    }
    function rowH(cells, widths, size) { var n = 1; cells.forEach(function (c, i) { n = Math.max(n, doc.splitTextToSize(clean(c), widths[i] - 3).length); }); return n * (size * 0.42) + 2.6; }
    function drawRow(cells, widths, align, size, bold, fill) {
      doc.setFontSize(size); doc.setFont('helvetica', bold ? 'bold' : 'normal');
      var h = rowH(cells, widths, size), x = M;
      if (fill) { col(doc, 'setFillColor', fill); doc.rect(M, y, widths.reduce(function (a, b) { return a + b; }, 0), h, 'F'); }
      col(doc, 'setTextColor', bold ? NAVY : [20, 30, 60]);
      cells.forEach(function (c, i) {
        var lines = doc.splitTextToSize(clean(c), widths[i] - 3), a = align[i] || 'l';
        lines.forEach(function (ln, k) { var ty = y + 3.6 + k * (size * 0.42); if (a === 'r') doc.text(ln, x + widths[i] - 1.5, ty, {align: 'right'}); else if (a === 'c') doc.text(ln, x + widths[i] / 2, ty, {align: 'center'}); else doc.text(ln, x + 1.5, ty); });
        x += widths[i];
      });
      col(doc, 'setDrawColor', [220, 228, 242]); doc.setLineWidth(.15); doc.line(M, y + h, M + widths.reduce(function (a, b) { return a + b; }, 0), y + h); y += h; return h;
    }
    top();
    o.sections.forEach(function (sec) {
      var rel = sec.widths || sec.head.map(function () { return 1; }), sum = rel.reduce(function (a, b) { return a + b; }, 0), usable = W - 2 * M;
      var widths = rel.map(function (w) { return w / sum * usable; }), align = sec.align || [], size = sec.head.length > 12 ? 7 : 8.5;
      if (sec.title) { if (y > H - 40) { doc.addPage(); top(); } y += 2; doc.setFont('helvetica', 'bold'); doc.setFontSize(10); col(doc, 'setTextColor', NAVY); doc.text(clean(sec.title), M, y + 3); y += 6; }
      var head = function () { drawRow(sec.head, widths, align, size, true, LIGHT); };
      head();
      sec.rows.forEach(function (r, i) {
        if (y + rowH(r, widths, size) > H - M - 8) { doc.addPage(); top(); head(); }
        drawRow(r, widths, align, size, false, i % 2 ? [247, 250, 255] : null);
      });
      if (!sec.rows.length) { doc.setFont('helvetica', 'italic'); doc.setFontSize(8.5); col(doc, 'setTextColor', GREY); doc.text('No records.', M + 1.5, y + 4); y += 7; }
      if (sec.total) { if (y + rowH(sec.total, widths, size) > H - M - 8) { doc.addPage(); top(); head(); } drawRow(sec.total, widths, align, size, true, LIGHT); }
      y += 5;
    });
    var n = doc.getNumberOfPages(), who = SMS.user ? SMS.user.name : '';
    for (var p = 1; p <= n; p++) { doc.setPage(p); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); col(doc, 'setTextColor', GREY);
      doc.text('Generated ' + SMS.pretty(SMS.ymd(new Date())) + (who ? ' by ' + clean(who) : ''), M, H - 6); doc.text('Page ' + p + ' of ' + n, W - M, H - 6, {align: 'right'}); }
    return doc;
  }
  SMS.pdf.report = report;
  SMS.pdf.exportReport = function (o) { var doc = report(o); doc.save('Report_' + safeName(o.title) + '_' + SMS.ymd(new Date()) + '.pdf'); return doc; };

  // res = response of results.view, st = one student row in it
  SMS.cardData = function (res, st) {
    return {school: SMS.school.schoolName, exam: res.exam.name, className: res.exam.className, sectionName: st.sectionName, issued: SMS.pretty(SMS.ymd(new Date())),
      student: {name: st.name, id: st.studentId, roll: st.roll}, rankOn: res.rankOn, scale: res.scale,
      subjects: res.subjects.map(function (sb, i) { var m = st.marks[i]; return {name: sb.name, max: sb.maxMarks, pass: sb.passMarks, marks: m.marks, grade: m.grade, point: m.point}; }),
      total: st.total, totalMax: st.totalMax, percentage: st.percentage, gpa: st.gpa, grade: st.grade, rank: st.rank, outcome: st.outcome, remarks: st.remarks};
  };
})();
