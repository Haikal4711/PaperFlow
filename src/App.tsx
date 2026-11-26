import { useState, useEffect, useCallback, useDeferredValue, useRef } from 'react';
import { PaperPreview } from './components/PaperPreview';
import { EditorPanel } from './components/EditorPanel';
import { DEFAULT_PENGATURAN } from './types/paper';
import type { DokumentasiMakalah, FontFamily, GambarBab2, JenisSumber, Lampiran, Referensi, SpasiBaris, TabelBab2 } from './types/paper';
import { SAMPLE_MAKALAH, getInitialSampleFieldKeys } from './data/sampleMakalah';
import './App.css';

// Tipe untuk kontrol header
type ZoomLevel = number; // 0.5 - 1.2 (50% - 120%)

// Template dokumen kosong
const CURRENT_YEAR = new Date().getFullYear();

const emptyMakalah: DokumentasiMakalah = {
  jenisDokumen: 'makalah',
  pengaturan: DEFAULT_PENGATURAN,
  cover: {
    judulMakalah: '',
    keteranganTugas: 'Disusun untuk Memenuhi Tugas Mata Kuliah',
    namaMataKuliah: '',
    dosenPengampu: '',
    logoUrl: '',
    logoWidthCm: 3.8,
    logoAspectRatio: 1,
    daftarPenulis: [{ id: 'penulis-1', nama: '', nim: '' }],
    programStudi: '',
    fakultas: '',
    universitas: '',
    kota: '',
    tahun: CURRENT_YEAR,
  },
  kataPengantar: {
    aktif: true,
    isiParagraf: [''],
    tempatTanggal: '',
    namaPenyusunTtd: '',
  },
  bab1: {
    latarBelakang: [''],
    rumusanMasalah: [''],
    tujuanPenulisan: [''],
  },
  bab2: {
    id: 'bab2-root',
    nomorBab: 2,
    judulBab: 'Pembahasan',
    subbab: [{ id: 'subbab-1', judulSubbab: '', isiParagraf: [''], subSubbab: [], gambar: [], tabel: [] }],
  },
  bab3: {
    kesimpulan: [''],
    saran: [''],
  },
  daftarPustaka: [],
  lampiran: [],
};

// Kunci localStorage (dukung kunci baru & kunci lama)
const STORAGE_KEY = 'paperflow_doc_makalah_v1';
const LEGACY_MAKALAH_KEY = 'paperflow_makalah_v1';
const SAMPLE_FIELDS_KEY = 'paperflow_sample_fields_v1';

