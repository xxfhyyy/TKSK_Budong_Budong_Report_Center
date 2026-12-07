'use strict';

const MENU = new Map([
  ['laporan-warga', 'Laporan Warga'],
  ['laporan-aktivitas', 'Laporan Aktivitas TKSK'],
  ['laporan-koordinasi', 'Laporan Koordinasi'],
  ['laporan-pendampingan', 'Laporan Pendampingan'],
  ['laporan-masalah-sosial', 'Laporan Permasalahan Sosial'],
  ['laporan-bulanan', 'Laporan Bulanan']
]);

const konten = document.getElementById('konten');
const tautan = document.querySelectorAll('.menu a');

function tampilkan() {
  const id = location.hash.slice(1);
  const judul = MENU.get(id);

  tautan.forEach(function (a) {
    a.classList.toggle('aktif', a.getAttribute('href') === '#' + id);
  });

  const p = document.createElement('p');
  if (judul) {
    const h2 = document.createElement('h2');
    h2.textContent = judul;
    p.textContent = 'Formulir menu ini dibuat pada langkah berikutnya.';
    konten.replaceChildren(h2, p);
  } else {
    p.textContent = 'Pilih salah satu menu laporan.';
    konten.replaceChildren(p);
  }
}

window.addEventListener('hashchange', tampilkan);
tampilkan();