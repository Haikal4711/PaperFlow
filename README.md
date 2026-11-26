# 📄 PaperFlow

**Aplikasi Web Otomatisasi Format Makalah Akademik Indonesia**

PaperFlow adalah aplikasi web gratis berbasis React yang membantu mahasiswa menyusun, merapikan format, dan mengekspor makalah kuliah secara otomatis sesuai standar akademik Indonesia — langsung dari browser, tanpa instalasi.

---

## ✨ Fitur Utama

| Fitur | Keterangan |
|-------|-----------|
| **Tata Letak Kampus Otomatis** | Kertas A4 `210 × 297 mm`, margin `4-4-3-3 cm`, font Times New Roman / Arial `12pt`, spasi `1` / `1.5` / `2` |
| **Cover Akademik Lengkap** | Judul, mata kuliah, dosen, daftar penulis + NIM, logo universitas (pengatur ukuran `2.0 – 6.5 cm`) |
| **Kata Pengantar Opsional** | Aktifkan atau nonaktifkan sekali klik; tanda tangan otomatis |
| **Daftar Isi / Gambar / Tabel Otomatis** | Nomor Romawi kecil (`i, ii, iii`) untuk halaman depan, Arab (`1, 2, 3`) untuk isi; dot-leader rapi |
| **Sisip Gambar & Tabel di Bab II** | Upload gambar dengan pengatur lebar `25–100%`; editor tabel kolom-baris interaktif |
| **Daftar Pustaka APA 7** | Input terstruktur per jenis sumber (buku, jurnal, website, dll.), terurut A–Z otomatis |
| **Impor Dokumen Lama** | Baca `.docx` dan `.pdf` langsung ke editor dengan penggabungan baris cerdas |
| **Ekspor Word (.docx)** | File `.docx` asli yang dapat diedit di Microsoft Word / Google Docs |
| **Cetak / Simpan PDF** | Via dialog cetak browser, siap kirim ke dosen |
| **Cadangan Proyek (.json)** | Simpan & buka kembali proyek kapan saja; auto-save ke `localStorage` |
| **Responsif** | Tampil optimal di Desktop, Tablet, dan Smartphone |

---

## 🛠 Teknologi

- **React 18** + **TypeScript** — UI reaktif & type-safe
- **Vite** — build tool super cepat
- **[docx](https://github.com/dolanmiu/docx)** — generate file Word `.docx` di sisi klien
- **[jszip](https://stuk.github.io/jszip/)** — parsing `.docx` untuk fitur impor
- **[pdfjs-dist](https://mozilla.github.io/pdf.js/)** — ekstraksi teks dari PDF
- **CSS murni** — tanpa UI framework eksternal

---

## 🚀 Cara Menjalankan Secara Lokal

```bash
# 1. Clone repositori
git clone https://github.com/username/paperflow.git
cd paperflow

# 2. Install dependensi
npm install

# 3. Jalankan server pengembangan
npm run dev
```

Buka `http://localhost:5173` di browser. Siap digunakan!

```bash
# Build untuk produksi
npm run build

# Preview hasil build
npm run preview
```

---

## ☁️ Deploy Gratis ke Vercel

1. Push repositori ini ke GitHub.
2. Buka [vercel.com](https://vercel.com) → **Add New Project** → pilih repositori `paperflow`.
3. Vercel otomatis mendeteksi Vite. Biarkan pengaturan default.
4. Klik **Deploy** — aplikasi langsung hidup di URL `*.vercel.app`.

Setiap `git push` ke branch `main` akan otomatis men-deploy ulang.

---

## 📁 Struktur Proyek

```
src/
├── components/
│   ├── EditorPanel.tsx   # Panel editor 8-tab interaktif
│   └── PaperPreview.tsx  # Pratinjau A4 real-time (2-pass pagination)
├── utils/
│   ├── exportDocx.ts     # Generator file Word (.docx)
│   ├── importDocument.ts # Parser .docx & .pdf
│   ├── toc.ts            # Builder Daftar Isi / Gambar / Tabel
│   ├── formatter.ts      # Format APA 7, judul bab, dll.
│   └── imageHelper.ts    # Resize & kompresi gambar via Canvas
├── types/
│   └── paper.ts          # TypeScript types untuk seluruh dokumen
├── data/
│   └── sampleMakalah.ts  # Contoh makalah bawaan
└── App.tsx               # Root aplikasi
```

---

## 📋 Lisensi

MIT © 2024 — Bebas digunakan, dimodifikasi, dan didistribusikan.