function loadSampleFieldKeys(): Set<string> {
  try {
    const raw = localStorage.getItem(SAMPLE_FIELDS_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((k): k is string => typeof k === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function toStringArray(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value) || value.length === 0) return fallback;
  return value.map(item => (typeof item === 'string' ? item : ''));
}

const VALID_JENIS_SUMBER: ReadonlySet<string> = new Set<JenisSumber>([
  'buku',
  'jurnal',
  'website',
  'artikel-jurnal',
  'e-book',
  'lainnya',
]);

const VALID_TIPE_FILE = new Set(['gambar', 'tabel', 'dokumen', 'lainnya']);

function normalizeString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function mergeWithEmptyMakalah(parsed: unknown): DokumentasiMakalah {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return emptyMakalah;
  const doc = parsed as Partial<DokumentasiMakalah>;

  const rawPeng = (doc.pengaturan && typeof doc.pengaturan === 'object' ? doc.pengaturan : {}) as Partial<DokumentasiMakalah['pengaturan']>;
  const fontFamily: FontFamily = rawPeng.fontFamily === 'Arial' ? 'Arial' : 'Times New Roman';
  const lineHeight: SpasiBaris = rawPeng.lineHeight === 1 || rawPeng.lineHeight === 2 ? rawPeng.lineHeight : 1.5;

  const rawCover = (doc.cover && typeof doc.cover === 'object' ? doc.cover : {}) as Partial<DokumentasiMakalah['cover']>;
  const rawPenulis = Array.isArray(rawCover.daftarPenulis) && rawCover.daftarPenulis.length > 0
    ? rawCover.daftarPenulis.map((p, idx) => ({
        id: normalizeString(p?.id) || `penulis-${idx + 1}`,
        nama: normalizeString(p?.nama),
        nim: normalizeString(p?.nim),
      }))
    : emptyMakalah.cover.daftarPenulis;

  const rawKp = (doc.kataPengantar && typeof doc.kataPengantar === 'object' ? doc.kataPengantar : {}) as Partial<DokumentasiMakalah['kataPengantar']>;
  const rawBab1 = (doc.bab1 && typeof doc.bab1 === 'object' ? doc.bab1 : {}) as Partial<DokumentasiMakalah['bab1']>;
  const rawBab2 = (doc.bab2 && typeof doc.bab2 === 'object' ? doc.bab2 : {}) as Partial<DokumentasiMakalah['bab2']>;
  const rawBab3 = (doc.bab3 && typeof doc.bab3 === 'object' ? doc.bab3 : {}) as Partial<DokumentasiMakalah['bab3']>;

  const mergedSubbab = Array.isArray(rawBab2.subbab)
    ? rawBab2.subbab.map((sb, idx) => {
        const gambar: GambarBab2[] = Array.isArray(sb?.gambar)
          ? sb.gambar
              .filter((g): g is GambarBab2 => Boolean(g && typeof g === 'object'))
              .map((g, gIdx) => ({
                id: normalizeString(g.id) || `gambar-${idx + 1}-${gIdx + 1}`,
                dataUrl: normalizeString(g.dataUrl),
                caption: normalizeString(g.caption),
                widthPercent:
                  typeof g.widthPercent === 'number' && Number.isFinite(g.widthPercent)
                    ? Math.min(100, Math.max(25, g.widthPercent))
                    : 65,
                aspectRatio:
                  typeof g.aspectRatio === 'number' && Number.isFinite(g.aspectRatio) && g.aspectRatio > 0
                    ? g.aspectRatio
                    : 1,
              }))
              .filter(g => g.dataUrl !== '')
          : [];

        const tabel: TabelBab2[] = Array.isArray(sb?.tabel)
          ? sb.tabel
              .filter((t): t is TabelBab2 => Boolean(t && typeof t === 'object'))
              .map((t, tIdx) => {
                const headers = Array.isArray(t.headers) && t.headers.length > 0
                  ? t.headers.map(h => (typeof h === 'string' ? h : ''))
                  : ['Kolom 1', 'Kolom 2'];
                const rows = Array.isArray(t.rows) && t.rows.length > 0
                  ? t.rows.map(row =>
                      headers.map((_, colIdx) =>
                        Array.isArray(row) && typeof row[colIdx] === 'string' ? row[colIdx] : ''
                      )
                    )
                  : [headers.map(() => '')];
                return {
                  id: normalizeString(t.id) || `tabel-${idx + 1}-${tIdx + 1}`,
                  caption: normalizeString(t.caption),
                  headers,
                  rows,
                };
              })
          : [];

        return {
          id: normalizeString(sb?.id) || `subbab-${idx + 1}`,
          judulSubbab: normalizeString(sb?.judulSubbab),
          isiParagraf: toStringArray(sb?.isiParagraf, ['']),
          subSubbab: Array.isArray(sb?.subSubbab)
            ? sb.subSubbab.map((ssb, ssIdx) => ({
                id: normalizeString(ssb?.id) || `subsubbab-${idx + 1}-${ssIdx + 1}`,
                judulSubSubbab: normalizeString(ssb?.judulSubSubbab),
                isiParagraf: toStringArray(ssb?.isiParagraf, ['']),
              }))
            : [],
          gambar,
          tabel,
        };
      })
    : emptyMakalah.bab2.subbab;

  const mergedDaftarPustaka: Referensi[] = Array.isArray(doc.daftarPustaka)
    ? doc.daftarPustaka.map((r, idx) => {
        const raw = (r && typeof r === 'object' ? r : {}) as Partial<Referensi>;
        const jenisSumber: JenisSumber =
          typeof raw.jenisSumber === 'string' && VALID_JENIS_SUMBER.has(raw.jenisSumber)
            ? (raw.jenisSumber as JenisSumber)
            : 'buku';
        return {
          id: normalizeString(raw.id) || `ref-${idx + 1}`,
          jenisSumber,
          penulis: normalizeString(raw.penulis),
          tahun: typeof raw.tahun === 'number' && Number.isFinite(raw.tahun) ? raw.tahun : CURRENT_YEAR,
          judul: normalizeString(raw.judul),
          penerbit: normalizeString(raw.penerbit),
          kotaTerbit: normalizeString(raw.kotaTerbit),
          edisi: normalizeString(raw.edisi),
          namaJurnal: normalizeString(raw.namaJurnal),
          volume: normalizeString(raw.volume),
          nomor: normalizeString(raw.nomor),
          halaman: normalizeString(raw.halaman),
          doi: normalizeString(raw.doi),
          url: normalizeString(raw.url),
          diaksesTanggal: normalizeString(raw.diaksesTanggal),
          catatan: normalizeString(raw.catatan),
        };
      })
    : [];

  const mergedLampiran: Lampiran[] = Array.isArray(doc.lampiran)
    ? doc.lampiran.map((l, idx) => {
        const raw = (l && typeof l === 'object' ? l : {}) as Partial<Lampiran>;
        const tipeFile =
          typeof raw.tipeFile === 'string' && VALID_TIPE_FILE.has(raw.tipeFile)
            ? (raw.tipeFile as Lampiran['tipeFile'])
            : 'dokumen';
        return {
          id: normalizeString(raw.id) || `lamp-${idx + 1}`,
          judulLampiran: normalizeString(raw.judulLampiran),
          keterangan: normalizeString(raw.keterangan),
          gambarUrl: normalizeString(raw.gambarUrl),
          tipeFile,
        };
      })
    : [];

  return {
    ...emptyMakalah,
    jenisDokumen: 'makalah',
    pengaturan: {
      ...emptyMakalah.pengaturan,
      fontFamily,
      fontSize: 12,
      lineHeight,
      margin: 'standar-4-4-3-3',
    },
    cover: {
      ...emptyMakalah.cover,
      judulMakalah: normalizeString(rawCover.judulMakalah),
      keteranganTugas: normalizeString(rawCover.keteranganTugas, emptyMakalah.cover.keteranganTugas),
      namaMataKuliah: normalizeString(rawCover.namaMataKuliah),
      dosenPengampu: normalizeString(rawCover.dosenPengampu),
      logoUrl: normalizeString(rawCover.logoUrl),
      logoWidthCm:
        typeof rawCover.logoWidthCm === 'number' && Number.isFinite(rawCover.logoWidthCm)
          ? Math.min(6.5, Math.max(2.0, rawCover.logoWidthCm))
          : 3.8,
      logoAspectRatio:
        typeof rawCover.logoAspectRatio === 'number' && Number.isFinite(rawCover.logoAspectRatio) && rawCover.logoAspectRatio > 0
          ? rawCover.logoAspectRatio
          : 1,
      daftarPenulis: rawPenulis,
      programStudi: normalizeString(rawCover.programStudi),
      fakultas: normalizeString(rawCover.fakultas),
      universitas: normalizeString(rawCover.universitas),
      kota: normalizeString(rawCover.kota),
      tahun: typeof rawCover.tahun === 'number' && Number.isFinite(rawCover.tahun)
        ? rawCover.tahun
        : rawCover.tahun === ''
          ? ''
          : CURRENT_YEAR,
    },
    kataPengantar: {
      aktif: rawKp.aktif !== false,
      isiParagraf: toStringArray(rawKp.isiParagraf, emptyMakalah.kataPengantar.isiParagraf),
      tempatTanggal: normalizeString(rawKp.tempatTanggal),
      namaPenyusunTtd: normalizeString(rawKp.namaPenyusunTtd),
    },
    bab1: {
      latarBelakang: toStringArray(rawBab1.latarBelakang, emptyMakalah.bab1.latarBelakang),
      rumusanMasalah: toStringArray(rawBab1.rumusanMasalah, emptyMakalah.bab1.rumusanMasalah),
      tujuanPenulisan: toStringArray(rawBab1.tujuanPenulisan, emptyMakalah.bab1.tujuanPenulisan),
    },
    bab2: {
      id: normalizeString(rawBab2.id) || emptyMakalah.bab2.id,
      nomorBab: 2,
      judulBab: normalizeString(rawBab2.judulBab, emptyMakalah.bab2.judulBab),
      subbab: mergedSubbab,
    },
    bab3: {
      kesimpulan: toStringArray(rawBab3.kesimpulan, emptyMakalah.bab3.kesimpulan),
      saran: toStringArray(rawBab3.saran, emptyMakalah.bab3.saran),
    },
    daftarPustaka: mergedDaftarPustaka,
    lampiran: mergedLampiran,
  };
}

function hasDocumentContent(doc: DokumentasiMakalah): boolean {
  if (
    doc.cover.judulMakalah.trim() ||
    doc.cover.namaMataKuliah.trim() ||
    doc.cover.dosenPengampu.trim() ||
    doc.cover.logoUrl ||
    doc.cover.programStudi.trim() ||
    doc.cover.fakultas.trim() ||
    doc.cover.universitas.trim() ||
    doc.cover.kota.trim() ||
    doc.cover.daftarPenulis.some(p => p.nama.trim() || p.nim.trim())
  ) {
    return true;
  }
  if (
    doc.kataPengantar.aktif !== false &&
    (doc.kataPengantar.isiParagraf.some(p => p.trim()) ||
      doc.kataPengantar.tempatTanggal.trim() ||
      doc.kataPengantar.namaPenyusunTtd.trim())
  ) {
    return true;
  }
  if (
    doc.bab1.latarBelakang.some(p => p.trim()) ||
    doc.bab1.rumusanMasalah.some(p => p.trim()) ||
    doc.bab1.tujuanPenulisan.some(p => p.trim())
  ) {
    return true;
  }
  if (
    doc.bab2.subbab.some(
      sb =>
        sb.judulSubbab.trim() ||
        sb.isiParagraf.some(p => p.trim()) ||
        (sb.subSubbab || []).some(ssb => ssb.judulSubSubbab.trim() || ssb.isiParagraf.some(p => p.trim())) ||
        (sb.gambar?.length ?? 0) > 0 ||
        (sb.tabel?.length ?? 0) > 0
    )
  ) {
    return true;
  }
  if (doc.bab3.kesimpulan.some(p => p.trim()) || doc.bab3.saran.some(p => p.trim())) {
    return true;
  }
  return (doc.daftarPustaka?.length ?? 0) > 0 || (doc.lampiran?.length ?? 0) > 0;
}

function loadMakalahFromStorage(): DokumentasiMakalah {
  try {
    const stored = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_MAKALAH_KEY);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      return mergeWithEmptyMakalah(parsed);
    }
  } catch {
    // Ignore parse errors
  }
  return emptyMakalah;
}

