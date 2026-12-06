# Admin CMS (`/admin`) — IKADI Kabupaten Nganjuk

Status: BUILT (2026-12-05) on `development`. Steps 1–3 done; verified locally with a mocked-GitHub harness (18 browser E2E checks:
login/logout, validation, save → commit, upload, oEmbed, 409 conflict, 390px layouts). Pending: real GitHub token + Vercel env vars, test on preview.

## Context

- Site = one static `index.html` (no framework, no build step), deployed on Vercel, Vercel ↔ GitHub connected
  (`main` → production, `development` → preview). `vercel.json` has `cleanUrls: true` + 2 security headers.
- Almost all content is hardcoded HTML. Only the video list is data-driven: `const VIDEOS = [...]` (index.html ~508–608),
  rendered by `renderChips`/`render`/`openVideo` (~633–690). Many values are still placeholders marked `.ph`.
- Design tokens in `:root` (index.html 13–29): green `#02903e`/`#063d20`/`#047034`/`#e5f4ea`, gold `#edc426`/`#8a6d00`/`#fdf3cc`,
  cream `#fbfcf8`, ink `#17261d`, muted `#55645a`, line `#dfe8e1`, radius 14px. Fonts: Fraunces (headings),
  Plus Jakarta Sans (body), Amiri (Arabic) via Google Fonts (line 11).

## Decisions

1. Login: one shared admin password (`ADMIN_PASSWORD`) + the editor types their name at login. Name goes into commit messages.
2. Site reads `/content/site.json` at runtime with JS (no build step). Existing HTML text stays in place as fallback
   (no-JS / SEO); JS overwrites it after fetch.
3. Scope v1: everything in the table below. Out of scope: news detail pages, logo/favicon, drafts/preview, form inbox, per-user accounts.

## Architecture

```
browser /admin ──fetch──> /api/* (Vercel Node functions) ──GitHub Contents API──> commit to branch ──> Vercel auto-deploy (~1 min)
browser /      ──fetch──> /content/site.json (static, deployed with the site)
```

- GitHub token lives only in Vercel env vars, never sent to the browser.
- No npm dependencies. Node built-ins only (`fetch`, `crypto`). A minimal `package.json` (`"private": true, "type": "module"`, no deps)
  is allowed if needed for ESM functions.
- Admin reads content through `/api/content` (latest from GitHub, with `sha`), NOT from the deployed `/content/site.json`
  (which lags until the deploy finishes).

### Env vars (set by the user in Vercel)

| Name | Required | Notes |
|---|---|---|
| `ADMIN_PASSWORD` | yes | shared password |
| `SESSION_SECRET` | yes | long random string, HMAC key for the session cookie |
| `GITHUB_TOKEN` | yes | fine-grained PAT, this repo only, Contents: read & write |
| `GITHUB_REPO` | no | default: `${VERCEL_GIT_REPO_OWNER}/${VERCEL_GIT_REPO_SLUG}`, else `naofalhakim/ikadi-nganjuk` |
| `GITHUB_BRANCH` | no | default: `VERCEL_GIT_COMMIT_REF`, else `main`. Set Production=`main`, Preview=`development` |

Missing required env → endpoints return 500 `{ error: "Server belum dikonfigurasi: <NAME>" }` (name only, never values).

## Content model — `content/site.json`

Top-level keys (be-engineer finalizes exact field names, writes them into the validator, and appends a
`## Schema (final)` section to this file):

