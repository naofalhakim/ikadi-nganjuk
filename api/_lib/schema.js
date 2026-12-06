// Validator konten situs (sumber kebenaran skema content/site.json).
// Tanpa dependensi. Pesan error berbahasa Indonesia, bentuk { path, pesan }.

export const ICON_KEYS = ['kaderisasi', 'kajian', 'layanan', 'sosial', 'digital', 'remaja'];
export const JENIS_VIDEO = ['kajian', 'short'];
export const SCHEMA_VERSION = 1;

// Label menu admin per kunci tingkat atas (dipakai untuk pesan commit).
export const MENU_LABELS = {
  umum: 'Pengaturan umum',
  beranda: 'Beranda & Tentang',
  tentang: 'Beranda & Tentang',
  statistik: 'Statistik',
  program: 'Program',
  jadwal: 'Jadwal kajian',
  kegiatan: 'Kegiatan',
  pengurus: 'Pengurus',
  video: 'Video',
};

// ---- Pembangun spesifikasi -------------------------------------------------
const str = (label, o = {}) => ({ t: 'str', label, min: 0, max: 200, ...o });
const req = (label, max, o = {}) => str(label, { min: 1, max, ...o });
const obj = (label, fields) => ({ t: 'obj', label, fields });
const arr = (label, of, o = {}) => ({ t: 'arr', label, of, min: 0, max: 100, ...o });

const FOTO_RE = /^(?:\/assets\/uploads\/\d{4}\/\d{2}\/[a-z0-9][a-z0-9-]*\.(?:jpg|png|webp))?$/;
const foto = () => str('Foto', { max: 200, re: FOTO_RE, reMsg: 'Foto harus berupa "" atau path /assets/uploads/YYYY/MM/nama.jpg|png|webp', single: true });
const url = (label) => str(label, { max: 300, fmt: 'url', single: true });
const date = (label) => str(label, { max: 10, fmt: 'date', single: true });

