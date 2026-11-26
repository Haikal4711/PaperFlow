/**
 * PaperFlow - Ekspor DokumentasiMakalah ke File .docx Asli (Microsoft Word)
 * Menggunakan pustaka `docx` v9 untuk menghasilkan file Word yang 100% bisa diedit manual.
 * Versi sederhana yang kompatibel dengan docx v9 API.
 */

import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  Footer,
  PageOrientation,
  SectionType,
  ImageRun,
  PageNumber,
  NumberFormat,
  LeaderType,
  TabStopType,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
} from 'docx';
import type { Bab, DokumentasiMakalah, CoverMakalah, JenisDokumen } from '../types/paper';
import { formatJudulCover, formatJudulSubbab, formatApa7, urutkanDaftarPustaka } from './formatter';
import { buildToc, buildDaftarGambar, buildDaftarTabel, getBabLandasanTeori, subSubbabTerlihat, toRoman } from './toc';

// ============================================
// Konstanta Konversi & Pengaturan Halaman
// ============================================

// 1 cm = 567 twips (Word unit)
// Margin: Atas 4cm, Kiri 4cm, Kanan 3cm, Bawah 3cm
const MARGIN_ATAS = 2268;    // 4cm
const MARGIN_KIRI = 2268;    // 4cm
const MARGIN_KANAN = 1701;   // 3cm
const MARGIN_BAWAH = 1701;   // 3cm

// Ukuran A4: 210mm x 297mm = 11906 x 16838 twips
const PAGE_WIDTH = 11906;
const PAGE_HEIGHT = 16838;

// Indent paragraf: 1.25cm = 709 twips
const PARAGRAPH_INDENT = 709;

// Hanging indent untuk daftar pustaka: 1.25cm = 709 twips
const HANGING_INDENT = 709;

// Lebar area cetak A4: 210mm - margin kiri 4cm - margin kanan 3cm = 14cm (7937 twips)
const TOC_TAB_POSITION = PAGE_WIDTH - MARGIN_KIRI - MARGIN_KANAN;
const CONTENT_WIDTH_CM = 14;
const PX_PER_CM = 37.795;

// Font size: 12pt = 24 half-points
const FONT_SIZE_HALF_POINTS = 24;

// Line spacing default: 1.5 = 360 twips (240 * 1.5)
const DEFAULT_LINE_SPACING_TWIPS = 360;

// ============================================
// Helper: Konversi Data URL menjadi Buffer Gambar
// ============================================

function dataUrlToImageBuffer(dataUrl: string): { data: Uint8Array; type: 'png' | 'jpg' } | null {
  const match = /^data:image\/(png|jpe?g);base64,(.+)$/i.exec(dataUrl);
  const mime = match?.[1]?.toLowerCase();
  const base64 = match ? match[2] : dataUrl.split(',')[1] || dataUrl;

  if (!base64) return null;

  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return { data: bytes, type: mime === 'jpeg' || mime === 'jpg' ? 'jpg' : 'png' };
  } catch {
    return null;
  }
}

/** Ratakan array paragraf, pecah per newline, dan buang baris kosong. */
function paragraphLines(items: string[] | undefined): string[] {
  return (items || [])
    .flatMap((item) => (item ?? '').split('\n'))
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

// ============================================
// Helper: TextRun Factory
// ============================================

function createTextRun(text: string, options: { bold?: boolean; italics?: boolean; size?: number; font?: string; color?: string } = {}) {
  return new TextRun({
    text,
    font: options.font,
    size: options.size ?? FONT_SIZE_HALF_POINTS,
    bold: options.bold,
    italics: options.italics,
    color: options.color ?? '000000',
  });
}

// ============================================
// Helper: Parse <em>/<i> menjadi TextRun italic
// ============================================

function parseItalicRuns(formattedText: string): TextRun[] {
  const runs: TextRun[] = [];
  const regex = /<(em|i)>([\s\S]*?)<\/\1>/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(formattedText)) !== null) {
    const plain = formattedText.slice(lastIndex, match.index).replace(/<[^>]+>/g, '');
    if (plain) runs.push(createTextRun(plain, { italics: false }));

    const italic = match[2].replace(/<[^>]+>/g, '');
    if (italic) runs.push(createTextRun(italic, { italics: true }));

    lastIndex = match.index + match[0].length;
  }

  const rest = formattedText.slice(lastIndex).replace(/<[^>]+>/g, '');
  if (rest) runs.push(createTextRun(rest, { italics: false }));

  return runs;
}

// ============================================
// Helper: Paragraph Factory dengan style standar
// ============================================