// Helper: Hitung total kata dari semua bagian teks
function countWords(data: DokumentasiMakalah): number {
  const texts: string[] = [];

  // Cover
  texts.push(
    data.cover?.judulMakalah || '',
    data.cover?.keteranganTugas || '',
    data.cover?.namaMataKuliah || '',
    data.cover?.dosenPengampu || '',
  );
  (data.cover?.daftarPenulis || []).forEach(p => texts.push(p?.nama || '', p?.nim || ''));
  texts.push(
    data.cover?.programStudi || '',
    data.cover?.fakultas || '',
    data.cover?.universitas || '',
    data.cover?.kota || '',
  );

  // Kata Pengantar
  if (data.kataPengantar?.aktif !== false) {
    texts.push(
      ...(data.kataPengantar?.isiParagraf || []),
      data.kataPengantar?.tempatTanggal || '',
      data.kataPengantar?.namaPenyusunTtd || '',
    );
  }

  // Bab I
  texts.push(
    ...(data.bab1?.latarBelakang || []),
    ...(data.bab1?.rumusanMasalah || []),
    ...(data.bab1?.tujuanPenulisan || []),
  );

  // Bab II (Pembahasan)
  texts.push(data.bab2?.judulBab || '');
  (data.bab2?.subbab || []).forEach(sb => {
    texts.push(sb?.judulSubbab || '', ...(sb?.isiParagraf || []));
    sb?.subSubbab?.forEach(ssb => {
      texts.push(ssb?.judulSubSubbab || '', ...(ssb?.isiParagraf || []));
    });
    sb?.gambar?.forEach(g => texts.push(g.caption || ''));
    sb?.tabel?.forEach(t => {
      texts.push(t.caption || '', ...(t.headers || []));
      t.rows?.forEach(r => texts.push(...r));
    });
  });

  // Bab III
  texts.push(...(data.bab3?.kesimpulan || []), ...(data.bab3?.saran || []));

  // Daftar Pustaka
  (data.daftarPustaka || []).forEach(r => {
    texts.push(r.penulis || '', r.judul || '', r.penerbit || '', r.namaJurnal || '', r.halaman || '', r.doi || '', r.url || '');
  });

  // Lampiran
  (data.lampiran || []).forEach(l => {
    texts.push(l.judulLampiran || '', l.keterangan || '');
  });

  return texts
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(w => w.length > 0).length;
}

