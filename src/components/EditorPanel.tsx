import React, { useState, useCallback, useEffect, createContext, useContext, useRef } from 'react';
import { DEFAULT_PENGATURAN } from '../types/paper';
import type {
  DokumentasiMakalah,
  PengaturanDokumen,
  FontFamily,
  SpasiBaris,
  CoverMakalah,
  KataPengantar,
  Bab1Pendahuluan,
  Bab,
  Bab3Penutup,
  Referensi,
  Lampiran,
  JenisSumber,
  JenisDokumen,
  GambarBab2,
  TabelBab2,
} from '../types/paper';
import { formatJudulSubbab, buatId } from '../utils/formatter';
import { getBabLandasanTeori, toRoman } from '../utils/toc';
import { processUploadedImage } from '../utils/imageHelper';
import './EditorPanel.css';

// ============================================
// Komponen Input / Textarea dengan Tombol Bersihkan + Konfirmasi
// ============================================
type RequestClearFn = (fieldLabel: string, onConfirm: () => void) => void;
const ClearConfirmContext = createContext<RequestClearFn>(() => {});

interface SampleTrackingValue {
  sampleFieldKeys: Set<string>;
  onMarkFieldEdited: (fieldKey: string) => void;
}

const SampleTrackingContext = createContext<SampleTrackingValue>({
  sampleFieldKeys: new Set(),
  onMarkFieldEdited: () => {},
});

function useSampleTracking() {
  return useContext(SampleTrackingContext);
}

interface ClearableInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  fieldLabel: string;
  fieldKey: string;
  isSample?: boolean;
  onMarkEdited?: (fieldKey: string) => void;
  value: string;
  onClear: () => void;
}

function ClearableInput({
  fieldLabel,
  fieldKey,
  isSample,
  onMarkEdited,
  value,
  onClear,
  className = 'form-input',
  onChange,
  ...rest
}: ClearableInputProps) {
  const requestClear = useContext(ClearConfirmContext);
  return (
    <div className="clearable-field">
      {isSample && (
        <div className="clearable-field-header">
          <span className="sample-badge">TEKS CONTOH</span>
        </div>
      )}
      <input
        type="text"
        className={`${className}${isSample ? ' is-sample-field' : ''}`}
        value={value}
        onChange={e => {
          onMarkEdited?.(fieldKey);
          onChange?.(e);
        }}
        {...rest}
      />
      {value.length > 0 && (
        <div className="clearable-field-footer">
          <button
            type="button"
            className="btn-clear-field"
            onClick={() => requestClear(fieldLabel, () => {
              onMarkEdited?.(fieldKey);
              onClear();
            })}
          >
            Bersihkan
          </button>
        </div>
      )}
    </div>
  );
}

interface ClearableTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  fieldLabel: string;
  fieldKey: string;
  isSample?: boolean;
  onMarkEdited?: (fieldKey: string) => void;
  value: string;
  onClear: () => void;
}

