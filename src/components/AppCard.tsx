import { useState } from 'react';
import { getIconComponent } from '../lib/icons';
import { LearningApp } from '../types';
import { Play, Star, Trash2, Edit2, Link, FileCode, CheckCircle2, FileText } from 'lucide-react';
import { motion } from 'motion/react';

interface AppCardProps {
  key?: any;
  app: LearningApp;
  onLaunch: (app: LearningApp) => void;
  onEdit: (app: LearningApp) => void;
  onDelete: (id: string) => any;
  onToggleFavorite: (id: string) => any;
  isAdmin?: boolean;
}

export default function AppCard({ app, onLaunch, onEdit, onDelete, onToggleFavorite, isAdmin = false }: AppCardProps) {
  const IconComponent = getIconComponent(app.icon);
  const [isConfirming, setIsConfirming] = useState(false);

  // Detect if the app represents a PDF document
  const isPDF = 
    (app.type === 'url' && !!app.url && (
      app.url.toLowerCase().endsWith('.pdf') || 
      app.url.toLowerCase().includes('.pdf?') ||
      app.url.toLowerCase().includes('/pdf/') ||
      app.url.toLowerCase().includes('mime=application/pdf')
    )) ||
    (!!app.content && (
      app.content.toLowerCase().includes('application/pdf') ||
      app.content.startsWith('%PDF') ||
      app.content.toLowerCase().includes('type="application/pdf"')
    )) ||
    (app.title.toLowerCase().endsWith('.pdf') || app.title.toLowerCase().includes('(pdf)'));

  // Use FileText if PDF detected, otherwise mapped icon
  const RenderedIcon = isPDF ? FileText : IconComponent;

  // Mapped background and border styles
  const colorMap: Record<string, { bg: string; text: string; ring: string; badge: string }> = {
    emerald: { bg: 'bg-emerald-50/80', text: 'text-emerald-600', ring: 'hover:ring-emerald-400', badge: 'bg-emerald-100 text-emerald-800' },
    indigo: { bg: 'bg-indigo-50/80', text: 'text-indigo-600', ring: 'hover:ring-indigo-400', badge: 'bg-indigo-100 text-indigo-800' },
    amber: { bg: 'bg-amber-50/80', text: 'text-amber-600', ring: 'hover:ring-amber-400', badge: 'bg-amber-100 text-amber-800' },
    teal: { bg: 'bg-teal-50/80', text: 'text-teal-600', ring: 'hover:ring-teal-400', badge: 'bg-teal-100 text-teal-800' },
    sky: { bg: 'bg-sky-50/80', text: 'text-sky-600', ring: 'hover:ring-sky-400', badge: 'bg-sky-100 text-sky-800' },
    purple: { bg: 'bg-purple-50/80', text: 'text-purple-600', ring: 'hover:ring-purple-400', badge: 'bg-purple-100 text-purple-800' },
    rose: { bg: 'bg-rose-50/80', text: 'text-rose-600', ring: 'hover:ring-rose-400', badge: 'bg-rose-100 text-rose-800' }
  };

  const style = colorMap[app.color] || colorMap.indigo;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.2 }}
      className={`relative group bg-white rounded-2xl p-6 border border-slate-100 shadow-xs hover:shadow-md transition-all duration-300 ring-2 ring-transparent ${style.ring}`}
      id={`app-card-${app.id}`}
    >
      {/* Category Tag & Favorite Button */}
      <div className="flex items-center justify-between gap-2 mb-4">
        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${style.badge}`}>
          {app.category}
        </span>

        <div className="flex items-center gap-1">
          <button
            onClick={() => onToggleFavorite(app.id)}
            className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-amber-500 transition-colors"
            title={app.isFavorite ? 'Hapus Terfavorit' : 'Semua Favorit'}
            id={`btn-fav-${app.id}`}
          >
            <Star size={17} className={app.isFavorite ? 'fill-amber-400 text-amber-500' : ''} />
          </button>
        </div>
      </div>

      {/* Main App Metadata (Clickable to Launch) */}
      <div 
        onClick={() => onLaunch(app)}
        className="flex gap-4 mb-4 cursor-pointer select-none group/meta"
        title={`Jalankan ${app.title}`}
        id={`card-launcher-header-${app.id}`}
      >
        <div className={`p-3.5 rounded-xl ${style.bg} ${style.text} flex-shrink-0 transition-all duration-300 group-hover/meta:scale-110 group-hover/meta:shadow-xs active:scale-95`}>
          <RenderedIcon size={24} strokeWidth={2.2} />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="font-bold text-slate-800 text-base leading-snug tracking-tight group-hover/meta:text-indigo-600 group-hover/meta:underline transition-all duration-200 truncate">
            {app.title}
          </h4>
          {(app.fileSize || isPDF) && (
            <div className="flex items-center gap-1.5 mt-1 font-mono text-[10px] text-slate-400">
              {isPDF && (
                <span className="bg-rose-50 text-rose-600 px-1.5 py-0.5 rounded font-extrabold text-[9px] uppercase tracking-wider border border-rose-100">
                  PDF
                </span>
              )}
              {app.fileSize && (
                <span>• {(app.fileSize / 1024).toFixed(1)} KB</span>
              )}
            </div>
          )}
        </div>
      </div>

      <p className="text-slate-500 text-xs leading-relaxed mb-3 line-clamp-3 min-h-[54px]">
        {app.description}
      </p>

      {/* Direct Link/Access Section */}
      {app.type === 'url' && (
        <div className="mb-5 flex min-h-[32px]">
          <a
            href={app.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline bg-slate-50 border border-slate-100 px-3 py-1.5 rounded-lg max-w-full"
            id={`direct-link-${app.id}`}
            title={`Buka Tautan: ${app.url}`}
            onClick={(e) => {
              // Stop propagation to prevent any parent click handlers from firing unexpectedly
              e.stopPropagation();
            }}
          >
            <Link size={12} className="shrink-0 text-indigo-500" />
            <span className="truncate max-w-[220px]">{app.url}</span>
          </a>
        </div>
      )}

      {/* Action Tray */}
      <div className="flex items-center gap-2 justify-between border-t border-slate-50 pt-4">
        {isAdmin ? (
          <div className="flex items-center gap-1">
            {!isConfirming ? (
              <>
                <button
                  onClick={() => onEdit(app)}
                  className="p-2 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-50 transition-colors mr-0.5"
                  title="Edit Aplikasi"
                  id={`btn-edit-${app.id}`}
                >
                  <Edit2 size={15} />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsConfirming(true);
                  }}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-50 transition-colors"
                  title="Hapus"
                  id={`btn-del-${app.id}`}
                >
                  <Trash2 size={15} />
                </button>
              </>
            ) : (
              <div className="flex items-center gap-1 bg-rose-50/80 border border-rose-100 p-1 rounded-lg animate-in fade-in duration-200">
                <span className="text-[9px] font-extrabold text-rose-600 px-1 leading-none">Hapus?</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(app.id);
                    setIsConfirming(false);
                  }}
                  className="px-2 py-0.5 text-[9px] font-bold rounded bg-rose-650 hover:bg-rose-700 bg-rose-600 text-white transition-colors cursor-pointer"
                  title="Ya, Hapus"
                  id={`btn-del-yes-${app.id}`}
                >
                  Ya
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsConfirming(false);
                  }}
                  className="px-1.5 py-0.5 text-[9px] font-semibold rounded bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
                  title="Batal"
                  id={`btn-del-no-${app.id}`}
                >
                  Batal
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="text-[10px] text-slate-400 font-semibold bg-slate-50 px-2.5 py-1 rounded-md border border-slate-100 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            <span>Siswa / Umum</span>
          </div>
        )}

        <button
          onClick={() => onLaunch(app)}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-xs group-hover:shadow-sm transform active:scale-95 transition-all duration-200 ${
            app.color === 'emerald' ? 'bg-emerald-600 hover:bg-emerald-700' :
            app.color === 'indigo' ? 'bg-indigo-600 hover:bg-indigo-700' :
            app.color === 'amber' ? 'bg-amber-600 hover:bg-amber-700' :
            app.color === 'teal' ? 'bg-teal-600 hover:bg-teal-700' :
            app.color === 'sky' ? 'bg-sky-600 hover:bg-sky-700' :
            app.color === 'purple' ? 'bg-purple-600 hover:bg-purple-700' :
            'bg-rose-600 hover:bg-rose-700'
          }`}
          id={`btn-launch-${app.id}`}
        >
          <Play size={12} className="fill-current" />
          <span>Jalankan</span>
        </button>
      </div>
    </motion.div>
  );
}
