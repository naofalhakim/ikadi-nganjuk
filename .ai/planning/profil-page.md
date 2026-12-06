# Halaman Profil (`/profil`) — Latar Belakang, Visi & Misi, Tujuan, Kegiatan

Status: BUILT (2026-12-06) on `development`, decisions 1–4 as recommended. Verified locally (mocked-GitHub harness):
regression E2E 17/18 (only the known lazy-load test artifact), profil E2E, cross-page anchors land on the section
(fix: re-scroll to location.hash after videos render), 375/390/1280 no overflow, homepage pixel parity after asset extraction.

## Context

- User request: "Tentang kami diisi dengan latar belakang, tambahkan tujuan dan kegiatan; boleh jadi page tersendiri jika
  kontennya terlalu panjang." Source: https://ikadi.or.id/profil/ (fetched 2026-12-05, verbatim text extracted).
- Visi + 4 misi from that page are already live in `content/site.json` (commit `d4cc9fb`).
- New content totals ~2,000 chars of Latar Belakang + 5 Tujuan + 6 Kegiatan → too long for the one-page homepage, so it gets
  its own page. The homepage keeps a short "Tentang Kami" summary that links to it.
- Site = static `index.html` (one inline `<style>` L12–260, one inline `<script>` L499–752), content from `/content/site.json`,
  CMS at `/admin`, validator `api/_lib/schema.js`, Vercel `cleanUrls: true` (so `profil.html` is served at `/profil`).
- `index.html` is 156 KB, of which ~100 KB is the SAME logo PNG (167×77, 24,959 bytes, sha256 `f67a128a…`) embedded 3× as base64
  (favicon L8, header L276, footer L494).

## Decisions (recommended — confirm or change)

1. New page `/profil` with: Latar Belakang, Visi & Misi, Tujuan, Kegiatan (+ a small "Sumber: ikadi.or.id/profil" note).
2. Homepage "Tentang Kami" stays a summary: judul + intro paragraphs + Visi/Misi box + new button "Baca profil lengkap" → `/profil`.
   Nav item "Tentang" points to `/profil` on both pages; the hero's secondary CTA keeps scrolling to `#tentang`.
3. Remove the homepage placeholder paragraph "[Tambahkan sejarah singkat berdirinya IKADI Nganjuk di sini.]" (history now
   lives on /profil). Keep the "IKADI Kabupaten Nganjuk … [tahun berdiri] …" paragraph (local, still needs the year).
4. Text is verbatim from the source, with only these typo fixes: komplek→kompleks, ditengah-tengah→di tengah-tengah,
   mensosialisaikan→mensosialisasikan, ”IKADI” opening quotes→“…”, Indonseia→Indonesia, missing final periods.
   Prepared data: see "Appendix — content" at the end of this file (diffed against the source).

## Content model change (`api/_lib/schema.js`, `content/site.json`)

`tentang` gains three string lists (same builder pattern as `misi`, schema.js L66–71):

| Path | Rule | Initial value |
|---|---|---|
| `tentang.latarBelakang[]` | 0–10 × string 1–2000 | 3 paragraphs from the source |
| `tentang.tujuan[]` | 0–20 × string 1–400 | 5 items |
| `tentang.kegiatan[]` | 0–20 × string 1–400 | 6 items |

Field order inside `tentang`: judul, paragraf, latarBelakang, visi, misi, tujuan, kegiatan. `MENU_LABELS` unchanged
(`tentang` → "Beranda & Tentang"). Homepage `tentang.paragraf` = first 2 current paragraphs (decision 3).

## Shared assets (so two pages share one look without copy-paste)

```
assets/img/logo-ikadi.png   the logo PNG, decoded once from the base64 (favicon + header + footer use it)
assets/css/site.css         the inline <style> of index.html, moved out unchanged + profil-page rules appended
assets/js/cms.js            generic content loader (from index.html script L636–751), guarded so it runs on any page
```

- `index.html`: `<link rel="stylesheet" href="/assets/css/site.css">`, `<img src="/assets/img/logo-ikadi.png" width="167" height="77">`,
  favicon `<link rel="icon" href="/assets/img/logo-ikadi.png">`, `<script src="/assets/js/cms.js" defer>` + its own inline page script
  (WA form, video, YouTube) that runs after content loads. Expected size ~55 KB (from 156 KB).
- All asset URLs absolute (`/assets/…`). No build step, no new dependencies.

## Changes (in order — one subagent at a time)

### 1. be-engineer — schema + data
- `api/_lib/schema.js`: add the three fields to `tentang` (pattern of `misi`).
- `content/site.json`: add the three lists from the Appendix below; drop the placeholder paragraph (decision 3). Must validate.
- Update `## Schema (final)` in `.ai/planning/admin-cms.md` (3 new rows).
- Verify: validator accepts site.json; rejects empty items / too many items; `node --check` api files.

