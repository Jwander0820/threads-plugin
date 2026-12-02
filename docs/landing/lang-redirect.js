// 依瀏覽器語言自動顯示中文或英文版，不提供手動切換、也不記錄選擇。
// 以使用者最優先的中文或英文為準；兩者都沒有時顯示英文。
// 搜尋引擎爬蟲維持原頁，兩個語言版本才能各自被收錄。
(function () {
  try {
    var root = document.documentElement;
    var other = root.getAttribute('data-other-lang');
    if (!other) return;
    var languages = navigator.languages && navigator.languages.length
      ? navigator.languages
      : [navigator.language || ''];
    var wantsZh = false;
    for (var i = 0; i < languages.length; i++) {
      var code = String(languages[i]).toLowerCase();
      if (code === 'zh' || code.indexOf('zh-') === 0) { wantsZh = true; break; }
      if (code === 'en' || code.indexOf('en-') === 0) break;
    }
    var pageIsZh = root.lang.toLowerCase().indexOf('zh') === 0;
    var crawler = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly/i.test(navigator.userAgent);
    if (!crawler && wantsZh !== pageIsZh) location.replace(other + location.search + location.hash);
  } catch (e) {}
})();