| Key | Admin menu | Shape (indicative) | Source in index.html |
|---|---|---|---|
| `umum` | Pengaturan umum | `namaOrganisasi`, `alamat`, `whatsapp` (digits, e.g. `628…`, used for wa.me + contact form), `whatsappTampil`, `email`, `sosial{facebook,youtube,tiktok,instagram}` (URLs), `youtubeChannelId`, `periodePengurus` | 6–7, 274, 429, 449–452, 474–475, 486, 504 |
| `beranda` | Beranda & Tentang | hero: bismillah/arabic line, `judul`, `lead`, ayat (arabic, terjemah, sumber) | 284–296 |
| `tentang` | Beranda & Tentang | `judul`, `paragraf[]`, `visi`, `misi[]` | 313–327 |
| `statistik[]` | Statistik | `{ angka, label }` ×4 | 302–305 |
| `program[]` | Program | `{ ikon, judul, deskripsi }`; `ikon` = key of one of the 6 existing SVG icons | 341–346 |
| `jadwal` | Jadwal kajian | `catatan`, `items[]: { waktu, tema, pemateri, tempat, jenis }` | 356–365 |
| `kegiatan[]` | Kegiatan | `{ judul, tanggal (YYYY-MM-DD), ringkasan, foto ("" or "/assets/uploads/…") }` | 418–420 |
| `pengurus[]` | Pengurus | `{ nama, jabatan, foto }` | 432–435 |
| `video[]` | Video | `{ id, judul, pemateri, tanggal, durasi, tema, jenis: "kajian"|"short" }` (same as current `VIDEOS`) | 508–608 |

Also `"versi": 1` at the root. Initial values = exactly what index.html shows today (placeholders included, without the
`[ ]` brackets only if they are clearly not real data — keep them as-is otherwise).

Program icon keys: be-engineer picks short semantic keys for the 6 existing SVGs (e.g. `kajian`, `kaderisasi`…) and lists
them in the schema section; ui-architect uses the same keys as sprite ids `ic-<key>`.

## API contract

All JSON. All responses `Cache-Control: no-store`. Auth = cookie `ikadi_admin`.

| Method & path | Body | Success | Errors |
|---|---|---|---|
| `POST /api/login` | `{ password, nama }` | 200 `{ nama }` + `Set-Cookie: ikadi_admin=…; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800` | 400 nama/password empty · 401 `{ error: "Password salah" }` (after ~1 s delay) |
| `POST /api/logout` | — | 200, cookie cleared | — |
| `GET /api/content` | — | 200 `{ content, sha, nama }` | 401 not logged in |
| `PUT /api/content` | `{ content, sha }` | 200 `{ sha, commitUrl }` | 401 · 409 `{ error: "conflict" }` (sha mismatch) · 422 `{ error, detail: [{ path, pesan }] }` (validation) |
| `POST /api/upload` | `{ filename, contentType, dataBase64 }` | 200 `{ path: "/assets/uploads/YYYY/MM/<slug>-<rand6>.<ext>" }` | 401 · 413 > 3 MB decoded · 415 not jpeg/png/webp |

- Cookie value: `base64url(JSON{nama, exp}).hmacSHA256` with `SESSION_SECRET`; verify with `crypto.timingSafeEqual`.
  Password compare: hash both sides then `timingSafeEqual`.
- `PUT /api/content`: validate → diff top-level keys against the current file → commit message
  `CMS: ubah <Menu A>, <Menu B> — oleh <nama>` (Indonesian menu labels). If nothing changed → 200 without commit.
- Wrong method → 405. Malformed JSON → 400.

## Changes (in order — one subagent at a time)

### 1. be-engineer
- `content/site.json` — extract all content from index.html per the content model (all ~96 videos from `VIDEOS`).
- `api/_lib/auth.js` (cookie sign/verify, password check, env check), `api/_lib/github.js` (get/put file via
  GitHub Contents API on the configured branch, 409 on sha conflict), `api/_lib/schema.js` (validator = source of truth:
  types, required fields, max lengths, URL/date/digit formats, enum for `jenis`, `ikon` in the icon key list).
  Files under `api/_lib/` are not deployed as functions (underscore prefix).
- `api/login.js`, `api/logout.js`, `api/content.js`, `api/upload.js` per the contract.
- `vercel.json` — keep existing; add headers: `/admin(.*)` → `X-Robots-Tag: noindex, nofollow` + `Cache-Control: no-store`;
  `/api/(.*)` → `Cache-Control: no-store`.
- `.gitignore` — add `.env*.local`.
- Append `## Schema (final)` to this file (field names, types, icon keys, API notes for the frontend).

