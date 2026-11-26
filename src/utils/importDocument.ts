import type {
  Bab,
  Bab1Pendahuluan,
  Bab3Penutup,
  CoverMakalah,
  DokumentasiMakalah,
  JenisSumber,
  KataPengantar,
  Lampiran,
  PenulisCover,
  Referensi,
  SubSubbab,
  Subbab,
} from '../types/paper';
import { buatId, formatJudulSubbab } from './formatter';

const ROMAN_PAGE_RE = /^(?:i|ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii|xiii|xiv|xv|xvi|xvii|xviii|xix|xx)$/i;
const ARABIC_PAGE_RE = /^\d{1,4}$/;
const TOC_ENTRY_TAIL_RE = /(?:\.{2,}|\t|\s{2,})\s*(?:\d+|[ivxlcdm]+)$/i;

const KATA_PENGANTAR_RE = /^KATA\s+PENGANTAR$/i;
const DAFTAR_ISI_RE = /^DAFTAR\s+ISI$/i;
const BAB1_RE = /^BAB\s+(?:I|1)(?:\b|[:.\s-])/i;
const BAB2_RE = /^BAB\s+(?:II|2)(?:\b|[:.\s-])/i;
const BAB3_RE = /^BAB\s+(?:III|3)(?:\b|[:.\s-])/i;
const DAFTAR_PUSTAKA_RE = /^DAFTAR\s+PUSTAKA$/i;
const LAMPIRAN_RE = /^LAMPIRAN$/i;

const BULAN_ID_RE =
  '(?:Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember|January|February|March|May|June|July|August|October|December)';
const TEMPAT_TANGGAL_RE = new RegExp(
  `^[A-Za-zÀ-ÿ.\\s-]{2,40},\\s*(?:\\d{1,2}\\s+${BULAN_ID_RE}\\s+\\d{4}|\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4})$`,
  'i'
);

function extractParagraphText(node: Element, isRoot = true): string {
  let out = '';
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const el = child as Element;
    const name = el.localName;
    if (name === 'p' && !isRoot) continue;
    if (name === 'br' || name === 'cr') {
      out += '\n';
    } else if (name === 'tab') {
      out += '\t';
    } else if (name === 't') {
      out += el.textContent ?? '';
    } else if (name !== 'delText' && name !== 'instrText') {
      out += extractParagraphText(el, false);
    }
  }
  return out;
}

async function extractLinesFromDocx(file: File): Promise<string[]> {
  const [{ default: JSZip }, buffer] = await Promise.all([
    import('jszip'),
    file.arrayBuffer(),
  ]);
  const zip = await JSZip.loadAsync(buffer);
  const documentXml = zip.file('word/document.xml');
  if (!documentXml) {
    throw new Error('Struktur file .docx tidak valid (word/document.xml tidak ditemukan).');
  }
  const xmlText = await documentXml.async('string');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
  const parseError = xmlDoc.getElementsByTagName('parsererror')[0];
  if (parseError) {
    throw new Error('Gagal membaca XML di dalam file .docx.');
  }

  const paragraphs = Array.from(xmlDoc.getElementsByTagNameNS('*', 'p'));
  const lines: string[] = [];
  for (const p of paragraphs) {
    const raw = extractParagraphText(p);
    for (const part of raw.split('\n')) {
      const cleaned = part.replace(/\t+/g, ' ').replace(/\s+/g, ' ').trim();
      if (cleaned.length > 0) {
        lines.push(cleaned);
      }
    }
  }
  return lines;
}

interface PdfTextCell {
  x: number;
  width: number;
  str: string;
}

interface PdfRow {
  y: number;
  cells: PdfTextCell[];
}

const LIST_ITEM_START_RE = /^(?:\d+[.)]|[a-zA-Z][.)]|[-•●◦▪])\s+(.+)$/;
const HEADING_BLOCK_RE =
  /^(?:MAKALAH|LAPORAN|DISUSUN\s+OLEH|OLEH\s*:?|KATA\s+PENGANTAR|DAFTAR\s+ISI|DAFTAR\s+PUSTAKA|LAMPIRAN|PENDAHULUAN|PEMBAHASAN|PENUTUP|BAB\s+(?:I|II|III|IV|1|2|3|4)(?:\b|[:.\s-])|\d+\.\d+(?:\.\d+)?(?:\s|$))/i;
