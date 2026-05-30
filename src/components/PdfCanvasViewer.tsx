import { useState, useEffect, useRef } from 'react';
import { 
  ChevronLeft, 
  ChevronRight, 
  ZoomIn, 
  ZoomOut, 
  Loader2, 
  Download,
  AlertCircle,
  FileText,
  List,
  Maximize,
  Minimize
} from 'lucide-react';

interface PdfCanvasViewerProps {
  pdfData: string; // Base64 string or url
  title: string;
}

// Convert Base64 data to printable Uint8Array
const base64ToUint8Array = (base64: string) => {
  const base64Data = base64.includes('base64,') 
    ? base64.split('base64,')[1] 
    : base64;
  const binaryString = atob(base64Data);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

// Dynamically inject PDF.js library with a reliable CDN
const loadPdfJS = (): Promise<any> => {
  return new Promise((resolve, reject) => {
    if ((window as any).pdfjsLib) {
      resolve((window as any).pdfjsLib);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    script.async = true;
    script.onload = () => {
      const pdfjsLib = (window as any).pdfjsLib;
      if (pdfjsLib) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        resolve(pdfjsLib);
      } else {
        reject(new Error('pdfjsLib is not loaded on window'));
      }
    };
    script.onerror = () => {
      reject(new Error('Gagal memuat modul PDF.js dari CDN'));
    };
    document.head.appendChild(script);
  });
};

export default function PdfCanvasViewer({ pdfData, title }: PdfCanvasViewerProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfDocument, setPdfDocument] = useState<any>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(1.2);
  const [pageRendering, setPageRendering] = useState(false);
  const [showThumbnails, setShowThumbnails] = useState(true);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const currentRenderTask = useRef<any>(null);

  // Initialize PDF
  useEffect(() => {
    let active = true;
    let doc: any = null;

    const initPdf = async () => {
      try {
        setLoading(true);
        setError(null);
        
        const pdfjs = await loadPdfJS();
        let loadingTask;

        if (!pdfData.startsWith('http') && (pdfData.startsWith('data:') || pdfData.length > 100)) {
          // Local base64 PDF
          const uint8Array = base64ToUint8Array(pdfData);
          loadingTask = pdfjs.getDocument({ data: uint8Array });
        } else {
          // Online remote PDF URL
          loadingTask = pdfjs.getDocument(pdfData);
        }

        doc = await loadingTask.promise;
        
        if (!active) return;
        
        setPdfDocument(doc);
        setNumPages(doc.numPages);
        setCurrentPage(1);
        setLoading(false);
        
        // Render first page immediately
        setTimeout(() => {
          renderPage(doc, 1, zoom);
        }, 50);

      } catch (err: any) {
        console.error('Error loading PDF:', err);
        if (active) {
          setError(err.message || 'Gagal merender file PDF. Format file tidak kompatibel atau diblokir.');
          setLoading(false);
        }
      }
    };

    initPdf();

    return () => {
      active = false;
      if (currentRenderTask.current) {
        currentRenderTask.current.cancel();
      }
    };
  }, [pdfData]);

  // Handle zooming & page transitions
  const renderPage = async (docInstance: any, pageNum: number, currentZoom: number) => {
    const targetDoc = docInstance || pdfDocument;
    if (!targetDoc || !canvasRef.current) return;

    try {
      setPageRendering(true);
      const page = await targetDoc.getPage(pageNum);
      
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (!context) {
        setPageRendering(false);
        return;
      }

      const viewport = page.getViewport({ scale: currentZoom });
      
      // Adjust size for High DPI screens
      const outputScale = window.devicePixelRatio || 1;
      canvas.width = Math.floor(viewport.width * outputScale);
      canvas.height = Math.floor(viewport.height * outputScale);
      canvas.style.width = Math.floor(viewport.width) + "px";
      canvas.style.height = Math.floor(viewport.height) + "px";

      const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null;

      const renderContext = {
        canvasContext: context,
        viewport: viewport,
        transform: transform
      };

      if (currentRenderTask.current) {
        currentRenderTask.current.cancel();
      }

      currentRenderTask.current = page.render(renderContext);
      await currentRenderTask.current.promise;
      setPageRendering(false);
    } catch (err: any) {
      if (err.name !== 'RenderingCancelledException') {
        console.error('Error rendering page:', err);
        setPageRendering(false);
      }
    }
  };

  const handlePageChange = (newPage: number) => {
    if (!pdfDocument || pageRendering) return;
    if (newPage < 1 || newPage > numPages) return;
    setCurrentPage(newPage);
    renderPage(pdfDocument, newPage, zoom);
  };

  const handleZoomChange = (factor: number) => {
    if (!pdfDocument || pageRendering) return;
    const nextZoom = Math.min(Math.max(zoom + factor, 0.5), 3.0);
    setZoom(nextZoom);
    renderPage(pdfDocument, currentPage, nextZoom);
  };

  const handleFitPage = () => {
    if (!pdfDocument || !containerRef.current) return;
    
    // Auto scale to parent container's width
    const parentWidth = containerRef.current.clientWidth - 48; // padding
    const targetScale = parentWidth / 612; // Standard letter size width
    const roundedZoom = Math.round(targetScale * 10) / 10;
    setZoom(roundedZoom || 1.0);
    renderPage(pdfDocument, currentPage, roundedZoom || 1.0);
  };

  return (
    <div className="flex flex-col h-full w-full bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-2xl relative">
      {/* Toolbar Controls */}
      <div className="bg-slate-900 border-b border-slate-800 px-4 py-2 flex.5 flex flex-wrap items-center justify-between gap-3 text-slate-300 z-10">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowThumbnails(!showThumbnails)}
            className={`p-2 rounded-lg hover:bg-slate-800 transition ${
              showThumbnails ? 'text-rose-500 bg-rose-500/10' : 'text-slate-400'
            }`}
            title="Daftar Halaman"
          >
            <List size={16} />
          </button>
          
          <div className="h-4 w-px bg-slate-800"></div>

          {/* Simple navigation */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage <= 1 || pageRendering}
              className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-transparent"
              title="Halaman Sebelumnya"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-xs font-semibold px-2 min-w-[70px] text-center font-mono select-none">
              Hal. {currentPage} / {numPages || '...'}
            </span>
            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage >= numPages || pageRendering}
              className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-transparent"
              title="Halaman Berikutnya"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* Zooming Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleZoomChange(-0.2)}
            disabled={zoom <= 0.6 || pageRendering}
            className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-40"
            title="Perkecil"
          >
            <ZoomOut size={16} />
          </button>
          <span className="text-[11px] font-bold font-mono min-w-10 text-center select-none">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={() => handleZoomChange(0.2)}
            disabled={zoom >= 2.8 || pageRendering}
            className="p-1.5 rounded-lg hover:bg-slate-800 disabled:opacity-40"
            title="Perbesar"
          >
            <ZoomIn size={16} />
          </button>
          
          <div className="h-4 w-px bg-slate-800"></div>

          <button
            onClick={handleFitPage}
            className="text-[10px] uppercase font-extrabold px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 hover:bg-slate-800 transition"
            title="Sesuai Lebar Halaman"
          >
            Sesuai Lebar
          </button>
        </div>
      </div>

      {/* Main Reader Stage */}
      <div className="flex-1 flex overflow-hidden relative min-h-0 bg-slate-950">
        
        {/* Thumbnails Sidebar */}
        {showThumbnails && !loading && !error && (
          <aside className="w-48 border-r border-slate-800 bg-slate-900/40 p-3 overflow-y-auto no-scrollbar flex-shrink-0 animate-slideRight">
            <p className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-2.5">
              Daftar Konten
            </p>
            <div className="space-y-1.5">
              {Array.from({ length: numPages }).map((_, index) => {
                const pageNo = index + 1;
                return (
                  <button
                    key={pageNo}
                    onClick={() => handlePageChange(pageNo)}
                    className={`w-full flex items-center justify-between text-left p-2.5 rounded-lg text-xs font-semibold transition-all group ${
                      currentPage === pageNo
                        ? 'bg-rose-500/10 text-rose-450 border border-rose-500/20'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/60 border border-transparent'
                    }`}
                  >
                    <span className="truncate flex items-center gap-2">
                      <FileText size={12} className={currentPage === pageNo ? 'text-rose-400' : 'text-slate-500'} />
                      <span>Halaman {pageNo}</span>
                    </span>
                    {currentPage === pageNo && (
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
                    )}
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* Loading and Error Overlays */}
        {loading && (
          <div className="absolute inset-x-0 top-0 bottom-0 bg-slate-950 z-20 flex flex-col items-center justify-center p-8">
            <Loader2 className="text-rose-500 animate-spin mb-3" size={32} />
            <h4 className="text-white font-bold text-sm">Menyiapkan Bahan Ajar</h4>
            <p className="text-slate-400 text-xs mt-1 animate-pulse">Sedang merender lembar PDF lokal Anda...</p>
          </div>
        )}

        {error && (
          <div className="absolute inset-x-0 top-0 bottom-0 bg-slate-950 z-20 flex flex-col items-center justify-center p-6 text-center">
            <AlertCircle className="text-amber-500 mb-3" size={40} />
            <h4 className="text-white font-bold text-sm">Pratinjau PDF Gagal</h4>
            <p className="text-slate-400 text-xs mt-1.5 max-w-sm leading-relaxed">
              {error}
            </p>
            <div className="mt-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[11px] text-amber-200 max-w-xs leading-relaxed text-left">
              Silakan unduh dokumen untuk membukanya secara lokal, atau buka berkas menggunakan tautan di jendela baru.
            </div>
          </div>
        )}

        {/* Main interactive Canvas Render area */}
        <div 
          ref={containerRef}
          className="flex-1 overflow-auto p-6 flex justify-center items-start scroll-smooth"
        >
          <div className="relative shadow-2xl rounded-sm overflow-hidden border border-slate-700/50 bg-white select-none transition-transform duration-100">
            <canvas ref={canvasRef} className="block shadow-inner" />
            {pageRendering && (
              <div className="absolute top-3 right-3 bg-slate-900/80 border border-slate-800 text-slate-300 font-bold font-mono text-[9px] px-2.5 py-1 rounded-md flex items-center gap-1.5 shadow-md">
                <Loader2 className="animate-spin text-rose-500" size={10} />
                <span>MEMUAT HALAMAN...</span>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