### 2. Main session — mechanical extraction (verified by pixel diff, no visual change)
- Decode the logo to `assets/img/logo-ikadi.png`; replace the 3 data URIs with the file URL.
- Move the inline `<style>` (L12–260) verbatim to `assets/css/site.css`; link it from `index.html`.
- Headless-Chrome screenshots before/after at 1280 and 390 → must match (only anti-aliasing noise allowed).

### 3. ui-architect — layout/markup only (handlers stubbed)
- `profil.html` (new, served at `/profil`):
  - `<title>Profil — IKADI Kabupaten Nganjuk</title>`, meta description, same fonts + `site.css` + logo.
  - Same header/footer markup as index.html, but nav links absolute (`/#program`, `/#kajian`, … , brand → `/`), "Tentang" →
    `/profil` marked `aria-current="page"`; same `data-cms-href` social links; footer `data-cms` org name + year.
  - Page head: eyebrow "Profil Organisasi", h1 "Ikatan Dai Indonesia", one-line lead about PD Kabupaten Nganjuk.
  - In-page jump links: Latar Belakang · Visi & Misi · Tujuan · Kegiatan.
  - Sections (ids `latar-belakang`, `visi-misi`, `tujuan`, `kegiatan`): readable text column (~68ch) for Latar Belakang;
    Visi & Misi reusing the `.vm` box look; Tujuan and Kegiatan as numbered lists/cards (2 columns ≥ 900px, 1 column below).
  - Hooks exactly like index.html: `data-cms`, `data-cms-list="tentang.latarBelakang|visi|misi|tujuan|kegiatan"` +
    `template[data-cms-template]` placed BEFORE the container; current text kept as HTML fallback.
  - Footer note "Sumber: Profil Ikatan Dai Indonesia — ikadi.or.id/profil" (link, rel=noopener) and CTA "Undang dai" → `/#kontak`.
  - New CSS appended to `assets/css/site.css` under a `/* Profil page */` comment, using existing tokens only.
- `index.html`: "Baca profil lengkap" button in the Tentang section → `/profil`; nav "Tentang" → `/profil`.
- `admin/index.html` (Beranda & Tentang panel): 3 new list cards copied from the `tentang.misi` card (L539–572):
  "Latar belakang (halaman Profil)" (`tentang.latarBelakang`, textarea, max 10), "Tujuan" (max 20), "Kegiatan" (max 20);
  rename the existing paragraf card to "Paragraf ringkasan (beranda)"; add a "Lihat halaman profil" link.
- Verify at 375 / 390 / 1280: no horizontal scroll.

### 4. logic-engineer — wiring only
- Extract the generic loader from index.html (L636–751: getPath, setText, fmtTanggalId, applySingles, applyLinks, fillItem,
  applyLists, fetch of `/content/site.json`) into `assets/js/cms.js` exposing `window.IKADI_CMS.load()` → Promise<content>;
  plus year + menu toggle, each guarded (`if (el)`), so the file works on both pages. Behaviour unchanged.