function createParagraph(children: (TextRun | ImageRun | string)[], options: {
  heading?: (typeof HeadingLevel)[keyof typeof HeadingLevel];
  alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
  indent?: { firstLine?: number; left?: number; right?: number; hanging?: number };
  spacing?: { line?: number; before?: number; after?: number };
  pageBreakBefore?: boolean;
  keepNext?: boolean;
  keepLines?: boolean;
  tabStops?: { type: (typeof TabStopType)[keyof typeof TabStopType]; position: number; leader?: (typeof LeaderType)[keyof typeof LeaderType] }[];
} = {}): Paragraph {
  return new Paragraph({
    children: children.map(c => typeof c === 'string' ? createTextRun(c) : c),
    heading: options.heading,
    alignment: options.alignment ?? AlignmentType.JUSTIFIED,
    indent: options.indent,
    tabStops: options.tabStops,
    spacing: {
      line: options.spacing?.line ?? DEFAULT_LINE_SPACING_TWIPS,
      before: options.spacing?.before ?? 0,
      after: options.spacing?.after ?? 0,
      lineRule: 'auto',
    },
    pageBreakBefore: options.pageBreakBefore,
    keepNext: options.keepNext,
    keepLines: options.keepLines,
  });
}

// ============================================
// Helper: Footer dengan nomor halaman
// ============================================

function createFooter(fontFamily: string) {
  return new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            children: [PageNumber.CURRENT],
            size: FONT_SIZE_HALF_POINTS,
            font: fontFamily,
            color: '000000',
          }),
        ],
      }),
    ],
  });
}

// ============================================
// Helper: Section Properties (page size, margins, page numbering) - Plain object for ISectionPropertiesOptions
// ============================================

function createSectionProps(
  type: (typeof SectionType)[keyof typeof SectionType],
  pageNumberStart?: number,
  formatType: (typeof NumberFormat)[keyof typeof NumberFormat] = NumberFormat.DECIMAL,
) {
  return {
    type,
    page: {
      size: { width: PAGE_WIDTH, height: PAGE_HEIGHT, orientation: PageOrientation.PORTRAIT },
      margin: {
        top: MARGIN_ATAS,
        bottom: MARGIN_BAWAH,
        left: MARGIN_KIRI,
        right: MARGIN_KANAN,
        header: 720,
        footer: 720,
        gutter: 0,
      },
      pageNumbers: pageNumberStart !== undefined ? {
        start: pageNumberStart,
        formatType,
      } : undefined,
    },
  };
}

// ============================================
// Fungsi Utama: Buat Dokument Word dari DokumentasiMakalah
// ============================================

export async function exportToDocx(data: DokumentasiMakalah, fileName = 'makalah.docx'): Promise<void> {
  const fontFamily = data.pengaturan?.fontFamily === 'Arial' ? 'Arial' : 'Times New Roman';
  const lineSpacingTwips = Math.round((data.pengaturan?.lineHeight ?? 1.5) * 240);
  const { cover } = data;

  // ----- Section 1: COVER (tanpa nomor halaman, section NEXT_PAGE agar halaman baru di Word) -----
  const coverChildren = buildCoverSection(cover, fontFamily, lineSpacingTwips, cover.logoUrl, data.jenisDokumen);
  const coverSection = {
    properties: createSectionProps(SectionType.NEXT_PAGE),
    children: coverChildren,
  };

  // ----- Section 2: FRONT MATTER (Kata Pengantar + Daftar Isi) - Roman numerals start from i -----
  const frontMatterChildren = buildFrontMatterSection(data, fontFamily, lineSpacingTwips);
  const frontMatterSection = {
    properties: createSectionProps(SectionType.NEXT_PAGE, 1, NumberFormat.LOWER_ROMAN),
    footers: { default: createFooter(fontFamily) },
    children: frontMatterChildren,
  };

  // ----- Section 3: MAIN MATTER (Bab I, II, III, Daftar Pustaka, Lampiran) - Arabic numerals start from 1 -----
  const mainMatterChildren = buildMainMatterSection(data, fontFamily, lineSpacingTwips);
  const mainMatterSection = {
    properties: createSectionProps(SectionType.NEXT_PAGE, 1),
    footers: { default: createFooter(fontFamily) },
    children: mainMatterChildren,
  };

  // ----- Numbering untuk daftar bernomor (Plain INumberingOptions object) -----
  const numberingConfig = {
    config: [
      {
        reference: 'numbering-1',
        levels: [
          {
            level: 0,
            format: NumberFormat.DECIMAL,
            text: '%1.',
            alignment: AlignmentType.LEFT,
            style: {
              paragraph: {
                indent: { left: PARAGRAPH_INDENT * 2, hanging: PARAGRAPH_INDENT },
              },
            },
          },
        ],
      },
    ],
  };

  // ----- Buat Document -----
  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: fontFamily,
            size: FONT_SIZE_HALF_POINTS, // 12pt = 24 half-points
            color: '000000',
          },
          paragraph: {
            spacing: { line: lineSpacingTwips, lineRule: 'auto' },
            indent: { firstLine: PARAGRAPH_INDENT },
          },
        },
      },
      paragraphStyles: [
        {
          id: 'Normal',
          name: 'Normal',
          basedOn: 'Normal',
          next: 'Normal',
          run: { font: fontFamily, size: FONT_SIZE_HALF_POINTS, color: '000000' },
          paragraph: { spacing: { line: lineSpacingTwips }, indent: { firstLine: PARAGRAPH_INDENT } },
        },
        // Heading 1: 12pt (24), Bold, Hitam
        {
          id: 'Heading1',
          name: 'Heading 1',
          basedOn: 'Normal',
          next: 'Normal',
          run: { font: fontFamily, size: FONT_SIZE_HALF_POINTS, bold: true, color: '000000' },
          paragraph: { spacing: { before: 240, after: 120, line: lineSpacingTwips }, indent: { firstLine: 0 } },
        },
        // Heading 2: 12pt (24), Bold, Hitam
        {
          id: 'Heading2',
          name: 'Heading 2',
          basedOn: 'Normal',
          next: 'Normal',
          run: { font: fontFamily, size: FONT_SIZE_HALF_POINTS, bold: true, color: '000000' },
          paragraph: { spacing: { before: 180, after: 100, line: lineSpacingTwips }, indent: { firstLine: 0 } },
        },
        // Heading 3: 12pt (24), Bold, Hitam
        {
          id: 'Heading3',
          name: 'Heading 3',
          basedOn: 'Normal',
          next: 'Normal',
          run: { font: fontFamily, size: FONT_SIZE_HALF_POINTS, bold: true, color: '000000' },
          paragraph: { spacing: { before: 140, after: 80, line: lineSpacingTwips }, indent: { firstLine: 0 } },
        },
      ],
    },
    numbering: numberingConfig,
    sections: [coverSection, frontMatterSection, mainMatterSection],
  });

  // ----- Generate Blob & Download -----
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ============================================
// Bangun Section COVER - Standar Kampus Indonesia
// Urutan: MAKALAH -> Judul (split by \n) -> Logo (6.5cm) -> Keterangan+MK+Dosen -> Disusun Oleh -> Univ/Kota/Tahun
// ============================================