function App() {
  // --- State & Refs ---
  const [data, setData] = useState<DokumentasiMakalah>(loadMakalahFromStorage);
  const [sampleFieldKeys, setSampleFieldKeys] = useState<Set<string>>(loadSampleFieldKeys);

  const [zoom, setZoom] = useState<ZoomLevel>(0.85);

  const previewRef = useRef<HTMLDivElement>(null);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const jsonFileInputRef = useRef<HTMLInputElement>(null);
  const importFileInputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);

  // --- Deferred value untuk PaperPreview (mencegah lag ketik) ---
  const deferredData = useDeferredValue(data);

  // --- Word count: derived during render (hindari setState di effect) ---
  const wordCount = countWords(data);

  // --- Auto-save ke localStorage (debounce 400ms) ---
  useEffect(() => {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...data, jenisDokumen: 'makalah' }));
      } catch (e) {
        console.error('Auto-save gagal:', e);
      }
    }, 400);
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [data]);

  // --- Simpan status sampleFieldKeys ke localStorage ---
  useEffect(() => {
    try {
      localStorage.setItem(SAMPLE_FIELDS_KEY, JSON.stringify([...sampleFieldKeys]));
    } catch (e) {
      console.error('Simpan status contoh gagal:', e);
    }
  }, [sampleFieldKeys]);

  const markFieldEdited = useCallback((fieldKey: string) => {
    setSampleFieldKeys(prev => {
      if (!prev.has(fieldKey)) return prev;
      const next = new Set(prev);
      next.delete(fieldKey);
      return next;
    });
  }, []);

  // --- Handler perubahan zoom (slider: 50-120%) ---
  const handleZoomChange = (newZoom: number) => {
    setZoom(Math.max(0.5, Math.min(1.2, newZoom)));
  };

  // --- Handler dokumen kosong ---
  const handleNewDocument = () => {
    if (window.confirm('Buat dokumen baru? Semua isi saat ini akan hilang.')) {
      setData(emptyMakalah);
      setSampleFieldKeys(new Set());
    }
  };

  // --- Handler muat contoh makalah ---
  const handleLoadSample = () => {
    if (!hasDocumentContent(data) || window.confirm('Muat contoh makalah? Isi dokumen saat ini akan diganti dengan contoh.')) {
      const sampleDoc = mergeWithEmptyMakalah(SAMPLE_MAKALAH);
      setData(sampleDoc);
      setSampleFieldKeys(new Set(getInitialSampleFieldKeys(sampleDoc)));
    }
  };

  // --- Handler unduh Word (.docx) ---
  const handleExportDocx = async () => {
    try {
      const title = data.cover.judulMakalah.trim() || 'makalah';
      const safeTitle = title.replace(/[^a-zA-Z0-9\s_-]/g, '').replace(/\s+/g, '_').slice(0, 50).replace(/_+$/, '') || 'makalah';
      const { exportToDocx } = await import('./utils/exportDocx');
      await exportToDocx({ ...data, jenisDokumen: 'makalah' }, `${safeTitle}.docx`);
    } catch (e) {
      console.error('Ekspor Word gagal:', e);
      alert('Gagal mengekspor file Word. Lihat console untuk detail.');
    }
  };

  // --- Handler simpan proyek (.json) ---
  const handleSaveJson = () => {
    const title = data.cover.judulMakalah.trim() || 'makalah';
    const safeTitle = title.replace(/[^a-zA-Z0-9\s_-]/g, '').replace(/\s+/g, '_').slice(0, 50).replace(/_+$/, '') || 'makalah';
    const payload = JSON.stringify({ ...data, jenisDokumen: 'makalah' }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeTitle}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // --- Handler buka proyek (.json) ---
  const handleOpenJsonClick = () => {
    jsonFileInputRef.current?.click();
  };

  // --- Handler impor dokumen (.docx / .pdf) ---
  const handleImportClick = () => {
    importFileInputRef.current?.click();
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsImporting(true);
    try {
      const { importMakalahFromFile } = await import('./utils/importDocument');
      const imported = await importMakalahFromFile(file);
      if (
        hasDocumentContent(data) &&
        !window.confirm('Ganti isi dokumen saat ini dengan hasil impor?')
      ) {
        return;
      }
      setData(mergeWithEmptyMakalah(imported.data));
      setSampleFieldKeys(new Set());
      alert(imported.summary);
    } catch (err) {
      console.error('Impor dokumen gagal:', err);
      const message = err instanceof Error ? err.message : 'Gagal mengimpor dokumen.';
      alert(message);
    } finally {
      setIsImporting(false);
    }
  };

  const handleOpenJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        alert('File JSON tidak valid untuk proyek PaperFlow.');
        return;
      }
      setData(mergeWithEmptyMakalah(parsed));
      setSampleFieldKeys(new Set());
    } catch {
      alert('Gagal membaca file JSON. Pastikan format file benar.');
    }
  };

  // --- Handler cetak / PDF ---
  const handlePrint = () => {
    window.print();
  };

  // --- Handler ganti tab dari EditorPanel: scroll ke halaman terkait ---
  const handleTabChange = useCallback((tabId: string) => {
    if (!previewRef.current) return;
    const idMap: Record<string, string> = {
      cover: 'page-cover',
      'kata-pengantar': 'page-kata-pengantar',
      bab1: 'page-bab1',
      bab2: 'page-bab2',
      bab3: 'page-bab3',
      'daftar-pustaka': 'page-daftar-pustaka',
      lampiran: 'page-lampiran',
    };
    const targetId = idMap[tabId];
    if (!targetId) return;
    const targetEl = previewRef.current.querySelector(`#${targetId}`);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  return (
    <div className="app">
      <header className="header">
        <div className="header-left">
          <h1 className="app-title">PaperFlow</h1>
          <div className="control-group">
            <label className="control-label" htmlFor="doc-type-select">Jenis Dokumen</label>
            <select
              id="doc-type-select"
              className="control-select"
              value="makalah"
              disabled
            >
              <option value="makalah">Makalah</option>
              <option value="laporan" disabled>Laporan (Segera)</option>
              <option value="proposal" disabled>Proposal (Segera)</option>
              <option value="jurnal" disabled>Jurnal (Segera)</option>
              <option value="skripsi" disabled>Skripsi (Segera)</option>
            </select>
          </div>
        </div>

        <div className="header-controls">
          {/* Kontrol Zoom - Slider */}
          <div className="control-group zoom-group">
            <label className="control-label" htmlFor="zoom-slider">Zoom</label>
            <input
              id="zoom-slider"
              type="range"
              className="zoom-slider"
              min={50}
              max={120}
              step={5}
              value={Math.round(zoom * 100)}
              onChange={(e) => handleZoomChange(parseInt(e.target.value) / 100)}
              aria-label="Zoom level"
            />
            <span className="zoom-value" aria-live="polite">{Math.round(zoom * 100)}%</span>
          </div>

          {/* Word Count */}
          <div className="control-group status-group">
            <span className="word-count" title="Jumlah kata keseluruhan dokumen">
              {wordCount.toLocaleString('id-ID')} kata
            </span>
          </div>

          {/* Tombol Utilitas */}
          <div className="control-group util-buttons">
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleNewDocument}>Dokumen Baru</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleLoadSample}>Isi Contoh</button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleImportClick}
              disabled={isImporting}
            >
              {isImporting ? 'Mengimpor...' : 'Impor (.docx / .pdf)'}
            </button>
            <button type="button" className="btn btn-download btn-sm" onClick={handleExportDocx}>Unduh Word (.docx)</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handlePrint}>Cetak / PDF</button>
            <input
              ref={importFileInputRef}
              type="file"
              accept=".docx,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf"
              onChange={handleImportFile}
              style={{ display: 'none' }}
              aria-hidden="true"
            />
            <input
              ref={jsonFileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleOpenJsonFile}
              style={{ display: 'none' }}
              aria-hidden="true"
            />
          </div>
        </div>
      </header>

      <main className="workspace">
        {/* Panel Kiri: Editor 5 Tab */}
        <aside className="editor-panel-wrapper">
          <EditorPanel
            data={data}
            onChange={setData}
            onTabChange={handleTabChange}
            sampleFieldKeys={sampleFieldKeys}
            onMarkFieldEdited={markFieldEdited}
            onOpenJson={handleOpenJsonClick}
            onSaveJson={handleSaveJson}
          />
        </aside>

        {/* Panel Kanan: Pratinjau Kertas A4 */}
        <section className="preview-panel-wrapper" ref={previewRef}>
          <PaperPreview data={deferredData} zoom={zoom} />
        </section>
      </main>
    </div>
  );
}

export default App;