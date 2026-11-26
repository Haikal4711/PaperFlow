/**
 * PaperFlow - Fungsi Pemformatan Otomatis (Auto-Formatter)
 * Berisi fungsi bantuan untuk memformat teks sesuai standar akademik Indonesia
 */

import type { Referensi, JenisSumber } from '../types/paper';
import { KATA_TUGAS_HUBUNG } from '../types/paper';

// ============================================
// 1. Format Judul Cover: UPPERCASE SEMUA (dengan dukungan line break Enter)
// ============================================
/**
 * Mengubah teks judul cover menjadi HURUF BESAR SEMUA (UPPERCASE)
 * dan merapikan spasi berlebih PER BARIS (trim & collapse multiple spaces).
 * Mempertahankan pemisahan baris (\n) agar pengguna bisa membuat susunan piramida
 * terbalik dengan menekan tombol Enter.
 */
export function formatJudulCover(text: string): string {
  if (!text || typeof text !== 'string') return '';

  // Pisahkan per baris, proses tiap baris terpisah, lalu gabungkan kembali
  return text
    .split('\n')
    .map(line => line.trim().replace(/\s+/g, ' ').toUpperCase())
    .filter(line => line.length > 0) // Hapus baris kosong total
    .join('\n');
}

// ============================================
// 2. Format Judul Subbab: Title Case (PUEBI)
// ============================================
/**
 * Mengubah teks menjadi Title Case sesuai kaidah PUEBI bahasa Indonesia.
 * Aturan:
 * - Kata pertama selalu kapital
 * - Kata tugas/hubung (dan, di, ke, dari, yang, untuk, pada, dalam, dll) huruf kecil
 * - Kata lain kapital di huruf pertamanya
 * - Merapikan spasi berlebih
 */
export function formatJudulSubbab(text: string): string {
  if (!text || typeof text !== 'string') return '';

  const bersih = text.trim().replace(/\s+/g, ' ');

  return bersih
    .split(' ')
    .map((kata, index) => {
      const kataLower = kata.toLowerCase();

      // Kata pertama SELALU kapital
      if (index === 0) {
        return kapitalisasiKata(kata);
      }

      // Kata tugas/hubung -> huruf kecil semua
      if (KATA_TUGAS_HUBUNG.includes(kataLower)) {
        return kataLower;
      }

      // Kata lain -> Title Case (huruf pertama kapital)
      return kapitalisasiKata(kata);
    })
    .join(' ');
}

/**
 * Helper: Kapitalisasi huruf pertama kata, sisanya kecil
 * Menangani kasus khusus seperti "APA", "HTML", "URL" -> biarkan uppercase
 * dan kata dengan tanda hubung "Analisis-Sintesis" -> "Analisis-Sintesis"
 */
function kapitalisasiKata(kata: string): string {
  // Jika kata sudah semua huruf besar (singkatan), biarkan
  if (kata === kata.toUpperCase() && kata.length > 1) {
    return kata;
  }

  // Tangani kata dengan tanda hubung (contoh: "analisis-sintesis")
  if (kata.includes('-')) {
    return kata
      .split('-')
      .map(bagian => kapitalisasiKata(bagian))
      .join('-');
  }

  // Standar: huruf pertama besar, sisanya kecil
  return kata.charAt(0).toUpperCase() + kata.slice(1).toLowerCase();
}

// ============================================
// 3. Format APA 7th Edition
// ============================================
/**
 * Mengubah data referensi terstruktur menjadi string sitasi APA Style Edisi 7.
 * Mendukung: buku, jurnal, website, artikel jurnal, e-book.
 */
export function formatApa7(ref: Referensi): string {
  const { penulis, tahun, judul, jenisSumber } = ref;

  // Format penulis: "Sutrisno, A." atau "Sutrisno, A., & Wahyuni, S."
  const penulisRaw = formatPenulisApa(penulis);
  const penulisFormatted = penulisRaw && !penulisRaw.endsWith('.') ? `${penulisRaw}.` : penulisRaw;
  const tahunFormatted = `(${tahun})`;
  const judulFormatted = formatJudulApa(judul, jenisSumber);

  switch (jenisSumber) {
    case 'buku':
      return formatBukuApa(penulisFormatted, tahunFormatted, judulFormatted, ref);

    case 'jurnal':
    case 'artikel-jurnal':
      return formatJurnalApa(penulisFormatted, tahunFormatted, judulFormatted, ref);

    case 'website':
      return formatWebsiteApa(penulisFormatted, tahunFormatted, judulFormatted, ref);

    case 'e-book':
      return formatEbookApa(penulisFormatted, tahunFormatted, judulFormatted, ref);

    default:
      return formatLainnyaApa(penulisFormatted, tahunFormatted, judulFormatted, ref);
  }
}

/** Format nama penulis untuk APA: "Sutrisno, A., & Wahyuni, S." */
function formatPenulisApa(penulisString: string): string {
  if (!penulisString) return '';

  // Pisahkan beberapa penulis hanya jika dipisahkan ';', '&', atau ' dan ' (koma bagian dari "Nama, Inisial.")
  const penulisArray = penulisString
    .split(/\s*;\s*|\s*,?\s*&\s*|\s*,?\s+dan\s+/i)
    .map(p => p.trim())
    .filter(Boolean);

  if (penulisArray.length === 0) return '';
  if (penulisArray.length === 1) return penulisArray[0];

  // Gabungkan dengan ", & " sebelum penulis terakhir
  const terakhir = penulisArray.pop()!;
  return `${penulisArray.join(', ')}, & ${terakhir}`;
}