const COVER_META_LINE_RE =
  /^(?:Disusun\s+untuk|Mata\s+Kuliah\s*[:：]|Dosen\s+Pengampu\s*[:：]|NIM\s*[:：]?|Nama\s*[:：]|PROGRAM\s+STUDI|PRODI|JURUSAN|FAKULTAS|UNIVERSITAS|INSTITUT|POLITEKNIK|SEKOLAH\s+TINGGI)\b/i;

export function mergeWrappedPdfLines(rawLines: string[], lineLeftX?: number[]): string[] {
  const entries: { text: string; x?: number }[] = [];
  rawLines.forEach((raw, idx) => {
    const trimmed = raw.replace(/\s+/g, ' ').trim();
    if (!trimmed) return;
    entries.push({ text: trimmed, x: lineLeftX?.[idx] });
  });

  if (entries.length === 0) return [];

  let normalLeftX: number | undefined;
  const longLineXs = entries
    .filter(e => e.text.length >= 40 && typeof e.x === 'number')
    .map(e => e.x as number);
  const allXs = entries
    .filter(e => typeof e.x === 'number')
    .map(e => e.x as number);
  const marginCandidates = longLineXs.length > 0 ? longLineXs : allXs;
  if (marginCandidates.length > 0) {
    const sorted = [...marginCandidates].sort((a, b) => a - b);
    normalLeftX = sorted[Math.floor(sorted.length * 0.1)];
  }

  const merged: { text: string; firstRaw: string; lastRaw: string; x?: number }[] = [];

  for (const curr of entries) {
    if (merged.length === 0) {
      merged.push({ text: curr.text, firstRaw: curr.text, lastRaw: curr.text, x: curr.x });
      continue;
    }

    const prev = merged[merged.length - 1];
    const isNimLine = (s: string) => /^(?:NIM\s*[:：]?\s*)?\d{8,15}$/i.test(s);
    const isKotaTahun = (s: string) => /^[A-Za-zÀ-ÿ\s.-]{2,40},\s*(?:19|20)\d{2}$/.test(s);

    let startsNewBlock =
      HEADING_BLOCK_RE.test(curr.text) ||
      HEADING_BLOCK_RE.test(prev.lastRaw) ||
      LIST_ITEM_START_RE.test(curr.text) ||
      COVER_META_LINE_RE.test(curr.text) ||
      COVER_META_LINE_RE.test(prev.lastRaw) ||
      isNimLine(curr.text) ||
      isNimLine(prev.lastRaw) ||
      TEMPAT_TANGGAL_RE.test(curr.text) ||
      TEMPAT_TANGGAL_RE.test(prev.lastRaw) ||
      isKotaTahun(curr.text) ||
      isKotaTahun(prev.lastRaw) ||
      TOC_ENTRY_TAIL_RE.test(curr.text) ||
      TOC_ENTRY_TAIL_RE.test(prev.lastRaw) ||
      (/\((?:19|20)\d{2}(?:,\s*[^)]*)?\)/.test(curr.text) && /[.?!")]$/.test(prev.text));

    if (!startsNewBlock && normalLeftX !== undefined && curr.x !== undefined && prev.x !== undefined) {
      const isCurrIndented = curr.x - normalLeftX > 12 && curr.x > prev.x + 8;
      if (isCurrIndented) {
        const isHangingListContinuation =
          LIST_ITEM_START_RE.test(prev.firstRaw) && !/[.?!:]$/.test(prev.text);
        if (!isHangingListContinuation) {
          startsNewBlock = true;
        }
      }
    }

    if (!startsNewBlock && /[.?!:]$/.test(prev.text)) {
      startsNewBlock = true;
    }

    if (startsNewBlock) {
      merged.push({ text: curr.text, firstRaw: curr.text, lastRaw: curr.text, x: curr.x });
    } else {
      prev.text = `${prev.text} ${curr.text}`;
      prev.lastRaw = curr.text;
      prev.x = curr.x;
    }
  }

  return merged.map(item => item.text);
}

async function extractLinesFromPdf(file: File): Promise<string[]> {
  const [pdfjsLib, { default: pdfWorkerUrl }, buffer] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    file.arrayBuffer(),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const rawLines: string[] = [];
  const rawLeftX: number[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const rows: PdfRow[] = [];

    for (const item of content.items) {
      if (!('str' in item) || typeof item.str !== 'string') continue;
      if (!item.str.trim()) continue;
      const x = Array.isArray(item.transform) ? Number(item.transform[4]) || 0 : 0;
      const y = Array.isArray(item.transform) ? Number(item.transform[5]) || 0 : 0;
      const width = typeof item.width === 'number' ? item.width : 0;

      const existingRow = rows.find(r => Math.abs(r.y - y) <= 3);
      if (existingRow) {
        existingRow.cells.push({ x, width, str: item.str });
      } else {
        rows.push({ y, cells: [{ x, width, str: item.str }] });
      }
    }

    rows.sort((a, b) => b.y - a.y);
    const minY = rows.length > 0 ? rows[rows.length - 1].y : 0;

    rows.forEach((row, idx) => {
      row.cells.sort((a, b) => a.x - b.x);
      let lineText = '';
      let prevEnd = -Infinity;
      for (const cell of row.cells) {
        const piece = cell.str;
        if (!lineText) {
          lineText = piece;
        } else {
          const gap = cell.x - prevEnd;
          const needsSpace =
            gap > 1.5 && !lineText.endsWith(' ') && !piece.startsWith(' ');
          lineText += (needsSpace ? ' ' : '') + piece;
        }
        prevEnd = cell.x + cell.width;
      }

      const trimmed = lineText.replace(/\s+/g, ' ').trim();
      if (!trimmed) return;

      const isBottomPosition = idx === rows.length - 1 || Math.abs(row.y - minY) <= 12;
      const isPageNumber = ARABIC_PAGE_RE.test(trimmed) || ROMAN_PAGE_RE.test(trimmed);
      if (isBottomPosition && isPageNumber) return;

      rawLines.push(trimmed);
      rawLeftX.push(row.cells[0]?.x ?? 0);
    });
  }

  return mergeWrappedPdfLines(rawLines, rawLeftX);
}

function isRealSectionHeading(line: string, pattern: RegExp): boolean {
  if (!pattern.test(line)) return false;
  if (TOC_ENTRY_TAIL_RE.test(line)) return false;
  if (/^BAB\s+(?:I|II|III|1|2|3)\b.*\s+\d+$/i.test(line)) return false;
  return true;
}

function appendListItem(list: string[], line: string): void {
  const match = line.match(LIST_ITEM_START_RE);
  if (match) {
    const cleaned = match[1].trim();
    if (cleaned) list.push(cleaned);
    return;
  }
  const trimmed = line.trim();
  if (!trimmed) return;
  if (list.length > 0) {
    list[list.length - 1] = `${list[list.length - 1]} ${trimmed}`;
  } else {
    list.push(trimmed);
  }
}

function parseCoverLines(coverLines: string[]): Partial<CoverMakalah> {
  const cover: Partial<CoverMakalah> = {};
  if (coverLines.length === 0) return cover;

  const isStopJudul = (line: string) =>
    /^Disusun\b/i.test(line) ||
    /^Mata\s+Kuliah\s*[:：]/i.test(line) ||
    /^Dosen\s+Pengampu\s*[:：]/i.test(line) ||
    /^DISUSUN\s+OLEH/i.test(line) ||
    /^OLEH\s*:?$/i.test(line) ||
    /^(?:PROGRAM\s+STUDI|FAKULTAS|UNIVERSITAS|INSTITUT|POLITEKNIK)/i.test(line);

  const makalahIdx = coverLines.findIndex(l => /^(?:MAKALAH|LAPORAN)\b/i.test(l));
  if (makalahIdx >= 0) {
    const firstLineRemainder = coverLines[makalahIdx].replace(/^(?:MAKALAH|LAPORAN)\s*[:-]?\s*/i, '').trim();
    const titleParts: string[] = [];
    if (firstLineRemainder) titleParts.push(firstLineRemainder);
    for (let i = makalahIdx + 1; i < coverLines.length; i++) {
      if (isStopJudul(coverLines[i])) break;
      titleParts.push(coverLines[i]);
    }
    if (titleParts.length > 0) {
      cover.judulMakalah = titleParts.join('\n');
    }
  }

  let disusunOlehIdx = -1;
  let institutionStartIdx = coverLines.length;

  for (let i = 0; i < coverLines.length; i++) {
    const line = coverLines[i];
    if (/^Disusun\b/i.test(line) && !cover.keteranganTugas) {
      cover.keteranganTugas = line;
    } else if (/^Mata\s+Kuliah\s*[:：]\s*(.+)$/i.test(line)) {
      cover.namaMataKuliah = line.replace(/^Mata\s+Kuliah\s*[:：]\s*/i, '').trim();
    } else if (/^Dosen\s+Pengampu\s*[:：]\s*(.+)$/i.test(line)) {
      cover.dosenPengampu = line.replace(/^Dosen\s+Pengampu\s*[:：]\s*/i, '').trim();
    } else if (/^(?:DISUSUN\s+OLEH|OLEH\s*:?)$/i.test(line)) {
      disusunOlehIdx = i;
    } else if (
      institutionStartIdx === coverLines.length &&
      i > Math.max(makalahIdx, disusunOlehIdx) &&
      /^(?:PROGRAM\s+STUDI|PRODI|JURUSAN|FAKULTAS|UNIVERSITAS|INSTITUT|POLITEKNIK|SEKOLAH\s+TINGGI)\b/i.test(line)
    ) {
      institutionStartIdx = i;
    }
  }

  // Penulis & NIM setelah DISUSUN OLEH
  if (disusunOlehIdx >= 0) {
    const authorLines = coverLines.slice(disusunOlehIdx + 1, institutionStartIdx);
    const penulisList: PenulisCover[] = [];
    for (let i = 0; i < authorLines.length; i++) {
      const curr = authorLines[i];
      if (/^[A-Za-zÀ-ÿ\s.-]+,\s*(?:19|20)\d{2}$/.test(curr)) {
        institutionStartIdx = Math.min(institutionStartIdx, disusunOlehIdx + 1 + i);
        break;
      }
      const sameLineMatch = curr.match(/^(.+?)\s*(?:[-–—|()]|NIM\s*[:：]?)\s*(\d{8,15})\)?$/i);
      if (sameLineMatch) {
        penulisList.push({
          id: buatId(),
          nama: sameLineMatch[1].trim(),
          nim: sameLineMatch[2].trim(),
        });
        continue;
      }
      const pureNim = curr.match(/^(?:NIM\s*[:：]?\s*)?(\d{8,15})$/i);
      if (pureNim) {
        if (penulisList.length > 0 && !penulisList[penulisList.length - 1].nim) {
          penulisList[penulisList.length - 1].nim = pureNim[1];
        }
        continue;
      }
      const next = authorLines[i + 1];
      const nextNim = next?.match(/^(?:NIM\s*[:：]?\s*)?(\d{8,15})$/i);
      if (nextNim) {
        penulisList.push({ id: buatId(), nama: curr, nim: nextNim[1] });
        i += 1;
      } else {
        penulisList.push({ id: buatId(), nama: curr, nim: '' });
      }
    }
    if (penulisList.length > 0) {
      cover.daftarPenulis = penulisList;
    }
  }

  // Program Studi, Fakultas, Universitas, Kota/Tahun di akhir cover
  const instLines = coverLines.slice(Math.min(institutionStartIdx, coverLines.length));
  for (const line of instLines) {
    if (/^(?:PROGRAM\s+STUDI|PRODI|JURUSAN)\b/i.test(line)) {
      cover.programStudi = line;
    } else if (/^FAKULTAS\b/i.test(line)) {
      cover.fakultas = line;
    } else if (/^(?:UNIVERSITAS|INSTITUT|POLITEKNIK|SEKOLAH\s+TINGGI)\b/i.test(line)) {
      cover.universitas = line;
    } else {
      const kotaTahunMatch = line.match(/^([A-Za-zÀ-ÿ\s.-]{2,40}),\s*((?:19|20)\d{2})$/);
      if (kotaTahunMatch) {
        cover.kota = kotaTahunMatch[1].trim();
        cover.tahun = parseInt(kotaTahunMatch[2], 10);
      } else if (/^(?:19|20)\d{2}$/.test(line)) {
        cover.tahun = parseInt(line, 10);
      }
    }
  }

  return cover;
}

