/* Profile pictures everywhere: SMS.avatar(name, size, id) shows the person's picture when they have one.
   id is a userId, a teacherId, or 'me'. size: true = big, 'sm' = small. */
(function () {
  var SMS = window.SMS, esc = SMS.esc, data = {me: '', photos: {}, alias: {}}, signedIn = false, loadedAt = 0, turn = 0;
  var plain = SMS.avatar;

  function find(id) { if (id === 'me') id = data.me; return data.photos[id] || data.photos[data.alias[id]] || ''; }
  SMS.avatar = function (n, size, id) {
    var html = plain(n, size === true);
    if (size === 'sm') html = html.replace('class="avatar"', 'class="avatar sm"');
    if (!id) return html;
    var ini = html.replace(/<[^>]*>/g, ''), src = find(id);
    html = html.replace('<span ', '<span data-pid="' + esc(id) + '" data-ini="' + ini + '" ');
    return src ? html.replace('>' + ini + '<', '><img src="' + esc(src) + '" alt=""><') : html;
  };
  // Updates pictures that are already on the screen.
  function paint() {
    document.querySelectorAll('[data-pid]').forEach(function (e) {
      var src = find(e.getAttribute('data-pid'));
      if (src) e.innerHTML = '<img src="' + esc(src) + '" alt="">'; else e.innerHTML = e.getAttribute('data-ini');
    });
  }
  function load() {
    var my = ++turn; loadedAt = Date.now();
    return SMS.api('photos.map').then(function (r) { if (signedIn && my === turn) { data = r; paint(); } }).catch(function () {});
  }
  var reset = function () { data = {me: '', photos: {}, alias: {}}; turn++; };
  document.addEventListener('sms:start', function () { reset(); signedIn = true; load(); });
  document.addEventListener('sms:signout', function () { signedIn = false; reset(); });
  // Picks up pictures other people changed, when moving between pages (at most every 5 minutes).
  window.addEventListener('hashchange', function () { if (signedIn && Date.now() - loadedAt > 300000) load(); });
  document.addEventListener('click', function (e) { if (signedIn && Date.now() - loadedAt > 300000 && e.target.closest('[data-go],.navitem')) load(); });
  SMS.photos = {reload: load};
})();
