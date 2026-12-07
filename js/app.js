'use strict';

/* ==========================================================
   TKSK Report Center - tahap 1: tampilan dan menu
   Belum ada penyimpanan data dan tidak ada permintaan jaringan.
   Judul dan ringkasan menu bisa diubah pada daftar LAPORAN.
   ========================================================== */

const BERANDA = { id: 'beranda', judul: 'Beranda', ikon: 'beranda' };

const LAPORAN = [
  {
    id: 'laporan-warga',
    judul: 'Laporan Warga',
    ringkas: 'Catat laporan dan pengaduan yang disampaikan warga.',
    ikon: 'warga'
  },
  {
    id: 'laporan-aktivitas',
    judul: 'Laporan Aktivitas TKSK',
    ringkas: 'Catat kegiatan dan tugas lapangan TKSK.',
    ikon: 'aktivitas'
  },
  {
    id: 'laporan-koordinasi',
    judul: 'Laporan Koordinasi',
    ringkas: 'Catat koordinasi dengan instansi dan pihak terkait.',
    ikon: 'koordinasi'
  },
  {
    id: 'laporan-pendampingan',
    judul: 'Laporan Pendampingan',
    ringkas: 'Catat pendampingan yang diberikan kepada warga.',
    ikon: 'pendampingan'
  },
  {
    id: 'laporan-masalah-sosial',
    judul: 'Laporan Permasalahan Sosial',
    ringkas: 'Catat permasalahan sosial yang ditemukan di wilayah.',
    ikon: 'masalah'
  },
  {
    id: 'laporan-bulanan',
    judul: 'Laporan Bulanan',
    ringkas: 'Buat laporan TKSK untuk satu bulan.',
    ikon: 'bulanan'
  }
];

const PETA = new Map(LAPORAN.map(function (item) {
  return [item.id, item];
}));

