/* Local testing: on first load, create the database and sample data inside this browser. */
(function () {
  var KEY = 'sms_dev_accounts';
  if (!PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID')) {
    setupDatabase(); seedSampleData();
    var m = Logger.getLog().split('\n').join('\n').match(/SIGN-IN ACCOUNTS[\s\S]*$/);
    localStorage.setItem(KEY, m ? m[0] : '');
  }
  document.addEventListener('DOMContentLoaded', function () {
    var box = document.createElement('div');
    box.style.cssText = 'margin-top:18px;padding:12px;background:#fff8e6;border:1px solid #ffd98a;border-radius:10px;text-align:left;font-size:.78rem;color:#5a4300';
    var pre = document.createElement('pre'); pre.style.cssText = 'margin:6px 0;white-space:pre-wrap;font-size:.78rem'; pre.textContent = localStorage.getItem(KEY) || '';
    var btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'Reset sample data'; btn.className = 'btn btn-sm btn-outline-secondary';
    btn.onclick = function () { if (confirm('Delete local test data and create fresh sample data?')) devReset(); };
    var h = document.createElement('b'); h.textContent = 'Local test mode (data stays in this browser)';
    box.appendChild(h); box.appendChild(pre); box.appendChild(btn);
    document.getElementById('loginForm').appendChild(box);
  });
})();
