/* ================================================================
   IKADI — Navigasi halaman (nav-ui.js)
   Dipakai di index.html dan profil.html, dimuat setelah cms.js:
   <script src="/assets/js/nav-ui.js" defer></script>

   Dua fitur:
   1. Penanda menu aktif — menandai tautan navbar sesuai section
      yang sedang terlihat di layar (hanya aktif di beranda).
   2. Tombol "Kembali ke atas" — dibuat otomatis di footer.
   ================================================================ */
(function () {
  'use strict';

  /* Tunggu sampai seluruh HTML selesai dibaca browser */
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
  });

  /* ---------------------------------------------------------------
     FITUR 1 — Penanda menu aktif
     Cara kerja: setiap kali halaman digulir, cari section terakhir
     yang bagian atasnya sudah melewati bawah header. Tautan navbar
     yang menunjuk ke section itu diberi aria-current="true",
     lalu CSS yang membuatnya menyala.
  --------------------------------------------------------------- */
  function penandaMenuAktif() {
    var menu = document.getElementById('menu');
    if (!menu) return;

    // Ambil tautan navbar yang menuju section di halaman ini ("#...").
    // Tautan ke halaman lain ("/profil", "/#program") otomatis dilewati,
    // jadi di profil.html fitur ini diam saja — memang seharusnya begitu.
    var pasangan = [];
    menu.querySelectorAll('a[href^="#"]').forEach(function (a) {
      var id = a.getAttribute('href').slice(1);
      var section = id ? document.getElementById(id) : null;
      if (section) pasangan.push({ tautan: a, section: section });
    });
    if (!pasangan.length) return;

    // Urutkan sesuai posisi section di halaman (atas ke bawah)
    pasangan.sort(function (a, b) {
      return a.section.getBoundingClientRect().top - b.section.getBoundingClientRect().top;
    });

    var header = document.querySelector('header');
    var menunggu = false;

    function perbarui() {
      menunggu = false;
      // Batas: tinggi header + sedikit jarak napas
      var batas = (header ? header.offsetHeight : 76) + 24;
      var aktif = null;

      pasangan.forEach(function (p) {
        if (p.section.getBoundingClientRect().top <= batas) aktif = p;
      });

      // Kalau sudah mentok bawah halaman, section terakhir yang menyala
      var mentokBawah =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 2;
      if (mentokBawah) aktif = pasangan[pasangan.length - 1];

      pasangan.forEach(function (p) {
        if (p === aktif) p.tautan.setAttribute('aria-current', 'true');
        else p.tautan.removeAttribute('aria-current');
      });
    }

    // Jalan maksimal sekali per frame gambar supaya hemat tenaga
    function saatGulir() {
      if (!menunggu) {
        menunggu = true;
        window.requestAnimationFrame(perbarui);
      }
    }

    window.addEventListener('scroll', saatGulir, { passive: true });
    window.addEventListener('resize', saatGulir, { passive: true });
    window.addEventListener('load', saatGulir);
    perbarui(); // langsung cek sekali saat halaman dibuka
  }

  /* ---------------------------------------------------------------
     FITUR 2 — Tombol "Kembali ke atas" di footer
     Tombol dibuat oleh skrip supaya tidak perlu mengedit HTML footer
     di dua halaman sekaligus. Mau ganti teks atau ikon? Sunting
     bagian yang ditandai di bawah ini.
  --------------------------------------------------------------- */
  function tombolKembaliKeAtas() {
    var footer = document.querySelector('footer .wrap');
    if (!footer) return;

    var tombol = document.createElement('a');
    tombol.className = 'btn btn-ghost to-top';
    tombol.href = '#'; // cadangan: tetap menuju atas walau skrip klik gagal

    // === SUNTING DI SINI: ikon panah + teks tombol ===
    // innerHTML aman di sini karena isinya string tetap buatan kita,
    // bukan data dari pengguna atau dari CMS.
    tombol.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M12 19V5M5 12l7-7 7 7"/></svg>' +
      '<span>Kembali ke atas</span>';
    // =================================================

    tombol.addEventListener('click', function (e) {
      e.preventDefault(); // cegah alamat URL berubah jadi "#"

      var kurangiGerak =
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var bisaMulus = 'scrollBehavior' in document.documentElement.style;

      if (kurangiGerak || !bisaMulus) window.scrollTo(0, 0);
      else window.scrollTo({ top: 0, behavior: 'smooth' });

      // Pindahkan fokus keyboard ke logo di header, supaya pengguna
      // keyboard ikut "sampai" di atas, bukan tertinggal di footer.
      var brand = document.querySelector('.brand');
      if (brand) brand.focus({ preventScroll: true });
    });

    footer.appendChild(tombol);
  }
})();