/* Ikon digambar dari data sederhana, tanpa pustaka luar */
const IKON = {
  logo: [
    ['path', { d: 'M12 3l7.5 3v5.5c0 4.5-3.1 8.2-7.5 9.5c-4.4-1.3-7.5-5-7.5-9.5V6z' }],
    ['path', { d: 'M9 12l2.2 2.2L15.5 10' }]
  ],
  menu: [
    ['path', { d: 'M4 7h16M4 12h16M4 17h16' }]
  ],
  tutup: [
    ['path', { d: 'M6 6l12 12M18 6L6 18' }]
  ],
  beranda: [
    ['path', { d: 'M3.5 11.5L12 4l8.5 7.5' }],
    ['path', { d: 'M6 10v10h12V10' }],
    ['path', { d: 'M10 20v-5h4v5' }]
  ],
  warga: [
    ['circle', { cx: 12, cy: 8, r: 4 }],
    ['path', { d: 'M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7' }]
  ],
  aktivitas: [
    ['rect', { x: 5, y: 4, width: 14, height: 17, rx: 2 }],
    ['rect', { x: 9, y: 2, width: 6, height: 4, rx: 1 }],
    ['path', { d: 'M9 11h6M9 15h6' }]
  ],
  koordinasi: [
    ['circle', { cx: 12, cy: 6, r: 2.5 }],
    ['circle', { cx: 6, cy: 18, r: 2.5 }],
    ['circle', { cx: 18, cy: 18, r: 2.5 }],
    ['path', { d: 'M10.9 8.2L7.1 15.8M13.1 8.2l3.8 7.6M8.5 18h7' }]
  ],
  pendampingan: [
    ['path', { d: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z' }]
  ],
  masalah: [
    ['path', { d: 'M12 3.5l9.5 16.5h-19z' }],
    ['path', { d: 'M12 10v4.5M12 17.5h.01' }]
  ],
  bulanan: [
    ['rect', { x: 3.5, y: 5, width: 17, height: 15.5, rx: 2 }],
    ['path', { d: 'M3.5 10h17M8 3v4M16 3v4' }]
  ]
};

const NS_SVG = 'http://www.w3.org/2000/svg';

const utama = document.getElementById('utama');
const sisi = document.getElementById('sisi');
const menu = document.getElementById('menu');
const latar = document.getElementById('latar');
const konten = document.getElementById('konten');
const tombolMenu = document.getElementById('tombol-menu');
const tombolTutup = document.getElementById('tombol-tutup');
const layarLebar = window.matchMedia('(min-width: 900px)');

let halamanAktif = BERANDA.id;

/* ---------- Pembantu ---------- */

function buat(tag, kelas, teks) {
  const elemen = document.createElement(tag);
  if (kelas) {
    elemen.className = kelas;
  }
  if (teks) {
    elemen.textContent = teks;
  }
  return elemen;
}

function buatIkon(nama) {
  const svg = document.createElementNS(NS_SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'ikon');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  (IKON[nama] || []).forEach(function (bagian) {
    const simpul = document.createElementNS(NS_SVG, bagian[0]);
    Object.keys(bagian[1]).forEach(function (kunci) {
      simpul.setAttribute(kunci, bagian[1][kunci]);
    });
    svg.appendChild(simpul);
  });

  return svg;
}

/* ---------- Menu samping ---------- */

function buatTautanMenu(item) {
  const tautan = buat('a', 'menu-tautan');
  tautan.href = '#' + item.id;
  tautan.dataset.id = item.id;
  tautan.append(buatIkon(item.ikon), buat('span', '', item.judul));
  return tautan;
}

function bangunMenu() {
  const bagian = [buatTautanMenu(BERANDA), buat('p', 'menu-judul', 'Menu Laporan')];
  LAPORAN.forEach(function (item) {
    bagian.push(buatTautanMenu(item));
  });
  menu.replaceChildren(...bagian);
}

function aturSisi(buka, kembalikanFokus) {
  const sempit = !layarLebar.matches;
  const terbuka = buka && sempit;

  document.body.classList.toggle('menu-buka', terbuka);
  tombolMenu.setAttribute('aria-expanded', String(terbuka));
  utama.inert = terbuka;

  if (terbuka) {
    sisi.inert = false;
    tombolTutup.focus({ preventScroll: true });
  } else {
    if (kembalikanFokus && sempit) {
      tombolMenu.focus({ preventScroll: true });
    }
    sisi.inert = sempit;
  }
}

/* ---------- Halaman ---------- */

function buatKartu(item) {
  const kartu = buat('a', 'kartu');
  kartu.href = '#' + item.id;

  const ikonWadah = buat('span', 'kartu-ikon');
  ikonWadah.appendChild(buatIkon(item.ikon));

  kartu.append(
    ikonWadah,
    buat('h3', 'kartu-judul', item.judul),
    buat('p', 'kartu-teks', item.ringkas),
    buat('span', 'kartu-buka', 'Buka')
  );
  return kartu;
}

function halamanBeranda() {
  const hero = buat('section', 'hero');
  hero.append(
    buat('p', 'hero-label', 'Pusat pelaporan digital'),
    buat('h1', 'hero-judul', 'TKSK Report Center'),
    buat('p', 'hero-teks', 'Sistem digital untuk membantu pekerjaan Tenaga Kesejahteraan Sosial Kecamatan. Pilih salah satu laporan di bawah ini.')
  );

  const kisi = buat('div', 'kisi');
  LAPORAN.forEach(function (item) {
    kisi.appendChild(buatKartu(item));
  });

  const bagian = buat('section');
  bagian.append(buat('h2', 'bagian-judul', 'Menu Laporan'), kisi);

  const halaman = buat('div', 'halaman');
  halaman.append(hero, bagian);
  return halaman;
}

function halamanLaporan(item) {
  const kembali = buat('a', 'kembali', 'Beranda');
  kembali.href = '#beranda';

  const ikonWadah = buat('span', 'kartu-ikon');
  ikonWadah.appendChild(buatIkon(item.ikon));

  const isi = buat('div', 'kepala-isi');
  isi.append(
    buat('h1', 'kepala-judul', item.judul),
    buat('p', 'kepala-teks', item.ringkas)
  );

  const kepala = buat('header', 'kepala-halaman');
  kepala.append(ikonWadah, isi);

  const kosong = buat('section', 'kosong');
  kosong.append(
    buat('h2', 'kosong-judul', 'Formulir belum tersedia'),
    buat('p', 'kosong-teks', 'Formulir untuk menu ini akan dibuat pada tahap berikutnya.')
  );

  const halaman = buat('div', 'halaman');
  halaman.append(kembali, kepala, kosong);
  return halaman;
}

function tampilkan(awal) {
  const id = location.hash.slice(1);
  const laporan = PETA.get(id);
  halamanAktif = laporan ? laporan.id : BERANDA.id;

  konten.replaceChildren(laporan ? halamanLaporan(laporan) : halamanBeranda());

  menu.querySelectorAll('.menu-tautan').forEach(function (tautan) {
    if (tautan.dataset.id === halamanAktif) {
      tautan.setAttribute('aria-current', 'page');
    } else {
      tautan.removeAttribute('aria-current');
    }
  });

  document.title = laporan ? laporan.judul + ' | TKSK Report Center' : 'TKSK Report Center';
  aturSisi(false, false);

  if (!awal) {
    window.scrollTo(0, 0);
    konten.focus({ preventScroll: true });
  }
}

/* ---------- Mulai ---------- */

document.querySelectorAll('[data-ikon]').forEach(function (wadah) {
  wadah.appendChild(buatIkon(wadah.dataset.ikon));
});

bangunMenu();

tombolMenu.addEventListener('click', function () {
  aturSisi(true, false);
});

tombolTutup.addEventListener('click', function () {
  aturSisi(false, true);
});

latar.addEventListener('click', function () {
  aturSisi(false, true);
});

menu.addEventListener('click', function (e) {
  const tautan = e.target.closest('.menu-tautan');
  if (tautan && tautan.dataset.id === halamanAktif) {
    aturSisi(false, true);
  }
});

document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && document.body.classList.contains('menu-buka')) {
    aturSisi(false, true);
  }
});

layarLebar.addEventListener('change', function () {
  aturSisi(false, false);
});

window.addEventListener('hashchange', function () {
  tampilkan(false);
});

tampilkan(true);