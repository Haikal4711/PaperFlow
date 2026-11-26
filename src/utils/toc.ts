/**
 * PaperFlow - Daftar Isi (TOC) bersama untuk pratinjau HTML dan ekspor Word.
 */

import type { Bab, DokumentasiMakalah, Subbab, SubSubbab } from '../types/paper';
import { formatJudulSubbab } from './formatter';

export interface TocItem {
  label: string;
  page: string; // Nomor halaman (bisa romawi atau angka)
  level: 0 | 1 | 2 | 3; // 0=heading utama, 1=bab, 2=subbab, 3=sub-subbab
  isHeading?: boolean; // Untuk "KATA PENGANTAR", "DAFTAR ISI", dll
}

export interface DaftarMediaItem {
  id: string;
  nomor: string; // Contoh: "Gambar 2.1" atau "Tabel 2.1"
  caption: string;
  page: string;
}

/** Konversi angka ke romawi kecil (standar Indonesia: i, ii, iii). */
export function toRoman(num: number): string {
  const romanMap: [number, string][] = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
    [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
    [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  let result = '';
  for (const [value, symbol] of romanMap) {
    while (num >= value) {
      result += symbol;
      num -= value;
    }
  }
  return result.toLowerCase();
}

/** Sub-subbab yang punya judul atau isi; yang kosong total disembunyikan. */
export function subSubbabTerlihat(subbab: Subbab): SubSubbab[] {
  return (subbab.subSubbab ?? []).filter(
    (ss) => ss.judulSubSubbab.trim() !== '' || ss.isiParagraf.some((p) => p.trim() !== ''),
  );
}

/** Fallback aman untuk BAB II Landasan Teori saat mode laporan. */
export function getBabLandasanTeori(data: DokumentasiMakalah): Bab {
  return data.babLandasanTeori ?? {
    id: 'bab-lt-root',
    nomorBab: 2,
    judulBab: 'Landasan Teori',
    subbab: [{ id: 'subbab-lt-1', judulSubbab: '', isiParagraf: [''], subSubbab: [] }],
  };
}

function appendDynamicBabToc(
  toc: TocItem[],
  bab: Bab,
  babNum: number,
  defaultTitle: string,
  startPage: number,
): number {
  let arabicPage = startPage;
  toc.push({
    label: `BAB ${toRoman(babNum).toUpperCase()}  ${(bab.judulBab || defaultTitle).toUpperCase()}`,
    page: String(arabicPage),
    level: 1,
    isHeading: true,
  });

  bab.subbab.forEach((subbab, idx) => {
    const subbabNum = `${babNum}.${idx + 1}`;
    toc.push({
      label: `${subbabNum}  ${formatJudulSubbab(subbab.judulSubbab)}`,
      page: String(arabicPage),
      level: 2,
    });
    subSubbabTerlihat(subbab).forEach((subSubbab, subIdx) => {
      toc.push({
        label: `${subbabNum}.${subIdx + 1}  ${formatJudulSubbab(subSubbab.judulSubSubbab)}`,
        page: String(arabicPage),
        level: 3,
      });
    });
    if (idx < bab.subbab.length - 1) arabicPage++;
  });

  return arabicPage + 1;
}

function collectMediaFromBab(
  bab: Bab,
  babNum: number,
  startPage: number,
  kind: 'gambar' | 'tabel',
  startIndex = 1,
): DaftarMediaItem[] {
  const items: DaftarMediaItem[] = [];
  let counter = startIndex;
  const prefix = kind === 'gambar' ? 'Gambar' : 'Tabel';

  (bab.subbab || []).forEach((subbab, subIdx) => {
    const pageStr = String(startPage + subIdx);
    if (kind === 'gambar') {
      (subbab.gambar || []).forEach((img) => {
        items.push({
          id: img.id,
          nomor: `${prefix} ${babNum}.${counter++}`,
          caption: img.caption?.trim() || 'Tanpa judul',
          page: pageStr,
        });
      });
    } else {
      (subbab.tabel || []).forEach((tbl) => {
        items.push({
          id: tbl.id,
          nomor: `${prefix} ${babNum}.${counter++}`,
          caption: tbl.caption?.trim() || 'Tanpa judul',
          page: pageStr,
        });
      });
    }
  });

  return items;
}

/** Bangun daftar gambar dari Bab II (dan Bab III jika mode laporan). */
export function buildDaftarGambar(data: DokumentasiMakalah): DaftarMediaItem[] {
  const isLaporan = data.jenisDokumen === 'laporan';
  const bab1EndPage = 2; // BAB I = 1 halaman (halaman 1)
  if (isLaporan) {
    const ltBab = getBabLandasanTeori(data);
    const ltPages = Math.max(1, ltBab.subbab?.length ?? 0);
    return [
      ...collectMediaFromBab(ltBab, 2, bab1EndPage, 'gambar'),
      ...collectMediaFromBab(data.bab2, 3, bab1EndPage + ltPages, 'gambar'),
    ];
  }
  return collectMediaFromBab(data.bab2, data.bab2?.nomorBab || 2, bab1EndPage, 'gambar');
}

/** Bangun daftar tabel dari Bab II (dan Bab III jika mode laporan). */
export function buildDaftarTabel(data: DokumentasiMakalah): DaftarMediaItem[] {
  const isLaporan = data.jenisDokumen === 'laporan';
  const bab1EndPage = 2;
  if (isLaporan) {
    const ltBab = getBabLandasanTeori(data);
    const ltPages = Math.max(1, ltBab.subbab?.length ?? 0);
    return [
      ...collectMediaFromBab(ltBab, 2, bab1EndPage, 'tabel'),
      ...collectMediaFromBab(data.bab2, 3, bab1EndPage + ltPages, 'tabel'),
    ];
  }
  return collectMediaFromBab(data.bab2, data.bab2?.nomorBab || 2, bab1EndPage, 'tabel');
}

/** Bangun daftar isi dari data makalah / laporan. */
export function buildToc(data: DokumentasiMakalah): TocItem[] {
  const toc: TocItem[] = [];
  const isLaporan = data.jenisDokumen === 'laporan';
  const hasKataPengantar = data.kataPengantar?.aktif !== false;
  const hasDaftarGambar = buildDaftarGambar(data).length > 0;
  const hasDaftarTabel = buildDaftarTabel(data).length > 0;
  let arabicPage = 1; // Halaman 1 dimulai dari BAB I
  let romanPage = 1;  // Halaman i dimulai dari Kata Pengantar (atau Daftar Isi jika Kata Pengantar nonaktif)

  if (hasKataPengantar) {
    toc.push({ label: 'KATA PENGANTAR', page: toRoman(romanPage++), level: 0, isHeading: true });
  }
  toc.push({ label: 'DAFTAR ISI', page: toRoman(romanPage++), level: 0, isHeading: true });
  if (hasDaftarGambar) {
    toc.push({ label: 'DAFTAR GAMBAR', page: toRoman(romanPage++), level: 0, isHeading: true });
  }
  if (hasDaftarTabel) {
    toc.push({ label: 'DAFTAR TABEL', page: toRoman(romanPage++), level: 0, isHeading: true });
  }

  // BAB I (satu halaman untuk seluruhnya)
  toc.push({ label: 'BAB I  PENDAHULUAN', page: String(arabicPage), level: 1, isHeading: true });
  toc.push({ label: '1.1  Latar Belakang', page: String(arabicPage), level: 2 });
  toc.push({ label: '1.2  Rumusan Masalah', page: String(arabicPage), level: 2 });
  toc.push({ label: '1.3  Tujuan Penulisan', page: String(arabicPage), level: 2 });
  arabicPage++;

  if (isLaporan) {
    // BAB II Landasan Teori, lalu BAB III Pembahasan
    arabicPage = appendDynamicBabToc(toc, getBabLandasanTeori(data), 2, 'Landasan Teori', arabicPage);
    arabicPage = appendDynamicBabToc(toc, data.bab2, 3, 'Pembahasan', arabicPage);
  } else {
    // Mode Makalah: BAB II Pembahasan
    arabicPage = appendDynamicBabToc(toc, data.bab2, data.bab2.nomorBab, 'Pembahasan', arabicPage);
  }

  // BAB PENUTUP (III untuk Makalah, IV untuk Laporan)
  const penutupNum = isLaporan ? 4 : 3;
  toc.push({ label: `BAB ${toRoman(penutupNum).toUpperCase()}  PENUTUP`, page: String(arabicPage), level: 1, isHeading: true });
  toc.push({ label: `${penutupNum}.1  Kesimpulan`, page: String(arabicPage), level: 2 });
  toc.push({ label: `${penutupNum}.2  Saran`, page: String(arabicPage), level: 2 });
  arabicPage++;

  toc.push({ label: 'DAFTAR PUSTAKA', page: String(arabicPage++), level: 0, isHeading: true });

  if (data.lampiran && data.lampiran.length > 0) {
    toc.push({ label: 'LAMPIRAN', page: String(arabicPage), level: 0, isHeading: true });
  }

  return toc;
}