function ClearableTextarea({
  fieldLabel,
  fieldKey,
  isSample,
  onMarkEdited,
  value,
  onClear,
  className = 'form-textarea',
  onChange,
  ...rest
}: ClearableTextareaProps) {
  const requestClear = useContext(ClearConfirmContext);
  return (
    <div className="clearable-field">
      {isSample && (
        <div className="clearable-field-header">
          <span className="sample-badge">TEKS CONTOH</span>
        </div>
      )}
      <textarea
        className={`${className}${isSample ? ' is-sample-field' : ''}`}
        value={value}
        onChange={e => {
          onMarkEdited?.(fieldKey);
          onChange?.(e);
        }}
        {...rest}
      />
      {value.length > 0 && (
        <div className="clearable-field-footer">
          <button
            type="button"
            className="btn-clear-field"
            onClick={() => requestClear(fieldLabel, () => {
              onMarkEdited?.(fieldKey);
              onClear();
            })}
          >
            Bersihkan
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================
// Tab Content Components (100% Controlled - No local state, no useEffect sync)
// ============================================

// Tahun saat ini untuk default form
const DEFAULT_TAHUN = new Date().getFullYear();

// ----- TAB 1: COVER & IDENTITAS -----
function CoverTab({
  data,
  onChange,
  jenisDokumen,
}: {
  data: CoverMakalah;
  onChange: (updated: CoverMakalah) => void;
  jenisDokumen?: JenisDokumen;
}) {
  const safeData: CoverMakalah = {
    judulMakalah: data?.judulMakalah ?? '',
    keteranganTugas: data?.keteranganTugas ?? '',
    namaMataKuliah: data?.namaMataKuliah ?? '',
    dosenPengampu: data?.dosenPengampu ?? '',
    logoUrl: data?.logoUrl ?? '',
    logoWidthCm:
      typeof data?.logoWidthCm === 'number' && Number.isFinite(data.logoWidthCm)
        ? Math.min(6.5, Math.max(2.0, data.logoWidthCm))
        : 3.8,
    logoAspectRatio:
      typeof data?.logoAspectRatio === 'number' && Number.isFinite(data.logoAspectRatio) && data.logoAspectRatio > 0
        ? data.logoAspectRatio
        : 1,
    daftarPenulis: Array.isArray(data?.daftarPenulis) && data.daftarPenulis.length > 0
      ? data.daftarPenulis
      : [{ id: 'penulis-1', nama: '', nim: '' }],
    programStudi: data?.programStudi ?? '',
    fakultas: data?.fakultas ?? '',
    universitas: data?.universitas ?? '',
    kota: data?.kota ?? '',
    tahun: data?.tahun ?? DEFAULT_TAHUN,
  };
  const docLabel = jenisDokumen === 'laporan' ? 'Laporan' : 'Makalah';
  const docLabelUpper = jenisDokumen === 'laporan' ? 'LAPORAN' : 'MAKALAH';
  const { sampleFieldKeys, onMarkFieldEdited } = useSampleTracking();
  const sampleProps = (fieldKey: string) => ({
    fieldKey,
    isSample: sampleFieldKeys.has(fieldKey),
    onMarkEdited: onMarkFieldEdited,
  });
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const { dataUrl, aspectRatio } = await processUploadedImage(file, 1200);
    onChange({
      ...safeData,
      logoUrl: dataUrl,
      logoAspectRatio: aspectRatio,
      logoWidthCm: safeData.logoWidthCm ?? 3.8,
    });
    e.target.value = '';
  };

  const removeLogo = () => {
    onChange({ ...safeData, logoUrl: '' });
  };

  const handlePenulisChange = (index: number, field: 'nama' | 'nim', value: string) => {
    const next = [...safeData.daftarPenulis];
    next[index] = { ...next[index], [field]: value };
    onChange({ ...safeData, daftarPenulis: next });
  };

  const addPenulis = () => {
    onChange({ ...safeData, daftarPenulis: [...safeData.daftarPenulis, { id: buatId(), nama: '', nim: '' }] });
  };

  const removePenulis = (index: number) => {
    if (safeData.daftarPenulis.length <= 1) return;
    const removed = safeData.daftarPenulis[index];
    const pid = removed?.id || String(index);
    onMarkFieldEdited(`cover.penulis.${pid}.nama`);
    onMarkFieldEdited(`cover.penulis.${pid}.nim`);
    onChange({ ...safeData, daftarPenulis: safeData.daftarPenulis.filter((_, i) => i !== index) });
  };

  return (
    <div className="tab-content">
      <div className="form-section">
        <h3>Judul & Identitas {docLabel}</h3>
        <div className="form-group">
          <label htmlFor="judulMakalah">Judul {docLabel} <span className="hint">(Otomatis kapital semua & diawali label {docLabelUpper} {'\u2022'} Tekan Enter untuk mengatur baris)</span></label>
          <ClearableTextarea
            id="judulMakalah"
            fieldLabel={`Judul ${docLabel}`}
            {...sampleProps('cover.judul')}
            value={safeData.judulMakalah}
            onChange={e => onChange({ ...safeData, judulMakalah: e.target.value })}
            onClear={() => onChange({ ...safeData, judulMakalah: '' })}
            placeholder={`Masukkan judul ${docLabel.toLowerCase()}...`}
            rows={3}
            style={{ minHeight: '70px', resize: 'vertical' }}
          />
        </div>
        <div className="form-group">
          <label htmlFor="keteranganTugas">Keterangan Tugas</label>
          <ClearableInput
            id="keteranganTugas"
            fieldLabel="Keterangan Tugas"
            {...sampleProps('cover.keteranganTugas')}
            value={safeData.keteranganTugas}
            onChange={e => onChange({ ...safeData, keteranganTugas: e.target.value })}
            onClear={() => onChange({ ...safeData, keteranganTugas: '' })}
            placeholder="Contoh: Disusun untuk Memenuhi Tugas Mata Kuliah..."
          />
        </div>
        <div className="form-group">
          <label htmlFor="namaMataKuliah">Nama Mata Kuliah</label>
          <ClearableInput
            id="namaMataKuliah"
            fieldLabel="Nama Mata Kuliah"
            {...sampleProps('cover.mataKuliah')}
            value={safeData.namaMataKuliah}
            onChange={e => onChange({ ...safeData, namaMataKuliah: e.target.value })}
            onClear={() => onChange({ ...safeData, namaMataKuliah: '' })}
            placeholder="Contoh: Perilaku Organisasi"
          />
        </div>
        <div className="form-group">
          <label htmlFor="dosenPengampu">Dosen Pengampu</label>
          <ClearableInput
            id="dosenPengampu"
            fieldLabel="Dosen Pengampu"
            {...sampleProps('cover.dosenPengampu')}
            value={safeData.dosenPengampu}
            onChange={e => onChange({ ...safeData, dosenPengampu: e.target.value })}
            onClear={() => onChange({ ...safeData, dosenPengampu: '' })}
            placeholder="Contoh: Dr. Budi Santoso, M.Si."
          />
        </div>
      </div>

      <div className="form-section">
        <h3>Logo Kampus</h3>
        <div className="form-group">
          <label>Upload Logo (PNG/JPG, max 2MB)</label>
          <div className="file-upload-row">
            <input type="file" accept="image/*" onChange={handleFileUpload} className="file-input" />
            {safeData.logoUrl && (
              <button type="button" className="btn btn-danger btn-sm" onClick={removeLogo}>Hapus Logo</button>
            )}
          </div>
          {safeData.logoUrl && (
            <>
              <div className="logo-preview">
                <img src={safeData.logoUrl} alt="Logo Kampus" />
              </div>
              <div className="logo-size-control">
                <div className="range-label-row">
                  <label htmlFor="logoWidthSlider">Ukuran Logo</label>
                  <span className="range-value-badge">{(safeData.logoWidthCm ?? 3.8).toFixed(1)} cm</span>
                </div>
                <input
                  id="logoWidthSlider"
                  type="range"
                  className="range-slider"
                  min={2.0}
                  max={6.5}
                  step={0.1}
                  value={safeData.logoWidthCm ?? 3.8}
                  onChange={e => onChange({ ...safeData, logoWidthCm: parseFloat(e.target.value) })}
                />
                <div className="preset-btn-row">
                  {[
                    { label: 'Kecil 2.8 cm', value: 2.8 },
                    { label: 'Standar 3.8 cm', value: 3.8 },
                    { label: 'Besar 5.0 cm', value: 5.0 },
                  ].map(preset => (
                    <button
                      key={preset.value}
                      type="button"
                      className={`btn btn-secondary btn-sm ${(safeData.logoWidthCm ?? 3.8) === preset.value ? 'is-active-preset' : ''}`}
                      onClick={() => onChange({ ...safeData, logoWidthCm: preset.value })}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="form-section">
        <h3>Daftar Penulis (Kelompok)</h3>
        <p className="hint">Minimal 1 penulis. Tambahkan untuk {docLabel.toLowerCase()} kelompok.</p>
        {safeData.daftarPenulis.map((penulis, idx) => (
          <div key={idx} className="penulis-row">
            <div className="form-group half">
              <label htmlFor={`penulis-nama-${idx}`}>Nama</label>
              <ClearableInput
                id={`penulis-nama-${idx}`}
                fieldLabel={`Nama Penulis ${idx + 1}`}
                {...sampleProps(`cover.penulis.${penulis?.id || idx}.nama`)}
                value={penulis?.nama ?? ''}
                onChange={e => handlePenulisChange(idx, 'nama', e.target.value)}
                onClear={() => handlePenulisChange(idx, 'nama', '')}
                placeholder="Nama lengkap"
              />
            </div>
            <div className="form-group half">
              <label htmlFor={`penulis-nim-${idx}`}>NIM</label>
              <ClearableInput
                id={`penulis-nim-${idx}`}
                fieldLabel={`NIM Penulis ${idx + 1}`}
                {...sampleProps(`cover.penulis.${penulis?.id || idx}.nim`)}
                value={penulis?.nim ?? ''}
                onChange={e => handlePenulisChange(idx, 'nim', e.target.value)}
                onClear={() => handlePenulisChange(idx, 'nim', '')}
                placeholder="NIM"
              />
            </div>
            {safeData.daftarPenulis.length > 1 && (
              <button type="button" className="btn btn-danger btn-icon" onClick={() => removePenulis(idx)} title="Hapus penulis">{'\u00D7'}</button>
            )}
          </div>
        ))}
        <button type="button" className="btn btn-secondary" onClick={addPenulis}>+ Tambah Penulis</button>
      </div>

      <div className="form-section">
        <h3>Identitas Universitas</h3>
        <div className="form-row">
          <div className="form-group half">
            <label htmlFor="programStudi">Program Studi</label>
            <ClearableInput
              id="programStudi"
              fieldLabel="Program Studi"
              {...sampleProps('cover.programStudi')}
              value={safeData.programStudi}
              onChange={e => onChange({ ...safeData, programStudi: e.target.value })}
              onClear={() => onChange({ ...safeData, programStudi: '' })}
            />
          </div>
          <div className="form-group half">
            <label htmlFor="fakultas">Fakultas</label>
            <ClearableInput
              id="fakultas"
              fieldLabel="Fakultas"
              {...sampleProps('cover.fakultas')}
              value={safeData.fakultas}
              onChange={e => onChange({ ...safeData, fakultas: e.target.value })}
              onClear={() => onChange({ ...safeData, fakultas: '' })}
            />
          </div>
        </div>
        <div className="form-row">
          <div className="form-group half">
            <label htmlFor="universitas">Universitas</label>
            <ClearableInput
              id="universitas"
              fieldLabel="Universitas"
              {...sampleProps('cover.universitas')}
              value={safeData.universitas}
              onChange={e => onChange({ ...safeData, universitas: e.target.value })}
              onClear={() => onChange({ ...safeData, universitas: '' })}
            />
          </div>
          <div className="form-group half">
            <label htmlFor="kota">Kota</label>
            <ClearableInput
              id="kota"
              fieldLabel="Kota"
              {...sampleProps('cover.kota')}
              value={safeData.kota}
              onChange={e => onChange({ ...safeData, kota: e.target.value })}
              onClear={() => onChange({ ...safeData, kota: '' })}
            />
          </div>
        </div>
        <div className="form-group">
          <label htmlFor="tahun">Tahun</label>
          <input
            id="tahun"
            type="number"
            className="form-input"
            value={safeData.tahun}
            onChange={e => {
              const raw = e.target.value;
              const parsed = parseInt(raw, 10);
              onChange({ ...safeData, tahun: raw === '' || Number.isNaN(parsed) ? '' : parsed });
            }}
            onBlur={e => {
              const parsed = parseInt(e.target.value, 10);
              const valid = Number.isFinite(parsed)
                ? Math.min(2100, Math.max(2000, parsed))
                : new Date().getFullYear();
              onChange({ ...safeData, tahun: valid });
            }}
            min={2000}
            max={2100}
          />
        </div>
      </div>
    </div>
  );
}

// ----- TAB 2: KATA PENGANTAR -----
function KataPengantarTab({ data, onChange }: { data: KataPengantar; onChange: (updated: KataPengantar) => void }) {
  const { sampleFieldKeys, onMarkFieldEdited } = useSampleTracking();
  const sampleProps = (fieldKey: string) => ({
    fieldKey,
    isSample: sampleFieldKeys.has(fieldKey),
    onMarkEdited: onMarkFieldEdited,
  });
  const isAktif = data?.aktif !== false;
  const safeData: KataPengantar = {
    aktif: isAktif,
    isiParagraf: Array.isArray(data?.isiParagraf) && data.isiParagraf.length > 0 ? data.isiParagraf : [''],
    tempatTanggal: data?.tempatTanggal ?? '',
    namaPenyusunTtd: data?.namaPenyusunTtd ?? '',
  };

  const updateParagraf = (index: number, value: string) => {
    const next = [...safeData.isiParagraf];
    next[index] = value;
    onChange({ ...safeData, isiParagraf: next });
  };

  const addParagraf = () => {
    onChange({ ...safeData, isiParagraf: [...safeData.isiParagraf, ''] });
  };

  const removeParagraf = (index: number) => {
    if (safeData.isiParagraf.length <= 1) return;
    onMarkFieldEdited(`kataPengantar.isiParagraf.${index}`);
    onChange({ ...safeData, isiParagraf: safeData.isiParagraf.filter((_, i) => i !== index) });
  };

  return (
    <div className="tab-content">
      <div className="section-toggle-bar">
        {isAktif ? (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onChange({ ...safeData, aktif: false })}
          >
            Hapus Halaman Kata Pengantar
          </button>
        ) : (
          <div className="disabled-section-box" role="status">
            <p className="disabled-section-text">
              Halaman Kata Pengantar sedang dinonaktifkan dan tidak akan muncul di Daftar Isi, Preview, maupun hasil unduhan .docx. Teks yang sudah Anda ketik tetap tersimpan.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onChange({ ...safeData, aktif: true })}
            >
              Aktifkan Kembali Kata Pengantar
            </button>
          </div>
        )}
      </div>

      {isAktif && (
        <>
          <div className="form-section">
            <h3>Isi Kata Pengantar</h3>
            <p className="hint">Setiap kotak = 1 paragraf. Pisahkan paragraf dengan Enter ganda atau gunakan tombol di bawah.</p>
            {safeData.isiParagraf.map((paragraf, idx) => (
              <div key={idx} className="paragraf-row">
                <ClearableTextarea
                  fieldLabel={`Kata Pengantar - Paragraf ${idx + 1}`}
                  {...sampleProps(`kataPengantar.isiParagraf.${idx}`)}
                  value={paragraf ?? ''}
                  onChange={e => updateParagraf(idx, e.target.value)}
                  onClear={() => updateParagraf(idx, '')}
                  placeholder={`Paragraf ${idx + 1}...`}
                  rows={4}
                />
                {safeData.isiParagraf.length > 1 && (
                  <button type="button" className="btn btn-danger btn-icon" onClick={() => removeParagraf(idx)} title="Hapus paragraf">{'\u00D7'}</button>
                )}
              </div>
            ))}
            <button type="button" className="btn btn-secondary" onClick={addParagraf}>+ Tambah Paragraf</button>
          </div>

          <div className="form-section">
            <h3>Penutup</h3>
            <div className="form-group">
              <label htmlFor="tempatTanggal">Tempat & Tanggal</label>
              <ClearableInput
                id="tempatTanggal"
                fieldLabel="Tempat & Tanggal"
                {...sampleProps('kataPengantar.tempatTanggal')}
                value={safeData.tempatTanggal}
                onChange={e => onChange({ ...safeData, tempatTanggal: e.target.value })}
                onClear={() => onChange({ ...safeData, tempatTanggal: '' })}
                placeholder="Contoh: Malang, 15 Mei 2025"
              />
            </div>
            <div className="form-group">
              <label htmlFor="namaPenyusunTtd">Nama Penyusun (Tanda Tangan)</label>
              <ClearableTextarea
                id="namaPenyusunTtd"
                fieldLabel="Nama Penyusun (Tanda Tangan)"
                {...sampleProps('kataPengantar.namaPenyusunTtd')}
                value={safeData.namaPenyusunTtd}
                onChange={e => onChange({ ...safeData, namaPenyusunTtd: e.target.value })}
                onClear={() => onChange({ ...safeData, namaPenyusunTtd: '' })}
                placeholder="Satu nama per baris"
                rows={3}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ----- TAB 3: ISI BAB (Bab I) -----
function Bab1Tab({ data, onChange }: { data: Bab1Pendahuluan; onChange: (updated: Bab1Pendahuluan) => void }) {
  const { sampleFieldKeys, onMarkFieldEdited } = useSampleTracking();
  const sampleProps = (fieldKey: string) => ({
    fieldKey,
    isSample: sampleFieldKeys.has(fieldKey),
    onMarkEdited: onMarkFieldEdited,
  });
  const safeData: Bab1Pendahuluan = {
    latarBelakang: Array.isArray(data?.latarBelakang) && data.latarBelakang.length > 0 ? data.latarBelakang : [''],
    rumusanMasalah: Array.isArray(data?.rumusanMasalah) && data.rumusanMasalah.length > 0 ? data.rumusanMasalah : [''],
    tujuanPenulisan: Array.isArray(data?.tujuanPenulisan) && data.tujuanPenulisan.length > 0 ? data.tujuanPenulisan : [''],
  };

  const renderListEditor = ({
    label,
    items,
    fieldName,
    placeholder,
    rows = 3,
  }: {
    label: string;
    items: string[];
    fieldName: keyof Bab1Pendahuluan;
    placeholder: string;
    rows?: number;
  }) => (
    <div className="form-section">
      <h4>{label}</h4>
      {items.map((item, idx) => (
        <div key={idx} className="list-item-row">
          <ClearableTextarea
            fieldLabel={`${label} #${idx + 1}`}
            {...sampleProps(`bab1.${String(fieldName)}.${idx}`)}
            value={item ?? ''}
            onChange={e => {
              const next = [...items];
              next[idx] = e.target.value;
              onChange({ ...safeData, [fieldName]: next } as Bab1Pendahuluan);
            }}
            onClear={() => {
              const next = [...items];
              next[idx] = '';
              onChange({ ...safeData, [fieldName]: next } as Bab1Pendahuluan);
            }}
            placeholder={`${placeholder} ${idx + 1}`}
            rows={rows}
          />
          {items.length > 1 && (
            <button type="button" className="btn btn-danger btn-icon" onClick={() => {
              onMarkFieldEdited(`bab1.${String(fieldName)}.${idx}`);
              const next = items.filter((_, i) => i !== idx);
              onChange({ ...safeData, [fieldName]: next } as Bab1Pendahuluan);
            }} title="Hapus">{'\u00D7'}</button>
          )}
        </div>
      ))}
      <button type="button" className="btn btn-secondary" onClick={() => onChange({ ...safeData, [fieldName]: [...items, ''] } as Bab1Pendahuluan)}>+ Tambah {placeholder}</button>
    </div>
  );

  return (
    <div className="tab-content">
      <div className="form-section">
        <h3>BAB I: PENDAHULUAN</h3>
        {renderListEditor({
          label: '1.1 Latar Belakang (Paragraf)',
          items: safeData.latarBelakang,
          fieldName: 'latarBelakang',
          placeholder: 'Paragraf',
          rows: 4,
        })}
        {renderListEditor({
          label: '1.2 Rumusan Masalah (Poin)',
          items: safeData.rumusanMasalah,
          fieldName: 'rumusanMasalah',
          placeholder: 'Rumusan Masalah',
          rows: 2,
        })}
        {renderListEditor({
          label: '1.3 Tujuan Penulisan (Poin)',
          items: safeData.tujuanPenulisan,
          fieldName: 'tujuanPenulisan',
          placeholder: 'Tujuan',
          rows: 2,
        })}
      </div>
    </div>
  );
}

// ----- TAB BAB DINAMIS (Bab II Landasan Teori / Bab II-III Pembahasan) -----
function BabDinamisTab({
  data,
  onChange,
  nomorBab,
  judulDefault,
}: {
  data: Bab;
  onChange: (updated: Bab) => void;
  nomorBab: number;
  judulDefault: string;
}) {
  const { sampleFieldKeys, onMarkFieldEdited } = useSampleTracking();
  const sampleProps = (fieldKey: string) => ({
    fieldKey,
    isSample: sampleFieldKeys.has(fieldKey),
    onMarkEdited: onMarkFieldEdited,
  });
  const safeNomorBab = Number.isFinite(nomorBab) && nomorBab > 0 ? nomorBab : 2;
  const babKeyPrefix = `bab${safeNomorBab}`;
  const safeSubbab = (Array.isArray(data?.subbab) ? data.subbab : []).map((sb, idx) => ({
    id: sb?.id || `subbab-${idx + 1}`,
    judulSubbab: sb?.judulSubbab ?? '',
    isiParagraf: Array.isArray(sb?.isiParagraf) && sb.isiParagraf.length > 0 ? sb.isiParagraf : [''],
    subSubbab: (Array.isArray(sb?.subSubbab) ? sb.subSubbab : []).map((ssb, ssIdx) => ({
      id: ssb?.id || `subsubbab-${idx + 1}-${ssIdx + 1}`,
      judulSubSubbab: ssb?.judulSubSubbab ?? '',
      isiParagraf: Array.isArray(ssb?.isiParagraf) && ssb.isiParagraf.length > 0 ? ssb.isiParagraf : [''],
    })),
    gambar: Array.isArray(sb?.gambar) ? sb.gambar : [],
    tabel: Array.isArray(sb?.tabel) ? sb.tabel : [],
  }));
  const safeData: Bab = {
    id: data?.id || `bab${safeNomorBab}-root`,
    nomorBab: Number.isFinite(data?.nomorBab) && data.nomorBab > 0 ? data.nomorBab : safeNomorBab,
    judulBab: data?.judulBab ?? judulDefault,
    subbab: safeSubbab,
  };

  const imageUploadInputRef = useRef<HTMLInputElement>(null);
  const uploadTargetSubIdxRef = useRef<number | null>(null);

  const roman = toRoman(safeNomorBab).toUpperCase();
  const updateSubbab = (subIdx: number, field: 'judulSubbab' | 'isiParagraf', value: string | string[]) => {
    const next = [...safeData.subbab];
    next[subIdx] = { ...next[subIdx], [field]: value };
    onChange({ ...safeData, subbab: next });
  };

  const updateSubbabMedia = (subIdx: number, field: 'gambar' | 'tabel', value: GambarBab2[] | TabelBab2[]) => {
    const next = [...safeData.subbab];
    next[subIdx] = { ...next[subIdx], [field]: value };
    onChange({ ...safeData, subbab: next });
  };

  const triggerAddGambar = (subIdx: number) => {
    uploadTargetSubIdxRef.current = subIdx;
    imageUploadInputRef.current?.click();
  };

  const handleSubbabImageSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const subIdx = uploadTargetSubIdxRef.current;
    e.target.value = '';
    if (!file || subIdx === null || !file.type.startsWith('image/')) return;
    const { dataUrl, aspectRatio } = await processUploadedImage(file, 1200);
    const current = safeData.subbab[subIdx]?.gambar || [];
    const newImg: GambarBab2 = {
      id: buatId(),
      dataUrl,
      caption: '',
      widthPercent: 65,
      aspectRatio,
    };
    updateSubbabMedia(subIdx, 'gambar', [...current, newImg]);
  };

  const updateGambarItem = (subIdx: number, imgIdx: number, patch: Partial<GambarBab2>) => {
    const current = [...(safeData.subbab[subIdx]?.gambar || [])];
    current[imgIdx] = { ...current[imgIdx], ...patch };
    updateSubbabMedia(subIdx, 'gambar', current);
  };

  const removeGambarItem = (subIdx: number, imgIdx: number) => {
    const current = (safeData.subbab[subIdx]?.gambar || []).filter((_, i) => i !== imgIdx);
    updateSubbabMedia(subIdx, 'gambar', current);
  };

  const addTabel = (subIdx: number) => {
    const current = safeData.subbab[subIdx]?.tabel || [];
    const newTabel: TabelBab2 = {
      id: buatId(),
      caption: '',
      headers: ['Kolom 1', 'Kolom 2'],
      rows: [
        ['', ''],
        ['', ''],
      ],
    };
    updateSubbabMedia(subIdx, 'tabel', [...current, newTabel]);
  };

  const updateTabelItem = (subIdx: number, tblIdx: number, updated: TabelBab2) => {
    const current = [...(safeData.subbab[subIdx]?.tabel || [])];
    current[tblIdx] = updated;
    updateSubbabMedia(subIdx, 'tabel', current);
  };

  const removeTabelItem = (subIdx: number, tblIdx: number) => {
    const current = (safeData.subbab[subIdx]?.tabel || []).filter((_, i) => i !== tblIdx);
    updateSubbabMedia(subIdx, 'tabel', current);
  };

  const updateSubSubbab = (subIdx: number, ssIdx: number, field: 'judulSubSubbab' | 'isiParagraf', value: string | string[]) => {
    const next = [...safeData.subbab];
    const subbab = { ...next[subIdx] };
    const subSubbab = [...(subbab.subSubbab || [])];
    subSubbab[ssIdx] = { ...subSubbab[ssIdx], [field]: value };
    subbab.subSubbab = subSubbab;
    next[subIdx] = subbab;
    onChange({ ...safeData, subbab: next });
  };

  const addSubbab = () => {
    onChange({
      ...safeData,
      subbab: [...safeData.subbab, { id: buatId(), judulSubbab: '', isiParagraf: [''], subSubbab: [], gambar: [], tabel: [] }],
    });
  };

  const removeSubbab = (subIdx: number) => {
    const sub = safeData.subbab[subIdx];
    if (sub) {
      onMarkFieldEdited(`${babKeyPrefix}.subbab.${sub.id}.judulSubbab`);
      sub.isiParagraf.forEach((_, pIdx) => onMarkFieldEdited(`${babKeyPrefix}.subbab.${sub.id}.isiParagraf.${pIdx}`));
      (sub.subSubbab || []).forEach(ss => {
        onMarkFieldEdited(`${babKeyPrefix}.subbab.${sub.id}.subSubbab.${ss.id}.judulSubSubbab`);
        ss.isiParagraf.forEach((_, spIdx) => onMarkFieldEdited(`${babKeyPrefix}.subbab.${sub.id}.subSubbab.${ss.id}.isiParagraf.${spIdx}`));
      });
    }
    onChange({ ...safeData, subbab: safeData.subbab.filter((_, i) => i !== subIdx) });
  };

  const addSubSubbab = (subIdx: number) => {
    const next = [...safeData.subbab];
    const subbab = { ...next[subIdx] };
    subbab.subSubbab = [...(subbab.subSubbab || []), { id: buatId(), judulSubSubbab: '', isiParagraf: [''] }];
    next[subIdx] = subbab;
    onChange({ ...safeData, subbab: next });
  };

  const removeSubSubbab = (subIdx: number, ssIdx: number) => {
    const next = [...safeData.subbab];
    const subbab = { ...next[subIdx] };
    const removed = (subbab.subSubbab || [])[ssIdx];
    if (removed) {
      onMarkFieldEdited(`${babKeyPrefix}.subbab.${subbab.id}.subSubbab.${removed.id}.judulSubSubbab`);
      removed.isiParagraf.forEach((_, spIdx) =>
        onMarkFieldEdited(`${babKeyPrefix}.subbab.${subbab.id}.subSubbab.${removed.id}.isiParagraf.${spIdx}`)
      );
    }
    subbab.subSubbab = (subbab.subSubbab || []).filter((_, i) => i !== ssIdx);
    next[subIdx] = subbab;
    onChange({ ...safeData, subbab: next });
  };

  const handleSubbabTitleBlur = (subIdx: number, value: string) => {
    updateSubbab(subIdx, 'judulSubbab', formatJudulSubbab(value));
  };

  const handleSubSubbabTitleBlur = (subIdx: number, ssIdx: number, value: string) => {
    updateSubSubbab(subIdx, ssIdx, 'judulSubSubbab', formatJudulSubbab(value));
  };

  const imgNumberById = new Map<string, number>();
  const tblNumberById = new Map<string, number>();
  let imgCounter = 0;
  let tblCounter = 0;
  safeData.subbab.forEach((sb) => {
    (sb.gambar || []).forEach((img) => {
      imgCounter += 1;
      imgNumberById.set(img.id, imgCounter);
    });
    (sb.tabel || []).forEach((tbl) => {
      tblCounter += 1;
      tblNumberById.set(tbl.id, tblCounter);
    });
  });

  return (
    <div className="tab-content">
      <input
        ref={imageUploadInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleSubbabImageSelected}
      />
      <div className="form-section">
        <h3>BAB {roman}: {(safeData.judulBab || judulDefault).toUpperCase()}</h3>
        <div className="form-group">
          <label htmlFor={`bab${safeNomorBab}-judul`}>Judul Bab {roman}</label>
          <ClearableInput
            id={`bab${safeNomorBab}-judul`}
            fieldLabel={`Judul Bab ${roman}`}
            {...sampleProps(`${babKeyPrefix}.judulBab`)}
            value={safeData.judulBab}
            onChange={e => onChange({ ...safeData, judulBab: e.target.value })}
            onClear={() => onChange({ ...safeData, judulBab: '' })}
            placeholder={`Contoh: ${judulDefault}`}
          />
        </div>

        <p className="hint">Tambah subbab ({safeNomorBab}.1, {safeNomorBab}.2, ...) dan sub-subbab ({safeNomorBab}.1.1, {safeNomorBab}.1.2, ...) sesuai kebutuhan.</p>

        {safeData.subbab.map((subbab, subIdx) => (
          <div key={subbab.id} className="subbab-card">
            <div className="subbab-header">
              <span className="subbab-badge">{safeNomorBab}.{subIdx + 1}</span>
              <ClearableInput
                fieldLabel={`Judul Subbab ${safeNomorBab}.${subIdx + 1}`}
                {...sampleProps(`${babKeyPrefix}.subbab.${subbab.id}.judulSubbab`)}
                className="form-input subbab-title-input"
                value={subbab.judulSubbab}
                onChange={e => updateSubbab(subIdx, 'judulSubbab', e.target.value)}
                onClear={() => updateSubbab(subIdx, 'judulSubbab', '')}
                onBlur={e => handleSubbabTitleBlur(subIdx, e.target.value)}
                placeholder="Judul subbab (otomatis Title Case PUEBI)"
              />
              <button type="button" className="btn btn-danger btn-icon" onClick={() => removeSubbab(subIdx)} title="Hapus subbab">{'\u00D7'}</button>
            </div>

            <div className="form-group">
              <label>Isi Paragraf Subbab</label>
              {subbab.isiParagraf.map((paragraf, pIdx) => (
                <div key={pIdx} className="paragraf-row">
                  <ClearableTextarea
                    fieldLabel={`Subbab ${safeNomorBab}.${subIdx + 1} - Paragraf ${pIdx + 1}`}
                    {...sampleProps(`${babKeyPrefix}.subbab.${subbab.id}.isiParagraf.${pIdx}`)}
                    value={paragraf ?? ''}
                    onChange={e => {
                      const next = [...subbab.isiParagraf];
                      next[pIdx] = e.target.value;
                      updateSubbab(subIdx, 'isiParagraf', next);
                    }}
                    onClear={() => {
                      const next = [...subbab.isiParagraf];
                      next[pIdx] = '';
                      updateSubbab(subIdx, 'isiParagraf', next);
                    }}
                    placeholder={`Paragraf ${pIdx + 1}`}
                    rows={3}
                  />
                  {subbab.isiParagraf.length > 1 && (
                    <button type="button" className="btn btn-danger btn-icon" onClick={() => {
                      onMarkFieldEdited(`${babKeyPrefix}.subbab.${subbab.id}.isiParagraf.${pIdx}`);
                      const next = [...subbab.isiParagraf];
                      next.splice(pIdx, 1);
                      updateSubbab(subIdx, 'isiParagraf', next);
                    }} title="Hapus paragraf">{'\u00D7'}</button>
                  )}
                </div>
              ))}
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateSubbab(subIdx, 'isiParagraf', [...subbab.isiParagraf, ''])}>+ Tambah Paragraf</button>
            </div>

            {/* Sisip Gambar & Tabel */}
            <div className="media-insert-section">
              <div className="media-insert-actions">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => triggerAddGambar(subIdx)}>
                  + Sisip Gambar
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => addTabel(subIdx)}>
                  + Sisip Tabel
                </button>
              </div>

              {(subbab.gambar || []).map((img, imgIdx) => {
                const imgLabel = `Gambar ${safeNomorBab}.${imgNumberById.get(img.id) ?? imgIdx + 1}`;
                return (
                  <div key={img.id} className="media-item-card">
                    <div className="media-item-header">
                      <span className="subsubbab-badge">{imgLabel}</span>
                      <button
                        type="button"
                        className="btn btn-danger btn-icon"
                        onClick={() => removeGambarItem(subIdx, imgIdx)}
                        title="Hapus gambar"
                      >
                        {'\u00D7'}
                      </button>
                    </div>
                    <div className="media-image-body">
                      <div className="media-thumb-wrap">
                        <img src={img.dataUrl} alt={img.caption || imgLabel} className="media-thumb" />
                      </div>
                      <div className="media-image-fields">
                        <div className="form-group">
                          <label>Judul / Keterangan Gambar</label>
                          <input
                            type="text"
                            className="form-input"
                            value={img.caption}
                            onChange={e => updateGambarItem(subIdx, imgIdx, { caption: e.target.value })}
                            placeholder={`Contoh: Alur Sistem (${imgLabel})`}
                          />
                        </div>
                        <div className="form-group">
                          <div className="range-label-row">
                            <label>Ukuran Gambar</label>
                            <span className="range-value-badge">{img.widthPercent}%</span>
                          </div>
                          <input
                            type="range"
                            className="range-slider"
                            min={25}
                            max={100}
                            step={5}
                            value={img.widthPercent}
                            onChange={e => updateGambarItem(subIdx, imgIdx, { widthPercent: Number(e.target.value) })}
                          />
                          <div className="preset-btn-row">
                            {[40, 65, 85, 100].map(pct => (
                              <button
                                key={pct}
                                type="button"
                                className={`btn btn-secondary btn-sm ${img.widthPercent === pct ? 'is-active-preset' : ''}`}
                                onClick={() => updateGambarItem(subIdx, imgIdx, { widthPercent: pct })}
                              >
                                {pct}%
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {(subbab.tabel || []).map((tbl, tblIdx) => {
                const tblLabel = `Tabel ${safeNomorBab}.${tblNumberById.get(tbl.id) ?? tblIdx + 1}`;
                return (
                  <div key={tbl.id} className="media-item-card">
                    <div className="media-item-header">
                      <span className="subsubbab-badge">{tblLabel}</span>
                      <button
                        type="button"
                        className="btn btn-danger btn-icon"
                        onClick={() => removeTabelItem(subIdx, tblIdx)}
                        title="Hapus tabel"
                      >
                        {'\u00D7'}
                      </button>
                    </div>
                    <div className="form-group">
                      <label>Judul Tabel</label>
                      <input
                        type="text"
                        className="form-input"
                        value={tbl.caption}
                        onChange={e => updateTabelItem(subIdx, tblIdx, { ...tbl, caption: e.target.value })}
                        placeholder={`Contoh: Perbandingan Metode (${tblLabel})`}
                      />
                    </div>
                    <div className="media-table-toolbar">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          const nextColIdx = tbl.headers.length + 1;
                          updateTabelItem(subIdx, tblIdx, {
                            ...tbl,
                            headers: [...tbl.headers, `Kolom ${nextColIdx}`],
                            rows: tbl.rows.map(r => [...r, '']),
                          });
                        }}
                      >
                        + Tambah Kolom
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          updateTabelItem(subIdx, tblIdx, {
                            ...tbl,
                            rows: [...tbl.rows, tbl.headers.map(() => '')],
                          });
                        }}
                      >
                        + Tambah Baris
                      </button>
                    </div>
                    <div className="media-table-scroll">
                      <table className="media-grid-editor">
                        <thead>
                          <tr>
                            {tbl.headers.map((header, colIdx) => (
                              <th key={colIdx}>
                                <div className="table-header-cell">
                                  <input
                                    type="text"
                                    className="form-input table-cell-input table-header-input"
                                    value={header}
                                    onChange={e => {
                                      const nextHeaders = [...tbl.headers];
                                      nextHeaders[colIdx] = e.target.value;
                                      updateTabelItem(subIdx, tblIdx, { ...tbl, headers: nextHeaders });
                                    }}
                                    placeholder={`Kolom ${colIdx + 1}`}
                                  />
                                  {tbl.headers.length > 1 && (
                                    <button
                                      type="button"
                                      className="btn btn-danger btn-icon table-mini-del"
                                      title="Hapus kolom"
                                      onClick={() => {
                                        updateTabelItem(subIdx, tblIdx, {
                                          ...tbl,
                                          headers: tbl.headers.filter((_, c) => c !== colIdx),
                                          rows: tbl.rows.map(r => r.filter((_, c) => c !== colIdx)),
                                        });
                                      }}
                                    >
                                      {'\u00D7'}
                                    </button>
                                  )}
                                </div>
                              </th>
                            ))}
                            <th className="table-action-col" aria-label="Aksi baris"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {tbl.rows.map((row, rowIdx) => (
                            <tr key={rowIdx}>
                              {tbl.headers.map((_, colIdx) => (
                                <td key={colIdx}>
                                  <input
                                    type="text"
                                    className="form-input table-cell-input"
                                    value={row[colIdx] ?? ''}
                                    onChange={e => {
                                      const nextRows = tbl.rows.map((r, rIdx) =>
                                        rIdx === rowIdx
                                          ? tbl.headers.map((__, cIdx) => (cIdx === colIdx ? e.target.value : (r[cIdx] ?? '')))
                                          : r
                                      );
                                      updateTabelItem(subIdx, tblIdx, { ...tbl, rows: nextRows });
                                    }}
                                    placeholder={`Baris ${rowIdx + 1}`}
                                  />
                                </td>
                              ))}
                              <td className="table-action-col">
                                {tbl.rows.length > 1 && (
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-icon table-mini-del"
                                    title="Hapus baris"
                                    onClick={() => {
                                      updateTabelItem(subIdx, tblIdx, {
                                        ...tbl,
                                        rows: tbl.rows.filter((_, r) => r !== rowIdx),
                                      });
                                    }}
                                  >
                                    {'\u00D7'}
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Sub-Subbab */}
            <div className="subsubbab-section">
              <h5>Sub-subbab ({safeNomorBab}.{subIdx + 1}.1, {safeNomorBab}.{subIdx + 1}.2, ...)</h5>
              {(subbab.subSubbab || []).map((subSubbab, ssIdx) => (
                <div key={subSubbab.id} className="subsubbab-card">
                  <div className="subsubbab-header">
                    <span className="subsubbab-badge">{safeNomorBab}.{subIdx + 1}.{ssIdx + 1}</span>
                    <ClearableInput
                      fieldLabel={`Judul Sub-subbab ${safeNomorBab}.${subIdx + 1}.${ssIdx + 1}`}
                      {...sampleProps(`${babKeyPrefix}.subbab.${subbab.id}.subSubbab.${subSubbab.id}.judulSubSubbab`)}
                      className="form-input subsubbab-title-input"
                      value={subSubbab.judulSubSubbab}
                      onChange={e => updateSubSubbab(subIdx, ssIdx, 'judulSubSubbab', e.target.value)}
                      onClear={() => updateSubSubbab(subIdx, ssIdx, 'judulSubSubbab', '')}
                      onBlur={e => handleSubSubbabTitleBlur(subIdx, ssIdx, e.target.value)}
                      placeholder="Judul sub-subbab (otomatis Title Case PUEBI)"
                    />
                    <button type="button" className="btn btn-danger btn-icon" onClick={() => removeSubSubbab(subIdx, ssIdx)} title="Hapus sub-subbab">{'\u00D7'}</button>
                  </div>
                  <div className="form-group">
                    {subSubbab.isiParagraf.map((paragraf, pIdx) => (
                      <div key={pIdx} className="paragraf-row">
                        <ClearableTextarea
                          fieldLabel={`Sub-subbab ${safeNomorBab}.${subIdx + 1}.${ssIdx + 1} - Paragraf ${pIdx + 1}`}
                          {...sampleProps(`${babKeyPrefix}.subbab.${subbab.id}.subSubbab.${subSubbab.id}.isiParagraf.${pIdx}`)}
                          value={paragraf ?? ''}
                          onChange={e => {
                            const next = [...subSubbab.isiParagraf];
                            next[pIdx] = e.target.value;
                            updateSubSubbab(subIdx, ssIdx, 'isiParagraf', next);
                          }}
                          onClear={() => {
                            const next = [...subSubbab.isiParagraf];
                            next[pIdx] = '';
                            updateSubSubbab(subIdx, ssIdx, 'isiParagraf', next);
                          }}
                          placeholder={`Paragraf ${pIdx + 1}`}
                          rows={3}
                        />
                        {subSubbab.isiParagraf.length > 1 && (
                          <button type="button" className="btn btn-danger btn-icon" onClick={() => {
                            onMarkFieldEdited(`${babKeyPrefix}.subbab.${subbab.id}.subSubbab.${subSubbab.id}.isiParagraf.${pIdx}`);
                            const next = [...subSubbab.isiParagraf];
                            next.splice(pIdx, 1);
                            updateSubSubbab(subIdx, ssIdx, 'isiParagraf', next);
                          }} title="Hapus paragraf">{'\u00D7'}</button>
                        )}
                      </div>
                    ))}
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateSubSubbab(subIdx, ssIdx, 'isiParagraf', [...subSubbab.isiParagraf, ''])}>+ Tambah Paragraf</button>
                  </div>
                </div>
              ))}
              <button type="button" className="btn btn-secondary" onClick={() => addSubSubbab(subIdx)}>+ Tambah Sub-subbab</button>
            </div>
          </div>
        ))}

        <button type="button" className="btn btn-primary" onClick={addSubbab}>+ Tambah Subbab</button>
      </div>
    </div>
  );
}

// ----- TAB BAB PENUTUP (Bab III Makalah / Bab IV Laporan) -----
function BabPenutupTab({
  data,
  onChange,
  nomorBab = 3,
}: {
  data: Bab3Penutup;
  onChange: (updated: Bab3Penutup) => void;
  nomorBab?: number;
}) {
  const safeNomorBab = Number.isFinite(nomorBab) && nomorBab > 0 ? nomorBab : 3;
  const { sampleFieldKeys, onMarkFieldEdited } = useSampleTracking();
  const sampleProps = (fieldKey: string) => ({
    fieldKey,
    isSample: sampleFieldKeys.has(fieldKey),
    onMarkEdited: onMarkFieldEdited,
  });
  const safeData: Bab3Penutup = {
    kesimpulan: Array.isArray(data?.kesimpulan) && data.kesimpulan.length > 0 ? data.kesimpulan : [''],
    saran: Array.isArray(data?.saran) && data.saran.length > 0 ? data.saran : [''],
  };
  const roman = toRoman(safeNomorBab).toUpperCase();
  return (
    <div className="tab-content">
      <div className="form-section">
        <h3>BAB {roman}: PENUTUP</h3>
        <div className="form-section">
          <h4>{safeNomorBab}.1 Kesimpulan (Paragraf)</h4>
          {safeData.kesimpulan.map((item, idx) => (
            <div key={idx} className="paragraf-row">
              <ClearableTextarea
                fieldLabel={`Kesimpulan - Paragraf ${idx + 1}`}
                {...sampleProps(`babPenutup.kesimpulan.${idx}`)}
                value={item ?? ''}
                onChange={e => {
                  const next = [...safeData.kesimpulan];
                  next[idx] = e.target.value;
                  onChange({ ...safeData, kesimpulan: next });
                }}
                onClear={() => {
                  const next = [...safeData.kesimpulan];
                  next[idx] = '';
                  onChange({ ...safeData, kesimpulan: next });
                }}
                placeholder={`Kesimpulan ${idx + 1}`}
                rows={3}
              />
              {safeData.kesimpulan.length > 1 && (
                <button type="button" className="btn btn-danger btn-icon" onClick={() => {
                  onMarkFieldEdited(`babPenutup.kesimpulan.${idx}`);
                  onChange({ ...safeData, kesimpulan: safeData.kesimpulan.filter((_, i) => i !== idx) });
                }} title="Hapus">{'\u00D7'}</button>
              )}
            </div>
          ))}
          <button type="button" className="btn btn-secondary" onClick={() => onChange({ ...safeData, kesimpulan: [...safeData.kesimpulan, ''] })}>+ Tambah Kesimpulan</button>
        </div>

        <div className="form-section">
          <h4>{safeNomorBab}.2 Saran (Poin)</h4>
          {safeData.saran.map((item, idx) => (
            <div key={idx} className="paragraf-row">
              <ClearableTextarea
                fieldLabel={`Saran #${idx + 1}`}
                {...sampleProps(`babPenutup.saran.${idx}`)}
                value={item ?? ''}
                onChange={e => {
                  const next = [...safeData.saran];
                  next[idx] = e.target.value;
                  onChange({ ...safeData, saran: next });
                }}
                onClear={() => {
                  const next = [...safeData.saran];
                  next[idx] = '';
                  onChange({ ...safeData, saran: next });
                }}
                placeholder={`Saran ${idx + 1}`}
                rows={2}
              />
              {safeData.saran.length > 1 && (
                <button type="button" className="btn btn-danger btn-icon" onClick={() => {
                  onMarkFieldEdited(`babPenutup.saran.${idx}`);
                  onChange({ ...safeData, saran: safeData.saran.filter((_, i) => i !== idx) });
                }} title="Hapus">{'\u00D7'}</button>
              )}
            </div>
          ))}
          <button type="button" className="btn btn-secondary" onClick={() => onChange({ ...safeData, saran: [...safeData.saran, ''] })}>+ Tambah Saran</button>
        </div>
      </div>
    </div>
  );
}

// ----- TAB 4: DAFTAR PUSTAKA -----
const REF_SAMPLE_FIELD_MAP: Record<string, string> = {
  penulis: 'penulis',
  judul: 'judul',
  penerbit: 'penerbitAtauJurnal',
  namaJurnal: 'penerbitAtauJurnal',
  volume: 'volumeNomor',
  nomor: 'volumeNomor',
  halaman: 'halaman',
  url: 'urlAtauDoi',
  doi: 'urlAtauDoi',
  diaksesTanggal: 'tanggalAkses',
};

function refSampleKeys(id: string): string[] {
  return Object.values(REF_SAMPLE_FIELD_MAP).map(field => `daftarPustaka.${id}.${field}`);
}

function DaftarPustakaTab({ data, onChange }: { data: Referensi[]; onChange: (updated: Referensi[]) => void }) {
  const safeList = Array.isArray(data) ? data : [];
  const { sampleFieldKeys, onMarkFieldEdited } = useSampleTracking();
  // Type untuk form data referensi
  interface RefFormData {
    jenisSumber: JenisSumber;
    penulis: string;
    tahun: number | '';
    judul: string;
    penerbit?: string;
    kotaTerbit?: string;
    edisi?: string;
    namaJurnal?: string;
    volume?: string;
    nomor?: string;
    halaman?: string;
    doi?: string;
    url?: string;
    diaksesTanggal?: string;
  }

  const [formData, setFormData] = useState<RefFormData>({
    jenisSumber: 'buku',
    penulis: '',
    tahun: DEFAULT_TAHUN,
    judul: '',
    penerbit: '',
    kotaTerbit: '',
    edisi: '',
    namaJurnal: '',
    volume: '',
    nomor: '',
    halaman: '',
    doi: '',
    url: '',
    diaksesTanggal: '',
  });

  const handleInputChange = (field: keyof RefFormData, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const isFormValid = formData.penulis.trim() !== '' && typeof formData.tahun === 'number' && formData.tahun >= 1900 && formData.judul.trim() !== '';

  const addReferensi = () => {
    if (!isFormValid || typeof formData.tahun !== 'number') return;
    const newRef: Referensi = {
      id: buatId(),
      jenisSumber: formData.jenisSumber as JenisSumber,
      penulis: formData.penulis!,
      tahun: formData.tahun,
      judul: formData.judul!,
      penerbit: formData.penerbit,
      kotaTerbit: formData.kotaTerbit,
      edisi: formData.edisi,
      namaJurnal: formData.namaJurnal,
      volume: formData.volume,
      nomor: formData.nomor,
      halaman: formData.halaman,
      doi: formData.doi,
      url: formData.url,
      diaksesTanggal: formData.diaksesTanggal,
    };
    onChange([...safeList, newRef]);
    // Reset form
    setFormData({
      jenisSumber: 'buku',
      penulis: '',
      tahun: DEFAULT_TAHUN,
      judul: '',
      penerbit: '',
      kotaTerbit: '',
      edisi: '',
      namaJurnal: '',
      volume: '',
      nomor: '',
      halaman: '',
      doi: '',
      url: '',
      diaksesTanggal: '',
    });
  };

  const removeReferensi = (id: string) => {
    refSampleKeys(id).forEach(key => onMarkFieldEdited(key));
    onChange(safeList.filter(r => r.id !== id));
  };

  // Fields per jenis sumber
  const fieldsForJenis: Record<JenisSumber, string[]> = {
    buku: ['penulis', 'tahun', 'judul', 'penerbit', 'kotaTerbit', 'edisi', 'doi', 'url'],
    jurnal: ['penulis', 'tahun', 'judul', 'namaJurnal', 'volume', 'nomor', 'halaman', 'doi', 'url'],
    'artikel-jurnal': ['penulis', 'tahun', 'judul', 'namaJurnal', 'volume', 'nomor', 'halaman', 'doi', 'url'],
    website: ['penulis', 'tahun', 'judul', 'namaJurnal', 'url', 'diaksesTanggal'],
    'e-book': ['penulis', 'tahun', 'judul', 'penerbit', 'doi', 'url'],
    lainnya: ['penulis', 'tahun', 'judul', 'penerbit', 'url'],
  };

  const labelMap: Record<string, string> = {
    penulis: 'Penulis (format: Sutrisno, A. atau Sutrisno, A., & Wahyuni, S.)',
    tahun: 'Tahun',
    judul: 'Judul',
    penerbit: 'Penerbit',
    kotaTerbit: 'Kota Terbit',
    edisi: 'Edisi (contoh: 2nd)',
    namaJurnal: 'Nama Jurnal / Situs Web',
    volume: 'Volume',
    nomor: 'Nomor',
    halaman: 'Halaman (contoh: 145\u2013162)',
    doi: 'DOI (contoh: 10.1177/...)',
    url: 'URL',
    diaksesTanggal: 'Diakses Tanggal (contoh: 15 Januari 2025)',
  };

  return (
    <div className="tab-content">
      <div className="form-section">
        <h3>Tambah Referensi Baru</h3>
        <div className="form-group">
          <label htmlFor="jenisSumber">Jenis Sumber</label>
          <select
            id="jenisSumber"
            className="form-input"
            value={formData.jenisSumber}
            onChange={e => handleInputChange('jenisSumber', e.target.value)}
          >
            <option value="buku">Buku</option>
            <option value="jurnal">Jurnal</option>
            <option value="artikel-jurnal">Artikel Jurnal</option>
            <option value="website">Website</option>
            <option value="e-book">E-Book</option>
            <option value="lainnya">Lainnya</option>
          </select>
        </div>

        {fieldsForJenis[formData.jenisSumber as JenisSumber]?.map(field => {
          const fieldKey = field as keyof RefFormData;
          return (
            <div key={field} className="form-group">
              <label htmlFor={`ref-${field}`}>{labelMap[field] || field}</label>
                {field === 'tahun' ? (
                <input
                  id={`ref-${field}`}
                  type="number"
                  className="form-input"
                  value={formData.tahun}
                  onChange={e => {
                    const raw = e.target.value;
                    const parsed = parseInt(raw, 10);
                    handleInputChange('tahun', raw === '' || Number.isNaN(parsed) ? '' : parsed);
                  }}
                  onBlur={e => {
                    const parsed = parseInt(e.target.value, 10);
                    const maxYear = new Date().getFullYear() + 1;
                    const valid = Number.isFinite(parsed)
                      ? Math.min(maxYear, Math.max(1900, parsed))
                      : DEFAULT_TAHUN;
                    handleInputChange('tahun', valid);
                  }}
                  min={1900}
                  max={new Date().getFullYear() + 1}
                />
              ) : (
                <ClearableInput
                  id={`ref-${field}`}
                  fieldLabel={`Referensi - ${labelMap[field] || field}`}
                  fieldKey={`refForm.${field}`}
                  value={(formData[fieldKey] as string) || ''}
                  onChange={e => handleInputChange(fieldKey, e.target.value)}
                  onClear={() => handleInputChange(fieldKey, '')}
                />
              )}
            </div>
          );
        })}

        <button type="button" className="btn btn-primary" onClick={addReferensi} disabled={!isFormValid}>+ Tambah Referensi</button>
      </div>

      <div className="form-section">
        <h3>Daftar Referensi ({safeList.length})</h3>
        <p className="hint">Di pratinjau otomatis terurut A-Z dan terformat APA 7th.</p>
        {safeList.length === 0 && <p className="empty-state">Belum ada referensi. Tambahkan di atas.</p>}
        {safeList.map(ref => {
          const isRefSample = refSampleKeys(ref.id).some(key => sampleFieldKeys.has(key));
          return (
            <div key={ref.id} className={`ref-card${isRefSample ? ' is-sample-field' : ''}`}>
              <div className="ref-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span className="ref-type-badge">{ref.jenisSumber}</span>
                  {isRefSample && <span className="sample-badge">TEKS CONTOH</span>}
                </div>
                <button type="button" className="btn btn-danger btn-icon" onClick={() => removeReferensi(ref.id)} title="Hapus">{'\u00D7'}</button>
              </div>
            <div className="ref-fields">
              <div><strong>Penulis:</strong> {ref.penulis}</div>
              <div><strong>Tahun:</strong> {ref.tahun}</div>
              <div><strong>Judul:</strong> {ref.judul}</div>
              {ref.penerbit && <div><strong>Penerbit:</strong> {ref.penerbit}</div>}
              {ref.namaJurnal && <div><strong>Jurnal/Situs:</strong> {ref.namaJurnal}</div>}
              {ref.volume && <div><strong>Vol:</strong> {ref.volume}</div>}
              {ref.nomor && <div><strong>No:</strong> {ref.nomor}</div>}
              {ref.halaman && <div><strong>Hal:</strong> {ref.halaman}</div>}
              {ref.doi && <div><strong>DOI:</strong> {ref.doi}</div>}
              {ref.url && <div><strong>URL:</strong> {ref.url}</div>}
              {ref.diaksesTanggal && <div><strong>Diakses:</strong> {ref.diaksesTanggal}</div>}
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
}

// ----- TAB 5: LAMPIRAN -----
function LampiranTab({ data, onChange }: { data: Lampiran[]; onChange: (updated: Lampiran[]) => void }) {
  const safeList = Array.isArray(data) ? data : [];
  const { sampleFieldKeys, onMarkFieldEdited } = useSampleTracking();
  const sampleProps = (fieldKey: string) => ({
    fieldKey,
    isSample: sampleFieldKeys.has(fieldKey),
    onMarkEdited: onMarkFieldEdited,
  });
  const updateLampiran = (id: string, field: string, value: string) => {
    onChange(safeList.map(l => l.id === id ? { ...l, [field]: value } : l));
  };

  const addLampiran = () => {
    onChange([...safeList, { id: buatId(), judulLampiran: '', keterangan: '', tipeFile: 'dokumen' }]);
  };

  const removeLampiran = (id: string) => {
    onMarkFieldEdited(`lampiran.${id}.judul`);
    onMarkFieldEdited(`lampiran.${id}.keterangan`);
    onChange(safeList.filter(l => l.id !== id));
  };

  const handleImageUpload = async (id: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    const { dataUrl } = await processUploadedImage(file, 900);
    updateLampiran(id, 'gambarUrl', dataUrl);
  };

  return (
    <div className="tab-content">
      <div className="form-section">
        <h3>Daftar Lampiran ({safeList.length})</h3>
        {safeList.length === 0 && <p className="empty-state">Belum ada lampiran.</p>}
        {safeList.map((lampiran, idx) => (
          <div key={lampiran.id} className="lampiran-card">
            <div className="lampiran-header">
              <ClearableInput
                fieldLabel={`Judul Lampiran ${idx + 1}`}
                {...sampleProps(`lampiran.${lampiran.id}.judul`)}
                className="form-input lampiran-title-input"
                value={lampiran.judulLampiran}
                onChange={e => updateLampiran(lampiran.id, 'judulLampiran', e.target.value)}
                onClear={() => updateLampiran(lampiran.id, 'judulLampiran', '')}
                placeholder="Judul Lampiran"
              />
              <button type="button" className="btn btn-danger btn-icon" onClick={() => removeLampiran(lampiran.id)} title="Hapus lampiran">{'\u00D7'}</button>
            </div>
            <div className="form-group">
              <label>Keterangan</label>
              <ClearableTextarea
                fieldLabel={`Keterangan Lampiran ${idx + 1}`}
                {...sampleProps(`lampiran.${lampiran.id}.keterangan`)}
                value={lampiran.keterangan}
                onChange={e => updateLampiran(lampiran.id, 'keterangan', e.target.value)}
                onClear={() => updateLampiran(lampiran.id, 'keterangan', '')}
                placeholder="Keterangan lampiran..."
                rows={2}
              />
            </div>
            <div className="form-group">
              <label>Tipe File</label>
              <select
                className="form-input"
                value={lampiran.tipeFile || 'dokumen'}
                onChange={e => updateLampiran(lampiran.id, 'tipeFile', e.target.value)}
              >
                <option value="gambar">Gambar</option>
                <option value="tabel">Tabel</option>
                <option value="dokumen">Dokumen</option>
                <option value="lainnya">Lainnya</option>
              </select>
            </div>
            {(lampiran.tipeFile === 'gambar' || lampiran.gambarUrl) && (
              <div className="form-group">
                <label>Upload Gambar (opsional)</label>
                <div className="file-upload-row">
                  <input type="file" accept="image/*" onChange={e => handleImageUpload(lampiran.id, e)} className="file-input" />
                  {lampiran.gambarUrl && (
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => updateLampiran(lampiran.id, 'gambarUrl', '')}>Hapus Gambar</button>
                  )}
                </div>
                {lampiran.gambarUrl && (
                  <div className="logo-preview">
                    <img src={lampiran.gambarUrl} alt={lampiran.judulLampiran} />
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
        <button type="button" className="btn btn-primary" onClick={addLampiran}>+ Tambah Lampiran</button>
      </div>
    </div>
  );
}

// ----- TAB 6: PENGATURAN DOKUMEN -----
function PengaturanTab({
  data,
  onChange,
  onOpenJson,
  onSaveJson,
}: {
  data: PengaturanDokumen;
  onChange: (updated: PengaturanDokumen) => void;
  onOpenJson?: () => void;
  onSaveJson?: () => void;
}) {
  const safeData: PengaturanDokumen = {
    ...DEFAULT_PENGATURAN,
    fontFamily: data?.fontFamily === 'Arial' ? 'Arial' : 'Times New Roman',
    fontSize: 12,
    lineHeight: data?.lineHeight === 1 || data?.lineHeight === 2 ? data.lineHeight : 1.5,
    margin: 'standar-4-4-3-3',
  };

  return (
    <div className="tab-content">
      <div className="form-section">
        <h3>Pengaturan Tampilan & Ekspor</h3>
        <div className="form-group">
          <label htmlFor="pengaturan-font">Jenis Huruf (Font)</label>
          <select
            id="pengaturan-font"
            className="form-input"
            value={safeData.fontFamily}
            onChange={e => onChange({ ...safeData, fontFamily: e.target.value as FontFamily })}
          >
            <option value="Times New Roman">Times New Roman</option>
            <option value="Arial">Arial</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="pengaturan-spasi">Spasi Baris</label>
          <select
            id="pengaturan-spasi"
            className="form-input"
            value={safeData.lineHeight}
            onChange={e => onChange({ ...safeData, lineHeight: Number(e.target.value) as SpasiBaris })}
          >
            <option value={1}>1 (Single)</option>
            <option value={1.5}>1.5 (Standar Kampus)</option>
            <option value={2}>2 (Double)</option>
          </select>
        </div>
      </div>

      <div className="form-section">
        <h3>Standar Tata Letak Kampus</h3>
        <p className="hint">
          Format dokumen mengikuti standar akademik Indonesia: Kertas A4 (210 {'\u00D7'} 297 mm), Margin 4-4-3-3 cm (Atas 4 cm, Kiri 4 cm, Kanan 3 cm, Bawah 3 cm), Ukuran huruf 12pt. Pengaturan font dan spasi di atas diterapkan ke pratinjau maupun file Word (.docx).
        </p>
      </div>

      <div className="form-section">
        <h3>Cadangan Proyek (.json)</h3>
        <p className="hint">
          Simpan atau muat ulang proyek makalah dalam format JSON untuk cadangan lokal.
        </p>
        <div className="form-row">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onOpenJson}
            disabled={!onOpenJson}
          >
            Buka Proyek (.json)
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onSaveJson}
            disabled={!onSaveJson}
          >
            Simpan Proyek (.json)
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================
// MAIN EDITOR PANEL COMPONENT
// ============================================

type TabId =
  | 'cover'
  | 'kata-pengantar'
  | 'bab1'
  | 'bab2'
  | 'bab3'
  | 'bab4'
  | 'daftar-pustaka'
  | 'lampiran'
  | 'pengaturan';

interface EditorPanelProps {
  data: DokumentasiMakalah;
  onChange: (updated: DokumentasiMakalah) => void;
  onTabChange?: (tabId: TabId) => void;
  sampleFieldKeys?: Set<string>;
  onMarkFieldEdited?: (fieldKey: string) => void;
  onOpenJson?: () => void;
  onSaveJson?: () => void;
}

const MAKALAH_TABS: { id: TabId; label: string }[] = [
  { id: 'cover', label: 'Cover & Identitas' },
  { id: 'kata-pengantar', label: 'Kata Pengantar' },
  { id: 'bab1', label: 'Bab I' },
  { id: 'bab2', label: 'Bab II' },
  { id: 'bab3', label: 'Bab III' },
  { id: 'daftar-pustaka', label: 'Daftar Pustaka' },
  { id: 'lampiran', label: 'Lampiran' },
  { id: 'pengaturan', label: 'Pengaturan' },
];

const LAPORAN_TABS: { id: TabId; label: string }[] = [
  { id: 'cover', label: 'Cover & Identitas' },
  { id: 'kata-pengantar', label: 'Kata Pengantar' },
  { id: 'bab1', label: 'Bab I' },
  { id: 'bab2', label: 'Bab II' },
  { id: 'bab3', label: 'Bab III' },
  { id: 'bab4', label: 'Bab IV' },
  { id: 'daftar-pustaka', label: 'Daftar Pustaka' },
  { id: 'lampiran', label: 'Lampiran' },
  { id: 'pengaturan', label: 'Pengaturan' },
];

const EMPTY_SAMPLE_KEYS = new Set<string>();
const NOOP_MARK_EDITED = () => {};

export function EditorPanel({
  data,
  onChange,
  onTabChange,
  sampleFieldKeys = EMPTY_SAMPLE_KEYS,
  onMarkFieldEdited = NOOP_MARK_EDITED,
  onOpenJson,
  onSaveJson,
}: EditorPanelProps) {
  const [activeTab, setActiveTab] = useState<TabId>('cover');
  const [pendingClear, setPendingClear] = useState<{ fieldLabel: string; onConfirm: () => void } | null>(null);
  const isLaporan = data.jenisDokumen === 'laporan';
  const tabs = isLaporan ? LAPORAN_TABS : MAKALAH_TABS;
  const effectiveTab: TabId = !isLaporan && activeTab === 'bab4' ? 'bab3' : activeTab;

  const requestClear = useCallback((fieldLabel: string, onConfirm: () => void) => {
    setPendingClear({ fieldLabel, onConfirm });
  }, []);

  useEffect(() => {
    if (!pendingClear) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPendingClear(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingClear]);

  const handleNestedChange = useCallback(<T extends keyof DokumentasiMakalah>(
    key: T,
    updater: (val: DokumentasiMakalah[T]) => DokumentasiMakalah[T]
  ) => {
    const nextData = { ...data, [key]: updater(data[key]) } as DokumentasiMakalah;
    onChange(nextData);
  }, [data, onChange]);

  const handleTabClick = (tabId: TabId) => {
    setActiveTab(tabId);
    onTabChange?.(tabId);
  };

  return (
    <SampleTrackingContext.Provider value={{ sampleFieldKeys, onMarkFieldEdited }}>
      <ClearConfirmContext.Provider value={requestClear}>
        <div className="editor-panel">
          {/* Tab Navigation */}
          <div className="editor-tabs" role="tablist">
            {tabs.map(tab => (
              <button
                key={tab.id}
                role="tab"
                className={`editor-tab ${effectiveTab === tab.id ? 'active' : ''}`}
                onClick={() => handleTabClick(tab.id)}
                aria-selected={effectiveTab === tab.id}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="editor-content" role="tabpanel">
            {sampleFieldKeys.size > 0 && (
              <div className="sample-warning-banner" role="status">
                Dokumen ini masih memuat teks contoh. Kolom bertanda <span className="sample-badge">TEKS CONTOH</span> belum diubah - ganti dengan isi makalah Anda.
              </div>
            )}
          {effectiveTab === 'cover' && (
            <CoverTab
              data={data.cover ?? {
                judulMakalah: '',
                keteranganTugas: '',
                namaMataKuliah: '',
                dosenPengampu: '',
                logoUrl: '',
                daftarPenulis: [{ nama: '', nim: '' }],
                programStudi: '',
                fakultas: '',
                universitas: '',
                kota: '',
                tahun: DEFAULT_TAHUN,
              }}
              jenisDokumen={data.jenisDokumen}
              onChange={cover => handleNestedChange('cover', () => cover)}
            />
          )}
          {effectiveTab === 'kata-pengantar' && (
            <KataPengantarTab
              data={data.kataPengantar ?? { isiParagraf: [''], tempatTanggal: '', namaPenyusunTtd: '' }}
              onChange={kp => handleNestedChange('kataPengantar', () => kp)}
            />
          )}
          {effectiveTab === 'bab1' && (
            <Bab1Tab
              data={data.bab1 ?? { latarBelakang: [''], rumusanMasalah: [''], tujuanPenulisan: [''] }}
              onChange={b1 => handleNestedChange('bab1', () => b1)}
            />
          )}
          {effectiveTab === 'bab2' && (
            isLaporan ? (
              <BabDinamisTab
                data={getBabLandasanTeori(data)}
                nomorBab={2}
                judulDefault="Landasan Teori"
                onChange={lt => handleNestedChange('babLandasanTeori', () => lt)}
              />
            ) : (
              <BabDinamisTab
                data={data.bab2 ?? {
                  id: 'bab2-root',
                  nomorBab: 2,
                  judulBab: 'Pembahasan',
                  subbab: [{ id: 'subbab-1', judulSubbab: '', isiParagraf: [''], subSubbab: [] }],
                }}
                nomorBab={2}
                judulDefault="Pembahasan"
                onChange={b2 => handleNestedChange('bab2', () => b2)}
              />
            )
          )}
          {effectiveTab === 'bab3' && (
            isLaporan ? (
              <BabDinamisTab
                data={data.bab2 ?? {
                  id: 'bab3-root',
                  nomorBab: 3,
                  judulBab: 'Pembahasan',
                  subbab: [{ id: 'subbab-1', judulSubbab: '', isiParagraf: [''], subSubbab: [] }],
                }}
                nomorBab={3}
                judulDefault="Pembahasan"
                onChange={b2 => handleNestedChange('bab2', () => b2)}
              />
            ) : (
              <BabPenutupTab
                data={data.bab3 ?? { kesimpulan: [''], saran: [''] }}
                nomorBab={3}
                onChange={b3 => handleNestedChange('bab3', () => b3)}
              />
            )
          )}
          {effectiveTab === 'bab4' && isLaporan && (
            <BabPenutupTab
              data={data.bab3 ?? { kesimpulan: [''], saran: [''] }}
              nomorBab={4}
              onChange={b3 => handleNestedChange('bab3', () => b3)}
            />
          )}
          {effectiveTab === 'daftar-pustaka' && (
            <DaftarPustakaTab
              data={Array.isArray(data.daftarPustaka) ? data.daftarPustaka : []}
              onChange={refs => handleNestedChange('daftarPustaka', () => refs)}
            />
          )}
          {effectiveTab === 'lampiran' && (
            <LampiranTab
              data={Array.isArray(data.lampiran) ? data.lampiran : []}
              onChange={lamp => handleNestedChange('lampiran', () => lamp)}
            />
          )}
          {effectiveTab === 'pengaturan' && (
            <PengaturanTab
              data={data.pengaturan ?? DEFAULT_PENGATURAN}
              onChange={peng => handleNestedChange('pengaturan', () => peng)}
              onOpenJson={onOpenJson}
              onSaveJson={onSaveJson}
            />
          )}
        </div>
      </div>

      {pendingClear && (
        <div
          className="confirm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-clear-title"
          onClick={() => setPendingClear(null)}
        >
          <div className="confirm-modal" onClick={e => e.stopPropagation()}>
            <h4 id="confirm-clear-title" className="confirm-modal-title">Kosongkan Teks Kolom?</h4>
            <p className="confirm-modal-message">
              Seluruh teks di kolom &ldquo;{pendingClear.fieldLabel}&rdquo; akan dikosongkan. Baris atau subbab tidak akan dihapus.
            </p>
            <div className="confirm-modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setPendingClear(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  pendingClear.onConfirm();
                  setPendingClear(null);
                }}
              >
                Ya, Kosongkan
              </button>
            </div>
          </div>
        </div>
      )}
      </ClearConfirmContext.Provider>
    </SampleTrackingContext.Provider>
  );
}

export default EditorPanel;