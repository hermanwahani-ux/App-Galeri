import { LearningApp } from '../types';
import { ArrowLeft, RefreshCw, ExternalLink, WifiOff, Download, FileText } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import PdfCanvasViewer from './PdfCanvasViewer';

interface AppRunnerProps {
  app: LearningApp;
  onClose: () => void;
}

export default function AppRunner({ app, onClose }: AppRunnerProps) {
  const [iframeKey, setIframeKey] = useState<number>(0);
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Detect if the app is representing a PDF (either an online URL pointing to a PDF, or a locally uploaded `.pdf` file)
  const isOnlinePdf = app.type === 'url' && !!app.url && (
    app.url.toLowerCase().endsWith('.pdf') || 
    app.url.toLowerCase().includes('.pdf?') ||
    app.url.toLowerCase().includes('/pdf/') ||
    app.url.toLowerCase().includes('mime=application/pdf')
  );
  
  const isRawPdfFile = app.type === 'pdf_file';
  const isPdf = isOnlinePdf || isRawPdfFile;

  // Convert offline base64 PDF into a blob URL
  useEffect(() => {
    if (!app.content) return undefined;

    if (app.type === 'pdf_file') {
      try {
        const base64Data = app.content.includes('base64,') 
          ? app.content.split('base64,')[1] 
          : app.content;
          
        const binaryString = atob(base64Data);
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        setObjectUrl(url);

        return () => {
          URL.revokeObjectURL(url);
        };
      } catch (err) {
        console.error('Failed to parse local offline PDF file:', err);
      }
    } else if (app.type !== 'url') {
      const blob = new Blob([app.content], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      setObjectUrl(url);

      return () => {
        URL.revokeObjectURL(url);
      };
    }
    return undefined;
  }, [app.content, app.type]);

  const handleRefresh = () => {
    setIframeKey(prev => prev + 1);
  };

  const handleOpenNewTab = () => {
    const targetUrl = isOnlinePdf ? app.url : (objectUrl || '#');
    if (targetUrl && targetUrl !== '#') {
      window.open(targetUrl, '_blank');
    }
  };

  const handleDownloadPdf = () => {
    const sourceUrl = isOnlinePdf ? app.url : objectUrl;
    if (!sourceUrl) return;

    const a = document.createElement('a');
    a.href = sourceUrl;
    a.download = app.title.toLowerCase().endsWith('.pdf') ? app.title : `${app.title}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Google Docs Embedded Online PDF Viewer to bypass CORS and iframe sandbox blocker
  const googleDocsViewerUrl = isOnlinePdf 
    ? `https://docs.google.com/gview?url=${encodeURIComponent(app.url || '')}&embedded=true` 
    : null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col" id="app-runner-overlay">
      {/* Control Navigation Header */}
      <header className="bg-slate-900 border-b border-slate-800 px-4 py-3 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="flex items-center justify-center p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-all duration-200"
            title="Kembali ke Galeri"
            id="runner-back-btn"
          >
            <ArrowLeft size={18} />
          </button>
          
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-sm tracking-tight text-white truncate" id="runner-app-title">
                {app.title}
              </h2>
              <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full font-semibold">
                {app.category}
              </span>
            </div>
            
            <p className="hidden sm:block text-[11px] text-slate-400 font-medium truncate mt-0.5">
              {isOnlinePdf ? `${app.url}` : isRawPdfFile ? 'Membaca berkas PDF edukasi luring' : 'Menjalankan media lokal tersimpan'}
            </p>
          </div>
        </div>

        {/* Runtime Status Badges & Quick actions */}
        <div className="flex items-center gap-4">
          {/* Offline/Online Status */}
          {isOnlinePdf ? (
            <div className="hidden md:flex items-center gap-1.5 bg-rose-950/40 border border-rose-900 px-2.5 py-1 rounded-lg text-rose-450 text-xs" title="PDF daring dimuat melalui pemutar Google Docs">
              <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
              <span className="font-semibold text-[10px] tracking-wide uppercase">PDF Online</span>
            </div>
          ) : isRawPdfFile ? (
            <div className="hidden md:flex items-center gap-1.5 bg-rose-950/40 border border-rose-900 px-2.5 py-1 rounded-lg text-rose-400 text-xs" title="Bahan ajar disimpan secara offline">
              <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse"></span>
              <span className="font-semibold text-[10px] tracking-wide uppercase">PDF Offline</span>
            </div>
          ) : app.type === 'url' ? (
            <div className="hidden md:flex items-center gap-1.5 bg-blue-950/40 border border-blue-900 px-2.5 py-1 rounded-lg text-blue-400 text-xs">
              <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse"></span>
              <span className="font-semibold text-[10px] tracking-wide uppercase">Koneksi Aktif</span>
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-1.5 bg-emerald-950/40 border border-emerald-900 px-2.5 py-1 rounded-lg text-emerald-400 text-xs" title="Berjalan sepenuhnya tanpa koneksi internet">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="font-semibold text-[10px] tracking-wide uppercase">Offline Sandbox</span>
            </div>
          )}

          <div className="h-6 w-px bg-slate-800 hidden sm:block"></div>

          <div className="flex items-center gap-1.5">
            {isPdf && (
              <button
                onClick={handleDownloadPdf}
                className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-all duration-200"
                title="Unduh PDF"
                id="runner-download-pdf-btn"
              >
                <Download size={15} />
              </button>
            )}
            <button
              onClick={handleRefresh}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-all duration-200"
              title="Muat Ulang"
              id="runner-refresh-btn"
            >
              <RefreshCw size={15} />
            </button>
            <button
              onClick={handleOpenNewTab}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-all duration-200"
              title="Buka di Tab Baru"
              id="runner-external-btn"
            >
              <ExternalLink size={15} />
            </button>
          </div>
        </div>
      </header>

      {/* Frame Sandbox Canvas */}
      <main className="flex-1 bg-slate-100 relative h-full w-full flex flex-col">
        {/* PDF Helper Tips Box (Super helpful for sandboxed iframe environments) */}
        {isPdf && (
          <div className="bg-rose-50 border-b border-rose-100 px-4 py-2.5 text-rose-800 text-xs flex flex-wrap items-center justify-between gap-3 animate-fadeIn shadow-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold flex-shrink-0 bg-rose-200 text-rose-900 rounded-full w-5 h-5 flex items-center justify-center text-[10px]">ℹ</span>
              <span>
                <strong>Pratinjau PDF Online & Offline:</strong> Jika pemutar internal browser Anda terhalang kebijakan privasi sandbox, silakan buka langsung berkas di jendela baru.
              </span>
            </div>
            
            <div className="flex items-center gap-2">
              <button
                onClick={handleOpenNewTab}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold px-3 py-1.5 rounded-lg text-[10px] uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <ExternalLink size={11} />
                <span>Buka di Jendela Baru 🌐</span>
              </button>
              <button
                onClick={handleDownloadPdf}
                className="bg-white hover:bg-slate-55 text-rose-700 border border-rose-200 font-extrabold px-3 py-1.5 rounded-lg text-[10px] uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <Download size={11} />
                <span>Unduh PDF</span>
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 relative w-full h-full bg-slate-800">
          {isOnlinePdf && googleDocsViewerUrl ? (
            <iframe
              key={iframeKey}
              src={googleDocsViewerUrl}
              title={app.title}
              className="w-full h-full border-none bg-slate-800"
              id={`runner-iframe-online-pdf-${app.id}`}
            />
          ) : isRawPdfFile && app.content ? (
            <div className="w-full h-full p-2" id={`runner-iframe-pdf-${app.id}`}>
              <PdfCanvasViewer pdfData={app.content} title={app.title} />
            </div>
          ) : app.type === 'url' ? (
            <iframe
              key={iframeKey}
              ref={iframeRef}
              src={app.url}
              title={app.title}
              className="w-full h-full border-none shadow-inner bg-white"
              sandbox="allow-scripts allow-same-origin allow-forms allow-modals"
              referrerPolicy="no-referrer"
              id={`runner-iframe-${app.id}`}
            />
          ) : objectUrl ? (
            <iframe
              key={iframeKey}
              ref={iframeRef}
              src={objectUrl}
              title={app.title}
              className="w-full h-full border-none bg-white shadow-inner"
              sandbox="allow-scripts allow-same-origin allow-forms allow-modals"
              referrerPolicy="no-referrer"
              id={`runner-iframe-${app.id}`}
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center bg-slate-900 border border-slate-800" id="runner-error">
              <WifiOff size={48} className="text-rose-500 mb-4 animate-bounce" />
              <h3 className="text-white text-lg font-bold mb-1">Gagal Muat Aplikasi</h3>
              <p className="text-slate-400 text-sm max-w-sm">
                Konten file lokal kosong atau terfragmentasi. Silakan edit atau unggah ulang file valid.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