function buildCoverSection(
  cover: CoverMakalah,
  _fontFamily: 'Times New Roman' | 'Arial',
  lineSpacingTwips: number,
  logoBase64?: string,
  jenisDokumen?: JenisDokumen,
): Paragraph[] {
  const children: Paragraph[] = [];

  // 1. Label "MAKALAH" / "LAPORAN" - 14pt = 28 half-points, Bold, Centered
  children.push(createParagraph([
    createTextRun(jenisDokumen === 'laporan' ? 'LAPORAN' : 'MAKALAH', { bold: true, size: 28 }),
  ], {
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 200, line: lineSpacingTwips },
    indent: { firstLine: 0 },
  }));

  // 2. Judul Makalah - split by \n untuk line break, 14pt = 28 half-points, Bold, Centered
  const titleLines = formatJudulCover(cover.judulMakalah || '').split('\n').filter(line => line.length > 0);
  titleLines.forEach((line, idx) => {
    children.push(createParagraph([
      createTextRun(line, { bold: true, size: 28 }),
    ], {
      alignment: AlignmentType.CENTER,
      spacing: { before: idx === 0 ? 0 : 100, after: idx === titleLines.length - 1 ? 300 : 100, line: lineSpacingTwips },
      indent: { firstLine: 0 },
    }));
  });

  // 3. Logo - proporsional berdasarkan logoWidthCm & logoAspectRatio
  const logoImage = logoBase64 ? dataUrlToImageBuffer(logoBase64) : null;
  if (logoImage) {
    const logoWidthCm =
      typeof cover.logoWidthCm === 'number' && Number.isFinite(cover.logoWidthCm)
        ? Math.min(6.5, Math.max(2.0, cover.logoWidthCm))
        : 3.8;
    const logoAspectRatio =
      typeof cover.logoAspectRatio === 'number' && Number.isFinite(cover.logoAspectRatio) && cover.logoAspectRatio > 0
        ? cover.logoAspectRatio
        : 1;
    const widthPx = Math.max(1, Math.round(logoWidthCm * PX_PER_CM));
    const heightPx = Math.max(1, Math.round(widthPx / logoAspectRatio));
    children.push(createParagraph([
      new ImageRun({
        ...logoImage,
        transformation: { width: widthPx, height: heightPx },
      }),
    ], {
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 300, line: lineSpacingTwips },
      indent: { firstLine: 0 },
    }));
  } else {
    // Placeholder spacing jika tidak ada logo
    children.push(createParagraph([createTextRun('')], { spacing: { before: 0, after: 300, line: lineSpacingTwips } }));
  }

  // 4. Keterangan Tugas + Mata Kuliah + Dosen Pengampu
  children.push(createParagraph([
    createTextRun(cover.keteranganTugas || '', { size: FONT_SIZE_HALF_POINTS }),
  ], {
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 100, line: lineSpacingTwips },
    indent: { firstLine: 0 },
  }));

  if (cover.namaMataKuliah) {
    children.push(createParagraph([
      createTextRun(`Mata Kuliah : ${cover.namaMataKuliah}`, { size: FONT_SIZE_HALF_POINTS }),
    ], {
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 100, line: lineSpacingTwips },
      indent: { firstLine: 0 },
    }));
  }

  if (cover.dosenPengampu) {
    children.push(createParagraph([
      createTextRun(`Dosen Pengampu : ${cover.dosenPengampu}`, { size: FONT_SIZE_HALF_POINTS }),
    ], {
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 300, line: lineSpacingTwips },
      indent: { firstLine: 0 },
    }));
  }

  // 5. "DISUSUN OLEH"
  children.push(createParagraph([
    createTextRun('DISUSUN OLEH', { bold: true, size: FONT_SIZE_HALF_POINTS }),
  ], {
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 200, line: lineSpacingTwips },
    indent: { firstLine: 0 },
  }));

  // Daftar Penulis
  (cover.daftarPenulis || []).forEach((penulis, idx) => {
    children.push(createParagraph([
      createTextRun(penulis?.nama || '', { bold: true, size: FONT_SIZE_HALF_POINTS }),
      createTextRun('\n'),
      createTextRun(penulis?.nim || '', { size: FONT_SIZE_HALF_POINTS }),
    ], {
      alignment: AlignmentType.CENTER,
      spacing: { before: idx === 0 ? 0 : 100, after: 50, line: lineSpacingTwips },
      indent: { firstLine: 0 },
    }));
  });

  // 6. Info Universitas (UPPERCASE) - Program Studi, Fakultas, Universitas, Kota, Tahun
  children.push(createParagraph([createTextRun('')], { spacing: { before: 200, after: 100, line: lineSpacingTwips } }));

  children.push(createParagraph([
    createTextRun((cover.programStudi || '').toUpperCase(), { size: FONT_SIZE_HALF_POINTS }),
  ], {
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 50, line: lineSpacingTwips },
    indent: { firstLine: 0 },
  }));
  children.push(createParagraph([
    createTextRun((cover.fakultas || '').toUpperCase(), { size: FONT_SIZE_HALF_POINTS }),
  ], {
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 50, line: lineSpacingTwips },
    indent: { firstLine: 0 },
  }));
  children.push(createParagraph([
    createTextRun((cover.universitas || '').toUpperCase(), { size: FONT_SIZE_HALF_POINTS }),
  ], {
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 50, line: lineSpacingTwips },
    indent: { firstLine: 0 },
  }));
  const trimmedKota = (cover.kota || '').trim();
  const kotaTahun = trimmedKota
    ? `${trimmedKota.toUpperCase()}, ${cover.tahun ?? ''}`
    : `${cover.tahun ?? ''}`;
  children.push(createParagraph([
    createTextRun(kotaTahun, { size: FONT_SIZE_HALF_POINTS }),
  ], {
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 0, line: lineSpacingTwips },
    indent: { firstLine: 0 },
  }));

  return children;
}