/** Format judul untuk APA: kapitalkan huruf pertama tanpa mengubah kapitalisasi singkatan/kata lain */
function formatJudulApa(judul: string, _jenisSumber: JenisSumber): string {
  if (!judul) return '';

  return judul.charAt(0).toUpperCase() + judul.slice(1);
}

/** Format buku APA: Penulis. (Tahun). Judul buku (Edisi). Penerbit. DOI/URL */
function formatBukuApa(
  penulis: string,
  tahun: string,
  judul: string,
  ref: Referensi
): string {
  let hasil = `${penulis} ${tahun}. <em>${judul}</em>`;

  if (ref.edisi && ref.edisi !== '1') {
    hasil += ` (${ref.edisi} ed.)`;
  }

  if (ref.penerbit) {
    hasil += `. ${ref.penerbit}`;
  }

  if (ref.doi) {
    hasil += `. https://doi.org/${ref.doi}`;
  } else if (ref.url) {
    hasil += `. ${ref.url}`;
  }

  return hasil + '.';
}

/** Format jurnal/artikel APA: Penulis. (Tahun). Judul artikel. Nama Jurnal, Volume(Nomor), Halaman. DOI */
function formatJurnalApa(
  penulis: string,
  tahun: string,
  judul: string,
  ref: Referensi
): string {
  let hasil = `${penulis} ${tahun}. ${judul}.`;

  if (ref.namaJurnal) {
    hasil += ` <em>${ref.namaJurnal}</em>`;
  }

  if (ref.volume) {
    hasil += `, ${ref.volume}`;
  }

  if (ref.nomor) {
    hasil += `(${ref.nomor})`;
  }

  if (ref.halaman) {
    hasil += `, ${ref.halaman}`;
  }

  if (ref.doi) {
    hasil += `. https://doi.org/${ref.doi}`;
  } else if (ref.url) {
    hasil += `. ${ref.url}`;
  }

  return hasil + '.';
}

/** Format website APA: Penulis. (Tahun, Tanggal). Judul. Nama Situs. URL */
function formatWebsiteApa(
  penulis: string,
  tahun: string,
  judul: string,
  ref: Referensi
): string {
  let hasil = `${penulis} ${tahun}. ${judul}.`;

  if (ref.namaJurnal) { // Dipakai untuk nama situs/web
    hasil += ` ${ref.namaJurnal}.`;
  }

  if (ref.url) {
    hasil += ` ${ref.url}`;
  }

  if (ref.diaksesTanggal) {
    hasil += ` (Diakses pada ${ref.diaksesTanggal})`;
  }

  return hasil + '.';
}

/** Format e-book APA */
function formatEbookApa(
  penulis: string,
  tahun: string,
  judul: string,
  ref: Referensi
): string {
  let hasil = `${penulis} ${tahun}. <em>${judul}</em> [E-book].`;

  if (ref.penerbit) {
    hasil += ` ${ref.penerbit}.`;
  }

  if (ref.doi) {
    hasil += ` https://doi.org/${ref.doi}`;
  } else if (ref.url) {
    hasil += ` ${ref.url}`;
  }

  return hasil + '.';
}

/** Format fallback untuk jenis lain */
function formatLainnyaApa(
  penulis: string,
  tahun: string,
  judul: string,
  ref: Referensi
): string {
  let hasil = `${penulis} ${tahun}. ${judul}.`;

  if (ref.penerbit) hasil += ` ${ref.penerbit}.`;
  if (ref.url) hasil += ` ${ref.url}.`;

  return hasil + '.';
}

// ============================================
// 4. Urutkan Daftar Pustaka (A-Z Penulis)
// ============================================
/**
 * Mengurutkan array referensi secara ascending (A-Z) berdasarkan nama penulis pertama.
 * Mengabaikan prefix "A.", "An.", "The " dll untuk pengurutan yang lebih alami.
 */
export function urutkanDaftarPustaka(refs: Referensi[]): Referensi[] {
  if (!refs || refs.length === 0) return [];

  return [...refs].sort((a, b) => {
    const namaA = ambilNamaPenulisPertama(a.penulis).toLowerCase();
    const namaB = ambilNamaPenulisPertama(b.penulis).toLowerCase();

    return namaA.localeCompare(namaB, 'id', { sensitivity: 'base' });
  });
}

/** Ambil nama keluarga (belakang koma pertama) dari string penulis */
function ambilNamaPenulisPertama(penulisString: string): string {
  if (!penulisString) return '';

  // Format APA: "Sutrisno, A." -> ambil "Sutrisno"
  const parts = penulisString.split(',');
  if (parts.length > 0) {
    return parts[0].trim();
  }

  // Fallback: ambil kata pertama
  return penulisString.trim().split(' ')[0] || '';
}

// ============================================
// Fungsi Bantuan Tambahan
// ============================================

/** Membersihkan teks: trim, collapse spasi, hapus karakter kontrol */
export function bersihkanTeks(text: string): string {
  if (!text) return '';
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '') // Hapus zero-width chars
    .replace(/\r\n/g, '\n')                // Normalisasi newline
    .replace(/\r/g, '\n')
    .trim()
    .replace(/[ \t]+/g, ' ');              // Collapse spasi/tab horizontal
}

/** Membuat ID unik sederhana (timestamp + random) */
export function buatId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/** Format tanggal Indonesia: "15 Januari 2025" */
export function formatTanggalIndonesia(date: Date = new Date()): string {
  const bulan = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  return `${date.getDate()} ${bulan[date.getMonth()]} ${date.getFullYear()}`;
}