### 2. ui-architect (layout/styling only, every handler a stub)
- `admin/index.html` — standalone page (inline CSS + one inline script with stubs), same fonts/tokens as the site,
  `<meta name="robots" content="noindex">`. Works 375px → 1280px.
  - Login view: fields "Nama editor", "Password" (visible labels), button "Masuk", inline error area.
  - App shell: top bar (title "IKADI Nganjuk · Admin", link "Lihat situs" → `/` new tab, editor name, button "Keluar");
    sidebar with 8 menus (Pengaturan umum, Beranda & Tentang, Statistik, Program, Jadwal kajian, Kegiatan, Pengurus, Video)
    → drawer/compact nav on mobile; main panel per menu.
  - Every form control carries `data-path` (e.g. `umum.alamat`, `tentang.misi`) so logic-engineer can bind generically.
  - List editor pattern (statistik, program, jadwal.items, kegiatan, pengurus, video, tentang.misi, tentang.paragraf):
    `<template>` per item row with `data-field` slots; row = summary line + expandable fields + actions
    (Naik, Turun, Hapus). Button "Tambah <item>". Delete confirmation that names the item.
  - Program: icon picker showing the 6 icons (inline SVG sprite, ids `ic-<key>`).
  - Kegiatan/Pengurus: photo field = thumbnail preview + "Pilih foto" + "Hapus foto".
  - Video: search input + filter Kajian/Short + count; "Tambah video" form starting with a YouTube URL field
    (judul auto-filled later by logic); list paginated or "Tampilkan lebih banyak" (96+ items).
  - Sticky save bar: status text ("Belum ada perubahan" / "N perubahan belum disimpan") + primary button "Simpan & Terbitkan".
  - Toast region (`aria-live`), loading state for initial load and for saving, empty states for empty lists.
- `index.html` — markup only, no visual change:
  - `data-cms="<path>"` on every single-value element (keep current text as fallback); `data-cms-href` / `data-cms-attr` where
    a URL/attribute comes from content (social links, mailto, wa.me).
  - For each list container: `data-cms-list="<key>"` + a `<template>` holding the exact current markup of one item with
    `data-field` slots. Keep existing items in place as fallback.
  - Move the 6 program SVGs into a hidden `<svg>` sprite (`<symbol id="ic-<key>">`), cards use `<use href="#ic-<key>">`.
  - Kegiatan template: supports a photo (`<img>`) or the current placeholder. Pengurus template: photo or initial letter.

### 3. logic-engineer (wiring only, no layout/style changes)
- `admin/index.html`:
  - On load `GET /api/content` → 401 shows login, 200 shows app. Login/logout via the API.
  - State = deep copy of content + original snapshot; dirty counter per menu; warn on `beforeunload` when dirty.
  - Generic binding through `data-path` / `data-field`; list add/remove/reorder; delete confirm.
  - Photos: resize in the browser (canvas, max 1600px, WebP or JPEG ~0.82) → `POST /api/upload` → store returned path;
    preview from the local blob (the uploaded file is not live until the deploy finishes).
  - Video: paste URL → extract ID (same logic as `ytId()` in index.html) → fetch
    `https://www.youtube.com/oembed?url=…&format=json` (CORS OK) to prefill judul; duplicates rejected.
  - Save: client-side required-field check → `PUT /api/content` with `sha` → 200 toast
    "Tersimpan. Situs diperbarui dalam ±1 menit." · 409 "Konten sudah diubah orang lain. Muat ulang untuk melihat versi terbaru."
    (keep local edits until reload) · 422 show messages next to fields · network error keeps state + retry.
- `index.html`:
  - `fetch('/content/site.json')` → fill `[data-cms]`, attributes, and lists from templates; hide elements whose value is empty;
    on failure keep the HTML fallback silently.
  - Replace `const VIDEOS = [...]` with data from JSON (keep filter/search/modal/YouTube API logic working);
    `WA` and `YT_CHANNEL_ID` come from `umum`. Footer year stays automatic.

### 4. Main session
- Verify: JSON valid + passes validator; headless Chrome render of `/` matches today's content; `vercel dev` smoke test of
  login/logout/401 paths.
- Commit per step on `development`, push → preview deploy.