// ============================================
// Bangun Section FRONT MATTER (Kata Pengantar + Daftar Isi)
// ============================================

function buildFrontMatterSection(data: DokumentasiMakalah, _fontFamily: 'Times New Roman' | 'Arial', lineSpacingTwips: number): Paragraph[] {
  const children: Paragraph[] = [];
  const { kataPengantar } = data;
  const hasKataPengantar = kataPengantar?.aktif !== false;

  if (hasKataPengantar) {
    // ----- KATA PENGANTAR -----
    children.push(createParagraph([
      createTextRun('KATA PENGANTAR', { bold: true, size: 28 }),
    ], {
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { before: 400, after: 300, line: lineSpacingTwips },
      indent: { firstLine: 0 },
    }));

    paragraphLines(kataPengantar.isiParagraf).forEach((paragraf, idx) => {
      children.push(createParagraph([
        createTextRun(paragraf),
      ], {
        spacing: { before: idx === 0 ? 0 : 120, after: 120, line: lineSpacingTwips },
        indent: { firstLine: PARAGRAPH_INDENT },
      }));
    });

    // Tanda Tangan
    if (kataPengantar.tempatTanggal || kataPengantar.namaPenyusunTtd) {
      children.push(createParagraph([createTextRun('')], { spacing: { before: 300, after: 100, line: lineSpacingTwips } }));
      children.push(createParagraph([
        createTextRun(kataPengantar.tempatTanggal || '', { size: FONT_SIZE_HALF_POINTS }),
      ], {
        alignment: AlignmentType.RIGHT,
        spacing: { before: 0, after: 720, line: lineSpacingTwips },
        indent: { firstLine: 0 },
      }));
      (kataPengantar.namaPenyusunTtd || '').split('\n').forEach((nama, idx) => {
        children.push(createParagraph([
          createTextRun(nama.trim(), { size: FONT_SIZE_HALF_POINTS }),
        ], {
          alignment: AlignmentType.RIGHT,
          spacing: { before: idx === 0 ? 100 : 50, after: 50, line: lineSpacingTwips },
          indent: { firstLine: 0 },
        }));
      });
    }
  }

  // ----- DAFTAR ISI (dibangun langsung dari data, tanpa field TOC) -----
  children.push(createParagraph([
    createTextRun('DAFTAR ISI', { bold: true, size: 28 }),
  ], {
    heading: HeadingLevel.HEADING_1,
    alignment: AlignmentType.CENTER,
    spacing: { before: 400, after: 300, line: lineSpacingTwips },
    indent: { firstLine: 0 },
    pageBreakBefore: hasKataPengantar,
  }));

  buildToc(data).forEach((item) => {
    const leftIndent = item.level >= 2 ? (item.level - 1) * PARAGRAPH_INDENT : 0;
    children.push(createParagraph([
      createTextRun(`${item.label}\t${item.page}`, { bold: item.level <= 1 || item.isHeading }),
    ], {
      alignment: AlignmentType.LEFT,
      tabStops: [{ type: TabStopType.RIGHT, position: TOC_TAB_POSITION, leader: LeaderType.DOT }],
      spacing: { before: 0, after: 0, line: lineSpacingTwips },
      indent: { firstLine: 0, left: leftIndent },
    }));
  });

  // ----- DAFTAR GAMBAR (opsional) -----
  const daftarGambar = buildDaftarGambar(data);
  if (daftarGambar.length > 0) {
    children.push(createParagraph([
      createTextRun('DAFTAR GAMBAR', { bold: true, size: 28 }),
    ], {
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { before: 400, after: 300, line: lineSpacingTwips },
      indent: { firstLine: 0 },
      pageBreakBefore: true,
    }));

    daftarGambar.forEach((item) => {
      children.push(createParagraph([
        createTextRun(`${item.nomor}. `, { bold: true }),
        createTextRun(`${item.caption}\t`),
        createTextRun(item.page, { bold: true }),
      ], {
        alignment: AlignmentType.LEFT,
        tabStops: [{ type: TabStopType.RIGHT, position: TOC_TAB_POSITION, leader: LeaderType.DOT }],
        spacing: { before: 0, after: 0, line: lineSpacingTwips },
        indent: { firstLine: 0 },
      }));
    });
  }

  // ----- DAFTAR TABEL (opsional) -----
  const daftarTabel = buildDaftarTabel(data);
  if (daftarTabel.length > 0) {
    children.push(createParagraph([
      createTextRun('DAFTAR TABEL', { bold: true, size: 28 }),
    ], {
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { before: 400, after: 300, line: lineSpacingTwips },
      indent: { firstLine: 0 },
      pageBreakBefore: true,
    }));

    daftarTabel.forEach((item) => {
      children.push(createParagraph([
        createTextRun(`${item.nomor}. `, { bold: true }),
        createTextRun(`${item.caption}\t`),
        createTextRun(item.page, { bold: true }),
      ], {
        alignment: AlignmentType.LEFT,
        tabStops: [{ type: TabStopType.RIGHT, position: TOC_TAB_POSITION, leader: LeaderType.DOT }],
        spacing: { before: 0, after: 0, line: lineSpacingTwips },
        indent: { firstLine: 0 },
      }));
    });
  }

  return children;
}