- `index.html` inline script: keep WA form + video + YouTube code; on `IKADI_CMS.load()` set WA/YT values and VIDEOS, then
  render chips/list (same as today's `boot()`); guard page-only DOM.
- `profil.html`: include `cms.js`; nothing page-specific beyond the generic fill.
- `admin/index.html`: add the 3 paths to `LISTS` (L1100), `DEFAULT_ITEM` (L1103–1111), `summaryOf` (L1308–1310) and the
  client validator `tentang` spec (L1762–1767).

### 5. Main session — verify, commit, push
- Validator OK; E2E with the mocked-GitHub harness: `/` and `/profil` render from JSON (and with JS disabled from fallback),
  admin edits Tujuan → save → visible on `/profil`; nav links work from both pages; 390px no overflow; no console errors;
  homepage pixel parity except the new button.
- Commit per step on `development`, push.

## Out of scope
- Makna Lambang, Sifat & Ciri, Sekretariat/rekening pusat, struktur pengurus pusat (not requested; pusat-specific/outdated).
- Admin layout itself (no new menu; the three lists live in "Beranda & Tentang").

## UI hooks (ui-architect)

Done in step 3 (markup/CSS only, no JS touched). Conventions as in `admin-cms.md` "## UI hooks": `template[data-cms-template]`
immediately BEFORE its container; existing items = HTML fallback; `data-field="."` = plain string item.

### `profil.html` (served at `/profil`; no `<script>` yet — logic must add `/assets/js/cms.js` with `defer`)
- Header/footer identical to index.html (menu `#menu`, `.toggle`, `#y`, `data-cms="umum.namaOrganisasi"`, `data-cms-href="umum.sosial.*"` in
  `.hdr-soc` and footer `.soc`). Nav links are absolute (`/#program`, … , brand `/`); "Tentang" = `/profil` with `aria-current="page"`
  (static; the menu-close-on-click handler works on `#menu a` unchanged). No SVG sprite on this page, so `fillItem`'s program-icon branch is not needed.
- Single value: `p.visi[data-cms="tentang.visi"]`.
- Lists (container `[data-cms-list]` / template slot):
  - `tentang.latarBelakang`: `div.prose` / `<p data-field=".">`
  - `tentang.misi`: `ol` (inside `.vm-misi`) / `<li data-field=".">`
  - `tentang.tujuan`: `ol.num-grid` / `<li data-field=".">`
  - `tentang.kegiatan`: `ol.num-grid.num-grid-alt` / `<li data-field=".">`
  - Note: `tentang.kegiatan` (list of strings, profil page) is a different path than top-level `kegiatan` (news cards, homepage).
    `applyLists` looks up `template[data-cms-template="<key>"]` by exact key, so there is no clash, but `fillItem`'s
    `key === 'kegiatan'` branch must stay exact-match (it is; `f === '.'` returns first anyway).
- Numbers on Tujuan/Kegiatan/Misi are CSS counters (`li::before`), so `li` must hold only text (`setText` is fine).
- Page-specific ids: `#latar-belakang`, `#visi-misi`, `#tujuan`, `#kegiatan` (jump links in `nav.jump`). Nothing else to wire.
- Static (no hook): source link `ikadi.or.id/profil` and CTA "Undang dai" -> `/#kontak` in `section.pclose`.
- The "Profil" `<h1>`/lead/eyebrows are static text (not in the schema).

### `index.html`
- Added `<a href="/profil" class="btn btn-primary btn-about">Baca profil lengkap</a>` right after the `tentang.paragraf` container
  (outside it, so `applyLists`' `replaceChildren` does not remove it). Menu "Tentang" -> `/profil` (hero CTA still `#tentang`).
- Removed the placeholder `<p>` fallback in `tentang.paragraf` (2 fallback paragraphs remain).

### `admin/index.html` (`#panel-beranda`)
- New list cards (copied from `tentang.misi`): `data-list` / `data-template` / `data-empty-for` / `data-list-path` =
  `tentang.latarBelakang` (label "paragraf latar belakang", max 10, textarea maxlength 2000 rows 6, between Paragraf and Misi),
  `tentang.tujuan` (label "tujuan", max 20, maxlength 400) and `tentang.kegiatan` (label "kegiatan", max 20, maxlength 400),
  both after Misi. Logic still needs: `LISTS`, `DEFAULT_ITEM`, `summaryOf` and the client validator spec.
- Existing paragraf card heading renamed "Paragraf ringkasan (beranda)". Panel header now has a plain link
  `<a href="/profil" target="_blank" rel="noopener">Lihat halaman profil</a>` (no handler).

### CSS (`assets/css/site.css`, appended under `/* Profil page … */`)
`.menu a[aria-current="page"]`, `.btn-about`, `.page-head`, `.jump`, `.psec`/`.psec-alt`, `.prose`, `.vm-page` (+`.vm-visi`/`.vm-misi`),
`.num-grid`/`.num-grid-alt`, `.pclose`. Existing rules untouched.

## Wiring (logic-engineer)

- `assets/js/cms.js` (classic script, IIFE, `defer`): `window.IKADI_CMS = { load, isHttp }`. `load()` fetches `/content/site.json`
  (`cache: 'no-cache'`) once (memoized promise), waits for the DOM, applies `applySingles/applyLinks/applyLists`, and resolves with the
  content object, or `null` on fetch/parse failure (HTML fallback stays). Also, on DOMContentLoaded and each guarded by `if (el)`:
  footer year `#y` and header menu toggle (`.toggle` + `#menu`, close on link click).
- Load order on both pages: `<script src="/assets/js/cms.js" defer>` first, then an inline script that does its work inside
  `DOMContentLoaded` (fires after deferred scripts, so `IKADI_CMS` exists).
  - `index.html`: WA form, video, YouTube code stay inline; `IKADI_CMS.load().then(c => { if (c) { WA / YT_CHANNEL_ID / YT_URL overrides;
    VIDEOS = c.video; ALL = … } renderChips(); render(); loadFromYouTube(); })` (runs on failure too).
  - `profil.html`: inline `document.addEventListener('DOMContentLoaded', () => IKADI_CMS.load())`; nothing else page-specific.
- `admin/index.html`: `tentang.latarBelakang|tujuan|kegiatan` added to `LISTS`, `DEFAULT_ITEM` (`''`), `summaryOf` (same case as
  `tentang.misi`) and the client `tentang` spec (mirrors `api/_lib/schema.js`, same field order). `markError`/`KEY_MENU`/`MENU_KEYS`
  are generic (first path segment `tentang` -> menu `beranda`), no change needed.

## Appendix — content (verbatim + typo fixes listed in decision 4)

```json
{
  "latarBelakang": [
    "Dalam era globalisasi dakwah dihadapkan kepada kondisi dan situasi yang sangat kompleks. Merebaknya berbagai kemungkaran dan kemaksiatan, jika tidak diimbangi dengan dakwah Islam yang Rahmatan lil’alamin akan berakibat semakin memudarnya nilai-nilai kebaikan di tengah-tengah kehidupan. Sepanjang perjalanan sejarah umat manusia, kejahatan tidak pernah padam bila tidak diimbangi dengan dakwah yang sistematis. Dakwah yang dilakukan berdasarkan pemahaman yang mendalam (bashirah), dilakukan secara bersama-sama (jama’i), dengan metodologi (manhaj) yang jelas dan benar dan sikap ber-Islam yang moderat telah mampu merubah tatanan dunia baru yang lebih berkeadilan dan berperadaban. Sedang dakwah yang dilakukan tanpa perencanaan yang baik dan dilakukan secara individual tidak akan mampu memperbaiki keterpurukan umat dari kompleksitas globalisasi dunia.",
    "Dengan bergulirnya kesadaran baru di tengah-tengah masyarakat Indonesia akan pentingnya Islam dijadikan solusi kehidupan, diperlukan banyak tenaga yang berhimpun dalam suatu wadah dengan visi dan misi yang sama untuk mensosialisasikan nilai-nilai Islam yang membawa rahmat bagi kehidupan mereka. Hal ini penting dilakukan agar ajaran Islam diterima secara benar oleh masyarakat Indonesia dan mampu menjadi pedoman hidup dalam berbangsa dan bernegara.",
    "Berangkat dari kesadaran tersebut, pada hari Jum’at, tanggal 1 Jumadil Ula 1423 Hijriah bertepatan dengan tanggal 12 Juli 2002 Masehi bertempat di Jakarta, didirikan sebuah organisasi kemasyarakatan Islam dengan nama “Ikatan Da’i Indonesia” yang disingkat “IKADI” yang akan menjadi wahana para da’i dan umat Islam untuk melakukan kerja bersama memperbaiki kondisi umat dari keterpurukan dan menyebarkan Islam yang lurus (hanif) moderat (wasathi) nan rahmatan lilalamin di segala bidang."
  ],
  "tujuan": [
    "Membangun pemahaman Islam berdasarkan Al-Qur’an dan As Sunnah sesuai manhaj Ahli Sunnah wal Jamaah bagi segenap umat manusia.",
    "Membangun sikap hidup ber-Islam yang Moderat.",
    "Menyebarkan, mengamalkan dan membela nilai-nilai Islam Rahmatan lil’alamin.",
    "Meningkatkan ukhuwah Islamiyah, ukhuwah wathaniyah dan ukhuwah basyariyah.",
    "Meningkatkan kemampuan dan peran anggota IKADI dalam membangun kehidupan berbangsa dan bernegara dalam bingkai NKRI."
  ],
  "kegiatan": [
    "Meningkatkan silaturahim, ta’awun (kerja sama) dan ukhuwah Islamiyah dalam berdakwah.",
    "Mensosialisasikan sistem kehidupan bermasyarakat dan bernegara yang sesuai dengan nilai-nilai Islam.",
    "Melakukan sertifikasi bagi para da’i anggota IKADI agar memiliki wawasan kebangsaan dan keumatan dalam menebarkan ajaran Islam yang moderat (wasathiyah) dan rahmatan lil’alamin secara berkala dan berkesinambungan.",
    "Melakukan kegiatan organisasi di berbagai bidang kehidupan yang meliputi Sosial, Budaya, Pendidikan, Ekonomi dan Kemasyarakatan.",
    "Melakukan upaya kerjasama lintas sektoral dengan berbagai komponen bangsa dan negara serta kerjasama antar organisasi baik di dalam maupun di luar negeri.",
    "Bersama-sama dengan Pemerintah dan berbagai elemen bangsa lainnya, turut memelihara kerukunan umat beragama dan perdamaian dunia sesuai amanat Undang-Undang Dasar Negara Republik Indonesia Tahun 1945."
  ]
}
```