function parseKataPengantarLines(kpLines: string[]): KataPengantar {
  if (kpLines.length === 0) {
    return { isiParagraf: [''], tempatTanggal: '', namaPenyusunTtd: '' };
  }

  let tempatIdx = -1;
  const searchStart = Math.max(0, kpLines.length - 5);
  for (let i = kpLines.length - 1; i >= searchStart; i--) {
    if (TEMPAT_TANGGAL_RE.test(kpLines[i])) {
      tempatIdx = i;
      break;
    }
  }

  if (tempatIdx >= 0) {
    const paragraf = kpLines.slice(0, tempatIdx);
    return {
      isiParagraf: paragraf.length > 0 ? paragraf : [''],
      tempatTanggal: kpLines[tempatIdx],
      namaPenyusunTtd: kpLines.slice(tempatIdx + 1).join('\n'),
    };
  }

  return {
    isiParagraf: kpLines,
    tempatTanggal: '',
    namaPenyusunTtd: '',
  };
}

function parseBab1Lines(bab1Lines: string[]): Bab1Pendahuluan {
  const latarBelakang: string[] = [];
  const rumusanMasalah: string[] = [];
  const tujuanPenulisan: string[] = [];

  let mode: 'latar' | 'rumusan' | 'tujuan' = 'latar';
  let startIndex = 0;
  if (bab1Lines.length > 0 && /^PENDAHULUAN$/i.test(bab1Lines[0])) {
    startIndex = 1;
  }

  for (let i = startIndex; i < bab1Lines.length; i++) {
    const line = bab1Lines[i];
    if (/^1\.1(?:\s|$)/.test(line)) {
      mode = 'latar';
      continue;
    }
    if (/^1\.2(?:\s|$)/.test(line)) {
      mode = 'rumusan';
      continue;
    }
    if (/^1\.3(?:\s|$)/.test(line)) {
      mode = 'tujuan';
      continue;
    }

    if (mode === 'latar') {
      latarBelakang.push(line);
    } else if (mode === 'rumusan') {
      appendListItem(rumusanMasalah, line);
    } else {
      appendListItem(tujuanPenulisan, line);
    }
  }

  return {
    latarBelakang: latarBelakang.length > 0 ? latarBelakang : [''],
    rumusanMasalah: rumusanMasalah.length > 0 ? rumusanMasalah : [''],
    tujuanPenulisan: tujuanPenulisan.length > 0 ? tujuanPenulisan : [''],
  };
}