## Notes
- Every save = 1 commit = 1 deploy (Vercel Hobby: 100 deploys/day).
- The CMS in production writes to `main`. Never hand-edit `content/site.json` on `development`; merge `main` → `development` regularly.
- Repo is public: `site.json` and uploaded photos are public (same as the site). Password/token stay in Vercel env.
- Preview deploys are behind Vercel Authentication — open them while logged in to Vercel.

## Schema (final)

Source of truth: `api/_lib/schema.js` (strict: unknown keys are rejected, every key below is required). Data: `content/site.json`
(`versi: 1`, 95 videos). All text is plain text (no HTML): render with `textContent`. "1 baris" = no newlines. `""` = empty/unset.

| Path | Type / rule |
|---|---|
| `versi` | number, must be `1` |
| `umum.namaOrganisasi` | string 1–120, 1 baris |
| `umum.alamat` | string ≤300 (may be multi-line) |
| `umum.whatsapp` | `""` or digits `62` + 8–13 digits (no `+`/spaces). Currently `""` (original page had placeholder `628xxxxxxxxxx`) |
| `umum.whatsappTampil` | string ≤40, display text (now `[08xx-xxxx-xxxx]`) |
| `umum.email` | `""` or valid email ≤120. Currently `""` (original page text `[ikadinganjuk@…]` stays as HTML fallback) |
| `umum.sosial.{facebook,youtube,tiktok,instagram}` | `""` or http(s) URL ≤300 |
| `umum.youtubeChannelId` | `""` or `UC` + 22 chars `[\w-]` |
| `umum.periodePengurus` | string ≤40, 1 baris (now `[20xx–20xx]`) |
| `beranda.bismillah` | string 1–120 (Arabic) |
| `beranda.judul` | string 1–160, 1 baris |
| `beranda.judulSorot` | `""` or a substring of `judul` (frontend wraps it in `<em>` = gold highlight; now `menyejukkan`) |
| `beranda.lead` | string 1–400 |
| `beranda.ayat.{arab,terjemah,sumber}` | string 1–400 / 1–400 / 1–80 |
| `tentang.judul` | string 1–160, 1 baris |
| `tentang.paragraf[]` | 0–10 × string 1–2000 (homepage summary paragraphs) |
| `tentang.latarBelakang[]` | 0–10 × string 1–2000 (halaman `/profil`) |
| `tentang.visi` | string 1–600 |
| `tentang.misi[]` | 0–20 × string 1–400 |
| `tentang.tujuan[]` | 0–20 × string 1–400 (halaman `/profil`) |
| `tentang.kegiatan[]` | 0–20 × string 1–400 (halaman `/profil`) |
| `statistik[]` | 0–4 × `{ angka: string 1–20, label: string 1–80 }` (angka is text, e.g. `"20"`, `"[00]"`) |
| `program[]` | 0–12 × `{ ikon: enum, judul: 1–80, deskripsi: 1–400 }` |
| `jadwal.catatan` | string ≤300 |
| `jadwal.items[]` | 0–30 × `{ waktu: 1–80, tema: 1–120, pemateri: ≤120, tempat: ≤160, jenis: ≤30 }` (`jenis` free text: Umum/Muslimah/Kelas) |
| `kegiatan[]` | 0–60 × `{ judul: 1–160, tanggal: ""｜YYYY-MM-DD (real date), ringkasan: ≤600, foto }` |
| `pengurus[]` | 0–100 × `{ nama: 1–120, jabatan: 1–80, foto }` |
| `video[]` | 0–1000 × `{ id: 11 chars [\w-], unique; judul: 1–200; pemateri: ≤200; tanggal: ""｜YYYY-MM-DD; durasi: ""｜m:ss｜h:mm:ss; tema: ≤60; jenis: "kajian"｜"short" }` |
| `foto` (kegiatan/pengurus) | `""` or `/assets/uploads/YYYY/MM/<slug>-<6 hex>.(jpg｜png｜webp)` (exactly what `/api/upload` returns) |

Notes: the 50 shorts have `pemateri: ""` and `durasi: ""` (absent in the old `VIDEOS`); `tema` is always filled (old array always had it, `guessTema` in index.html
is only a fallback if `tema` is ever empty). Kegiatan `tanggal` is `""` for now (original was the placeholder `[Tanggal]`); frontend: hide `<time>` when empty.
Placeholder texts like `[Nama Lengkap]` are kept as real values (the old `.ph` highlight is not stored).