// ============================================
// Bangun Section MAIN MATTER (Bab I, II, III, Daftar Pustaka, Lampiran)
// ============================================

function appendDynamicBabDocx(children: (Paragraph | Table)[], bab: Bab, babNum: number, defaultTitle: string, lineSpacingTwips: number) {
  const roman = toRoman(babNum).toUpperCase();
  const judulBab = (bab.judulBab || defaultTitle).toUpperCase();

  children.push(createParagraph([
    createTextRun(`BAB ${roman}`, { bold: true, size: 28 }),
  ], {
    heading: HeadingLevel.HEADING_1,
    alignment: AlignmentType.CENTER,
    spacing: { before: 400, after: 100, line: lineSpacingTwips },
    indent: { firstLine: 0 },
    pageBreakBefore: true,
  }));

  children.push(createParagraph([
    createTextRun(judulBab, { bold: true, size: 28 }),
  ], {
    heading: HeadingLevel.HEADING_1,
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 300, line: lineSpacingTwips },
    indent: { firstLine: 0 },
  }));

  let imgCounter = 0;
  let tblCounter = 0;

  (bab.subbab || []).forEach((subbab, subIdx) => {
    const subbabNum = `${babNum}.${subIdx + 1}`;
    const formattedTitle = formatJudulSubbab(subbab.judulSubbab || '');

    children.push(createParagraph([
      createTextRun(`${subbabNum}  ${formattedTitle}`, { bold: true, size: 26 }),
    ], {
      heading: HeadingLevel.HEADING_2,
      spacing: { before: subIdx === 0 ? 200 : 300, after: 200, line: lineSpacingTwips },
      indent: { firstLine: 0 },
      pageBreakBefore: subIdx > 0,
    }));

    // Paragraf subbab
    paragraphLines(subbab.isiParagraf).forEach((paragraf, idx) => {
      children.push(createParagraph([
        createTextRun(paragraf),
      ], {
        spacing: { before: idx === 0 ? 0 : 120, after: 120, line: lineSpacingTwips },
        indent: { firstLine: PARAGRAPH_INDENT },
      }));
    });

    // Gambar dalam subbab
    (subbab.gambar || []).forEach((img) => {
      imgCounter += 1;
      const imgBuffer = img.dataUrl ? dataUrlToImageBuffer(img.dataUrl) : null;
      if (!imgBuffer) return;

      const widthPct = Math.min(100, Math.max(25, img.widthPercent || 65));
      const widthPx = Math.max(1, Math.round(CONTENT_WIDTH_CM * (widthPct / 100) * PX_PER_CM));
      const aspectRatio = img.aspectRatio && img.aspectRatio > 0 ? img.aspectRatio : 1;
      const heightPx = Math.max(1, Math.round(widthPx / aspectRatio));

      children.push(createParagraph([
        new ImageRun({
          ...imgBuffer,
          transformation: { width: widthPx, height: heightPx },
        }),
      ], {
        alignment: AlignmentType.CENTER,
        spacing: { before: 200, after: 80, line: lineSpacingTwips },
        indent: { firstLine: 0 },
        keepNext: true,
      }));

      const captionRuns: TextRun[] = [
        createTextRun(`Gambar ${babNum}.${imgCounter}.`, { bold: true, size: 22 }),
      ];
      if (img.caption?.trim()) {
        captionRuns.push(createTextRun(` ${img.caption.trim()}`, { size: 22 }));
      }
      children.push(createParagraph(captionRuns, {
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 200, line: lineSpacingTwips },
        indent: { firstLine: 0 },
      }));
    });

    // Tabel dalam subbab
    (subbab.tabel || []).forEach((tbl) => {
      tblCounter += 1;
      const captionRuns: TextRun[] = [
        createTextRun(`Tabel ${babNum}.${tblCounter}.`, { bold: true, size: 22 }),
      ];
      if (tbl.caption?.trim()) {
        captionRuns.push(createTextRun(` ${tbl.caption.trim()}`, { size: 22 }));
      }

      children.push(createParagraph(captionRuns, {
        alignment: AlignmentType.CENTER,
        spacing: { before: 200, after: 100, line: lineSpacingTwips },
        indent: { firstLine: 0 },
        keepNext: true,
      }));

      const headers = tbl.headers && tbl.headers.length > 0 ? tbl.headers : ['Kolom 1'];
      const cellBorders = {
        top: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
        left: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
        right: { style: BorderStyle.SINGLE, size: 4, color: '000000' },
      };
      const cellMargins = { top: 80, bottom: 80, left: 120, right: 120 };

      const headerRow = new TableRow({
        tableHeader: true,
        children: headers.map((header) =>
          new TableCell({
            borders: cellBorders,
            margins: cellMargins,
            shading: { fill: 'F5F5F5' },
            children: [
              createParagraph([createTextRun(header || '', { bold: true, size: 22 })], {
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0, line: lineSpacingTwips },
                indent: { firstLine: 0 },
              }),
            ],
          })
        ),
      });

      const bodyRows = (tbl.rows || []).map((row) =>
        new TableRow({
          children: headers.map((_, colIdx) =>
            new TableCell({
              borders: cellBorders,
              margins: cellMargins,
              children: [
                createParagraph([createTextRun(row?.[colIdx] ?? '', { size: 22 })], {
                  alignment: AlignmentType.LEFT,
                  spacing: { before: 0, after: 0, line: lineSpacingTwips },
                  indent: { firstLine: 0 },
                }),
              ],
            })
          ),
        })
      );

      children.push(new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [headerRow, ...bodyRows],
      }));

      children.push(createParagraph([createTextRun('')], {
        spacing: { before: 0, after: 120, line: lineSpacingTwips },
        indent: { firstLine: 0 },
      }));
    });

    // Sub-subbab (yang kosong total disembunyikan)
    subSubbabTerlihat(subbab).forEach((subSubbab, ssIdx) => {
      const subSubbabNum = `${subbabNum}.${ssIdx + 1}`;
      const formattedSubTitle = formatJudulSubbab(subSubbab.judulSubSubbab || '');

      children.push(createParagraph([
        createTextRun(`${subSubbabNum}  ${formattedSubTitle}`, { bold: true, size: 24 }),
      ], {
        heading: HeadingLevel.HEADING_3,
        spacing: { before: 150, after: 150, line: lineSpacingTwips },
        indent: { firstLine: 0 },
      }));

      paragraphLines(subSubbab.isiParagraf).forEach((paragraf, idx) => {
        children.push(createParagraph([
          createTextRun(paragraf),
        ], {
          spacing: { before: idx === 0 ? 0 : 120, after: 120, line: lineSpacingTwips },
          indent: { firstLine: PARAGRAPH_INDENT },
        }));
      });
    });
  });
}