function parseBab2Lines(bab2Lines: string[], headerLine?: string): Bab {
  let judulBab = 'Pembahasan';
  let startIndex = 0;

  if (headerLine) {
    const inlineTitle = headerLine.replace(/^BAB\s+(?:II|2)\s*[:.-]?\s*/i, '').trim();
    if (inlineTitle) {
      judulBab = inlineTitle === inlineTitle.toUpperCase() ? formatJudulSubbab(inlineTitle) : inlineTitle;
    }
  }

  if (
    bab2Lines.length > 0 &&
    !/^2\.\d+/.test(bab2Lines[0]) &&
    bab2Lines[0].length <= 80 &&
    (bab2Lines[0] === bab2Lines[0].toUpperCase() || /^PEMBAHASAN$/i.test(bab2Lines[0]))
  ) {
    const rawTitle = bab2Lines[0].trim();
    judulBab = rawTitle === rawTitle.toUpperCase() ? formatJudulSubbab(rawTitle) : rawTitle;
    startIndex = 1;
  }

  const subbabList: Subbab[] = [];
  const preSubbabParagraphs: string[] = [];
  let currentSubbab: Subbab | null = null;
  let currentSubSubbab: SubSubbab | null = null;

  for (let i = startIndex; i < bab2Lines.length; i++) {
    const line = bab2Lines[i];
    const subSubMatch = line.match(/^2\.\d+\.\d+\s+(.+)$/);
    if (subSubMatch) {
      if (!currentSubbab) {
        currentSubbab = {
          id: buatId(),
          judulSubbab: 'Pembahasan',
          isiParagraf: preSubbabParagraphs.splice(0),
          subSubbab: [],
        };
        subbabList.push(currentSubbab);
      }
      currentSubSubbab = {
        id: buatId(),
        judulSubSubbab: subSubMatch[1].trim(),
        isiParagraf: [],
      };
      currentSubbab.subSubbab = [...(currentSubbab.subSubbab || []), currentSubSubbab];
      continue;
    }

    const subMatch = line.match(/^2\.\d+\s+(.+)$/);
    if (subMatch) {
      currentSubSubbab = null;
      currentSubbab = {
        id: buatId(),
        judulSubbab: subMatch[1].trim(),
        isiParagraf: [],
        subSubbab: [],
      };
      subbabList.push(currentSubbab);
      continue;
    }

    if (currentSubSubbab) {
      currentSubSubbab.isiParagraf.push(line);
    } else if (currentSubbab) {
      currentSubbab.isiParagraf.push(line);
    } else {
      preSubbabParagraphs.push(line);
    }
  }

  if (subbabList.length === 0) {
    subbabList.push({
      id: buatId(),
      judulSubbab: 'Pembahasan',
      isiParagraf: preSubbabParagraphs.length > 0 ? preSubbabParagraphs : [''],
      subSubbab: [],
    });
  } else {
    if (preSubbabParagraphs.length > 0) {
      subbabList[0].isiParagraf = [...preSubbabParagraphs, ...subbabList[0].isiParagraf];
    }
    subbabList.forEach(sb => {
      if (sb.isiParagraf.length === 0) sb.isiParagraf = [''];
      (sb.subSubbab || []).forEach(ssb => {
        if (ssb.isiParagraf.length === 0) ssb.isiParagraf = [''];
      });
    });
  }

  return {
    id: 'bab2-root',
    nomorBab: 2,
    judulBab,
    subbab: subbabList,
  };
}

