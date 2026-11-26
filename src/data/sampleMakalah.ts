import { DEFAULT_PENGATURAN } from '../types/paper';
import type { DokumentasiMakalah } from '../types/paper';

const CURRENT_YEAR = new Date().getFullYear();

export const SAMPLE_MAKALAH: DokumentasiMakalah = {
  jenisDokumen: 'makalah',
  pengaturan: DEFAULT_PENGATURAN,
  cover: {
    judulMakalah:
      'TRANSFORMASI DIGITAL DAN TANTANGAN ETIKA AKADEMIK\nDI PERGURUAN TINGGI INDONESIA',
    keteranganTugas: 'Disusun untuk Memenuhi Tugas Mata Kuliah',
    namaMataKuliah: 'Literasi Digital dan Etika Akademik',
    dosenPengampu: 'Dr. Hendra Wijaya, M.Kom.',
    logoUrl: '',
    daftarPenulis: [
      { id: 'sample-penulis-1', nama: 'Aulia Putri Maharani', nim: '235150200111014' },
      { id: 'sample-penulis-2', nama: 'Muhammad Rizky Pratama', nim: '235150200111028' },
    ],
    programStudi: 'Teknik Informatika',
    fakultas: 'Fakultas Ilmu Komputer',
    universitas: 'Universitas Brawijaya',
    kota: 'Malang',
    tahun: CURRENT_YEAR,
  },
  kataPengantar: {
    isiParagraf: [
      'Puji syukur ke hadirat Tuhan Yang Maha Esa atas rahmat dan karunia-Nya sehingga makalah yang berjudul "Transformasi Digital dan Tantangan Etika Akademik di Perguruan Tinggi Indonesia" ini dapat diselesaikan tepat waktu.',
      'Makalah ini disusun untuk memenuhi tugas mata kuliah Literasi Digital dan Etika Akademik sekaligus menjadi bahan kajian mengenai pemanfaatan teknologi informasi secara bertanggung jawab di lingkungan kampus. Penulis menyampaikan terima kasih kepada Bapak Dr. Hendra Wijaya, M.Kom. selaku dosen pengampu serta semua pihak yang telah membantu dalam penyusunan makalah ini.',
      'Penulis menyadari bahwa makalah ini masih memiliki keterbatasan dalam kedalaman pembahasan. Oleh karena itu, kritik dan saran yang membangun sangat diharapkan demi penyempurnaan karya tulis ini di masa mendatang.',
    ],
    tempatTanggal: `Malang, 15 November ${CURRENT_YEAR}`,
    namaPenyusunTtd: 'Tim Penyusun',
  },
  bab1: {
    latarBelakang: [
      'Perkembangan teknologi digital dalam satu dekade terakhir telah mengubah pola pembelajaran, penelitian, dan publikasi ilmiah di perguruan tinggi Indonesia. Sistem pembelajaran daring, repositori terbuka, hingga perangkat bantu berbasis kecerdasan buatan kini menjadi bagian yang tidak terpisahkan dari aktivitas akademik mahasiswa maupun dosen.',
      'Di balik kemudahan akses informasi dan efisiensi penyusunan karya ilmiah, transformasi digital juga memunculkan berbagai tantangan etika akademik. Praktik plagiarisme digital, fabrikasi sitasi, serta penggunaan kecerdasan buatan generatif tanpa transparansi berpotensi menurunkan integritas keilmuan apabila tidak diimbangi dengan literasi etika dan regulasi yang jelas.',
    ],
    rumusanMasalah: [
      'Bagaimana bentuk transformasi digital yang berlangsung dalam proses akademik di perguruan tinggi Indonesia?',
      'Apa saja tantangan etika akademik yang muncul akibat pemanfaatan teknologi digital dan kecerdasan buatan?',
      'Bagaimana strategi perguruan tinggi dan mahasiswa dalam menjaga integritas akademik di era digital?',
    ],
    tujuanPenulisan: [
      'Mendeskripsikan dinamika transformasi digital pada kegiatan pembelajaran dan penulisan ilmiah di perguruan tinggi.',
      'Mengidentifikasi ragam pelanggaran dan tantangan etika akademik pada ekosistem pendidikan tinggi berbasis digital.',
      'Merumuskan langkah strategis dalam membangun budaya akademik yang jujur, kritis, dan bertanggung jawab.',
    ],
  },
  bab2: {
    id: 'bab2-root',
    nomorBab: 2,
    judulBab: 'Pembahasan',
    subbab: [
      {
        id: 'sample-subbab-1',
        judulSubbab: 'Ekosistem Pembelajaran dan Riset Berbasis Digital',
        isiParagraf: [
          'Digitalisasi pendidikan tinggi di Indonesia berkembang pesat melalui integrasi Learning Management System (LMS), perpustakaan digital, serta basis data jurnal bereputasi. Mahasiswa dapat menelusuri referensi ilmiah lintas negara secara cepat sehingga memperkaya landasan teori dalam penyusunan makalah maupun tugas akhir.',
          'Selain memperluas akses pengetahuan, kolaborasi jarak jauh berbasis komputasi awan memungkinkan tim peneliti maupun kelompok mahasiswa menyusun dokumen akademik secara sinkron dan terdokumentasi.',
        ],
        subSubbab: [
          {
            id: 'sample-subsubbab-1',
            judulSubSubbab: 'Pemanfaatan Repositori Ilmiah Terbuka',
            isiParagraf: [
              'Repositori terbuka membantu sivitas akademika memverifikasi temuan terdahulu, menghindari duplikasi topik penelitian, serta memastikan rujukan yang digunakan berasal dari sumber primer yang sahih.',
            ],
          },
          {
            id: 'sample-subsubbab-2',
            judulSubSubbab: 'Peran Perangkat Bantu Penulisan Ilmiah',
            isiParagraf: [
              'Perangkat pengelola referensi dan pemeriksa tata bahasa membantu penulis menjaga konsistensi gaya sitasi seperti APA 7th Edition. Namun, keputusan substansi ilmiah tetap berada di tangan peneliti sebagai pemilik tanggung jawab intelektual.',
            ],
          },
        ],
      },
      {
        id: 'sample-subbab-2',
        judulSubbab: 'Tantangan Etika dan Penguatan Integritas Akademik',
        isiParagraf: [
          'Tantangan utama di era digital bukan hanya kemampuan mengoperasikan perangkat lunak, melainkan kesadaran untuk menghargai hak kekayaan intelektual. Tindakan menyalin teks tanpa atribusi yang tepat atau memanipulasi data penelitian tetap tergolong pelanggaran integritas akademik berat.',
          'Perguruan tinggi perlu memadukan pendekatan preventif berupa pendidikan literasi informasi sejak semester awal, pemanfaatan perangkat uji kesamaan naskah secara edukatif, serta pedoman penggunaan kecerdasan buatan yang transparan dalam penulisan karya ilmiah.',
        ],
        subSubbab: [],
      },
    ],
  },
  bab3: {
    kesimpulan: [
      'Transformasi digital di perguruan tinggi Indonesia memberikan peluang besar dalam memperluas akses sumber belajar, mempercepat kolaborasi riset, dan meningkatkan kerapian dokumentasi ilmiah.',
      'Meskipun demikian, kemajuan teknologi menuntut penguatan etika akademik melalui literasi sitasi, transparansi penggunaan perangkat bantu digital, serta penegakan prinsip kejujuran ilmiah oleh seluruh sivitas akademika.',
    ],
    saran: [
      'Mahasiswa diharapkan membiasakan pencatatan sumber rujukan sejak tahap pengumpulan bahan agar terhindar dari plagiarisme yang tidak disengaja.',
      'Dosen dan pengelola program studi perlu menyusun panduan eksplisit mengenai batasan etis penggunaan teknologi generatif dalam penyusunan tugas kuliah.',
      'Institusi pendidikan tinggi disarankan menyelenggarakan pelatihan penulisan ilmiah dan manajemen referensi secara berkala bagi mahasiswa baru.',
    ],
  },
  daftarPustaka: [
    {
      id: 'sample-ref-1',
      jenisSumber: 'buku',
      penulis: 'Creswell, J. W., & Creswell, J. D.',
      tahun: 2018,
      judul: 'Research design: Qualitative, quantitative, and mixed methods approaches',
      penerbit: 'SAGE Publications',
      edisi: '5th',
    },
    {
      id: 'sample-ref-2',
      jenisSumber: 'jurnal',
      penulis: 'Nugroho, A., & Rahmawati, D.',
      tahun: 2024,
      judul: 'Literasi digital dan integritas akademik mahasiswa di era kecerdasan buatan generatif',
      namaJurnal: 'Jurnal Pendidikan Tinggi Indonesia',
      volume: '12',
      nomor: '2',
      halaman: '145\u2013162',
      doi: '10.1234/jpti.v12i2.2024',
    },
    {
      id: 'sample-ref-3',
      jenisSumber: 'website',
      penulis: 'Kementerian Pendidikan, Kebudayaan, Riset, dan Teknologi',
      tahun: 2024,
      judul: 'Panduan penggunaan teknologi kecerdasan buatan generatif pada pembelajaran di perguruan tinggi',
      namaJurnal: 'Direktorat Jenderal Pendidikan Tinggi',
      url: 'https://dikti.kemdikbud.go.id/panduan-ai-akademik',
      diaksesTanggal: `10 November ${CURRENT_YEAR}`,
    },
  ],
  lampiran: [
    {
      id: 'sample-lamp-1',
      judulLampiran: 'Matriks Prinsip Etika Penulisan Ilmiah di Era Digital',
      keterangan:
        'Lampiran ini memuat ringkasan prinsip dasar yang wajib diperhatikan mahasiswa saat menyusun karya tulis ilmiah berbasis sumber digital.\n1. Kejujuran intelektual: mencantumkan seluruh sumber kutipan sesuai kaidah APA 7th Edition.\n2. Verifikasi fakta: memeriksa keabsahan data, nama penulis, dan tahun terbit dari sumber primer.',
      tipeFile: 'dokumen',
    },
  ],
};

