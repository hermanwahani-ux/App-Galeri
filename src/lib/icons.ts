import * as Icons from 'lucide-react';

/**
 * Utility helper to render Lucide Icons dynamically from saved database strings.
 */
export function getIconComponent(name: string) {
  // Return the mapped icon or standard FileCode as fallback
  const IconComponent = (Icons as Record<string, any>)[name];
  return IconComponent || Icons.FileCode;
}

export const AVAILABLE_ICONS = [
  { name: 'Calculator', label: 'Rapor / Matematika' },
  { name: 'Brain', label: 'Kuis / Asesmen' },
  { name: 'BookOpen', label: 'E-Buku / Modul' },
  { name: 'Component', label: 'Media Interaktif' },
  { name: 'Folder', label: 'Direktori' },
  { name: 'FileText', label: 'Berkas Catatan' },
  { name: 'Cpu', label: 'Sains / Lab' },
  { name: 'Sparkles', label: 'Rekomendasi Pintar' },
  { name: 'GraduationCap', label: 'Akademis' },
  { name: 'Globe', label: 'Tautan Web' }
];

export const AVAILABLE_BACKGROUNDS = [
  { name: 'emerald', bg: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 border-emerald-200' },
  { name: 'indigo', bg: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-400 border-indigo-200' },
  { name: 'amber', bg: 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 border-amber-200' },
  { name: 'teal', bg: 'bg-teal-50 text-teal-700 dark:bg-teal-950/30 dark:text-teal-400 border-teal-200' },
  { name: 'sky', bg: 'bg-sky-50 text-sky-700 dark:bg-sky-950/30 dark:text-sky-400 border-sky-200' },
  { name: 'purple', bg: 'bg-purple-50 text-purple-700 dark:bg-purple-950/30 dark:text-purple-400 border-purple-200' },
  { name: 'rose', bg: 'bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-400 border-rose-200' }
];