function parseBab3Lines(bab3Lines: string[]): Bab3Penutup {
  const kesimpulan: string[] = [];
  const saran: string[] = [];
  let mode: 'kesimpulan' | 'saran' = 'kesimpulan';
  let startIndex = 0;

  if (bab3Lines.length > 0 && /^PENUTUP$/i.test(bab3Lines[0])) {
    startIndex = 1;
  }

  for (let i = startIndex; i < bab3Lines.length; i++) {
    const line = bab3Lines[i];
    if (/^3\.1(?:\s|$)/.test(line)) {
      mode = 'kesimpulan';
      continue;
    }
    if (/^3\.2(?:\s|$)/.test(line)) {
      mode = 'saran';
      continue;
    }
    if (mode === 'kesimpulan') {
      kesimpulan.push(line);
    } else {
      appendListItem(saran, line);
    }
  }

  return {
    kesimpulan: kesimpulan.length > 0 ? kesimpulan : [''],
    saran: saran.length > 0 ? saran : [''],
  };
}

function parseDaftarPustakaLines(dpLines: string[]): Referensi[] {
  const YEAR_RE = /\(((?:19|20)\d{2})(?:,\s*[^)]*)?\)/;
  const mergedEntries: string[] = [];

  for (const line of dpLines) {
    if (YEAR_RE.test(line) || mergedEntries.length === 0) {
      mergedEntries.push(line);
    } else {
      mergedEntries[mergedEntries.length - 1] += ' ' + line;
    }
  }

  const refs: Referensi[] = [];
  for (const entry of mergedEntries) {
    const yearMatch = entry.match(YEAR_RE);
    if (!yearMatch || yearMatch.index === undefined) continue;

    const penulis = entry.slice(0, yearMatch.index).replace(/[.,\s]+$/, '').trim();
    const tahun = parseInt(yearMatch[1], 10);
    let rest = entry.slice(yearMatch.index + yearMatch[0].length).replace(/^[.\s]+/, '').trim();

    let doi: string | undefined;
    let url: string | undefined;

    const doiMatch = rest.match(/(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)(10\.\d{4,9}\/[^\s]+)/i);
    if (doiMatch) {
      doi = doiMatch[1].replace(/[.,;)]+$/, '');
      rest = rest.replace(doiMatch[0], '').trim();
    } else {
      const urlMatch = rest.match(/https?:\/\/[^\s]+/i);
      if (urlMatch) {
        url = urlMatch[0].replace(/[.,;)]+$/, '');
        rest = rest.replace(urlMatch[0], '').trim();
      }
    }

    rest = rest.replace(/\.\s*$/, '').trim();
    const firstPeriodIdx = rest.indexOf('. ');
    const judul = (firstPeriodIdx > 0 ? rest.slice(0, firstPeriodIdx) : rest).replace(/\.\s*$/, '').trim();
    const tail = firstPeriodIdx > 0 ? rest.slice(firstPeriodIdx + 2).trim() : '';

    let jenisSumber: JenisSumber = 'buku';
    if (doi) {
      jenisSumber = 'jurnal';
    } else if (url) {
      jenisSumber = 'website';
    }

    refs.push({
      id: buatId(),
      jenisSumber,
      penulis: penulis || 'Anonim',
      tahun,
      judul: judul || entry,
      ...(jenisSumber === 'jurnal' && tail ? { namaJurnal: tail } : {}),
      ...(jenisSumber !== 'jurnal' && tail ? { penerbit: tail } : {}),
      ...(doi ? { doi } : {}),
      ...(url ? { url } : {}),
    });
  }

  return refs;
}