export function getInitialSampleFieldKeys(doc: DokumentasiMakalah): string[] {
  const keys: string[] = [];
  const addIfNonEmpty = (key: string, value: unknown) => {
    if (typeof value === 'string' && value.trim().length > 0) {
      keys.push(key);
    }
  };

  // Cover
  addIfNonEmpty('cover.judul', doc.cover?.judulMakalah);
  addIfNonEmpty('cover.keteranganTugas', doc.cover?.keteranganTugas);
  addIfNonEmpty('cover.mataKuliah', doc.cover?.namaMataKuliah);
  addIfNonEmpty('cover.dosenPengampu', doc.cover?.dosenPengampu);
  addIfNonEmpty('cover.programStudi', doc.cover?.programStudi);
  addIfNonEmpty('cover.fakultas', doc.cover?.fakultas);
  addIfNonEmpty('cover.universitas', doc.cover?.universitas);
  addIfNonEmpty('cover.kota', doc.cover?.kota);
  (doc.cover?.daftarPenulis || []).forEach((p, idx) => {
    const pid = p?.id || String(idx);
    addIfNonEmpty(`cover.penulis.${pid}.nama`, p?.nama);
    addIfNonEmpty(`cover.penulis.${pid}.nim`, p?.nim);
  });

  // Kata Pengantar
  (doc.kataPengantar?.isiParagraf || []).forEach((p, idx) => {
    addIfNonEmpty(`kataPengantar.isiParagraf.${idx}`, p);
  });
  addIfNonEmpty('kataPengantar.tempatTanggal', doc.kataPengantar?.tempatTanggal);
  addIfNonEmpty('kataPengantar.namaPenyusunTtd', doc.kataPengantar?.namaPenyusunTtd);

  // Bab I
  (doc.bab1?.latarBelakang || []).forEach((item, idx) => {
    addIfNonEmpty(`bab1.latarBelakang.${idx}`, item);
  });
  (doc.bab1?.rumusanMasalah || []).forEach((item, idx) => {
    addIfNonEmpty(`bab1.rumusanMasalah.${idx}`, item);
  });
  (doc.bab1?.tujuanPenulisan || []).forEach((item, idx) => {
    addIfNonEmpty(`bab1.tujuanPenulisan.${idx}`, item);
  });

  // Bab II
  addIfNonEmpty('bab2.judulBab', doc.bab2?.judulBab);
  (doc.bab2?.subbab || []).forEach((sub) => {
    addIfNonEmpty(`bab2.subbab.${sub.id}.judulSubbab`, sub.judulSubbab);
    (sub.isiParagraf || []).forEach((p, pIdx) => {
      addIfNonEmpty(`bab2.subbab.${sub.id}.isiParagraf.${pIdx}`, p);
    });
    (sub.subSubbab || []).forEach((ss) => {
      addIfNonEmpty(`bab2.subbab.${sub.id}.subSubbab.${ss.id}.judulSubSubbab`, ss.judulSubSubbab);
      (ss.isiParagraf || []).forEach((sp, spIdx) => {
        addIfNonEmpty(`bab2.subbab.${sub.id}.subSubbab.${ss.id}.isiParagraf.${spIdx}`, sp);
      });
    });
  });

  // Bab III (Penutup)
  (doc.bab3?.kesimpulan || []).forEach((item, idx) => {
    addIfNonEmpty(`babPenutup.kesimpulan.${idx}`, item);
  });
  (doc.bab3?.saran || []).forEach((item, idx) => {
    addIfNonEmpty(`babPenutup.saran.${idx}`, item);
  });

  // Daftar Pustaka
  (doc.daftarPustaka || []).forEach((ref) => {
    addIfNonEmpty(`daftarPustaka.${ref.id}.penulis`, ref.penulis);
    addIfNonEmpty(`daftarPustaka.${ref.id}.judul`, ref.judul);
    addIfNonEmpty(`daftarPustaka.${ref.id}.penerbitAtauJurnal`, ref.penerbit || ref.namaJurnal);
    addIfNonEmpty(`daftarPustaka.${ref.id}.volumeNomor`, ref.volume || ref.nomor);
    addIfNonEmpty(`daftarPustaka.${ref.id}.halaman`, ref.halaman);
    addIfNonEmpty(`daftarPustaka.${ref.id}.urlAtauDoi`, ref.url || ref.doi);
    addIfNonEmpty(`daftarPustaka.${ref.id}.tanggalAkses`, ref.diaksesTanggal);
  });

  // Lampiran
  (doc.lampiran || []).forEach((lamp) => {
    addIfNonEmpty(`lampiran.${lamp.id}.judul`, lamp.judulLampiran);
    addIfNonEmpty(`lampiran.${lamp.id}.keterangan`, lamp.keterangan);
  });

  return keys;
}