const SPEC = obj('Konten', {
  versi: { t: 'ver', label: 'Versi' },
  umum: obj('Pengaturan umum', {
    namaOrganisasi: req('Nama organisasi', 120, { single: true }),
    alamat: str('Alamat', { max: 300 }),
    whatsapp: str('Nomor WhatsApp', {
      max: 15, single: true, re: /^(?:62\d{8,13})?$/,
      reMsg: 'Nomor WhatsApp harus angka berawalan 62 (contoh 6281234567890), tanpa + atau spasi, atau dikosongkan',
    }),
    whatsappTampil: str('Nomor WhatsApp (tampilan)', { max: 40, single: true }),
    email: str('Email', { max: 120, single: true, fmt: 'email' }),
    sosial: obj('Media sosial', {
      facebook: url('Facebook'),
      youtube: url('YouTube'),
      tiktok: url('TikTok'),
      instagram: url('Instagram'),
    }),
    youtubeChannelId: str('ID kanal YouTube', {
      max: 24, single: true, re: /^(?:UC[\w-]{22})?$/,
      reMsg: 'ID kanal YouTube harus diawali UC dan 24 karakter (contoh UCxxxxxxxxxxxxxxxxxxxxxx), atau dikosongkan',
    }),
    periodePengurus: str('Periode pengurus', { max: 40, single: true }),
  }),
  beranda: obj('Beranda', {
    bismillah: req('Kalimat pembuka (Arab)', 120, { single: true }),
    judul: req('Judul', 160, { single: true }),
    judulSorot: str('Kata yang disorot', { max: 80, single: true, within: 'judul' }),
    lead: req('Paragraf pembuka', 400),
    ayat: obj('Ayat', {
      arab: req('Ayat (Arab)', 400, { single: true }),
      terjemah: req('Terjemah', 400),
      sumber: req('Sumber', 80, { single: true }),
    }),
  }),
  tentang: obj('Tentang', {
    judul: req('Judul', 160, { single: true }),
    paragraf: arr('Paragraf', req('Paragraf', 2000), { max: 10 }),
    latarBelakang: arr('Latar belakang', req('Latar belakang', 2000), { max: 10 }),
    visi: req('Visi', 600),
    misi: arr('Misi', req('Misi', 400), { max: 20 }),
    tujuan: arr('Tujuan', req('Tujuan', 400), { max: 20 }),
    kegiatan: arr('Kegiatan', req('Kegiatan', 400), { max: 20 }),
  }),
  statistik: arr('Statistik', obj('Statistik', {
    angka: req('Angka', 20, { single: true }),
    label: req('Label', 80, { single: true }),
  }), { max: 4 }),
  program: arr('Program', obj('Program', {
    ikon: { t: 'enum', label: 'Ikon', values: ICON_KEYS },
    judul: req('Judul', 80, { single: true }),
    deskripsi: req('Deskripsi', 400),
  }), { max: 12 }),
  jadwal: obj('Jadwal kajian', {
    catatan: str('Catatan', { max: 300 }),
    items: arr('Jadwal', obj('Jadwal', {
      waktu: req('Waktu', 80, { single: true }),
      tema: req('Tema', 120, { single: true }),
      pemateri: str('Pemateri', { max: 120, single: true }),
      tempat: str('Tempat', { max: 160, single: true }),
      jenis: str('Jenis', { max: 30, single: true }),
    }), { max: 30 }),
  }),
  kegiatan: arr('Kegiatan', obj('Kegiatan', {
    judul: req('Judul', 160, { single: true }),
    tanggal: date('Tanggal'),
    ringkasan: str('Ringkasan', { max: 600 }),
    foto: foto(),
  }), { max: 60 }),
  pengurus: arr('Pengurus', obj('Pengurus', {
    nama: req('Nama', 120, { single: true }),
    jabatan: req('Jabatan', 80, { single: true }),
    foto: foto(),
  }), { max: 100 }),
  video: arr('Video', obj('Video', {
    id: req('ID video', 11, {
      single: true, re: /^[\w-]{11}$/, reMsg: 'ID video YouTube harus 11 karakter (huruf, angka, - atau _)', unique: true,
    }),
    judul: req('Judul', 200, { single: true }),
    pemateri: str('Pemateri', { max: 200, single: true }),
    tanggal: date('Tanggal'),
    durasi: str('Durasi', {
      max: 8, single: true, re: /^(?:(?:\d{1,2}:)?\d{1,2}:\d{2})?$/,
      reMsg: 'Durasi harus berformat m:ss atau h:mm:ss, atau dikosongkan',
    }),
    tema: str('Tema', { max: 60, single: true }),
    jenis: { t: 'enum', label: 'Jenis', values: JENIS_VIDEO },
  }), { max: 1000 }),
});

export const TOP_LEVEL_KEYS = Object.keys(SPEC.fields);

// ---- Pemeriksa -------------------------------------------------------------
// Karakter kontrol (selain tab/LF/CR) tidak boleh ada.
// eslint-disable-next-line no-control-regex
const CTRL_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function validDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [y, mo, d] = [+m[1], +m[2], +m[3]];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

function validUrl(s) {
  try {
    const u = new URL(s);
    return (u.protocol === 'https:' || u.protocol === 'http:') && !!u.hostname;
  } catch { return false; }
}