function parseLampiranLines(lampLines: string[]): Lampiran[] {
  if (lampLines.length === 0) return [];
  const items: Lampiran[] = [];
  let currentTitle = '';
  let currentNotes: string[] = [];

  const flush = () => {
    if (!currentTitle && currentNotes.length === 0) return;
    items.push({
      id: buatId(),
      judulLampiran: currentTitle || `Lampiran ${items.length + 1}`,
      keterangan: currentNotes.join('\n'),
      tipeFile: 'dokumen',
    });
    currentTitle = '';
    currentNotes = [];
  };

  for (const line of lampLines) {
    const numberedMatch = line.match(/^(?:Lampiran\s+)?(\d+)[.)]\s+(.+)$/i);
    if (numberedMatch) {
      flush();
      currentTitle = numberedMatch[2].trim();
    } else {
      currentNotes.push(line);
    }
  }
  flush();

  return items;
}

export function parseLinesToMakalah(lines: string[]): Partial<DokumentasiMakalah> {
  const cleaned = lines.map(l => l.trim()).filter(Boolean);
  if (cleaned.length === 0) return {};

  const hasBab1 = cleaned.some(l => isRealSectionHeading(l, BAB1_RE));
  if (!hasBab1) {
    return {
      bab1: {
        latarBelakang: cleaned,
        rumusanMasalah: [''],
        tujuanPenulisan: [''],
      },
    };
  }

  type SectionName = 'cover' | 'kataPengantar' | 'bab1' | 'bab2' | 'bab3' | 'daftarPustaka' | 'lampiran';
  let currentSection: SectionName = 'cover';
  let skippingToc = false;
  let bab2HeaderLine: string | undefined;

  const buckets: Record<SectionName, string[]> = {
    cover: [],
    kataPengantar: [],
    bab1: [],
    bab2: [],
    bab3: [],
    daftarPustaka: [],
    lampiran: [],
  };

  for (const line of cleaned) {
    if (skippingToc) {
      if (isRealSectionHeading(line, BAB1_RE)) {
        skippingToc = false;
        currentSection = 'bab1';
        continue;
      }
      if (/^1\.1(?:\s|$)/.test(line) && !TOC_ENTRY_TAIL_RE.test(line) && !/\s+\d{1,4}$/.test(line)) {
        skippingToc = false;
        currentSection = 'bab1';
        buckets.bab1.push(line);
        continue;
      }
      continue;
    }

    if (DAFTAR_ISI_RE.test(line)) {
      skippingToc = true;
      continue;
    }
    if (KATA_PENGANTAR_RE.test(line)) {
      currentSection = 'kataPengantar';
      continue;
    }
    if (isRealSectionHeading(line, BAB1_RE)) {
      currentSection = 'bab1';
      continue;
    }
    if (isRealSectionHeading(line, BAB2_RE)) {
      currentSection = 'bab2';
      bab2HeaderLine = line;
      continue;
    }
    if (isRealSectionHeading(line, BAB3_RE)) {
      currentSection = 'bab3';
      continue;
    }
    if (DAFTAR_PUSTAKA_RE.test(line)) {
      currentSection = 'daftarPustaka';
      continue;
    }
    if (LAMPIRAN_RE.test(line)) {
      currentSection = 'lampiran';
      continue;
    }

    buckets[currentSection].push(line);
  }

  const result: Partial<DokumentasiMakalah> = {};

  if (buckets.cover.length > 0) {
    const parsedCover = parseCoverLines(buckets.cover);
    if (Object.keys(parsedCover).length > 0) {
      result.cover = parsedCover as CoverMakalah;
    }
  }
  if (buckets.kataPengantar.length > 0) {
    result.kataPengantar = parseKataPengantarLines(buckets.kataPengantar);
  }
  if (buckets.bab1.length > 0) {
    result.bab1 = parseBab1Lines(buckets.bab1);
  }
  if (buckets.bab2.length > 0) {
    result.bab2 = parseBab2Lines(buckets.bab2, bab2HeaderLine);
  }
  if (buckets.bab3.length > 0) {
    result.bab3 = parseBab3Lines(buckets.bab3);
  }
  if (buckets.daftarPustaka.length > 0) {
    const refs = parseDaftarPustakaLines(buckets.daftarPustaka);
    if (refs.length > 0) result.daftarPustaka = refs;
  }
  if (buckets.lampiran.length > 0) {
    const lamps = parseLampiranLines(buckets.lampiran);
    if (lamps.length > 0) result.lampiran = lamps;
  }

  return result;
}

