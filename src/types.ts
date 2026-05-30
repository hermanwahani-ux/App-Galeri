export type AppCategory = 'Raport' | 'Soal' | 'Modul' | 'Media' | 'Lainnya';

export interface LearningApp {
  id: string;
  title: string;
  description: string;
  category: AppCategory;
  type: 'url' | 'html_file' | 'code' | 'pdf_file';
  url?: string;
  content?: string; // The HTML/JS source code
  icon: string; // Lucide icon name
  color: string; // Tailwind bg color class
  createdAt: string;
  isFavorite: boolean;
  fileSize?: number; // In bytes if file upload
}

export interface SyncStats {
  lastSynced: string;
  totalApps: number;
  localFilesCount: number;
  storageUsed: string; // formatted size e.g. "1.2 MB"
}

export interface AdminProfile {
  name: string;
  email: string;
  role: string;
  school: string;
  avatarColor: string;
  clientId?: string;
  username?: string; // Admin login username
  password?: string; // Admin login password
  driveFolderUrl?: string;
  driveFolderId?: string;
}