function check(value, spec, path, errors, ctx) {
  const add = (pesan) => errors.push({ path, pesan });
  switch (spec.t) {
    case 'ver':
      if (value !== SCHEMA_VERSION) add(`Versi harus ${SCHEMA_VERSION}`);
      return;
    case 'str': {
      if (typeof value !== 'string') return add(`${spec.label} harus berupa teks`);
      if (CTRL_RE.test(value)) return add(`${spec.label} mengandung karakter yang tidak diperbolehkan`);
      if (spec.single && /[\r\n]/.test(value)) return add(`${spec.label} harus satu baris`);
      if (spec.min > 0 && value.trim().length < spec.min) return add(`${spec.label} wajib diisi`);
      if (value.length > spec.max) return add(`${spec.label} maksimal ${spec.max} karakter`);
      if (spec.re && !spec.re.test(value)) return add(spec.reMsg || `${spec.label} formatnya tidak valid`);
      if (value !== '') {
        if (spec.fmt === 'url' && !validUrl(value)) return add(`${spec.label} harus berupa URL http(s) yang valid`);
        if (spec.fmt === 'email' && !EMAIL_RE.test(value)) return add(`${spec.label} bukan alamat email yang valid`);
        if (spec.fmt === 'date' && !validDate(value)) return add(`${spec.label} harus berformat YYYY-MM-DD dan tanggal yang valid`);
      }
      if (spec.within && value !== '') {
        const target = ctx.parent?.[spec.within];
        if (typeof target === 'string' && !target.includes(value)) add(`${spec.label} harus merupakan bagian dari ${spec.within}`);
      }
      return;
    }
    case 'enum':
      if (!spec.values.includes(value)) add(`${spec.label} harus salah satu dari: ${spec.values.join(', ')}`);
      return;
    case 'arr': {
      if (!Array.isArray(value)) return add(`${spec.label} harus berupa daftar`);
      if (value.length < spec.min) add(`${spec.label} minimal ${spec.min} item`);
      if (value.length > spec.max) return add(`${spec.label} maksimal ${spec.max} item`);
      const seen = new Map();
      value.forEach((item, i) => {
        const p = `${path}[${i}]`;
        check(item, spec.of, p, errors, { parent: value });
        if (spec.of.t === 'obj') {
          for (const [k, fs] of Object.entries(spec.of.fields)) {
            if (!fs.unique || typeof item?.[k] !== 'string') continue;
            if (seen.has(item[k])) errors.push({ path: `${p}.${k}`, pesan: `${fs.label} "${item[k]}" duplikat (sudah ada di item ke-${seen.get(item[k]) + 1})` });
            else seen.set(item[k], i);
          }
        }
      });
      return;
    }
    case 'obj': {
      if (!isPlain(value)) return add(`${spec.label} harus berupa objek`);
      for (const k of Object.keys(value)) {
        if (!(k in spec.fields)) errors.push({ path: path ? `${path}.${k}` : k, pesan: `Kolom "${k}" tidak dikenal` });
      }
      for (const [k, fs] of Object.entries(spec.fields)) {
        const p = path ? `${path}.${k}` : k;
        if (!(k in value) || value[k] === undefined) { errors.push({ path: p, pesan: `${fs.label} wajib ada` }); continue; }
        check(value[k], fs, p, errors, { parent: value });
      }
    }
  }
}

// Mengembalikan { ok, errors: [{ path, pesan }] }.
export function validateContent(content) {
  const errors = [];
  check(content, SPEC, '', errors, {});
  return { ok: errors.length === 0, errors };
}

// Susun ulang objek mengikuti urutan kunci skema (diff git stabil). Hanya dipanggil setelah validasi lolos.
function order(value, spec) {
  if (spec.t === 'obj') return Object.fromEntries(Object.keys(spec.fields).map((k) => [k, order(value[k], spec.fields[k])]));
  if (spec.t === 'arr') return value.map((v) => order(v, spec.of));
  return value;
}
export const canonicalize = (content) => order(content, SPEC);

// JSON dengan kunci objek terurut, untuk membandingkan isi.
export function stableStringify(v) {
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  if (isPlain(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

// Kunci tingkat atas yang isinya berbeda.
export function changedKeys(before, after) {
  return TOP_LEVEL_KEYS.filter((k) => stableStringify(before?.[k]) !== stableStringify(after?.[k]));
}

// Label menu unik (urutan sesuai kemunculan) untuk daftar kunci.
export function menuLabels(keys) {
  return [...new Set(keys.filter((k) => k !== 'versi').map((k) => MENU_LABELS[k]).filter(Boolean))];
}
