/**
 * PaperFlow - Tipe Data Lengkap untuk Dokumen Makalah Akademik
 * Mengikuti standar penulisan makalah kuliah Indonesia (A4, margin 4-4-3-3 cm)
 */

// ============================================
// Pengaturan Dokumen Global
// ============================================
export type FontFamily = 'Times New Roman' | 'Arial';
export type SpasiBaris = 1 | 1.5 | 2;
export type MarginPreset = 'standar-4-4-3-3' | 'kustom';
export type JenisDokumen = 'makalah' | 'laporan' | 'proposal' | 'jurnal' | 'skripsi';

export interface PengaturanDokumen {
  fontFamily: FontFamily;
  fontSize: 12; // Standar 12pt
  lineHeight: SpasiBaris; // Standar 1.5
  margin: MarginPreset;
  marginCustom?: {
    atas: number; // cm
    bawah: number; // cm
    kiri: number; // cm
    kanan: number; // cm
  };
}

// ============================================
// Cover Makalah
// ============================================
export interface PenulisCover {
  id?: string;
  nama: string;
  nim: string;
}

export interface CoverMakalah {
  judulMakalah: string;
  keteranganTugas: string; // Contoh: "Disusun untuk Memenuhi Tugas Mata Kuliah..."
  namaMataKuliah: string;
  dosenPengampu: string;
  logoUrl?: string; // Base64 atau URL logo universitas (opsional)
  logoWidthCm?: number; // Default: 3.8
  logoAspectRatio?: number; // Default: 1
  daftarPenulis: PenulisCover[]; // Minimal 1, bisa kelompok
  programStudi: string;
  fakultas: string;
  universitas: string;
  kota: string;
  tahun: number | ''; // Boleh kosong sementara saat diedit di form
}

// ============================================
// Kata Pengantar
// ============================================
export interface KataPengantar {
  aktif?: boolean; // Default: true
  isiParagraf: string[]; // Setiap elemen = 1 paragraf
  tempatTanggal: string; // Contoh: "Malang, 15 Januari 2025"
  namaPenyusunTtd: string; // Nama yang akan ditandatangani
}

// ============================================
// Struktur Bab & Subbab (Dinamis)
// ============================================
export interface GambarBab2 {
  id: string;
  dataUrl: string;
  caption: string;
  widthPercent: number; // Default: 65 (rentang 25 - 100)
  aspectRatio: number;
}

export interface TabelBab2 {
  id: string;
  caption: string;
  headers: string[];
  rows: string[][];
}

export interface SubSubbab {
  id: string;
  judulSubSubbab: string;
  isiParagraf: string[];
}

export interface Subbab {
  id: string;
  judulSubbab: string;
  isiParagraf: string[];
  subSubbab?: SubSubbab[]; // Opsional, untuk kedalaman level 3
  gambar?: GambarBab2[];
  tabel?: TabelBab2[];
}

export interface Bab {
  id: string;
  nomorBab: number; // 1, 2, 3
  judulBab: string;
  subbab: Subbab[];
}

// ============================================
// Bab I: Pendahuluan (Struktur Khusus)
// ============================================
export interface Bab1Pendahuluan {
  latarBelakang: string[];
  rumusanMasalah: string[]; // Setiap string = 1 poin (akan dinomor otomatis)
  tujuanPenulisan: string[]; // Setiap string = 1 poin (akan dinomor otomatis)
}

// ============================================
// Bab II: Pembahasan (Menggunakan struktur Bab dinamis)
// ============================================
export type Bab2Pembahasan = Bab;

// ============================================
// Bab III: Penutup
// ============================================
export interface Bab3Penutup {
  kesimpulan: string[];
  saran: string[];
}

// ============================================
// Daftar Pustaka (APA 7th Edition)
// ============================================
export type JenisSumber = 'buku' | 'jurnal' | 'website' | 'artikel-jurnal' | 'e-book' | 'lainnya';

export interface Referensi {
  id: string;
  jenisSumber: JenisSumber;
  penulis: string; // Format: "Sutrisno, A." atau "Sutrisno, A., & Wahyuni, S."
  tahun: number;
  judul: string; // Judul buku/artikel (sentence case)
  // Untuk buku
  penerbit?: string;
  kotaTerbit?: string;
  edisi?: string;
  // Untuk jurnal/artikel
  namaJurnal?: string;
  volume?: string;
  nomor?: string;
  halaman?: string;
  doi?: string;
  // Untuk website
  url?: string;
  diaksesTanggal?: string; // Format: "15 Januari 2025"
  // Umum
  catatan?: string;
}

// ============================================
// Lampiran
// ============================================
export interface Lampiran {
  id: string;
  judulLampiran: string;
  keterangan: string;
  gambarUrl?: string; // Base64 atau URL gambar (opsional)
  tipeFile?: 'gambar' | 'tabel' | 'dokumen' | 'lainnya';
}

// ============================================
// Objek Dokumen Utama (Root)
// ============================================
export interface DokumentasiMakalah {
  jenisDokumen?: JenisDokumen; // Default: 'makalah'
  pengaturan: PengaturanDokumen;
  cover: CoverMakalah;
  kataPengantar: KataPengantar;
  bab1: Bab1Pendahuluan;
  babLandasanTeori?: Bab; // Digunakan pada mode 'laporan' sebagai BAB II
  bab2: Bab2Pembahasan; // BAB II pada Makalah, BAB III pada Laporan
  bab3: Bab3Penutup; // BAB III pada Makalah, BAB IV pada Laporan
  daftarPustaka: Referensi[];
  lampiran?: Lampiran[];
}

// ============================================
// Tipe Bantuan untuk UI (Form Dinamis)
// ============================================
export interface FormState {
  activeTab: 'cover' | 'kata-pengantar' | 'bab1' | 'bab2' | 'bab3' | 'bab4' | 'daftar-pustaka' | 'lampiran' | 'pengaturan';
  editingSubbabId?: string;
  editingSubSubbabId?: string;
  editingReferensiId?: string;
  editingLampiranId?: string;
}

// Default pengaturan standar Indonesia
export const DEFAULT_PENGATURAN: PengaturanDokumen = {
  fontFamily: 'Times New Roman',
  fontSize: 12,
  lineHeight: 1.5,
  margin: 'standar-4-4-3-3',
};

// Daftar kata tugas/hubung yang tidak dikapitalisasi di Title Case (PUEBI)
export const KATA_TUGAS_HUBUNG = [
  'dan', 'di', 'ke', 'dari', 'yang', 'untuk', 'pada', 'dalam',
  'dengan', 'atau', 'serta', 'tentang', 'terhadap', 'oleh',
  'adalah', 'ialah', 'jika', 'maka', 'akan', 'sudah', 'sedang',
  'telah', 'bisa', 'dapat', 'harus', 'perlu', 'sebagai', 'seperti'
];