import { AVAILABLE_ICONS, AVAILABLE_BACKGROUNDS } from '../lib/icons';
import { LearningApp, AppCategory } from '../types';
import { X, Upload, FileCode, Check, HelpCircle, Code } from 'lucide-react';
import React, { useState, useEffect, useRef } from 'react';

interface AppModalProps {
  appToEdit?: LearningApp | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (app: Omit<LearningApp, 'id' | 'createdAt'> & { id?: string }) => void;
}

const DEFAULT_CODE_TEMPLATE = `<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Aplikasi Saya</title>
    <style>
        body {
            font-family: system-ui, sans-serif;
            background: #fff;
            color: #333;
            padding: 24px;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            margin: 0;
        }
        .card {
            border: 1px solid #ddd;
            padding: 24px;
            border-radius: 8px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.05);
            max-width: 400px;
            text-align: center;
        }
    </style>
</head>
<body>
    <div class="card">
        <h2>Halo Dunia! 🚀</h2>
        <p>Ganti kode HTML ini dengan rancangan aplikasi asbak buatan Anda sendiri.</p>
        <button onclick="alert('Bekerja Offline!')">Klik Saya</button>
    </div>
</body>
</html>`;

export default function AppModal({ appToEdit, isOpen, onClose, onSave }: AppModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<AppCategory>('Media');
  const [type, setType] = useState<'url' | 'html_file' | 'code' | 'pdf_file'>('url');
  const [url, setUrl] = useState('');
  const [content, setContent] = useState('');
  const [icon, setIcon] = useState('FileText');
  const [color, setColor] = useState('indigo');
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState<number | undefined>(undefined);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync state when open or when appToEdit changes
  useEffect(() => {
    if (appToEdit) {
      setTitle(appToEdit.title);
      setDescription(appToEdit.description);
      setCategory(appToEdit.category);
      setType(appToEdit.type);
      setUrl(appToEdit.url || '');
      setContent(appToEdit.content || '');
      setIcon(appToEdit.icon);
      setColor(appToEdit.color);
      setFileName(appToEdit.type === 'html_file' ? 'Berkas_Tersimpan.html' : appToEdit.type === 'pdf_file' ? 'Berkas_Tersimpan.pdf' : '');
      setFileSize(appToEdit.fileSize);
    } else {
      // Clear fields to defaults
      setTitle('');
      setDescription('');
      setCategory('Media');
      setType('url');
      setUrl('');
      setContent(DEFAULT_CODE_TEMPLATE);
      setIcon('FileText');
      setColor('indigo');
      setFileName('');
      setFileSize(undefined);
    }
  }, [appToEdit, isOpen]);

  // Handle HTML File Selection
  const handleFileRead = (file: File) => {
    if (!file) return;

    if (!file.name.endsWith('.html') && !file.name.endsWith('.htm')) {
      alert('Maaf, hanya berkas berekstensi .html atau .htm yang didukung.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      setContent(text);
      setFileName(file.name);
      setFileSize(file.size);
      // Automatically pull titles if empty
      if (!title) {
        const titleMatch = text.match(/<title>([^<]+)<\/title>/i);
        if (titleMatch && titleMatch[1]) {
          setTitle(titleMatch[1].trim());
        } else {
          setTitle(file.name.replace(/\.[^/.]+$/, ''));
        }
      }
    };
    reader.readAsText(file);
  };

  // Handle PDF File Selection
  const handlePdfFileRead = (file: File) => {
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      alert('Maaf, hanya berkas berekstensi .pdf yang didukung.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const base64String = e.target?.result as string;
      setContent(base64String);
      setFileName(file.name);
      setFileSize(file.size);
      // Automatically pull titles if empty
      if (!title) {
        setTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
    };
    reader.readAsDataURL(file);
  };

  const onFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (type === 'pdf_file') {
        handlePdfFileRead(file);
      } else {
        handleFileRead(file);
      }
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      if (type === 'pdf_file') {
        handlePdfFileRead(file);
      } else {
        handleFileRead(file);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim() || !description.trim()) {
      alert('Mohon lengkapi judul dan deskripsi aplikasi.');
      return;
    }

    if (type === 'url' && !url.trim()) {
      alert('Mohon isi alamat URL link aplikasi.');
      return;
    }

    if (type === 'html_file' && !content) {
      alert('Mohon unggah berkas HTML terlebih dahulu.');
      return;
    }

    if (type === 'pdf_file' && !content) {
      alert('Mohon unggah berkas PDF terlebih dahulu.');
      return;
    }

    if (type === 'code' && !content.trim()) {
      alert('Mohon isikan kode HTML/JS aplikasi.');
      return;
    }

    // Save
    onSave({
      id: appToEdit?.id,
      title: title.trim(),
      description: description.trim(),
      category,
      type,
      url: type === 'url' ? url.trim() : undefined,
      content: type !== 'url' ? content : undefined,
      icon: type === 'pdf_file' && icon === 'FileText' ? 'FileText' : icon,
      color,
      isFavorite: appToEdit ? appToEdit.isFavorite : false,
      fileSize: (type === 'html_file' || type === 'pdf_file') ? fileSize : undefined
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto" id="app-modal-overlay">
      <div 
        className="relative bg-white w-full max-w-2xl sm:rounded-2xl shadow-xl border border-slate-150 flex flex-col h-full sm:h-auto max-h-full sm:max-h-[90vh]"
        id="app-modal-dialog"
      >
        {/* Header Modal */}
        <header className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-slate-800 text-sm sm:text-lg flex items-center gap-1.5">
              {appToEdit ? 'Edit Aplikasi Pembelajaran' : 'Unggah Aplikasi Baru'}
            </h2>
            <p className="text-slate-400 text-[10px] sm:text-xs mt-0.5">
              Masukkan berkas atau tautan edukasi untuk diakses sepenuhnya offline
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-colors"
            id="close-modal-btn"
          >
            <X size={18} />
          </button>
        </header>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5">
          {/* Judul & Kategori */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Nama Aplikasi</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Rapor Siswa, Kuis Trigonometri..."
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 outline-hidden focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 transition-all text-sm font-medium"
                maxLength={80}
                required
                id="modal-app-title"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Kategori Ruang</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AppCategory)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 outline-hidden bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 transition-all text-sm font-medium text-slate-700"
                id="modal-app-category"
              >
                <option value="Raport">✏️ Raport (Hasil Belajar)</option>
                <option value="Soal">📝 Soal (Evaluasi / Ujian)</option>
                <option value="Modul">📚 Modul (E-Book / Bahan Ajar)</option>
                <option value="Media">💻 Media Pembelajaran Interaktif</option>
                <option value="Lainnya">⚙️ Lainnya</option>
              </select>
            </div>
          </div>

          {/* Deskripsi */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Deskripsi Pembelajaran</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Deskripsikan cara penggunaan, sasaran kelas, serta materi bimbingan aplikasi..."
              rows={3}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 outline-hidden focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 transition-all text-sm text-slate-700 leading-relaxed"
              maxLength={220}
              required
              id="modal-app-desc"
            />
          </div>

          {/* Setup / Deployment Type */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Metode Pemuatan Aplikasi</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-50 border border-slate-100 rounded-xl" id="modal-app-type-selector">
              <button
                type="button"
                onClick={() => setType('url')}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  type === 'url'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
                id="modal-type-url"
              >
                Tautan URL Web
              </button>
              <button
                type="button"
                onClick={() => setType('html_file')}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  type === 'html_file'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
                id="modal-type-file"
              >
                Berkas HTML
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('pdf_file');
                  setIcon('FileText');
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  type === 'pdf_file'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
                id="modal-type-pdf"
              >
                Berkas PDF
              </button>
              <button
                type="button"
                onClick={() => setType('code')}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  type === 'code'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
                id="modal-type-code"
              >
                Tulis Kode HTML
              </button>
            </div>
          </div>

          {/* Type Dependent Inputs */}
          <div>
            {type === 'url' && (
              <div className="flex flex-col gap-1.5 animate-fadeIn">
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Alamat URL Aplikasi</label>
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://contoh-soal-sekolah.com/widget-kuis"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 outline-hidden focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 transition-all text-sm font-mono"
                  id="modal-input-url"
                />
                <span className="text-[10px] text-slate-400 font-medium">
                  💡 Tips: Pastikan situs mendukung untuk dimuat dalam mode <em>iframe</em> (tidak memblokir X-Frame-Options).
                </span>
              </div>
            )}

            {type === 'html_file' && (
              <div className="space-y-3 animate-fadeIn">
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Unggah Berkas HTML (.html / .htm)</label>
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 select-none ${
                    isDragOver
                      ? 'border-indigo-500 bg-indigo-50/50'
                      : 'border-slate-200 hover:border-indigo-400 bg-slate-50/50 hover:bg-slate-50'
                  }`}
                  id="modal-dropzone"
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={onFileInputChange}
                    accept=".html,.htm"
                    className="hidden"
                  />
                  
                  <div className="flex flex-col items-center gap-2">
                    <div className="p-3 bg-white border border-slate-100 rounded-full text-indigo-600 shadow-xs">
                      <Upload size={20} />
                    </div>
                    {fileName ? (
                      <div>
                        <p className="font-semibold text-sm text-indigo-600 truncate max-w-sm mx-auto">
                          {fileName}
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          Klik kembali atau seret berkas untuk menimpa • {(fileSize ? fileSize / 1024 : 0).toFixed(1)} KB
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="font-semibold text-sm text-slate-700">
                          Seret berkas HTML Anda ke sini, atau klik untuk memilih
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          Hanya menerima berkas .html mandiri (skrip & styling internal)
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-100 flex items-start gap-2.5 text-xs text-emerald-800 leading-relaxed">
                  <span className="font-bold flex-shrink-0 bg-emerald-200 text-emerald-900 rounded-full w-4 h-4 flex items-center justify-center font-mono">i</span>
                  <span>
                    <strong>Terintegrasi Penuh Offline:</strong> Berkas akan dibaca menjadi string teks murni dan disimpan langsung ke basis data browser lokal Anda (IndexedDB), sehingga aplikasi Anda ini akan dapat beroperasi selamanya 100% tanpa jaringan kuota internet!
                  </span>
                </div>
              </div>
            )}

            {type === 'pdf_file' && (
              <div className="space-y-3 animate-fadeIn">
                <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Unggah Berkas PDF (.pdf)</label>
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 select-none ${
                    isDragOver
                      ? 'border-rose-500 bg-rose-50/50'
                      : 'border-slate-200 hover:border-rose-400 bg-slate-50/50 hover:bg-slate-50'
                  }`}
                  id="modal-dropzone-pdf"
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={onFileInputChange}
                    accept=".pdf"
                    className="hidden"
                  />
                  
                  <div className="flex flex-col items-center gap-2">
                    <div className="p-3 bg-white border border-slate-100 rounded-full text-rose-600 shadow-xs">
                      <Upload size={20} />
                    </div>
                    {fileName ? (
                      <div>
                        <p className="font-semibold text-sm text-rose-600 truncate max-w-sm mx-auto">
                          {fileName}
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          Klik kembali atau seret berkas untuk menimpa • {(fileSize ? fileSize / 1024 : 0).toFixed(1)} KB
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="font-semibold text-sm text-slate-700">
                          Seret berkas PDF Anda ke sini, atau klik untuk memilih
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          Hanya menerima berkas .pdf mandiri
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-3.5 bg-rose-50 rounded-xl border border-rose-100 flex items-start gap-2.5 text-xs text-rose-800 leading-relaxed">
                  <span className="font-bold flex-shrink-0 bg-rose-200 text-rose-900 rounded-full w-4 h-4 flex items-center justify-center font-mono">i</span>
                  <span>
                    <strong>Bahan Ajar Offline:</strong> Berkas PDF akan disimpan langsung ke basis data lokal Anda (IndexedDB) dalam format terenkripsi aman, siap dibaca kapan saja tanpa membutuhkan koneksi internet.
                  </span>
                </div>
              </div>
            )}

            {type === 'code' && (
              <div className="space-y-3 animate-fadeIn">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Editor Kode HTML & Javascript</label>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm('Atur ulang ke template kode semula? Perubahan Anda akan hilang.')) {
                        setContent(DEFAULT_CODE_TEMPLATE);
                      }
                    }}
                    className="text-[10px] font-semibold text-indigo-600 hover:underline"
                    id="modal-reset-template"
                  >
                    Atur Ulang Template
                  </button>
                </div>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Tulis kode HTML lengkap..."
                  rows={8}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 outline-hidden focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 transition-all font-mono text-xs text-slate-800 bg-slate-50 leading-normal"
                  id="modal-input-code"
                />
              </div>
            )}
          </div>

          {/* Aesthetic Preferences (Icon & Color Selection) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-100 pt-4">
            {/* Color Palette Selection */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Aksen Warna Tema</label>
              <div className="flex flex-wrap gap-2 py-1" id="modal-color-selectors">
                {AVAILABLE_BACKGROUNDS.map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => setColor(item.name)}
                    className={`w-8 h-8 rounded-full border transform active:scale-90 transition-all cursor-pointer relative ${
                      item.name === 'emerald' ? 'bg-emerald-500 border-emerald-600' :
                      item.name === 'indigo' ? 'bg-indigo-500 border-indigo-600' :
                      item.name === 'amber' ? 'bg-amber-500 border-amber-600' :
                      item.name === 'teal' ? 'bg-teal-500 border-teal-600' :
                      item.name === 'sky' ? 'bg-sky-500 border-sky-600' :
                      item.name === 'purple' ? 'bg-purple-500 border-purple-600' :
                      'bg-rose-500 border-rose-600'
                    }`}
                    title={item.name}
                    id={`color-select-${item.name}`}
                  >
                    {color === item.name && (
                      <span className="absolute inset-0 flex items-center justify-center text-white">
                        <Check size={14} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Icon Picker */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Ikon Pengenal</label>
              <select
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 outline-hidden bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 transition-all text-sm font-medium text-slate-700"
                id="modal-icon-select"
              >
                {AVAILABLE_ICONS.map((ic) => (
                  <option key={ic.name} value={ic.name}>
                    {ic.name === 'Calculator' && '✏️'} {ic.name === 'Brain' && '🧠'} {ic.name === 'BookOpen' && '📖'} {ic.name === 'Component' && '⚙️'} {ic.name === 'Folder' && '📂'} {ic.name === 'FileText' && '📄'} {ic.name === 'Cpu' && '🔬'} {ic.name === 'Sparkles' && '✨'} {ic.name === 'GraduationCap' && '🎓'} {ic.name === 'Globe' && '🌐'} {ic.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </form>

        {/* Footer actions */}
        <footer className="px-4 sm:px-6 py-3.5 sm:py-4 border-t border-slate-100 bg-slate-50 sm:rounded-b-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
          <div className="text-[10px] sm:text-[11px] text-indigo-700 font-semibold flex items-center gap-1.5 bg-indigo-50/50 border border-indigo-100/50 px-3 py-1.5 rounded-lg">
            <Check size={13} className="text-indigo-600 shrink-0 animate-pulse" />
            <span>Tautan URL/Upload akan langsung dilaunching saat diklik</span>
          </div>
          <div className="flex items-center justify-end gap-2 sm:gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl text-slate-500 hover:bg-slate-100 font-bold text-xs transform active:scale-95 transition-all outline-hidden cursor-pointer"
              id="modal-cancel-btn"
            >
              Batal
            </button>
            <button
              onClick={handleSubmit}
              className="flex-1 sm:flex-initial px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs hover:shadow-sm transform active:scale-95 transition-all outline-hidden cursor-pointer"
              id="modal-save-btn"
            >
              Simpan Aplikasi
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
