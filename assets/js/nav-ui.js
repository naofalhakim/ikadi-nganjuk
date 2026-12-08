/* ================================================================
   IKADI — Navigasi & interaksi halaman (nav-ui.js)
   Dimuat setelah cms.js:  <script src="/assets/js/nav-ui.js" defer></script>

   Empat fitur:
   1. Penanda menu aktif (beranda).
   2. Tombol "Kembali ke atas" di footer.
   3. Tepi memudar pada mini scroll video (.vgrid).
   4. Affordance carousel mendatar: panah besar, garis posisi,
      dan kalimat petunjuk — supaya pengunjung lansia langsung
      paham bahwa daftar bisa digeser.
   ================================================================ */
(function () {
  'use strict';

  function siap() {
    return document.readyState !== 'loading'
      ? Promise.resolve()
      : new Promise(function (res) {
          document.addEventListener('DOMContentLoaded', res, { once: true });
        });
  }

  siap().then(function () {
    penandaMenuAktif();
    tombolKembaliKeAtas();
    tepiMemudarMiniScroll();
    carouselVideo();
  });

  /* ---------------- FITUR 1 — Penanda menu aktif ---------------- */
  function penandaMenuAktif() {
    var menu = document.getElementById('menu');
    if (!menu) return;

    var pasangan = [];
    menu.querySelectorAll('a[href^="#"]').forEach(function (a) {
      var id = a.getAttribute('href').slice(1);
      var section = id ? document.getElementById(id) : null;
      if (section) pasangan.push({ tautan: a, section: section });
    });
    if (!pasangan.length) return;

    pasangan.sort(function (a, b) {
      return a.section.getBoundingClientRect().top - b.section.getBoundingClientRect().top;
    });

    var header = document.querySelector('header');
    var menunggu = false;

    function perbarui() {
      menunggu = false;
      var batas = (header ? header.offsetHeight : 76) + 24;
      var aktif = null;
      pasangan.forEach(function (p) {
        if (p.section.getBoundingClientRect().top <= batas) aktif = p;
      });
      var mentokBawah =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 2;
      if (mentokBawah) aktif = pasangan[pasangan.length - 1];
      pasangan.forEach(function (p) {
        if (p === aktif) p.tautan.setAttribute('aria-current', 'true');
        else p.tautan.removeAttribute('aria-current');
      });
    }
    function saatGulir() {
      if (!menunggu) { menunggu = true; window.requestAnimationFrame(perbarui); }
    }
    window.addEventListener('scroll', saatGulir, { passive: true });
    window.addEventListener('resize', saatGulir, { passive: true });
    window.addEventListener('load', saatGulir);
    perbarui();
  }

  /* ---------------- FITUR 2 — Kembali ke atas ---------------- */
  function tombolKembaliKeAtas() {
    var footer = document.querySelector('footer .wrap');
    if (!footer) return;

    var tombol = document.createElement('a');
    tombol.className = 'btn btn-ghost to-top';
    tombol.href = '#';
    tombol.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M12 19V5M5 12l7-7 7 7"/></svg>' +
      '<span>Kembali ke atas</span>';

    tombol.addEventListener('click', function (e) {
      e.preventDefault();
      var kurangiGerak =
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var bisaMulus = 'scrollBehavior' in document.documentElement.style;
      if (kurangiGerak || !bisaMulus) window.scrollTo(0, 0);
      else window.scrollTo({ top: 0, behavior: 'smooth' });
      var brand = document.querySelector('.brand');
      if (brand) brand.focus({ preventScroll: true });
    });

    footer.appendChild(tombol);
  }

  /* ---------------- FITUR 3 — Tepi memudar ---------------- */
  function tepiMemudarMiniScroll() {
    var penjadwal = [];
    document.querySelectorAll('.vgrid').forEach(function (el) {
      var menunggu = false;
      function perbarui() {
        el.classList.toggle('fade-atas', el.scrollTop > 4);
        el.classList.toggle('fade-bawah', el.scrollTop + el.clientHeight < el.scrollHeight - 4);
        el.classList.toggle('fade-kiri', el.scrollLeft > 4);
        el.classList.toggle('fade-kanan', el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
      }
      function jadwalkan() {
        if (!menunggu) {
          menunggu = true;
          window.requestAnimationFrame(function () { menunggu = false; perbarui(); });
        }
      }
      el.addEventListener('scroll', jadwalkan, { passive: true });
      penjadwal.push(jadwalkan);
      perbarui();
    });
    if (!penjadwal.length) return;
    function semua() { penjadwal.forEach(function (f) { f(); }); }
    window.addEventListener('resize', semua, { passive: true });
    window.addEventListener('load', semua);
    document.addEventListener('click', semua);
    document.addEventListener('input', semua);
    if (window.IKADI_CMS && window.IKADI_CMS.load) window.IKADI_CMS.load().then(semua);
  }

  /* ---------------- FITUR 4 — Affordance carousel ----------------
     Membungkus .vgrid dengan .vcarousel, lalu menambahkan:
       - tombol panah kiri/kanan besar (selalu terlihat di mode mendatar),
       - garis posisi (progress) yang ikut bergerak saat digeser,
       - kalimat petunjuk dengan ikon geser yang beranimasi halus.
     Semua otomatis sembunyi kalau tidak ada yang bisa digeser
     (mode vertikal desktop, atau hasil filter yang sedikit).
  ---------------------------------------------------------------- */
  function carouselVideo() {
    var penjadwal = [];

    document.querySelectorAll('.vgrid').forEach(function (el) {
      if (el.parentElement && el.parentElement.classList.contains('vcarousel')) return;

      var wrap = document.createElement('div');
      wrap.className = 'vcarousel';
      el.parentNode.insertBefore(wrap, el);
      wrap.appendChild(el);

      var bar = document.createElement('div');
      bar.className = 'vcarousel-bar';

      var prev = document.createElement('button');
      prev.type = 'button';
      prev.className = 'vnav vnav-prev';
      prev.setAttribute('aria-label', 'Geser ke video sebelumnya');
      prev.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';

      var next = document.createElement('button');
      next.type = 'button';
      next.className = 'vnav vnav-next';
      next.setAttribute('aria-label', 'Geser ke video berikutnya');
      next.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

      var prog = document.createElement('div');
      prog.className = 'vprogress';
      prog.setAttribute('role', 'progressbar');
      prog.setAttribute('aria-label', 'Posisi gulir daftar video');
      prog.setAttribute('aria-valuemin', '0');
      prog.setAttribute('aria-valuemax', '100');
      prog.setAttribute('aria-valuenow', '0');
      var fill = document.createElement('span');
      prog.appendChild(fill);

      bar.append(prev, prog, next);

      var hint = document.createElement('p');
      hint.className = 'vhint';
      hint.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true">' +
        '<path d="M8 12H3m0 0l3-3M3 12l3 3M16 12h5m0 0l-3-3m3 3l-3 3"/></svg>' +
        '<span>Geser kartu ke samping, atau tekan tombol panah, untuk melihat video lainnya.</span>';

      wrap.append(bar, hint);

      function gerak() {
        return (window.matchMedia &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth';
      }
      function langkah() {
        var k = el.querySelector('.vcard');
        var g = parseFloat(getComputedStyle(el).columnGap) || 14;
        return k ? k.getBoundingClientRect().width + g : el.clientWidth * 0.8;
      }
      prev.addEventListener('click', function () { el.scrollBy({ left: -langkah(), behavior: gerak() }); });
      next.addEventListener('click', function () { el.scrollBy({ left: langkah(), behavior: gerak() }); });

      var menunggu = false;
      function perbarui() {
        menunggu = false;
        var maxL = el.scrollWidth - el.clientWidth;
        wrap.classList.toggle('pas', maxL <= 4);
        prev.disabled = el.scrollLeft <= 4;
        next.disabled = el.scrollLeft >= maxL - 4;
        var r = maxL > 0 ? Math.min(1, Math.max(0, el.scrollLeft / maxL)) : 0;
        fill.style.width = (r * 100).toFixed(1) + '%';
        prog.setAttribute('aria-valuenow', String(Math.round(r * 100)));
      }
      function jadwalkan() {
        if (!menunggu) {
          menunggu = true;
          window.requestAnimationFrame(function () { menunggu = false; perbarui(); });
        }
      }
      el.addEventListener('scroll', jadwalkan, { passive: true });
      penjadwal.push(jadwalkan);
      perbarui();
    });

    if (!penjadwal.length) return;
    function semua() { penjadwal.forEach(function (f) { f(); }); }
    window.addEventListener('resize', semua, { passive: true });
    window.addEventListener('load', semua);
    document.addEventListener('click', semua);
    document.addEventListener('input', semua);
    if (window.IKADI_CMS && window.IKADI_CMS.load) window.IKADI_CMS.load().then(semua);
  }
})();