function buildMainMatterSection(data: DokumentasiMakalah, _fontFamily: 'Times New Roman' | 'Arial', lineSpacingTwips: number): (Paragraph | Table)[] {
  // _fontFamily is used via closure in createParagraph/createTextRun defaults
  const children: (Paragraph | Table)[] = [];
  const { bab1, bab2, bab3, daftarPustaka, lampiran, jenisDokumen } = data;
  const isLaporan = jenisDokumen === 'laporan';
  const penutupNum = isLaporan ? 4 : 3;
  const penutupRoman = toRoman(penutupNum).toUpperCase();

  // ----- BAB I: PENDAHULUAN -----
  children.push(createParagraph([
    createTextRun('BAB I', { bold: true, size: 28 }),
  ], {
    heading: HeadingLevel.HEADING_1,
    alignment: AlignmentType.CENTER,
    spacing: { before: 400, after: 100, line: lineSpacingTwips },
    indent: { firstLine: 0 },
  }));

  children.push(createParagraph([
    createTextRun('PENDAHULUAN', { bold: true, size: 28 }),
  ], {
    heading: HeadingLevel.HEADING_1,
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 300, line: lineSpacingTwips },
    indent: { firstLine: 0 },
  }));

  // 1.1 Latar Belakang
  children.push(createParagraph([
    createTextRun('1.1  Latar Belakang', { bold: true, size: 26 }),
  ], {
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 200, after: 200, line: lineSpacingTwips },
    indent: { firstLine: 0 },
  }));

  paragraphLines(bab1.latarBelakang).forEach((paragraf, idx) => {
    children.push(createParagraph([
      createTextRun(paragraf),
    ], {
      spacing: { before: idx === 0 ? 0 : 120, after: 120, line: lineSpacingTwips },
      indent: { firstLine: PARAGRAPH_INDENT },
    }));
  });

  // 1.2 Rumusan Masalah
  children.push(createParagraph([
    createTextRun('1.2  Rumusan Masalah', { bold: true, size: 26 }),
  ], {
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 200, after: 200, line: lineSpacingTwips },
    indent: { firstLine: 0 },
  }));

  (bab1.rumusanMasalah || []).filter((m) => (m ?? '').trim() !== '').forEach((masalah, idx) => {
    children.push(createParagraph([
      createTextRun(`${idx + 1}. ${masalah.trim()}`),
    ], {
      spacing: { before: idx === 0 ? 0 : 80, after: 80, line: lineSpacingTwips },
      indent: { firstLine: PARAGRAPH_INDENT, left: PARAGRAPH_INDENT, hanging: PARAGRAPH_INDENT },
    }));
  });

  // 1.3 Tujuan Penulisan
  children.push(createParagraph([
    createTextRun('1.3  Tujuan Penulisan', { bold: true, size: 26 }),
  ], {
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 200, after: 200, line: lineSpacingTwips },
    indent: { firstLine: 0 },
  }));

  (bab1.tujuanPenulisan || []).filter((t) => (t ?? '').trim() !== '').forEach((tujuan, idx) => {
    children.push(createParagraph([
      createTextRun(`${idx + 1}. ${tujuan.trim()}`),
    ], {
      spacing: { before: idx === 0 ? 0 : 80, after: 80, line: lineSpacingTwips },
      indent: { firstLine: PARAGRAPH_INDENT, left: PARAGRAPH_INDENT, hanging: PARAGRAPH_INDENT },
    }));
  });

  if (isLaporan) {
    // ----- BAB II: LANDASAN TEORI -----
    appendDynamicBabDocx(children, getBabLandasanTeori(data), 2, 'Landasan Teori', lineSpacingTwips);
    // ----- BAB III: PEMBAHASAN -----
    appendDynamicBabDocx(children, bab2, 3, 'Pembahasan', lineSpacingTwips);
  } else {
    // ----- BAB II: PEMBAHASAN -----
    appendDynamicBabDocx(children, bab2, bab2.nomorBab, 'Pembahasan', lineSpacingTwips);
  }

  // ----- BAB PENUTUP (BAB III Makalah / BAB IV Laporan) -----
  children.push(createParagraph([
    createTextRun(`BAB ${penutupRoman}`, { bold: true, size: 28 }),
  ], {
    heading: HeadingLevel.HEADING_1,
    alignment: AlignmentType.CENTER,
    spacing: { before: 400, after: 100, line: lineSpacingTwips },
    indent: { firstLine: 0 },
    pageBreakBefore: true,
  }));

  children.push(createParagraph([
    createTextRun('PENUTUP', { bold: true, size: 28 }),
  ], {
    heading: HeadingLevel.HEADING_1,
    alignment: AlignmentType.CENTER,
    spacing: { before: 0, after: 300, line: lineSpacingTwips },
    indent: { firstLine: 0 },
  }));

  // Kesimpulan
  children.push(createParagraph([
    createTextRun(`${penutupNum}.1  Kesimpulan`, { bold: true, size: 26 }),
  ], {
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 200, after: 200, line: lineSpacingTwips },
    indent: { firstLine: 0 },
  }));

  paragraphLines(bab3.kesimpulan).forEach((paragraf, idx) => {
    children.push(createParagraph([
      createTextRun(paragraf),
    ], {
      spacing: { before: idx === 0 ? 0 : 120, after: 120, line: lineSpacingTwips },
      indent: { firstLine: PARAGRAPH_INDENT },
    }));
  });

  // Saran
  children.push(createParagraph([
    createTextRun(`${penutupNum}.2  Saran`, { bold: true, size: 26 }),
  ], {
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 200, after: 200, line: lineSpacingTwips },
    indent: { firstLine: 0 },
  }));

  (bab3.saran || []).filter((s) => (s ?? '').trim() !== '').forEach((saran, idx) => {
    children.push(createParagraph([
      createTextRun(`${idx + 1}. ${saran.trim()}`),
    ], {
      spacing: { before: idx === 0 ? 0 : 80, after: 80, line: lineSpacingTwips },
      indent: { firstLine: PARAGRAPH_INDENT, left: PARAGRAPH_INDENT, hanging: PARAGRAPH_INDENT },
    }));
  });

  // ----- DAFTAR PUSTAKA -----
  children.push(createParagraph([
    createTextRun('DAFTAR PUSTAKA', { bold: true, size: 28 }),
  ], {
    heading: HeadingLevel.HEADING_1,
    alignment: AlignmentType.CENTER,
    spacing: { before: 400, after: 300, line: lineSpacingTwips },
    indent: { firstLine: 0 },
    pageBreakBefore: true,
  }));

  if (daftarPustaka && daftarPustaka.length > 0) {
    const sortedRefs = urutkanDaftarPustaka(daftarPustaka);
    sortedRefs.forEach((ref) => {
      children.push(createParagraph(parseItalicRuns(formatApa7(ref)), {
        spacing: { before: 60, after: 60, line: lineSpacingTwips },
        indent: { firstLine: 0, left: HANGING_INDENT, hanging: HANGING_INDENT },
      }));
    });
  }

  // ----- LAMPIRAN -----
  if (lampiran && lampiran.length > 0) {
    children.push(createParagraph([
      createTextRun('LAMPIRAN', { bold: true, size: 28 }),
    ], {
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { before: 400, after: 300, line: lineSpacingTwips },
      indent: { firstLine: 0 },
      pageBreakBefore: true,
    }));

    lampiran.forEach((item, idx) => {
      children.push(createParagraph([
        createTextRun(`${idx + 1}. ${item.judulLampiran || ''}`, { bold: true, size: 26 }),
      ], {
        heading: HeadingLevel.HEADING_2,
        spacing: { before: idx === 0 ? 200 : 300, after: 200, line: lineSpacingTwips },
        indent: { firstLine: 0 },
      }));

      paragraphLines([item.keterangan || '']).forEach((paragraf, pIdx) => {
        children.push(createParagraph([
          createTextRun(paragraf),
        ], {
          spacing: { before: pIdx === 0 ? 0 : 120, after: 120, line: lineSpacingTwips },
          indent: { firstLine: PARAGRAPH_INDENT },
        }));
      });

      const gambar = item.gambarUrl ? dataUrlToImageBuffer(item.gambarUrl) : null;
      if (gambar) {
        children.push(createParagraph([
          new ImageRun({
            ...gambar,
            transformation: { width: 400, height: 300 },
          }),
        ], {
          alignment: AlignmentType.CENTER,
          spacing: { before: 100, after: 200, line: lineSpacingTwips },
          indent: { firstLine: 0 },
        }));
      }
    });
  }

  return children;
}

export default exportToDocx;