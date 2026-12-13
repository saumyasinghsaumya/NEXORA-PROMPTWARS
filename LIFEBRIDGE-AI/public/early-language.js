(function () {
  try {
    var supported = ['en', 'hi', 'bn', 'es', 'fr', 'de', 'pt', 'ar', 'zh', 'ja'];
    var saved = window.localStorage.getItem('lifebridge_lang');
    var nav = (navigator.language || '').slice(0, 2).toLowerCase();
    var lang = supported.indexOf(saved) !== -1 ? saved : (supported.indexOf(nav) !== -1 ? nav : 'en');
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  } catch (_error) {}
})();