### Program icon keys (sprite ids `ic-<key>`)

| key | Original card (index.html) | SVG |
|---|---|---|
| `kaderisasi` | Kaderisasi Dai | graduation cap |
| `kajian` | Kajian Rutin | book |
| `layanan` | Layanan Dai | two people |
| `sosial` | Dakwah Sosial | heart |
| `digital` | Dakwah Digital | monitor |
| `remaja` | Pembinaan Remaja | column/arch (`M12 3v18M5 8l7-5 7 5M4 21h16`) |

### API notes for the frontend

- Errors are `{ error: "<pesan Indonesia>" }`; 422 adds `detail: [{ path, pesan }]` with paths like `video[3].judul`, `umum.sosial.facebook`, `program[0].ikon`
  (same syntax as `data-path`, arrays as `[i]`). Server-side validation covers everything above, including duplicate video ids (`video[n].id`).
- `PUT /api/content`: send the whole content object (all keys) + `sha` from the last GET/PUT. Response `{ sha, commitUrl }`; store the new `sha` for the next save.
  If nothing differs from the current file: `{ sha, commitUrl: null, unchanged: true }` (no commit). Stale `sha` -> 409 `{ error: "conflict" }`.
  The server re-orders keys to schema order and writes pretty JSON (2 spaces); unknown keys are 422, not dropped.
- Commit message: `CMS: ubah <menu, menu> — oleh <nama>`; menus: Pengaturan umum (`umum`), Beranda & Tentang (`beranda`,`tentang`), Statistik, Program, Jadwal kajian, Kegiatan, Pengurus, Video.
- `POST /api/upload`: `contentType` must be exactly `image/jpeg|image/png|image/webp` AND match the file's magic bytes (else 415); decoded > 3 MB -> 413;
  bad base64 -> 400. `dataBase64` may include a `data:...;base64,` prefix. Vercel's request limit is 4.5 MB, so resize in the browser (1600px) before sending.
  Each upload is its own commit (= its own deploy); the file is live only after the deploy finishes, so preview from the local blob.
- Cookie `ikadi_admin`: HttpOnly, Secure, SameSite=Strict, 8 h. Not readable from JS; use `GET /api/content` (401 = logged out) to detect session.
  Names are trimmed, newlines removed, max 60 chars. Wrong password answers after ~1 s. Unconfigured env -> 500 `{ error: "Server belum dikonfigurasi: <NAME>" }`.
- Frontend (site) rules for empty values: `umum.whatsapp === ""` -> keep the existing fallback (no real number yet; do not open `wa.me/` with an empty number, e.g. show a toast or keep current behaviour);
  `umum.email === ""` -> keep HTML fallback text, no `mailto:`; empty `sosial.*` -> hide that link.
- Extra file: `api/_lib/http.js` (JSON responses / method guard / body reader). `package.json` = `{"private": true, "type": "module"}` for ESM functions.

## UI hooks (ui-architect)

