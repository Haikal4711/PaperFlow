import React, { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type {
  DokumentasiMakalah,
  CoverMakalah,
  KataPengantar,
  Bab1Pendahuluan,
  Bab,
  Bab3Penutup,
  Referensi,
  Lampiran,
  JenisDokumen,
} from '../types/paper';
import {
  formatJudulCover,
  formatJudulSubbab,
  formatApa7,
  urutkanDaftarPustaka,
} from '../utils/formatter';
import {
  buildToc,
  buildDaftarGambar,
  buildDaftarTabel,
  toRoman,
  subSubbabTerlihat,
  getBabLandasanTeori,
} from '../utils/toc';
import type { DaftarMediaItem, TocItem } from '../utils/toc';
import './PaperPreview.css';

// ============================================
// Pagination Engine (2-pass measurement)
// ============================================
interface PaginatableBlock {
  key: string;
  keepWithNext?: boolean;
  breakBefore?: boolean;
}

function paginateBlockList<T extends PaginatableBlock>(
  blocks: T[],
  heights: Record<string, number>,
  maxHeight: number,
): T[][] {
  if (blocks.length === 0) return [];
  const safeMaxHeight = Math.max(100, maxHeight);
  const pages: T[][] = [];
  let currentPage: T[] = [];
  let currentHeight = 0;

  let i = 0;
  while (i < blocks.length) {
    const block = blocks[i];

    if (block.breakBefore && currentPage.length > 0) {
      pages.push(currentPage);
      currentPage = [];
      currentHeight = 0;
    }

    // Gabungkan blok berantai dengan keepWithNext agar judul tidak pernah tertinggal sendirian di bawah halaman
    let groupEnd = i;
    let groupHeight = heights[block.key] ?? 0;
    while (
      blocks[groupEnd].keepWithNext &&
      groupEnd + 1 < blocks.length &&
      !blocks[groupEnd + 1].breakBefore
    ) {
      groupEnd += 1;
      groupHeight += heights[blocks[groupEnd].key] ?? 0;
    }

    const blockHeight = heights[block.key] ?? 0;

    if (currentPage.length > 0 && currentHeight + groupHeight > safeMaxHeight) {
      pages.push(currentPage);
      currentPage = [];
      currentHeight = 0;
      continue;
    }

    // Jika halaman kosong namun blok keepWithNext + blok besar berikutnya melebihi 1 halaman penuh,
    // jaga agar judul tetap bersatu dengan elemen besarnya di halaman yang sama
    if (currentPage.length === 0 && groupEnd > i && groupHeight > safeMaxHeight) {
      for (let k = i; k <= groupEnd; k++) {
        const h = heights[blocks[k].key] ?? 0;
        const isFirst = currentPage.length === 0;
        currentPage.push(blocks[k]);
        currentHeight = isFirst ? Math.max(h, currentHeight) : currentHeight + h;
      }
      i = groupEnd + 1;
      continue;
    }

    currentPage.push(block);
    currentHeight =
      currentPage.length === 1
        ? Math.max(blockHeight, currentHeight + blockHeight)
        : currentHeight + blockHeight;
    i += 1;
  }

  if (currentPage.length > 0) {
    pages.push(currentPage);
  }

  return pages;
}

interface MeasuredBlock extends PaginatableBlock {
  anchorIds?: string[];
  render: (onMediaLoad?: () => void) => React.ReactNode;
}

interface SectionSpec {
  key: string;
  firstPageId?: string;
  className: string;
  blocks: MeasuredBlock[];
}

interface RenderedPage {
  key: string;
  id?: string;
  className: string;
  pageNumber: string;
  blockKeys: string[];
}

interface PaginationSnapshot {
  frontPages: RenderedPage[];
  mainPages: RenderedPage[];
  anchorPages: Record<string, string>;
}

// ============================================
// Komponen Halaman A4 (Wrapper)
// ============================================
interface A4PageProps {
  children: React.ReactNode;
  pageNumber?: string | number;
  showPageNumber?: boolean;
  className?: string;
  id?: string;
}

function A4Page({ children, pageNumber, showPageNumber = true, className = '', id }: A4PageProps) {
  const hasFooter = showPageNumber && pageNumber !== undefined && pageNumber !== '';

  return (
    <div id={id} className={`a4-page paper-sheet ${className}`} data-page={pageNumber}>
      <div className="a4-content">{children}</div>
      {hasFooter && (
        <footer className="page-footer">
          <div className="page-number">{pageNumber}</div>
        </footer>
      )}
    </div>
  );
}

// ============================================
// Halaman Cover (Selalu 1 halaman tetap tanpa nomor)
// ============================================
function CoverPage({ data, jenisDokumen }: { data: CoverMakalah; jenisDokumen?: JenisDokumen }) {
  return (
    <A4Page id="page-cover" pageNumber="" showPageNumber={false} className="cover-page">
      <div className="cover-container">
        <p className="cover-doc-type">{jenisDokumen === 'laporan' ? 'LAPORAN' : 'MAKALAH'}</p>
        <h1 className="cover-title">{formatJudulCover(data?.judulMakalah ?? '')}</h1>

        <div className="cover-logo-area">
          {data?.logoUrl ? (
            <img
              src={data.logoUrl}
              alt="Logo Universitas"
              className="cover-logo"
              style={{
                width: `${typeof data.logoWidthCm === 'number' && Number.isFinite(data.logoWidthCm) ? data.logoWidthCm : 3.8}cm`,
                height: 'auto',
              }}
            />
          ) : (
            <div className="cover-logo-placeholder">
              <svg viewBox="0 0 100 100" className="logo-emblem" aria-hidden="true">
                <circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" strokeWidth="2" />
                <path d="M30 50 L50 30 L70 50 L50 70 Z" fill="none" stroke="currentColor" strokeWidth="2" />
                <circle cx="50" cy="50" r="15" fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              <span className="logo-text">LOGO<br />UNIVERSITAS</span>
            </div>
          )}
        </div>

        <div className="cover-meta">
          <p>{data?.keteranganTugas ?? ''}</p>
          {data?.namaMataKuliah && <p>Mata Kuliah : {data.namaMataKuliah}</p>}
          {data?.dosenPengampu && <p>Dosen Pengampu : {data.dosenPengampu}</p>}
        </div>

        <div className="cover-penulis">
          <p className="cover-label">DISUSUN OLEH</p>
          {(data?.daftarPenulis || []).map((penulis, idx) => (
            <p key={idx} className="cover-penulis-nama">
              {penulis?.nama ?? ''}<br />
              <span className="cover-nim">{penulis?.nim ?? ''}</span>
            </p>
          ))}
        </div>

        <div className="cover-univ">
          <p>{(data?.programStudi ?? '').toUpperCase()}</p>
          <p>{(data?.fakultas ?? '').toUpperCase()}</p>
          <p>{(data?.universitas ?? '').toUpperCase()}</p>
          <p>{(data?.kota ?? '').trim() ? `${(data?.kota ?? '').trim().toUpperCase()}, ${data?.tahun ?? ''}` : (data?.tahun ?? '')}</p>
        </div>
      </div>
    </A4Page>
  );
}

// ============================================
// Pembangun Blok Terukur untuk Setiap Bagian Dokumen
// ============================================
function splitParagraphLines(items: string[] | undefined): string[] {
  return (items || [])
    .flatMap((text) => (text ?? '').split('\n'))
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

function splitNumberedItems(items: string[] | undefined): string[] {
  return (items || [])
    .filter((item) => typeof item === 'string' && item.trim() !== '')
    .map((item) => item.trim());
}

function buildKataPengantarBlocks(data: KataPengantar): MeasuredBlock[] {
  const blocks: MeasuredBlock[] = [
    {
      key: 'kp-title',
      keepWithNext: true,
      anchorIds: ['kp'],
      render: () => <h2 className="section-title">KATA PENGANTAR</h2>,
    },
  ];

  splitParagraphLines(data.isiParagraf).forEach((line, idx) => {
    blocks.push({
      key: `kp-p-${idx}`,
      render: () => <p className="doc-paragraph">{line}</p>,
    });
  });

  if (data.tempatTanggal || data.namaPenyusunTtd) {
    blocks.push({
      key: 'kp-ttd',
      render: () => (
        <div className="ttd-area">
          <p>{data.tempatTanggal}</p>
          <p className="ttd-nama">{data.namaPenyusunTtd}</p>
        </div>
      ),
    });
  }

  return blocks;
}

function buildTocBlocks(toc: TocItem[]): MeasuredBlock[] {
  const blocks: MeasuredBlock[] = [
    {
      key: 'toc-title',
      keepWithNext: true,
      anchorIds: ['toc'],
      render: () => <h2 className="section-title">DAFTAR ISI</h2>,
    },
  ];

  toc.forEach((item, idx) => {
    const levelClass =
      item.level <= 1
        ? 'toc-level-main'
        : item.level === 2
          ? 'toc-level-sub'
          : 'toc-level-subsub';
    blocks.push({
      key: `toc-item-${idx}`,
      render: () => (
        <div
          className={`toc-item level-${item.level} ${levelClass} ${item.isHeading || item.level <= 1 ? 'toc-heading' : ''}`}
        >
          <div className="toc-left">
            <span className="toc-title">{item.label}</span>
          </div>
          <span className="toc-page">{item.page}</span>
        </div>
      ),
    });
  });

  return blocks;
}

function buildDaftarMediaBlocks(
  sectionKey: string,
  title: string,
  anchorId: string,
  items: DaftarMediaItem[],
): MeasuredBlock[] {
  const blocks: MeasuredBlock[] = [
    {
      key: `${sectionKey}-title`,
      keepWithNext: true,
      anchorIds: [anchorId],
      render: () => <h2 className="section-title">{title}</h2>,
    },
  ];

  items.forEach((item) => {
    blocks.push({
      key: `${sectionKey}-item-${item.id}`,
      render: () => (
        <div className="toc-item toc-level-main">
          <div className="toc-left">
            <span className="toc-title">
              <strong>{item.nomor}.</strong> {item.caption}
            </span>
          </div>
          <span className="toc-page">{item.page}</span>
        </div>
      ),
    });
  });

  return blocks;
}

function buildBab1Blocks(data: Bab1Pendahuluan): MeasuredBlock[] {
  const blocks: MeasuredBlock[] = [
    {
      key: 'bab1-title',
      keepWithNext: true,
      anchorIds: ['bab1'],
      render: () => <h2 className="bab-title">BAB I</h2>,
    },
    {
      key: 'bab1-subtitle',
      keepWithNext: true,
      render: () => <h2 className="bab-title-sub">PENDAHULUAN</h2>,
    },
    {
      key: 'bab1-1.1-title',
      keepWithNext: true,
      anchorIds: ['bab1-1.1'],
      render: () => <h3 className="subbab-title">1.1  Latar Belakang</h3>,
    },
  ];

  splitParagraphLines(data.latarBelakang).forEach((line, idx) => {
    blocks.push({
      key: `bab1-lb-${idx}`,
      render: () => <p className="doc-paragraph">{line}</p>,
    });
  });

  blocks.push({
    key: 'bab1-1.2-title',
    keepWithNext: true,
    anchorIds: ['bab1-1.2'],
    render: () => <h3 className="subbab-title">1.2  Rumusan Masalah</h3>,
  });

  splitNumberedItems(data.rumusanMasalah).forEach((item, idx) => {
    blocks.push({
      key: `bab1-rm-${idx}`,
      render: () => (
        <p className="doc-paragraph numbered-item">
          <span className="item-number">{idx + 1}.</span>
          {item}
        </p>
      ),
    });
  });

  blocks.push({
    key: 'bab1-1.3-title',
    keepWithNext: true,
    anchorIds: ['bab1-1.3'],
    render: () => <h3 className="subbab-title">1.3  Tujuan Penulisan</h3>,
  });

  splitNumberedItems(data.tujuanPenulisan).forEach((item, idx) => {
    blocks.push({
      key: `bab1-tp-${idx}`,
      render: () => (
        <p className="doc-paragraph numbered-item">
          <span className="item-number">{idx + 1}.</span>
          {item}
        </p>
      ),
    });
  });

  return blocks;
}

function buildBabDinamisBlocks(
  data: Bab,
  babNum: number,
  defaultTitle: string,
): MeasuredBlock[] {
  const roman = toRoman(babNum).toUpperCase();
  const judulBab = (data?.judulBab || defaultTitle || '').toUpperCase();
  const subbabList = Array.isArray(data?.subbab) ? data.subbab : [];

  const blocks: MeasuredBlock[] = [
    {
      key: `bab${babNum}-title`,
      keepWithNext: true,
      anchorIds: [`bab${babNum}`],
      render: () => <h2 className="bab-title">BAB {roman}</h2>,
    },
    {
      key: `bab${babNum}-subtitle`,
      keepWithNext: true,
      render: () => <h2 className="bab-title-sub">{judulBab}</h2>,
    },
  ];

  let imgCounter = 0;
  let tblCounter = 0;

  subbabList.forEach((subbab, subIdx) => {
    const subbabNum = `${babNum}.${subIdx + 1}`;
    const subSubbabList = subSubbabTerlihat(subbab);
    const gambarList = subbab.gambar || [];
    const tabelList = subbab.tabel || [];

    blocks.push({
      key: `bab${babNum}-sub-${subIdx}-title`,
      keepWithNext: true,
      breakBefore: subIdx > 0, // Selaras dengan pageBreakBefore: subIdx > 0 di exportDocx.ts
      anchorIds: [`bab${babNum}-sub-${subIdx}`],
      render: () => (
        <h3 className="subbab-title">
          {subbabNum}  {formatJudulSubbab(subbab.judulSubbab)}
        </h3>
      ),
    });

    splitParagraphLines(subbab.isiParagraf).forEach((line, pIdx) => {
      blocks.push({
        key: `bab${babNum}-sub-${subIdx}-p-${pIdx}`,
        render: () => <p className="doc-paragraph">{line}</p>,
      });
    });

    gambarList.forEach((img) => {
      imgCounter += 1;
      const numLabel = `Gambar ${babNum}.${imgCounter}`;
      const widthPct = Math.min(100, Math.max(25, img.widthPercent || 65));
      const aspectRatioStyle =
        typeof img.aspectRatio === 'number' && Number.isFinite(img.aspectRatio) && img.aspectRatio > 0
          ? String(img.aspectRatio)
          : undefined;

      blocks.push({
        key: `bab${babNum}-img-${img.id}`,
        anchorIds: [`img-${img.id}`],
        render: (onMediaLoad) => (
          <figure className="bab-figure">
            <img
              src={img.dataUrl}
              alt={img.caption || numLabel}
              className="bab-figure-img"
              onLoad={onMediaLoad}
              style={{
                width: `${widthPct}%`,
                height: 'auto',
                aspectRatio: aspectRatioStyle,
              }}
            />
            <figcaption className="bab-figure-caption">
              <strong>{numLabel}.</strong>
              {img.caption ? ` ${img.caption}` : ''}
            </figcaption>
          </figure>
        ),
      });
    });

    tabelList.forEach((tbl) => {
      tblCounter += 1;
      const numLabel = `Tabel ${babNum}.${tblCounter}`;
      const headers = tbl.headers && tbl.headers.length > 0 ? tbl.headers : ['Kolom 1'];

      blocks.push({
        key: `bab${babNum}-tbl-${tbl.id}-caption`,
        keepWithNext: true,
        anchorIds: [`tbl-${tbl.id}`],
        render: () => (
          <p className="bab-table-caption">
            <strong>{numLabel}.</strong>
            {tbl.caption ? ` ${tbl.caption}` : ''}
          </p>
        ),
      });

      blocks.push({
        key: `bab${babNum}-tbl-${tbl.id}-body`,
        render: () => (
          <div className="bab-table-block">
            <table className="bab-academic-table">
              <thead>
                <tr>
                  {headers.map((header, hIdx) => (
                    <th key={hIdx}>{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(tbl.rows || []).map((row, rIdx) => (
                  <tr key={rIdx}>
                    {headers.map((_, cIdx) => (
                      <td key={cIdx}>{row?.[cIdx] ?? ''}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ),
      });
    });

    subSubbabList.forEach((subSubbab, ssIdx) => {
      blocks.push({
        key: `bab${babNum}-sub-${subIdx}-ss-${ssIdx}-title`,
        keepWithNext: true,
        anchorIds: [`bab${babNum}-sub-${subIdx}-ss-${ssIdx}`],
        render: () => (
          <h4 className="subsubbab-title">
            {subbabNum}.{ssIdx + 1}  {formatJudulSubbab(subSubbab.judulSubSubbab)}
          </h4>
        ),
      });

      splitParagraphLines(subSubbab.isiParagraf).forEach((line, pIdx) => {
        blocks.push({
          key: `bab${babNum}-sub-${subIdx}-ss-${ssIdx}-p-${pIdx}`,
          render: () => <p className="doc-paragraph">{line}</p>,
        });
      });
    });
  });

  return blocks;
}

function buildBabPenutupBlocks(data: Bab3Penutup, nomorBab: number): MeasuredBlock[] {
  const roman = toRoman(nomorBab).toUpperCase();
  const blocks: MeasuredBlock[] = [
    {
      key: `bab${nomorBab}-title`,
      keepWithNext: true,
      anchorIds: [`bab${nomorBab}`],
      render: () => <h2 className="bab-title">BAB {roman}</h2>,
    },
    {
      key: `bab${nomorBab}-subtitle`,
      keepWithNext: true,
      render: () => <h2 className="bab-title-sub">PENUTUP</h2>,
    },
    {
      key: `bab${nomorBab}-1-title`,
      keepWithNext: true,
      anchorIds: [`bab${nomorBab}-1`],
      render: () => <h3 className="subbab-title">{nomorBab}.1  Kesimpulan</h3>,
    },
  ];

  splitParagraphLines(data.kesimpulan).forEach((line, idx) => {
    blocks.push({
      key: `bab${nomorBab}-kes-${idx}`,
      render: () => <p className="doc-paragraph">{line}</p>,
    });
  });

  blocks.push({
    key: `bab${nomorBab}-2-title`,
    keepWithNext: true,
    anchorIds: [`bab${nomorBab}-2`],
    render: () => <h3 className="subbab-title">{nomorBab}.2  Saran</h3>,
  });

  splitNumberedItems(data.saran).forEach((item, idx) => {
    blocks.push({
      key: `bab${nomorBab}-saran-${idx}`,
      render: () => (
        <p className="doc-paragraph numbered-item">
          <span className="item-number">{idx + 1}.</span>
          {item}
        </p>
      ),
    });
  });

  return blocks;
}

function buildDaftarPustakaBlocks(refs: Referensi[]): MeasuredBlock[] {
  const sortedRefs = urutkanDaftarPustaka(refs);
  const blocks: MeasuredBlock[] = [
    {
      key: 'dp-title',
      keepWithNext: true,
      anchorIds: ['dp'],
      render: () => <h2 className="section-title">DAFTAR PUSTAKA</h2>,
    },
  ];

  sortedRefs.forEach((ref) => {
    blocks.push({
      key: `dp-ref-${ref.id}`,
      render: () => (
        <div className="reference-item" dangerouslySetInnerHTML={{ __html: formatApa7(ref) }} />
      ),
    });
  });

  return blocks;
}

function buildLampiranBlocks(lampiran: Lampiran[]): MeasuredBlock[] {
  const blocks: MeasuredBlock[] = [
    {
      key: 'lamp-title',
      keepWithNext: true,
      anchorIds: ['lamp'],
      render: () => <h2 className="section-title">LAMPIRAN</h2>,
    },
  ];

  lampiran.forEach((item, idx) => {
    blocks.push({
      key: `lamp-item-${item.id}`,
      render: (onMediaLoad) => (
        <div className="lampiran-item">
          <h3 className="lampiran-title">
            {idx + 1}. {item.judulLampiran}
          </h3>
          {splitParagraphLines([item.keterangan || '']).map((line, lineIdx) => (
            <p key={lineIdx} className="doc-paragraph">
              {line}
            </p>
          ))}
          {item.gambarUrl && (
            <div className="lampiran-gambar">
              <img src={item.gambarUrl} alt={item.judulLampiran} onLoad={onMediaLoad} />
            </div>
          )}
        </div>
      ),
    });
  });

  return blocks;
}

// ============================================
// Sinkronisasi TOC, Daftar Gambar & Daftar Tabel dengan Halaman Aktual
// ============================================
function resolveDynamicToc(
  data: DokumentasiMakalah,
  anchorPages: Record<string, string>,
): TocItem[] {
  const fallback = buildToc(data);
  if (Object.keys(anchorPages).length === 0) return fallback;

  const isLaporan = data.jenisDokumen === 'laporan';
  const hasKataPengantar = data.kataPengantar?.aktif !== false;
  const hasDaftarGambar = buildDaftarGambar(data).length > 0;
  const hasDaftarTabel = buildDaftarTabel(data).length > 0;

  const fallbackPage = (label: string) =>
    fallback.find((t) => t.label === label)?.page ?? '1';

  const toc: TocItem[] = [];
  if (hasKataPengantar) {
    toc.push({
      label: 'KATA PENGANTAR',
      page: anchorPages['kp'] ?? fallbackPage('KATA PENGANTAR'),
      level: 0,
      isHeading: true,
    });
  }
  toc.push({
    label: 'DAFTAR ISI',
    page: anchorPages['toc'] ?? fallbackPage('DAFTAR ISI'),
    level: 0,
    isHeading: true,
  });
  if (hasDaftarGambar) {
    toc.push({
      label: 'DAFTAR GAMBAR',
      page: anchorPages['dg'] ?? fallbackPage('DAFTAR GAMBAR'),
      level: 0,
      isHeading: true,
    });
  }
  if (hasDaftarTabel) {
    toc.push({
      label: 'DAFTAR TABEL',
      page: anchorPages['dt'] ?? fallbackPage('DAFTAR TABEL'),
      level: 0,
      isHeading: true,
    });
  }

  // BAB I
  toc.push({
    label: 'BAB I  PENDAHULUAN',
    page: anchorPages['bab1'] ?? fallbackPage('BAB I  PENDAHULUAN'),
    level: 1,
    isHeading: true,
  });
  toc.push({
    label: '1.1  Latar Belakang',
    page: anchorPages['bab1-1.1'] ?? fallbackPage('1.1  Latar Belakang'),
    level: 2,
  });
  toc.push({
    label: '1.2  Rumusan Masalah',
    page: anchorPages['bab1-1.2'] ?? fallbackPage('1.2  Rumusan Masalah'),
    level: 2,
  });
  toc.push({
    label: '1.3  Tujuan Penulisan',
    page: anchorPages['bab1-1.3'] ?? fallbackPage('1.3  Tujuan Penulisan'),
    level: 2,
  });

  const appendBabEntries = (bab: Bab, babNum: number, defaultTitle: string) => {
    const babLabel = `BAB ${toRoman(babNum).toUpperCase()}  ${(bab.judulBab || defaultTitle).toUpperCase()}`;
    toc.push({
      label: babLabel,
      page: anchorPages[`bab${babNum}`] ?? fallbackPage(babLabel),
      level: 1,
      isHeading: true,
    });

    (bab.subbab || []).forEach((subbab, subIdx) => {
      const subbabNum = `${babNum}.${subIdx + 1}`;
      const subLabel = `${subbabNum}  ${formatJudulSubbab(subbab.judulSubbab)}`;
      toc.push({
        label: subLabel,
        page: anchorPages[`bab${babNum}-sub-${subIdx}`] ?? fallbackPage(subLabel),
        level: 2,
      });

      subSubbabTerlihat(subbab).forEach((subSubbab, ssIdx) => {
        const ssLabel = `${subbabNum}.${ssIdx + 1}  ${formatJudulSubbab(subSubbab.judulSubSubbab)}`;
        toc.push({
          label: ssLabel,
          page: anchorPages[`bab${babNum}-sub-${subIdx}-ss-${ssIdx}`] ?? fallbackPage(ssLabel),
          level: 3,
        });
      });
    });
  };

  if (isLaporan) {
    appendBabEntries(getBabLandasanTeori(data), 2, 'Landasan Teori');
    appendBabEntries(data.bab2, 3, 'Pembahasan');
  } else {
    appendBabEntries(data.bab2, data.bab2.nomorBab, 'Pembahasan');
  }

  const penutupNum = isLaporan ? 4 : 3;
  const penutupLabel = `BAB ${toRoman(penutupNum).toUpperCase()}  PENUTUP`;
  toc.push({
    label: penutupLabel,
    page: anchorPages[`bab${penutupNum}`] ?? fallbackPage(penutupLabel),
    level: 1,
    isHeading: true,
  });
  toc.push({
    label: `${penutupNum}.1  Kesimpulan`,
    page: anchorPages[`bab${penutupNum}-1`] ?? fallbackPage(`${penutupNum}.1  Kesimpulan`),
    level: 2,
  });
  toc.push({
    label: `${penutupNum}.2  Saran`,
    page: anchorPages[`bab${penutupNum}-2`] ?? fallbackPage(`${penutupNum}.2  Saran`),
    level: 2,
  });

  toc.push({
    label: 'DAFTAR PUSTAKA',
    page: anchorPages['dp'] ?? fallbackPage('DAFTAR PUSTAKA'),
    level: 0,
    isHeading: true,
  });

  if (data.lampiran && data.lampiran.length > 0) {
    toc.push({
      label: 'LAMPIRAN',
      page: anchorPages['lamp'] ?? fallbackPage('LAMPIRAN'),
      level: 0,
      isHeading: true,
    });
  }

  return toc;
}

function resolveDynamicMedia(
  items: DaftarMediaItem[],
  prefix: 'img' | 'tbl',
  anchorPages: Record<string, string>,
): DaftarMediaItem[] {
  if (Object.keys(anchorPages).length === 0) return items;
  return items.map((item) => ({
    ...item,
    page: anchorPages[`${prefix}-${item.id}`] ?? item.page,
  }));
}

function paginateSections(
  frontSections: SectionSpec[],
  mainSections: SectionSpec[],
  heights: Record<string, number>,
  maxHeight: number,
): PaginationSnapshot {
  const anchorPages: Record<string, string> = {};
  const frontPages: RenderedPage[] = [];
  const mainPages: RenderedPage[] = [];

  let romanCounter = 1;
  frontSections.forEach((sec) => {
    const pagesOfSection = paginateBlockList(sec.blocks, heights, maxHeight);
    pagesOfSection.forEach((pageBlocks, pageIdx) => {
      const pageNumber = toRoman(romanCounter++);
      pageBlocks.forEach((b) => {
        b.anchorIds?.forEach((anchorId) => {
          anchorPages[anchorId] = pageNumber;
        });
      });
      frontPages.push({
        key: `${sec.key}-p-${pageIdx}`,
        id: pageIdx === 0 ? sec.firstPageId : undefined,
        className: sec.className,
        pageNumber,
        blockKeys: pageBlocks.map((b) => b.key),
      });
    });
  });

  let arabicCounter = 1;
  mainSections.forEach((sec) => {
    const pagesOfSection = paginateBlockList(sec.blocks, heights, maxHeight);
    pagesOfSection.forEach((pageBlocks, pageIdx) => {
      const pageNumber = String(arabicCounter++);
      pageBlocks.forEach((b) => {
        b.anchorIds?.forEach((anchorId) => {
          anchorPages[anchorId] = pageNumber;
        });
      });
      mainPages.push({
        key: `${sec.key}-p-${pageIdx}`,
        id: pageIdx === 0 ? sec.firstPageId : undefined,
        className: sec.className,
        pageNumber,
        blockKeys: pageBlocks.map((b) => b.key),
      });
    });
  });

  return { frontPages, mainPages, anchorPages };
}

function isSamePaginationSnapshot(a: PaginationSnapshot | null, b: PaginationSnapshot): boolean {
  if (!a) return false;
  if (a.frontPages.length !== b.frontPages.length || a.mainPages.length !== b.mainPages.length) {
    return false;
  }
  const samePages = (p1: RenderedPage[], p2: RenderedPage[]) =>
    p1.every((page, idx) => {
      const other = p2[idx];
      return (
        page.key === other.key &&
        page.pageNumber === other.pageNumber &&
        page.blockKeys.length === other.blockKeys.length &&
        page.blockKeys.every((k, bIdx) => k === other.blockKeys[bIdx])
      );
    });

  if (!samePages(a.frontPages, b.frontPages) || !samePages(a.mainPages, b.mainPages)) {
    return false;
  }

  const keysA = Object.keys(a.anchorPages);
  const keysB = Object.keys(b.anchorPages);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((k) => a.anchorPages[k] === b.anchorPages[k]);
}

function buildFallbackSnapshot(
  frontSections: SectionSpec[],
  mainSections: SectionSpec[],
): PaginationSnapshot {
  const giantHeights: Record<string, number> = {};
  const snapshot = paginateSections(frontSections, mainSections, giantHeights, 100000);
  // Pada fallback awal, subbab > 0 sudah otomatis terpisah lewat breakBefore: true
  return snapshot;
}

// ============================================
// KOMPONEN UTAMA: PaperPreview
// ============================================
interface PaperPreviewProps {
  data: DokumentasiMakalah;
  zoom?: number; // 0.5 - 1.2 (slider)
}

function PaperPreviewComponent({ data, zoom = 0.85 }: PaperPreviewProps) {
  const { pengaturan, cover, kataPengantar, bab1, bab2, bab3, daftarPustaka, lampiran, jenisDokumen } = data;
  const isLaporan = jenisDokumen === 'laporan';
  const babLandasanTeori = isLaporan ? getBabLandasanTeori(data) : null;
  const hasKataPengantar = kataPengantar?.aktif !== false;

  const [pagination, setPagination] = useState<PaginationSnapshot | null>(null);
  const [mediaVersion, setMediaVersion] = useState(0);
  const blockRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const heightProbeRef = useRef<HTMLDivElement>(null);

  const handleMediaLoad = useCallback(() => {
    setMediaVersion((v) => v + 1);
  }, []);

  const anchorPages = useMemo(() => pagination?.anchorPages ?? {}, [pagination]);

  const { frontSections, mainSections, blockMap } = useMemo(() => {
    const resolvedToc = resolveDynamicToc(data, anchorPages);
    const resolvedGambar = resolveDynamicMedia(buildDaftarGambar(data), 'img', anchorPages);
    const resolvedTabel = resolveDynamicMedia(buildDaftarTabel(data), 'tbl', anchorPages);

    const front: SectionSpec[] = [];
    if (hasKataPengantar) {
      front.push({
        key: 'kp',
        firstPageId: 'page-kata-pengantar',
        className: 'kata-pengantar-page',
        blocks: buildKataPengantarBlocks(kataPengantar),
      });
    }
    front.push({
      key: 'toc',
      firstPageId: 'page-daftar-isi',
      className: 'daftar-isi-page',
      blocks: buildTocBlocks(resolvedToc),
    });
    if (resolvedGambar.length > 0) {
      front.push({
        key: 'dg',
        firstPageId: 'page-daftar-gambar',
        className: 'daftar-isi-page',
        blocks: buildDaftarMediaBlocks('dg', 'DAFTAR GAMBAR', 'dg', resolvedGambar),
      });
    }
    if (resolvedTabel.length > 0) {
      front.push({
        key: 'dt',
        firstPageId: 'page-daftar-tabel',
        className: 'daftar-isi-page',
        blocks: buildDaftarMediaBlocks('dt', 'DAFTAR TABEL', 'dt', resolvedTabel),
      });
    }

    const main: SectionSpec[] = [
      {
        key: 'bab1',
        firstPageId: 'page-bab1',
        className: 'bab-page',
        blocks: buildBab1Blocks(bab1),
      },
    ];

    if (babLandasanTeori) {
      main.push({
        key: 'bab2-lt',
        firstPageId: 'page-bab2',
        className: 'bab-page',
        blocks: buildBabDinamisBlocks(babLandasanTeori, 2, 'Landasan Teori'),
      });
    }

    const pembahasanNum = isLaporan ? 3 : bab2.nomorBab;
    main.push({
      key: `bab${pembahasanNum}`,
      firstPageId: `page-bab${pembahasanNum}`,
      className: 'bab-page',
      blocks: buildBabDinamisBlocks(bab2, pembahasanNum, 'Pembahasan'),
    });

    const penutupNum = isLaporan ? 4 : 3;
    main.push({
      key: `bab${penutupNum}`,
      firstPageId: `page-bab${penutupNum}`,
      className: 'bab-page',
      blocks: buildBabPenutupBlocks(bab3, penutupNum),
    });

    main.push({
      key: 'dp',
      firstPageId: 'page-daftar-pustaka',
      className: 'daftar-pustaka-page',
      blocks: buildDaftarPustakaBlocks(daftarPustaka),
    });

    if (lampiran && lampiran.length > 0) {
      main.push({
        key: 'lamp',
        firstPageId: 'page-lampiran',
        className: 'lampiran-page',
        blocks: buildLampiranBlocks(lampiran),
      });
    }

    const map: Record<string, MeasuredBlock> = {};
    [...front, ...main].forEach((sec) => {
      sec.blocks.forEach((b) => {
        map[b.key] = b;
      });
    });

    return { frontSections: front, mainSections: main, blockMap: map };
  }, [
    data,
    anchorPages,
    hasKataPengantar,
    kataPengantar,
    bab1,
    babLandasanTeori,
    isLaporan,
    bab2,
    bab3,
    daftarPustaka,
    lampiran,
  ]);

  // Style dinamis untuk font & spacing
  const documentStyle: React.CSSProperties = useMemo(
    () => ({
      fontFamily: pengaturan?.fontFamily === 'Arial' ? '"Arial", sans-serif' : '"Times New Roman", serif',
      fontSize: `${pengaturan?.fontSize ?? 12}pt`,
      lineHeight: pengaturan?.lineHeight ?? 1.5,
    }),
    [pengaturan?.fontFamily, pengaturan?.fontSize, pengaturan?.lineHeight],
  );

  // Pass 2: ukur seluruh blok di sandbox lalu pecah ke halaman A4 presisi
  useLayoutEffect(() => {
    const probeHeight = heightProbeRef.current?.getBoundingClientRect().height ?? 0;
    const maxPrintableHeightPx = probeHeight > 100 ? probeHeight : (227 * 96) / 25.4;
    const usableHeight = Math.max(200, maxPrintableHeightPx - 10);

    const heights: Record<string, number> = {};
    [...frontSections, ...mainSections].forEach((sec) => {
      sec.blocks.forEach((b) => {
        const el = blockRefs.current[b.key];
        heights[b.key] = el ? el.getBoundingClientRect().height : 0;
      });
    });

    const nextSnapshot = paginateSections(frontSections, mainSections, heights, usableHeight);
    setPagination((prev) => (isSamePaginationSnapshot(prev, nextSnapshot) ? prev : nextSnapshot));
  }, [frontSections, mainSections, documentStyle, mediaVersion]);

  const activeSnapshot = useMemo(
    () => pagination ?? buildFallbackSnapshot(frontSections, mainSections),
    [pagination, frontSections, mainSections],
  );

  return (
    <>
      {/* Kontainer pengukuran tersembunyi di luar wrapper zoom */}
      <div className="a4-measure-sandbox" style={documentStyle} aria-hidden="true">
        <div ref={heightProbeRef} className="a4-measure-height-probe" />
        <div className="a4-measure-content">
          {[...frontSections, ...mainSections].flatMap((sec) =>
            sec.blocks.map((block) => (
              <div
                key={block.key}
                ref={(el) => {
                  blockRefs.current[block.key] = el;
                }}
                className="a4-measure-item"
              >
                {block.render(handleMediaLoad)}
              </div>
            )),
          )}
        </div>
      </div>

      {/* Panel Pratinjau Lembar A4 */}
      <div
        className="paper-preview"
        style={
          {
            ...documentStyle,
            zoom,
            transformOrigin: 'top center',
          } as React.CSSProperties
        }
      >
        {/* HALAMAN 1: COVER (tanpa nomor halaman) */}
        <CoverPage data={cover} jenisDokumen={jenisDokumen} />

        {/* FRONT MATTER (Kata Pengantar, Daftar Isi, Daftar Gambar, Daftar Tabel) */}
        {activeSnapshot.frontPages.map((page) => (
          <A4Page key={page.key} id={page.id} pageNumber={page.pageNumber} className={page.className}>
            {page.blockKeys.map((bKey) => {
              const block = blockMap[bKey];
              return block ? <React.Fragment key={bKey}>{block.render()}</React.Fragment> : null;
            })}
          </A4Page>
        ))}

        {/* MAIN MATTER (Bab I, Bab II/III, Bab Penutup, Daftar Pustaka, Lampiran) */}
        {activeSnapshot.mainPages.map((page) => (
          <A4Page key={page.key} id={page.id} pageNumber={page.pageNumber} className={page.className}>
            {page.blockKeys.map((bKey) => {
              const block = blockMap[bKey];
              return block ? <React.Fragment key={bKey}>{block.render()}</React.Fragment> : null;
            })}
          </A4Page>
        ))}
      </div>
    </>
  );
}

const PaperPreviewMemo = memo(PaperPreviewComponent);
export { PaperPreviewMemo as PaperPreview };
export default PaperPreviewMemo;