function buildImportSummary(data: Partial<DokumentasiMakalah>): string {
  const parts: string[] = [];
  if (data.cover && (data.cover.judulMakalah || data.cover.namaMataKuliah || data.cover.daftarPenulis?.length)) {
    parts.push('Cover');
  }
  if (data.kataPengantar && data.kataPengantar.isiParagraf.some(p => p.trim())) {
    parts.push('Kata Pengantar');
  }
  if (data.bab1) {
    parts.push('Bab I');
  }
  if (data.bab2) {
    const subCount = data.bab2.subbab?.length ?? 0;
    parts.push(subCount > 0 ? `Bab II (${subCount} subbab)` : 'Bab II');
  }
  if (data.bab3) {
    parts.push('Bab III');
  }
  if (data.daftarPustaka && data.daftarPustaka.length > 0) {
    parts.push(`Daftar Pustaka (${data.daftarPustaka.length} referensi)`);
  }
  if (data.lampiran && data.lampiran.length > 0) {
    parts.push(`Lampiran (${data.lampiran.length} item)`);
  }

  if (parts.length === 0) {
    return 'Tidak ada teks yang dapat diekstrak dari dokumen.';
  }
  return `Berhasil mengimpor: ${parts.join(', ')}.`;
}

export async function importMakalahFromFile(
  file: File
): Promise<{ data: Partial<DokumentasiMakalah>; summary: string }> {
  const name = file.name.toLowerCase();
  const isDocx =
    name.endsWith('.docx') ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const isPdf = name.endsWith('.pdf') || file.type === 'application/pdf';

  if (!isDocx && !isPdf) {
    throw new Error('Format file tidak didukung. Pilih file .docx atau .pdf.');
  }

  const lines = isDocx ? await extractLinesFromDocx(file) : await extractLinesFromPdf(file);
  if (lines.length === 0) {
    throw new Error('Dokumen tidak mengandung teks yang dapat diekstrak (mungkin berupa gambar hasil scan).');
  }

  const data = parseLinesToMakalah(lines);
  return {
    data,
    summary: buildImportSummary(data),
  };
}