### `admin/index.html`
- **Views** (toggle with `hidden`): `#view-loading` (visible at start), `#view-login`, `#view-app`. Login: `#login-form`, `#login-nama`, `#login-password`, `#login-error` (role=alert, empty = hidden), `#login-submit`.
- **Handlers** (all empty stubs in the inline script; logic replaces/extends): `onLoginSubmit(event)` and `onConfirmSubmit(event)` (only `preventDefault()`), `onAction(event)`, `onFieldInput(event)`, `onFieldChange(event)`. Inline-wired on `#view-app` (click/input/change), `#confirm-delete` (click), `#toasts` (click). Delegate by `event.target.closest('[data-action]')`.
- **data-action values**: `select-menu` (`data-menu` = umum|beranda|statistik|program|jadwal|kegiatan|pengurus|video), `logout`, `save`, `reload-content`, `dismiss-toast`, `add-item` (`data-list-path`), `toggle-row`, `move-up`, `move-down`, `delete-row`, `pick-photo`, `remove-photo`, `video-filter` (`data-filter` all|kajian|short, `aria-pressed`), `video-more`, `video-fetch`, `video-add`, `video-reset`, `confirm-delete`, `cancel-delete`.
- **Top bar / nav**: `#editor-name` (text slot), `#btn-logout`, `#menu` buttons (`aria-current="page"` = active), dirty dots `[data-dirty="<menu>"]` (remove `hidden` to show), panels `#panel-<menu>` / `[data-panel]` (only the active one without `hidden`; first = umum). Beranda & Tentang dirty dot = `[data-dirty="beranda"]`.
- **Single-value controls**: every `[data-path="<schema path>"]` (id `f-<path with - for .>`), error slot `[data-error-for="<path>"]` (empty = hidden; set `aria-invalid="true"` on the control). Paths covered: all of `umum.*`, `beranda.*`, `tentang.judul`, `tentang.visi`, `jadwal.catatan`. `maxlength` already set from the schema.
- **Lists** (`tentang.paragraf`, `tentang.misi`, `statistik`, `program`, `jadwal.items`, `kegiatan`, `pengurus`, `video`): container `[data-list="<path>"]` (attrs `data-item-label`, `data-max`; video also `data-page-size="20"`). Keep it truly empty (no whitespace) when there are no items: CSS then shows the empty state `[data-empty-for]` and hides the add button. Row template `template[data-template="<path>"]` (sibling right after the container); string lists use `data-field="."`. Row parts: `[data-row]` (add class `has-error` on error), `[data-summary-title]`, `[data-summary-meta]`, `[data-summary-thumb]` (video only, `<img>`), `.row-toggle` (`aria-expanded`) + `.row-body` (has `hidden`), row error `[data-row-error]`, per-field error `[data-error-for-field="<field>"]`. Row number is automatic (CSS counter). Set `aria-label` on Naik/Turun/Hapus per row (e.g. "Naik: <judul>") since visible text repeats. Add buttons: `[data-action="add-item"][data-list-path]` (one in empty state, one in `.list-add`); statistik max-4 hook: bottom button carries `data-limit-button` and `[data-limit-note="statistik"]` — set `disabled` when 4 items.
- **Program icon picker**: radios `input[type=radio][data-field="ikon"]` with values kaderisasi|kajian|layanan|sosial|digital|remaja inside `fieldset[data-icon-picker]`; logic must give each row's radios a unique shared `name`. Sprite `<symbol id="ic-<key>">` in a hidden svg at top of `<body>`.
- **Photo field** (kegiatan, pengurus): container `.photo[data-photo="foto"]`; classes toggled by logic `has-photo` (show `[data-photo-img]`, hide placeholder `[data-photo-ph]`, show "Hapus foto") and `is-uploading` (shows `[data-photo-busy]`); hidden file input `[data-photo-input]` (jpeg/png/webp); buttons `pick-photo` / `remove-photo`; field error `[data-error-for-field="foto"]`.
- **Video panel**: `#video-add` with `data-state` = idle|fetching|ready|error; inputs `[data-new="url|judul|pemateri|tanggal|durasi|tema|jenis"]` (ids `v-new-*`); errors `[data-error-for="new.video.<field>"]`; preview `[data-preview-thumb]` (img), `[data-preview-status]`, `[data-preview-title]`. List tools: `#video-search` (`[data-video-search]`), `#video-count` (aria-live), `#video-noresult` (remove `hidden` for 0 matches), `#video-more` (set `hidden` when all shown), `<datalist id="tema-list">` (logic fills with distinct `tema`). Also `<datalist id="jenis-jadwal-list">` is static.
- **Save bar**: `#savebar` (add class `has-changes`), `#save-status` (aria-live; "Belum ada perubahan" / "N perubahan belum disimpan"), `#btn-save` (starts `disabled`; while saving add class `is-busy` + `aria-busy`; `data-busy-label="Menyimpan…"`, label in `[data-label]`). Same `is-busy` + `[data-busy-label]`/`[data-label]` pattern on `#login-submit` and the `video-fetch` button.
- **Banner**: `#banner` (`hidden`; `data-kind` warning|error; text in `[data-banner-text]`, default = "Konten sudah diubah orang lain. Muat ulang untuk melihat versi terbaru.") with `reload-content` button.
- **Toasts**: container `#toasts` (aria-live=polite); clone `#toast-template` (`.toast[data-kind=success|error]`, text `[data-toast-text]`, dismiss `dismiss-toast`).
- **Delete dialog**: `<dialog id="confirm-delete">`; title `Hapus <span data-confirm-kind> “<span data-confirm-name>”?` (fill kind from `data-item-label`, name from the row summary); buttons `cancel-delete` / `confirm-delete`; open with `showModal()`.
- Server 422 paths like `video[3].judul` map to `[data-error-for-field]` inside row 3 of list `video`; paths without `[i]` map to `[data-error-for]`.

