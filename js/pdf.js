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

  function page(doc, d) {
    var L = 15, R = 195, W = 210, y;
    col(doc, 'setDrawColor', NAVY); doc.setLineWidth(.7); doc.rect(8, 8, 194, 281); doc.setLineWidth(.2); doc.rect(9.5, 9.5, 191, 278);
    // header: logo placeholder (the uploaded school logo replaces this in the Settings phase) + school name
    col(doc, 'setFillColor', NAVY); doc.circle(28, 29, 10, 'F');
    var ini = clean(d.school).split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase();
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.setTextColor(255, 212, 90); doc.text(ini, 28, 31, {align: 'center'});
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

  SMS.pdf = {
    make: function (list) { var doc = new (lib())({unit: 'mm', format: 'a4'}); list.forEach(function (d, i) { if (i) doc.addPage(); page(doc, d); }); return doc; },
    file: function (d) { return 'ResultCard_' + safe(d.student.id) + '_' + safe(d.exam) + '.pdf'; },
    download: function (d) { SMS.pdf.make([d]).save(SMS.pdf.file(d)); },
    downloadAll: function (list, name) { SMS.pdf.make(list).save('ResultCards_' + safe(name) + '.pdf'); }
  };
  // res = response of results.view, st = one student row in it
  SMS.cardData = function (res, st) {
    return {school: SMS.school.schoolName, exam: res.exam.name, className: res.exam.className, sectionName: st.sectionName, issued: SMS.pretty(SMS.ymd(new Date())),
      student: {name: st.name, id: st.studentId, roll: st.roll}, rankOn: res.rankOn, scale: res.scale,
      subjects: res.subjects.map(function (sb, i) { var m = st.marks[i]; return {name: sb.name, max: sb.maxMarks, pass: sb.passMarks, marks: m.marks, grade: m.grade, point: m.point}; }),
      total: st.total, totalMax: st.totalMax, percentage: st.percentage, gpa: st.gpa, grade: st.grade, rank: st.rank, outcome: st.outcome, remarks: st.remarks};
  };
})();
