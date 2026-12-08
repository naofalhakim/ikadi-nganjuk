/* ================================================================
   IKADI CMS loader — dipakai semua halaman (/ dan /profil).
   Classic script, dimuat dengan:  <script src="/assets/js/cms.js" defer></script>

   API:  window.IKADI_CMS.load()  ->  Promise<content | null>
     - fetch /content/site.json sekali saja (hasilnya di-memoize),
     - mengisi [data-cms], [data-cms-href], dan [data-cms-list] di dokumen ini,
     - resolve dengan objek konten, atau null bila fetch gagal / JSON tak valid
       (teks HTML cadangan tetap dipakai, tanpa pesan error).
   Halaman yang ingin memakai konten untuk hal lain (mis. index.html: video,
   nomor WhatsApp) cukup:  IKADI_CMS.load().then(c => { if (c) ... });

   Juga dijalankan saat DOMContentLoaded (masing-masing dijaga `if (el)`):
     - tahun footer (#y)
     - tombol menu header (.toggle + #menu)

   Semua teks diisi lewat textContent (tidak pernah innerHTML).
   File ini tidak mengasumsikan elemen khusus halaman mana pun.
   ================================================================ */
(function () {
  'use strict';

  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var getPath = function (o, p) { return p.split('.').reduce(function (a, k) { return a == null ? undefined : a[k]; }, o); };
  var isHttp = function (s) { return typeof s === 'string' && /^https?:\/\//i.test(s); };
  var isUpload = function (s) { return typeof s === 'string' && /^\/assets\/uploads\/[\w\-\/.]+$/.test(s); };
  function fmtTanggalId(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    return m ? (+m[3] + ' ' + BULAN[+m[2] - 1] + ' ' + m[1]) : '';
  }
  function setText(el, v) { el.textContent = v; el.classList.remove('ph'); }

  function applySingles(c) {
    document.querySelectorAll('[data-cms]').forEach(function (el) {
      var path = el.dataset.cms, v = getPath(c, path);
      if (typeof v !== 'string') return;
      if (path === 'umum.email' && v === '') return;              // belum ada email: biarkan teks cadangan
      if (v === '' && (path === 'umum.alamat' || path === 'umum.whatsappTampil')) {
        var li = el.closest('li'); if (li) li.hidden = true;       // dikosongkan admin: sembunyikan barisnya
        return;
      }
      if (el.dataset.cmsSorot) {
        var s = getPath(c, el.dataset.cmsSorot), i = (typeof s === 'string' && s) ? v.indexOf(s) : -1;
        el.textContent = '';
        if (i >= 0) {
          var em = document.createElement('em'); em.textContent = s;
          el.append(document.createTextNode(v.slice(0, i)), em, document.createTextNode(v.slice(i + s.length)));
        } else el.textContent = v;
        el.classList.remove('ph');
        return;
      }
      setText(el, v);
    });
  }

  function applyLinks(c) {
    document.querySelectorAll('[data-cms-href]').forEach(function (a) {
      var v = getPath(c, a.dataset.cmsHref);
      if (typeof v !== 'string') return;
      if (!v) { a.hidden = true; return; }                          // kosong: sembunyikan tautan
      if (!isHttp(v)) return;
      a.href = v + (a.dataset.cmsHrefSuffix || '');
      a.hidden = false;
    });
  }

  function fillItem(key, el, val, item) {
    var f = el.dataset.field;
    if (f === '.') { setText(el, String(val == null ? '' : val)); return; }
    if (key === 'program' && f === 'ikon') {
      if (val && document.getElementById('ic-' + val)) el.setAttribute('href', '#ic-' + val);
      return;
    }
    if (f === 'foto') {                                             // <img data-field="foto" hidden>
      if (isUpload(val)) {
        el.src = val; el.hidden = false;
        var root = el.closest('article,.person');
        var ph = root && root.querySelector('[data-thumb-ph]'); if (ph) ph.remove();
        var ini = root && root.querySelector('[data-avatar-initial]'); if (ini) ini.remove();
      }
      return;
    }
    if (key === 'kegiatan' && f === 'tanggal') {                    // hanya kegiatan top-level (kartu berita)
      var t = fmtTanggalId(val);
      if (!t) { el.hidden = true; return; }
      el.textContent = t; el.setAttribute('datetime', val); return;
    }
    setText(el, String(val == null ? '' : val));
  }

  function applyLists(c) {
    document.querySelectorAll('[data-cms-list]').forEach(function (box) {
      var key = box.dataset.cmsList, data = getPath(c, key);
      var tpl = document.querySelector('template[data-cms-template="' + key + '"]');
      if (!Array.isArray(data) || !tpl) return;                     // data tak valid: biarkan cadangan HTML
      var frag = document.createDocumentFragment();
      data.forEach(function (item) {
        var node = tpl.content.cloneNode(true);
        node.querySelectorAll('[data-field]').forEach(function (el) {
          var f = el.dataset.field;
          fillItem(key, el, f === '.' ? item : (item && item[f]), item);
        });
        if (key === 'pengurus') {
          var ini = node.querySelector('[data-avatar-initial]');
          if (ini) {
            var m = String(item.nama || '').match(/\p{L}/u);
            ini.textContent = m ? m[0].toLocaleUpperCase('id-ID') : '';
          }
        }
        frag.appendChild(node);
      });
      box.replaceChildren(frag);
    });
  }

  function applyContent(c) { applySingles(c); applyLinks(c); applyLists(c); }

  function domReady() {
    return document.readyState !== 'loading'
      ? Promise.resolve()
      : new Promise(function (res) { document.addEventListener('DOMContentLoaded', res, { once: true }); });
  }

  var pending = null;
  function load() {
    if (pending) return pending;
    pending = (async function () {
      var c = null;
      try {
        var r = await fetch('/content/site.json', { cache: 'no-cache' });
        if (r.ok) c = await r.json();
      } catch (e) { /* diam-diam: tetap pakai HTML cadangan */ }
      if (!c || typeof c !== 'object') return null;
      await domReady();
      try { applyContent(c); } catch (e) { console.warn('Gagal menerapkan konten:', e); }
      return c;
    })();
    return pending;
  }

  function initTheme() {
    var btn = document.getElementById('theme-toggle');
    var root = document.documentElement;
    var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    function getTheme() {
      if (root.dataset.theme === 'dark' || root.dataset.theme === 'light') return root.dataset.theme;
      return mq && mq.matches ? 'dark' : 'light';
    }
    function syncButton(t) {
      if (!btn) return;
      var isDark = t === 'dark';
      var lbl = isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap';
      btn.setAttribute('aria-pressed', String(isDark));
      btn.setAttribute('aria-label', lbl);
      btn.setAttribute('title', lbl);
    }
    function applyTheme(t, animate) {
      if (animate) {
        root.classList.add('theme-transition');
        window.setTimeout(function () { root.classList.remove('theme-transition'); }, 320);
      }
      root.dataset.theme = t;
      syncButton(t);
    }
    applyTheme(getTheme(), false);
    if (btn) {
      btn.addEventListener('click', function () {
        var next = getTheme() === 'dark' ? 'light' : 'dark';
        applyTheme(next, true);
        try { localStorage.setItem('ikadi-theme', next); } catch (e) { /* abaikan */ }
      });
    }
    if (mq) {
      var onChange = function (e) {
        try { if (localStorage.getItem('ikadi-theme')) return; } catch (err) { /* abaikan */ }
        applyTheme(e.matches ? 'dark' : 'light', true);
      };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  }

  function initChrome() {
    initTheme();
    var y = document.getElementById('y');
    if (y) y.textContent = new Date().getFullYear();
    var t = document.querySelector('.toggle'), m = document.getElementById('menu');
    if (t && m) {
      t.addEventListener('click', function () { var o = m.classList.toggle('open'); t.setAttribute('aria-expanded', o); });
      m.querySelectorAll('a').forEach(function (a) {
        a.addEventListener('click', function () { m.classList.remove('open'); t.setAttribute('aria-expanded', false); });
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initChrome); else initChrome();

  window.IKADI_CMS = { load: load, isHttp: isHttp };
})();