### `index.html` (site)
- **Single value** `data-cms="<path>"` (set `textContent`): `beranda.bismillah`, `beranda.judul` (also `data-cms-sorot="beranda.judulSorot"` on the same `<h1>`: rebuild with the sorot wrapped in `<em>`), `beranda.lead`, `beranda.ayat.arab|terjemah|sumber`, `tentang.judul`, `tentang.visi`, `jadwal.catatan`, `umum.periodePengurus`, `umum.alamat`, `umum.whatsappTampil`, `umum.email` (span only, there is no mailto link; keep fallback when empty), `umum.namaOrganisasi` (footer, inner `<span>` next to the automatic year `#y`). Fallback spans keep their `.ph` class; remove it when filling from JSON if you do not want the yellow highlight.
- **Links** `data-cms-href="umum.sosial.<facebook|youtube|tiktok|instagram>"`: header `.hdr-soc` (4 links), contact `.soc-list` (4 links), footer `.soc` (4 links); empty value = hide the link. YouTube buttons also use `umum.sosial.youtube` plus `data-cms-href-suffix` (`?sub_confirmation=1` on the Subscribe button, `/streams` on `#vall`) -> href = value + suffix. The `<small>` handles in `.soc-list` (e.g. `ikadi.nganjuk.3`) are not hooked (not in the schema).
- **Lists**: container `[data-cms-list="<path>"]` + `<template data-cms-template="<path>">` placed immediately BEFORE the container (so `:last-child`/`:nth-child` CSS is unaffected). Existing items stay as fallback; clear container, then append clones. Templates are without `.ph`.
  - `statistik`: container `.stats .wrap`; slots `[data-field=angka]` (`<b>`), `[data-field=label]` (`<span>`).
  - `tentang.paragraf`: new wrapper `<div data-cms-list>` around the 3 `<p>`; template `<p data-field=".">`.
  - `tentang.misi`: `<ol data-cms-list>`; template `<li data-field=".">`.
  - `program`: `.grid3`; slots `judul` (`<h3>`), `deskripsi` (`<p>`), `ikon` = the `<use data-field="ikon">`: set `href="#ic-<ikon>"`. Sprite = hidden `<svg>` at top of `<body>` with `<symbol id="ic-kaderisasi|kajian|layanan|sosial|digital|remaja">`; cards already use `<use href="#ic-<key>">`.
  - `jadwal.items`: `<tbody data-cms-list>`; template `<tr>` (outside the table, right before `.table-wrap`); slots `waktu`, `tema`, `pemateri`, `tempat`, `jenis` (`<span class="tag">`).
  - `kegiatan`: `.grid3`; slots `judul` (`<h3>`), `ringkasan` (`<p>`), `tanggal` (`<time>`; hide when empty), `foto` = `<img data-field="foto" hidden>`: if foto set -> set `src`, remove `hidden`, remove `[data-thumb-ph]` placeholder; else leave as is. Keep `<a class="more">`.
  - `pengurus`: `.people`; slots `nama` (`<b>`), `jabatan` (`<span>`), `foto` = `<img data-field="foto" hidden>` + `[data-avatar-initial]` (set to first letter of `nama` uppercased; hide when foto is shown, with `src` set and `hidden` removed).
- CSS added (no visual change): `[hidden]{display:none!important}`, `.thumb img`, `.avatar img` + `.avatar{overflow:hidden}`.
- Not touched: video section markup, `VIDEOS`, `WA`, `YT_CHANNEL_ID`, inline script.
