import { jsPDF } from 'jspdf';
import { PRELOADED_APPS } from './data/preloadedApps';
import { dbGetAllApps, dbSaveApp, dbDeleteApp, dbClearAll } from './lib/db';
import { LearningApp, AppCategory, SyncStats, AdminProfile } from './types';
import AppCard from './components/AppCard';
import AppModal from './components/AppModal';
import AppRunner from './components/AppRunner';
import { onAuthStateChanged } from 'firebase/auth';
import {
  auth as firebaseAuth,
  fsSaveApp,
  fsGetAllApps,
  fsDeleteApp,
  validateFirestoreConnection
} from './lib/firebase';
import {
  DEFAULT_CLIENT_ID,
  initiateGoogleDriveAuth,
  parseAuthHash,
  fetchGoogleUserProfile,
  findBackupFileOnDrive,
  downloadBackupFromDrive,
  uploadBackupToDrive,
  GoogleDriveUser,
  DriveFileInfo,
  signInWithGoogleFirebase,
  firebaseSignOut,
  extractFolderId
} from './lib/googleDriveSync';
import {
  Search,
  Plus,
  Compass,
  FileCode,
  Star,
  RefreshCw,
  FileDown,
  FileUp,
  Printer,
  Database,
  Info,
  CheckCircle2,
  X,
  Sparkles,
  Layers,
  HelpCircle,
  FolderDot,
  User,
  Mail,
  School,
  Lock,
  Cloud,
  CloudOff,
  Settings,
  LogOut,
  Key,
  Check,
  Building
} from 'lucide-react';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [apps, setApps] = useState<LearningApp[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<AppCategory | 'Semua' | 'Favorit' | 'Offline'>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [runningApp, setRunningApp] = useState<LearningApp | null>(null);
  
  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [appToEdit, setAppToEdit] = useState<LearningApp | null>(null);
  const [showSyncInfo, setShowSyncInfo] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'info' } | null>(null);

  // Admin Profile Settings States
  const [profile, setProfile] = useState<AdminProfile>({
    name: 'Admin Guru',
    email: 'admin@sekolah.sch.id',
    role: 'IT Administrator Sekolah',
    school: 'SDN 1 Kalianget',
    avatarColor: 'from-pink-500 to-rose-500',
    clientId: '',
    username: 'admin',
    password: 'admin',
    driveFolderUrl: 'https://drive.google.com/drive/folders/1cIjYT3hkzK3_5zhaqae9SwMQxH0GKYKG?usp=sharing',
    driveFolderId: '1cIjYT3hkzK3_5zhaqae9SwMQxH0GKYKG'
  });
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  // Admin authentication states
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(() => {
    return sessionStorage.getItem('is_admin_logged_in') === 'true';
  });
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // Google Drive Sync States
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [googleUser, setGoogleUser] = useState<GoogleDriveUser | null>(null);
  const [isSyncingDrive, setIsSyncingDrive] = useState(false);
  const [driveBackupInfo, setDriveBackupInfo] = useState<DriveFileInfo | null>(null);
  const [syncLog, setSyncLog] = useState('');

  // Firebase Firestore states
  const [firebaseUser, setFirebaseUser] = useState<any>(null);
  const [isFirebaseConnected, setIsFirebaseConnected] = useState<boolean>(false);
  const [isSyncingFirebase, setIsSyncingFirebase] = useState<boolean>(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load apps from Database on Startup
  const loadAppsFromDatabase = async () => {
    try {
      let loadedApps = await dbGetAllApps();
      if (loadedApps.length === 0) {
        // First-time startup initialization with beautiful sample educational tools!
        for (const app of PRELOADED_APPS) {
          await dbSaveApp(app);
        }
        loadedApps = await dbGetAllApps();
        showToast('Inisialisasi aplikasi contoh berhasil!', 'success');
      }
      setApps(loadedApps);

      // Async/non-blocking background sync with Firestore Cloud (if online) to prevent data loss
      try {
        const cloudApps = await fsGetAllApps();
        if (cloudApps && cloudApps.length > 0) {
          let hasNewOrUpdated = false;
          for (const cApp of cloudApps) {
            const existing = loadedApps.find(a => a.id === cApp.id);
            // If the app doesn't exist locally or has been changed in Cloud, sync it down
            if (!existing || JSON.stringify(existing) !== JSON.stringify(cApp)) {
              await dbSaveApp(cApp);
              hasNewOrUpdated = true;
            }
          }
          if (hasNewOrUpdated) {
            const freshlyLoaded = await dbGetAllApps();
            setApps(freshlyLoaded);
            console.info('Successfully synchronized educational apps with Firebase Firestore on boot.');
          }
        }
      } catch (fsErr) {
        console.warn('Background Firestore startup sync warning (expected if user is offline or not configured yet):', fsErr);
      }
    } catch (error) {
      console.error('Gagal memuat database:', error);
      showToast('Gagal terhubung ke database. Berjalan dalam memori.', 'info');
    }
  };

  const syncWithFirebaseInstance = async (user: any) => {
    if (!user) return;
    try {
      console.info('Auto bidirectional sync with Firebase for:', user.email);
      const cloudApps = await fsGetAllApps(user.uid);
      const currentLocalApps = await dbGetAllApps();
      
      let localUpdated = false;
      let cloudUpdatedCount = 0;
      
      // 1. Save Cloud Apps to Local DB if different or new
      if (cloudApps && cloudApps.length > 0) {
        for (const cApp of cloudApps) {
          const existing = currentLocalApps.find(a => a.id === cApp.id);
          if (!existing || JSON.stringify(existing) !== JSON.stringify(cApp)) {
            await dbSaveApp(cApp);
            localUpdated = true;
          }
        }
      }
      
      // 2. Save Local-only Apps to Cloud if they don't exist in the Cloud yet
      for (const lApp of currentLocalApps) {
        const existingInCloud = cloudApps ? cloudApps.find(a => a.id === lApp.id) : null;
        if (!existingInCloud) {
          try {
            await fsSaveApp(lApp, user.uid);
            cloudUpdatedCount++;
            console.info(`Auto-backed up local-only app ${lApp.title} to Firestore.`);
          } catch (err) {
            console.warn(`Failed to auto-upload local app ${lApp.title} during sync:`, err);
          }
        }
      }
      
      if (localUpdated || cloudUpdatedCount > 0) {
        const freshlyLoaded = await dbGetAllApps();
        setApps(freshlyLoaded);
        showToast('Data pembelajaran sinkron dengan Cloud! ⚡', 'success');
      }
    } catch (fsErr) {
      console.warn('Auto Firebase auth sync warning (offline or permissions restrict listing):', fsErr);
    }
  };

  // Google OAuth callback handling
  const handlePostAuth = async (token: string) => {
    try {
      const userProfile = await fetchGoogleUserProfile(token);
      if (userProfile) {
        setGoogleUser(userProfile);
        // Sync profile fields automatically if they are untouched / defaults
        setProfile(prev => {
          const isDefaultName = prev.name === 'Admin Guru';
          const isDefaultEmail = prev.email === 'admin@sekolah.sch.id';
          
          const updated = {
            ...prev,
            name: isDefaultName ? userProfile.name : prev.name,
            email: isDefaultEmail ? userProfile.email : prev.email
          };
          localStorage.setItem('admin_profile', JSON.stringify(updated));
          return updated;
        });
      }
      
      let folderId = '1cIjYT3hkzK3_5zhaqae9SwMQxH0GKYKG'; // Default fallback matching user request
      const savedProfileStr = localStorage.getItem('admin_profile');
      if (savedProfileStr) {
        try {
          const parsed = JSON.parse(savedProfileStr);
          if (parsed.driveFolderId) {
            folderId = parsed.driveFolderId;
          }
        } catch (e) {}
      }
      
      const driveFile = await findBackupFileOnDrive(token, folderId);
      if (driveFile) {
        setDriveBackupInfo(driveFile);
      }
    } catch (e) {
      console.error('Post auth error:', e);
    }
  };

  useEffect(() => {
    // 1. Load Admin Profile
    const saved = localStorage.getItem('admin_profile');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setProfile({
          name: parsed.name || 'Admin Guru',
          email: parsed.email || 'admin@sekolah.sch.id',
          role: parsed.role || 'IT Administrator Sekolah',
          school: parsed.school || 'SDN 1 Kalianget',
          avatarColor: parsed.avatarColor || 'from-pink-500 to-rose-500',
          clientId: parsed.clientId || '',
          username: parsed.username || 'admin',
          password: parsed.password || 'admin',
          driveFolderUrl: parsed.driveFolderUrl !== undefined ? parsed.driveFolderUrl : 'https://drive.google.com/drive/folders/1cIjYT3hkzK3_5zhaqae9SwMQxH0GKYKG?usp=sharing',
          driveFolderId: parsed.driveFolderId !== undefined ? parsed.driveFolderId : '1cIjYT3hkzK3_5zhaqae9SwMQxH0GKYKG'
        });
      } catch (err) {
        console.error('Error loading admin profile:', err);
      }
    }

    // 2. Parse Google Drive Auth Hash
    const parsedToken = parseAuthHash();
    if (parsedToken) {
      setAccessToken(parsedToken);
      setShowSyncInfo(true);
      showToast('Otentikasi Google Drive Berhasil!', 'success');
      handlePostAuth(parsedToken);
    }

    loadAppsFromDatabase();

    // 3. Connect to Firebase Auth changes to sync state live
    const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
      setFirebaseUser(user);
      if (user) {
        syncWithFirebaseInstance(user);
      }
    });

    // 4. Validate Firestore database connectivity and permissions
    validateFirestoreConnection().then(connected => {
      setIsFirebaseConnected(connected);
    });

    // Hotkey listener: '/' to search, 'Esc' to clear or exit
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== searchInputRef.current) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      unsubscribe();
    };
  }, []);

  // Helper to show temporary system messages
  const showToast = (text: string, type: 'success' | 'info' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Perform CRUD operations
  const handleSaveApp = async (appData: Omit<LearningApp, 'id' | 'createdAt'> & { id?: string }) => {
    if (!isAdminLoggedIn) {
      setShowSyncInfo(true);
      showToast('Akses ditolak. Silakan masuk sebagai admin.', 'info');
      return;
    }
    const isEdit = !!appData.id;
    const newApp: LearningApp = {
      ...appData,
      id: isEdit ? appData.id! : `app-${Date.now()}`,
      createdAt: isEdit ? apps.find(a => a.id === appData.id)?.createdAt || new Date().toISOString() : new Date().toISOString(),
      isFavorite: isEdit ? apps.find(a => a.id === appData.id)?.isFavorite || false : false,
      // calculate content bytes for offline apps
      fileSize: appData.type !== 'url' ? new Blob([appData.content || '']).size : undefined
    };

    try {
      await dbSaveApp(newApp);
      
      // Auto-sync write to Firestore Cloud if authenticated
      if (firebaseUser) {
        try {
          await fsSaveApp(newApp, firebaseUser.uid);
          console.info('Auto-sync write to Firebase succeeded.');
        } catch (fsErr) {
          console.warn('Firebase auto-sync failed, saved locally and ready:', fsErr);
        }
      }

      await loadAppsFromDatabase();
      setIsModalOpen(false);
      setAppToEdit(null);
      showToast(isEdit ? 'Aplikasi berhasil diperbarui!' : 'Aplikasi baru berhasil ditambahkan!', 'success');
    } catch (error) {
      console.error('Gagal menyimpan aplikasi:', error);
      alert('Maaf, gagal menyimpan aplikasi. Silakan coba kembali.');
    }
  };

  const handleDeleteApp = async (id: string) => {
    if (!isAdminLoggedIn) {
      setShowSyncInfo(true);
      showToast('Akses ditolak. Silakan masuk sebagai admin.', 'info');
      return;
    }
    try {
      await dbDeleteApp(id);

      // Auto-sync delete from Firestore Cloud if authenticated
      if (firebaseUser) {
        try {
          await fsDeleteApp(id);
          console.info('Auto-sync delete from Firebase succeeded.');
        } catch (fsErr) {
          console.warn('Firebase auto-delete sync failed:', fsErr);
        }
      }

      await loadAppsFromDatabase();
      showToast('Aplikasi berhasil dihapus.', 'success');
    } catch (error) {
      console.error('Gagal menghapus:', error);
    }
  };

  const handleToggleFavorite = async (id: string) => {
    const app = apps.find(a => a.id === id);
    if (!app) return;

    const updated = { ...app, isFavorite: !app.isFavorite };
    try {
      await dbSaveApp(updated);

      // Auto-sync favorite to Firestore Cloud if authenticated
      if (firebaseUser) {
        try {
          await fsSaveApp(updated, firebaseUser.uid);
        } catch (fsErr) {
          console.warn('Firebase favorite sync failed:', fsErr);
        }
      }

      await loadAppsFromDatabase();
      showToast(updated.isFavorite ? 'Ditambahkan ke Favorit!' : 'Dihapus dari Favorit', 'success');
    } catch (error) {
      console.error(error);
    }
  };

  const handleTriggerEdit = (app: LearningApp) => {
    if (!isAdminLoggedIn) {
      setShowSyncInfo(true);
      showToast('Akses ditolak. Silakan masuk sebagai admin.', 'info');
      return;
    }
    setAppToEdit(app);
    setIsModalOpen(true);
  };

  // Offline Sync Backup/Restore operations
  const handleExportBackup = () => {
    try {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(apps, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `backup_galeri_pembelajaran_${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      showToast('Ekspor data cadangan berhasil diunduh!', 'success');
    } catch (error) {
      console.error(error);
      alert('Gagal mengekspor data.');
    }
  };

  const handleExportPDF = () => {
    try {
      if (!apps || apps.length === 0) {
        showToast('Tidak ada data aplikasi untuk diekspor.', 'info');
        return;
      }

      // Create new portrait A4 document
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      // Settings and Dimensions
      const pageWidth = doc.internal.pageSize.getWidth(); // 210
      const pageHeight = doc.internal.pageSize.getHeight(); // 297
      const margin = 15;
      const contentWidth = pageWidth - (margin * 2);

      // Colors
      const primaryColor = [30, 41, 59]; // slate-800
      const secondaryColor = [79, 70, 229]; // indigo-600
      const alternateRowBg = [248, 250, 252]; // slate-50
      const textDark = [51, 65, 85]; // slate-700
      const textMuted = [100, 116, 139]; // slate-500
      const borderLine = [226, 232, 240]; // slate-200

      let currentPage = 1;

      // Helper: Draw elegant header & footer
      const drawHeaderAndFooter = (pageNum: number) => {
        // Upper border accent
        doc.setFillColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
        doc.rect(margin, margin, contentWidth, 2, 'F');

        // Document Title Block
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(14);
        doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
        doc.text('LAPORAN INVENTARIS MEDIA PEMBELAJARAN', margin, margin + 10);

        // Subtitle Info
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
        doc.text(`Instansi / Sekolah: ${profile.school || 'SDN 1 Kalianget'}`, margin, margin + 15);
        doc.text(`Petugas IT: ${profile.name || 'Admin Guru'} (${profile.role || 'IT Administrator Sekolah'})`, margin, margin + 20);
        
        // Print date
        const printDate = new Date().toLocaleString('id-ID', {
          dateStyle: 'long',
          timeStyle: 'short'
        }) + ' WIB';
        doc.text(`Tanggal Cetak: ${printDate}`, pageWidth - margin - 65, margin + 15);
        doc.text(`Total Aplikasi: ${apps.length} modul`, pageWidth - margin - 65, margin + 20);

        // Divider Line
        doc.setDrawColor(borderLine[0], borderLine[1], borderLine[2]);
        doc.setLineWidth(0.5);
        doc.line(margin, margin + 24, pageWidth - margin, margin + 24);

        // Footer block
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184); // slate-400
        doc.text('Galeri Media Pembelajaran Interaktif | Laporan Inventaris Media Pembelajaran', margin, pageHeight - 12);
        
        // Page numbering
        doc.text(`Halaman ${pageNum}`, pageWidth - margin - 15, pageHeight - 12);
      };

      // Draw first page header
      drawHeaderAndFooter(currentPage);

      let currentY = margin + 32;

      // Draw a small dashboard statistics card in the report
      doc.setFillColor(248, 250, 252); // slate-50
      doc.setDrawColor(borderLine[0], borderLine[1], borderLine[2]);
      doc.setLineWidth(0.3);
      doc.roundedRect(margin, currentY, contentWidth, 18, 2, 2, 'FD');
      
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
      doc.text('RINGKASAN INVENTARIS', margin + 4, currentY + 5);

      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(textDark[0], textDark[1], textDark[2]);

      // Category counts
      const counts = apps.reduce((acc, a) => {
        acc[a.category] = (acc[a.category] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const types = apps.reduce((acc, a) => {
        acc[a.type] = (acc[a.type] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const statsText = `Kategori: Raport (${counts['Raport'] || 0}), Soal (${counts['Soal'] || 0}), Modul (${counts['Modul'] || 0}), Media (${counts['Media'] || 0}), Lainnya (${counts['Lainnya'] || 0})`;
      const typesText = `Jenis Media: Tautan/URL (${types['url'] || 0}), Berkas HTML (${types['html_file'] || 0}), Dokumen PDF (${types['pdf_file'] || 0}), Kode Mandiri (${types['code'] || 0})`;
      doc.text(statsText, margin + 4, currentY + 10);
      doc.text(typesText, margin + 4, currentY + 14);

      currentY += 25;

      // Table Header Definitions
      const columns = [
        { title: 'No', width: 9 },
        { title: 'Nama Aplikasi', width: 42 },
        { title: 'Kategori', width: 18 },
        { title: 'Tipe', width: 16 },
        { title: 'Sifat / Detail', width: 44 },
        { title: 'Deskripsi / Catatan', width: 51 }
      ];

      const drawTableHeader = (y: number) => {
        // Table banner background
        doc.setFillColor(primaryColor[0], primaryColor[1], primaryColor[2]);
        doc.rect(margin, y, contentWidth, 8, 'F');

        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(255, 255, 255);

        let colX = margin;
        columns.forEach(col => {
          doc.text(col.title, colX + 2, y + 5.5);
          colX += col.width;
        });
      };

      drawTableHeader(currentY);
      currentY += 8;

      // Add Table Rows
      apps.forEach((app, index) => {
        const detailText = app.type === 'url' 
          ? (app.url || 'Tidak ada link') 
          : app.type === 'html_file' 
            ? `Berkas HTML Lokal (${app.fileSize ? (app.fileSize / 1024).toFixed(1) + ' KB' : 'Unggahan'})` 
            : app.type === 'pdf_file'
              ? `Dokumen PDF Lokal (${app.fileSize ? (app.fileSize / 1024).toFixed(1) + ' KB' : 'Unggahan'})`
              : 'Kode HTML/JS Interaktif Kustom';

        const favSuffix = app.isFavorite ? ' [Favorit]' : '';
        const fullDetail = detailText + favSuffix;

        // Wrap text to fit inside cell width
        const namaLines: string[] = doc.splitTextToSize(app.title, 40);
        const detailLines: string[] = doc.splitTextToSize(fullDetail, 42);
        const descLines: string[] = doc.splitTextToSize(app.description || '-', 49);

        // Find the maximum amount of lines in this row to determine height
        const maxLines = Math.max(namaLines.length, detailLines.length, descLines.length, 1);
        const rowHeight = maxLines * 4.5 + 4; // Padding top and bottom

        // Page break safety check
        if (currentY + rowHeight > pageHeight - 20) {
          // Move to next page
          doc.addPage();
          currentPage++;
          drawHeaderAndFooter(currentPage);
          currentY = margin + 32;
          drawTableHeader(currentY);
          currentY += 8;
        }

        // Draw zebra strip background
        if (index % 2 === 1) {
          doc.setFillColor(alternateRowBg[0], alternateRowBg[1], alternateRowBg[2]);
          doc.rect(margin, currentY, contentWidth, rowHeight, 'F');
        }

        // Draw cells border outline
        doc.setDrawColor(borderLine[0], borderLine[1], borderLine[2]);
        doc.setLineWidth(0.2);
        doc.line(margin, currentY + rowHeight, pageWidth - margin, currentY + rowHeight);

        // Draw text elements
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(textDark[0], textDark[1], textDark[2]);

        let colX = margin;

        // No
        doc.text((index + 1).toString(), colX + 2, currentY + 5);
        colX += columns[0].width;

        // Title
        namaLines.forEach((line, idx) => {
          doc.text(line, colX + 2, currentY + 5 + (idx * 4.2));
        });
        colX += columns[1].width;

        // Category
        doc.setFont('Helvetica', 'bold');
        doc.text(app.category, colX + 2, currentY + 5);
        doc.setFont('Helvetica', 'normal');
        colX += columns[2].width;

        // Type
        doc.text(app.type === 'url' ? 'Link URL' : app.type === 'html_file' ? 'HTML lokal' : app.type === 'pdf_file' ? 'PDF lokal' : 'Kode', colX + 2, currentY + 5);
        colX += columns[3].width;

        // Detail
        detailLines.forEach((line, idx) => {
          if (line.endsWith('[Favorit]') || line.includes('[Favorit]')) {
            doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
          } else {
            doc.setTextColor(textDark[0], textDark[1], textDark[2]);
          }
          doc.text(line, colX + 2, currentY + 5 + (idx * 4.2));
        });
        doc.setTextColor(textDark[0], textDark[1], textDark[2]);
        colX += columns[4].width;

        // Description
        descLines.forEach((line, idx) => {
          doc.text(line, colX + 2, currentY + 5 + (idx * 4.2));
        });

        // Advanced currentY for next row
        currentY += rowHeight;
      });

      // Signature section
      if (currentY + 35 > pageHeight - 20) {
        doc.addPage();
        currentPage++;
        drawHeaderAndFooter(currentPage);
        currentY = margin + 32;
      }

      currentY += 10;
      doc.setDrawColor(borderLine[0], borderLine[1], borderLine[2]);
      doc.setLineWidth(0.5);
      doc.line(margin, currentY, pageWidth - margin, currentY);
      
      currentY += 6;
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(textMuted[0], textMuted[1], textMuted[2]);
      doc.text('Daftar ini dicetak secara otomatis melalui portal manajemen sistem.', margin, currentY);

      // Sign-off columns
      const sigY = currentY + 12;
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(textDark[0], textDark[1], textDark[2]);
      
      doc.text('Mengetahui / Menyetujui:', margin + 10, sigY);
      doc.text('Kepala Sekolah / Koordinator Kurikulum,', margin + 10, sigY + 4.5);

      doc.text('Dilaporkan Oleh:', pageWidth - margin - 65, sigY);
      doc.text(`${profile.role || 'IT Administrator Sekolah'},`, pageWidth - margin - 65, sigY + 4.5);

      // Signatures underline spacing
      doc.setFont('Helvetica', 'bold');
      doc.text('_____________________________________', margin + 10, sigY + 22);
      doc.text('NIP. ...............................................', margin + 10, sigY + 26.5);

      doc.text(profile.name || 'Admin Guru', pageWidth - margin - 65, sigY + 22);
      doc.text('NIP / ID: Terdaftar Sistem', pageWidth - margin - 65, sigY + 26.5);

      // Save PDF
      const docName = `Laporan_Inventaris_Media_Pembelajaran_${new Date().toISOString().split('T')[0]}.pdf`;
      doc.save(docName);
      showToast('Laporan Inventaris PDF berhasil diunduh! 📄', 'success');
    } catch (err) {
      console.error('Error generating PDF:', err);
      alert('Gagal membuat laporan PDF: ' + err);
    }
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const imported = JSON.parse(event.target?.result as string);
        if (Array.isArray(imported)) {
          // Simple schema validation
          const isValid = imported.every(item => item.id && item.title && item.category && item.type);
          if (!isValid) {
            alert('Format file .json salah atau tidak cocok dengan skema galeri.');
            return;
          }

          if (confirm(`Menemukan ${imported.length} aplikasi. Impor ini akan menggabungkan data dengan galeri aktif Anda. Lanjutkan?`)) {
            let uploadedCount = 0;
            for (const app of imported) {
              await dbSaveApp(app);
              if (firebaseUser) {
                try {
                  await fsSaveApp(app, firebaseUser.uid);
                  uploadedCount++;
                } catch (fsErr) {
                  console.warn(`Gagal mencadangkan aplikasi ${app.title} ke Firestore secara otomatis:`, fsErr);
                }
              }
            }
            await loadAppsFromDatabase();
            if (firebaseUser && uploadedCount > 0) {
              showToast(`Berhasil mengimpor & mencadangkan ${uploadedCount} aplikasi ke Cloud Sinergi! ⚡`, 'success');
            } else {
              showToast('Semua data berhasil disinkronisasikan dan diimpor!', 'success');
            }
          }
        } else {
          alert('Data json tidak valid.');
        }
      } catch (err) {
        console.error(err);
        alert('Gagal mendandai berkas. Pastikan file JSON valid.');
      }
    };
    reader.readAsText(file);
    // clear input
    e.target.value = '';
  };

  // Reset to default sample apps
  const handleResetApps = async () => {
    if (confirm('⚠ PERINGATAN: Ini akan menghapus SEMUA aplikasi buatan Anda dan mengembalikan konfigurasi dasar. Anda disarankan mengekspor backup terlebih dahulu. Apakah Anda yakin?')) {
      try {
        await dbClearAll();
        // reload
        await loadAppsFromDatabase();
        showToast('Basis data galeri telah di-reset ke setelan awal.', 'info');
      } catch (err) {
        console.error(err);
      }
    }
  };

  // Google Drive & Admin Settings Actions
  const handleConnectDrive = async () => {
    try {
      showToast('Menghubungkan Google Drive...', 'info');
      const { user, accessToken: token } = await signInWithGoogleFirebase();
      setAccessToken(token);
      setGoogleUser(user);
      showToast('Otentikasi Google Drive Berhasil!', 'success');
      
      // Auto-fetch existing backups
      try {
        const driveFile = await findBackupFileOnDrive(token, profile.driveFolderId);
        if (driveFile) {
          setDriveBackupInfo(driveFile);
          showToast('Berkas cadangan ditemukan di Google Drive.', 'success');
        } else {
          showToast('Siap mencadangkan galeri Anda ke Google Drive.', 'success');
        }
      } catch (err) {
        console.error('Gagal memuat berkas cadangan:', err);
      }
    } catch (err: any) {
      const errMsg = err?.message || String(err);
      if (errMsg.includes('auth/popup-closed-by-user')) {
        showToast('Info: Jendela pop-up masuk ditutup atau dibatalkan. Silakan buka aplikasi di tab baru jika berada dalam iframe.', 'info');
        console.warn('Google Sign-In pop-up was closed by the user or browser environment.');
      } else if (errMsg.includes('auth/popup-blocked')) {
        showToast('Info: Pop-up diblokir peramban Anda. Silakan izinkan pop-up atau buka aplikasi di tab baru.', 'info');
        console.warn('Google Sign-In pop-up was blocked.');
      } else {
        console.warn('Firebase login gagal, beralih ke metode redirect standar...', err);
        try {
          initiateGoogleDriveAuth(profile.clientId || DEFAULT_CLIENT_ID);
        } catch (redirectErr) {
          console.error('Gagal melakukan redirect login:', redirectErr);
          showToast('Gagal memproses otorisasi Google.', 'info');
        }
      }
    }
  };

  const handleDisconnectDrive = async () => {
    await firebaseSignOut();
    setAccessToken(null);
    setGoogleUser(null);
    setDriveBackupInfo(null);
    showToast('Koneksi Google Drive diputus.', 'info');
  };

  const handleSyncToDrive = async (direction: 'upload' | 'download') => {
    if (!accessToken) {
      showToast('Harap masuk ke Google Drive terlebih dahulu.', 'info');
      return;
    }
    
    // Warn before overwriting/importing
    if (direction === 'upload' && driveBackupInfo) {
      const ok = window.confirm('Apakah Anda yakin ingin menimpa cadangan di Google Drive dengan versi galeri aktif saat ini?');
      if (!ok) return;
    } else if (direction === 'download') {
      const ok = window.confirm('Mengunduh akan menggabungkan aplikasi dari Google Drive dengan galeri aktif Anda. Lanjutkan?');
      if (!ok) return;
    }

    setIsSyncingDrive(true);
    setSyncLog(direction === 'upload' ? 'Sedang mengunggah cadangan ke Google Drive...' : 'Sedang mengunduh cadangan dari Google Drive...');
    
    try {
      if (direction === 'upload') {
        const fileMeta = await uploadBackupToDrive(accessToken, apps, driveBackupInfo?.id, profile.driveFolderId);
        setDriveBackupInfo(fileMeta);
        showToast('Berhasil mengunggah cadangan ke Google Drive!', 'success');
      } else {
        const driveFile = await findBackupFileOnDrive(accessToken, profile.driveFolderId);
        if (!driveFile) {
          alert('Tidak ditemukan file cadangan di Google Drive.');
          setIsSyncingDrive(false);
          return;
        }
        const cloudApps = await downloadBackupFromDrive(accessToken, driveFile.id);
        for (const app of cloudApps) {
          await dbSaveApp(app);
        }
        await loadAppsFromDatabase();
        setDriveBackupInfo(driveFile);
        showToast('Berhasil menyinkronkan data dari Google Drive!', 'success');
      }
    } catch (err: any) {
      console.error(err);
      alert(`Gagal sinkronisasi Drive: ${err?.message || err}`);
    } finally {
      setIsSyncingDrive(false);
      setSyncLog('');
    }
  };

  const handleSyncToFirebase = async (direction: 'upload' | 'download') => {
    if (!firebaseUser) {
      showToast('Harap sambungkan Google Drive / Firebase terlebih dahulu.', 'info');
      return;
    }

    if (direction === 'upload') {
      const ok = window.confirm('Apakah Anda yakin ingin mencadangkan seluruh data aplikasi aktif Anda ke Firebase Cloud Firestore?');
      if (!ok) return;
    } else {
      const ok = window.confirm('Mengunduh dari Firebase akan mengimpor & menggabungkan aplikasi di awan ke galeri lokal Anda. Lanjutkan?');
      if (!ok) return;
    }

    setIsSyncingFirebase(true);
    try {
      if (direction === 'upload') {
        let successCount = 0;
        for (const app of apps) {
          await fsSaveApp(app, firebaseUser.uid);
          successCount++;
        }
        showToast(`Berhasil mencadangkan ${successCount} aplikasi ke Firebase Firestore!`, 'success');
      } else {
        const cloudApps = await fsGetAllApps(firebaseUser.uid);
        if (cloudApps.length === 0) {
          showToast('Tidak ada aplikasi pembelajaran yang ditemukan di Firebase Firestore sebagai pemilik Anda.', 'info');
        } else {
          for (const app of cloudApps) {
            await dbSaveApp(app);
          }
          await loadAppsFromDatabase();
          showToast(`Berhasil mengunduh & menggabungkan ${cloudApps.length} aplikasi dari Firebase Firestore!`, 'success');
        }
      }
    } catch (err: any) {
      console.error(err);
      // Operational & Diagnostics guideline violation prevented: print details
      alert(`Gagal sinkronisasi Firebase: ${err?.message || err}`);
    } finally {
      setIsSyncingFirebase(false);
    }
  };

  const handleAdminVerifyLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const correctUser = profile.username || 'admin';
    const correctPass = profile.password || 'admin';
    
    if (loginUsername === correctUser && loginPassword === correctPass) {
      setIsAdminLoggedIn(true);
      sessionStorage.setItem('is_admin_logged_in', 'true');
      setLoginUsername('');
      setLoginPassword('');
      setLoginError('');
      showToast('Login Admin Berhasil!', 'success');
    } else {
      setLoginError('Username atau Password salah!');
    }
  };

  const handleAdminLogout = () => {
    setIsAdminLoggedIn(false);
    sessionStorage.removeItem('is_admin_logged_in');
    showToast('Keluar dari sesi Admin.', 'info');
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('admin_profile', JSON.stringify(profile));
    setIsEditingProfile(false);
    showToast('Profil Admin berhasil diperbarui!', 'success');
  };

  // Calculate stats
  const stats: SyncStats = useMemo(() => {
    let sizeBytes = 0;
    let localCount = 0;
    apps.forEach(app => {
      if (app.type !== 'url' && app.content) {
        sizeBytes += new Blob([app.content]).size;
        localCount++;
      }
    });

    const formatSize = (bytes: number) => {
      if (bytes === 0) return '0 KB';
      const k = 1024;
      const sizeKB = bytes / k;
      if (sizeKB < 1000) return `${sizeKB.toFixed(1)} KB`;
      return `${(sizeKB / k).toFixed(2)} MB`;
    };

    return {
      lastSynced: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      totalApps: apps.length,
      localFilesCount: localCount,
      storageUsed: formatSize(sizeBytes)
    };
  }, [apps]);

  // Fast search filter logic
  const filteredApps = useMemo(() => {
    return apps.filter(app => {
      const matchQuery =
        app.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        app.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        app.category.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchQuery) return false;

      if (selectedCategory === 'Semua') return true;
      if (selectedCategory === 'Favorit') return app.isFavorite;
      if (selectedCategory === 'Offline') return app.type !== 'url';
      return app.category === selectedCategory;
    });
  }, [apps, searchQuery, selectedCategory]);

  return (
    <div className="min-h-screen bg-slate-50/70 text-slate-800 font-sans selection:bg-indigo-100 selection:text-indigo-900 pb-16" id="root-gallery-container">
      
      {/* Dynamic Overlay Notification Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.95 }}
            className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl shadow-lg border text-sm font-semibold flex items-center gap-2 ${
              toastMessage.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-100'
                : 'bg-indigo-50 text-indigo-800 border-indigo-100'
            }`}
            id="toast-notification"
          >
            <CheckCircle2 size={16} className={toastMessage.type === 'success' ? 'text-emerald-500' : 'text-indigo-500'} />
            <span>{toastMessage.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hero Visual Branding Top Navigation Bar */}
      <nav className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-150 px-4 sm:px-6 py-3 sm:py-4 transition-all" id="app-nav">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-xl text-white shadow-xs cursor-pointer active:scale-95 shrink-0" onClick={() => setShowSyncInfo(!showSyncInfo)}>
              <Compass size={22} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="font-extrabold text-slate-900 text-sm sm:text-lg tracking-tight truncate">Galeri App Pembelajaran</span>
                {/* Dynamic Cloud/Offline-Sync visual indicator */}
                {accessToken ? (
                  <div className="flex items-center gap-1 bg-indigo-50 border border-indigo-100 px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold text-indigo-700 select-none shrink-0" title="Terhubung ke Google Drive">
                    <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-indigo-500 animate-ping"></span>
                    <span>Drive Aktif</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 bg-emerald-100 px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold text-emerald-700 select-none shrink-0" title="Penyimpanan luring aktif di browser">
                    <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                    <span>Offline Browser OK</span>
                  </div>
                )}
              </div>
              <p className="hidden sm:block text-xs text-slate-400 font-medium">Platform guru mandiri penyatu ekosistem media ajar lokal</p>
            </div>
          </div>

          {/* Quick Offline Sync Actions Panel */}
          <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-2.5">
            <button
              onClick={() => setShowSyncInfo(!showSyncInfo)}
              className={`flex items-center gap-1 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer shrink-0 ${
                showSyncInfo
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200 shadow-inner'
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
              }`}
              title="Akses profil admin & sinkronisasi Google Drive"
              id="btn-toggle-sync-panel"
            >
              <Settings size={13} className={showSyncInfo ? 'animate-spin-slow text-indigo-600' : 'text-slate-500'} />
              <span className="hidden sm:inline">Pusat Admin & Drive</span>
              <span className="sm:hidden text-[11px]">Admin & Drive</span>
            </button>
            
            <button
              onClick={() => {
                if (!isAdminLoggedIn) {
                  setShowSyncInfo(true);
                  showToast('Silakan Login Admin untuk mengunggah aplikasi!', 'info');
                } else {
                  setIsModalOpen(true);
                }
              }}
              className="flex items-center justify-center gap-1 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs font-bold shadow-xs hover:shadow-md transform active:scale-95 transition-all cursor-pointer shrink-0"
              id="btn-upload-new"
            >
              <Plus size={13} strokeWidth={2.5} />
              <span className="hidden sm:inline">Unggah Aplikasi</span>
              <span className="sm:hidden text-[11px]">Unggah</span>
            </button>

            {/* Live Interactive Admin Profile Avatar Hook linked to toggle */}
            <div 
              onClick={() => setShowSyncInfo(!showSyncInfo)}
              className="flex items-center gap-1.5 border-l border-slate-150 pl-2 sm:pl-3 cursor-pointer select-none group shrink-0"
              title="Buka panel Admin"
              id="nav-profile-preview"
            >
              <div className={`w-7.5 h-7.5 sm:w-8.5 sm:h-8.5 bg-gradient-to-br ${profile.avatarColor} rounded-full flex items-center justify-center text-white font-extrabold text-[10px] sm:text-xs shadow-xs transition-all duration-300 group-hover:scale-105 group-hover:shadow-xs active:scale-95`}>
                {profile.name ? profile.name.charAt(0).toUpperCase() : 'A'}
              </div>
              <div className="hidden md:block text-left">
                <p className="text-[11px] font-bold text-slate-800 leading-tight group-hover:text-indigo-600 transition-colors truncate max-w-[120px]">{profile.name}</p>
                <p className="text-[9px] font-medium text-slate-400 group-hover:text-slate-500 transition-colors leading-none truncate max-w-[120px]">{profile.role}</p>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Sync popover panel details */}
      <AnimatePresence>
        {showSyncInfo && (
          <motion.div
            initial={{ opacity: 0, y: -15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            className="bg-slate-50 border-b border-slate-200 p-6 md:p-8 shadow-inner"
            id="sync-info-panel"
          >
            {!isAdminLoggedIn ? (
              <div className="max-w-md mx-auto bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-sm space-y-5">
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto shadow-xs">
                    <Lock size={22} className="stroke-[2.5]" />
                  </div>
                  <h4 className="font-extrabold text-slate-800 text-lg">Login Administrator</h4>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                    Masuk untuk mengelola galeri aplikasi, mengontrol database lokal, dan sinkronisasi Google Drive.
                  </p>
                </div>

                <form onSubmit={handleAdminVerifyLogin} className="space-y-4">
                  {loginError && (
                    <div className="bg-rose-50 border border-rose-100 text-rose-700 font-bold text-xs p-3 rounded-xl flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                      <span>{loginError}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                      <User size={12} className="text-slate-400" />
                      <span>Username Admin</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none font-medium transition-all"
                      placeholder=""
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                      <Key size={12} className="text-slate-400" />
                      <span>Password Admin</span>
                    </label>
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none font-medium transition-all"
                      placeholder=""
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs py-3 rounded-xl shadow-xs transition-all duration-200 transform active:scale-98 cursor-pointer"
                  >
                    Masuk Sekarang
                  </button>
                </form>
              </div>
            ) : (
              <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
              
              {/* Column 1: Admin Profile Widget */}
              <div className="bg-white rounded-2xl border border-slate-150 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h4 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                    <User size={16} className="text-indigo-600" />
                    <span>Profil Admin Galeri</span>
                  </h4>
                  <div className="flex items-center gap-2">
                    {!isEditingProfile && (
                      <button
                        onClick={() => setIsEditingProfile(true)}
                        className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                        id="btn-edit-profile"
                      >
                        <Settings size={12} />
                        <span>Ubah</span>
                      </button>
                    )}
                    <button
                      onClick={handleAdminLogout}
                      className="text-[11px] font-bold text-rose-600 hover:text-rose-800 flex items-center gap-1 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                      id="btn-logout-admin-action"
                    >
                      <LogOut size={12} />
                      <span>Log Out</span>
                    </button>
                  </div>
                </div>

                {isEditingProfile ? (
                  <form onSubmit={handleSaveProfile} className="space-y-3.5">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Nama Lengkap</label>
                      <input
                        type="text"
                        required
                        value={profile.name}
                        onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none"
                        placeholder="Nama Admin"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Kontak Email</label>
                      <input
                        type="email"
                        required
                        value={profile.email}
                        onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none"
                        placeholder="admin@email.com"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Jabatan / Peran</label>
                        <input
                          type="text"
                          required
                          value={profile.role}
                          onChange={(e) => setProfile({ ...profile, role: e.target.value })}
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none"
                          placeholder="Contoh: Guru Kelas"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Nama Sekolah</label>
                        <input
                          type="text"
                          required
                          value={profile.school}
                          onChange={(e) => setProfile({ ...profile, school: e.target.value })}
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none"
                          placeholder="SMP / Sekolah"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3.5 border-t border-slate-100 pt-3">
                      <div>
                        <label className="block text-[10px] font-bold text-indigo-600 uppercase tracking-wider mb-1 flex items-center gap-1">
                          <User size={10} />
                          <span>Username Login</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={profile.username || 'admin'}
                          onChange={(e) => setProfile({ ...profile, username: e.target.value })}
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-150 focus:border-indigo-500 outline-none font-semibold bg-indigo-50/10"
                          placeholder="admin"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-indigo-600 uppercase tracking-wider mb-1 flex items-center gap-1">
                          <Lock size={10} />
                          <span>Password Login</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={profile.password || 'admin'}
                          onChange={(e) => setProfile({ ...profile, password: e.target.value })}
                          className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-150 focus:border-indigo-500 outline-none font-semibold bg-indigo-50/10"
                          placeholder="admin"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Warna Avatar Profil</label>
                      <div className="flex gap-2.5 mt-1.5">
                        {[
                          { class: 'from-pink-500 to-rose-500', name: 'Pink' },
                          { class: 'from-indigo-500 to-indigo-600', name: 'Indigo' },
                          { class: 'from-amber-400 to-orange-500', name: 'Orange' },
                          { class: 'from-emerald-400 to-teal-600', name: 'Emerald' },
                          { class: 'from-sky-400 to-blue-600', name: 'Blue' }
                        ].map((c) => (
                          <button
                            key={c.class}
                            type="button"
                            onClick={() => setProfile({ ...profile, avatarColor: c.class })}
                            className={`w-6 h-6 rounded-full bg-gradient-to-br ${c.class} cursor-pointer border-2 transition-transform active:scale-90 ${
                              profile.avatarColor === c.class ? 'border-slate-800 scale-110 shadow-sm' : 'border-transparent hover:scale-105'
                            }`}
                            title={c.name}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="submit"
                        className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs py-2 px-3 rounded-xl transition-all shadow-xs cursor-pointer"
                      >
                        Simpan Profil
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsEditingProfile(false);
                          // reload
                          const saved = localStorage.getItem('admin_profile');
                          if (saved) setProfile(JSON.parse(saved));
                        }}
                        className="bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs py-2 px-3.5 rounded-xl transition-all cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3.5 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                      <div className={`w-14 h-14 bg-gradient-to-br ${profile.avatarColor} rounded-full flex items-center justify-center text-white text-xl font-black shadow-sm`}>
                        {profile.name ? profile.name.charAt(0).toUpperCase() : 'A'}
                      </div>
                      <div className="space-y-0.5 overflow-hidden">
                        <h5 className="font-extrabold text-sm text-slate-800 leading-tight truncate">{profile.name}</h5>
                        <p className="text-[11px] font-semibold text-indigo-600 leading-normal">{profile.role}</p>
                        <p className="text-[10px] font-medium text-slate-400 truncate flex items-center gap-1">
                          <Building size={10} />
                          <span>{profile.school}</span>
                        </p>
                      </div>
                    </div>

                    <div className="text-xs space-y-2 text-slate-600 px-1">
                      <p className="flex items-center gap-2">
                        <Mail size={13} className="text-slate-400" />
                        <span className="font-medium truncate">{profile.email}</span>
                      </p>
                      <p className="flex items-center gap-2">
                        <User size={13} className="text-slate-400" />
                        <span className="font-semibold text-xs">
                          Akses Admin: <span className="text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded-md font-mono">{profile.username || 'admin'}</span> / <span className="font-mono text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded-md">🔐 {profile.password || 'admin'}</span>
                        </span>
                      </p>
                      <p className="text-[10px] text-slate-400 leading-relaxed bg-slate-50 p-2.5 rounded-lg border border-slate-100 border-dashed">
                        Gunakan profil di atas untuk memberikan personalisasi informasi kepengarangan pada kartu ajar luring Anda.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Column 2: Google Drive Synchronization Widget */}
              <div className="bg-white rounded-2xl border border-slate-150 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h4 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                    <Cloud size={16} className="text-indigo-600" />
                    <span>Sinkronisasi Google Drive</span>
                  </h4>
                  {accessToken && (
                    <div className="flex items-center gap-1 bg-indigo-50 border border-indigo-150 px-2 py-0.5 rounded-full text-[10px] font-bold text-indigo-700">
                      <span className="w-1 h-1 rounded-full bg-indigo-500 animate-ping"></span>
                      <span>Terhubung</span>
                    </div>
                  )}
                </div>

                {!accessToken ? (
                  <div className="space-y-4">
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Hubungkan ke akun Google Drive Anda untuk menyimpan seluruh daftar aplikasi, berkas kuis, dan file HTML interaktif Anda secara otomatis di awan secara gratis & aman.
                    </p>

                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Google OAuth Client ID (Opsional)</label>
                        <input
                          type="text"
                          value={profile.clientId || ''}
                          onChange={(e) => {
                            const updated = { ...profile, clientId: e.target.value };
                            setProfile(updated);
                            localStorage.setItem('admin_profile', JSON.stringify(updated));
                          }}
                          className="w-full text-[10px] font-mono p-1.5 border border-slate-200 rounded-md bg-white text-slate-600 outline-none focus:border-indigo-400"
                          placeholder="Pakai Client ID Bawaan Sistem"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Link Folder Google Drive Penyimpanan (Opsional)</label>
                        <input
                          type="text"
                          value={profile.driveFolderUrl || ''}
                          onChange={(e) => {
                            const url = e.target.value;
                            const fId = extractFolderId(url);
                            const updated = { ...profile, driveFolderUrl: url, driveFolderId: fId };
                            setProfile(updated);
                            localStorage.setItem('admin_profile', JSON.stringify(updated));
                          }}
                          className="w-full text-[10px] font-mono p-1.5 border border-slate-200 rounded-md bg-white text-slate-600 outline-none focus:border-indigo-400"
                          placeholder="https://drive.google.com/drive/folders/..."
                        />
                        {profile.driveFolderId && (
                          <div className="text-[9px] text-indigo-650 font-bold mt-1 flex items-center gap-1">
                            <span className="inline-block w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></span>
                            <span>ID Folder Terdeteksi: <span className="font-mono bg-indigo-50 px-1 rounded text-indigo-700">{profile.driveFolderId}</span></span>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={handleConnectDrive}
                      className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs py-3 px-4 rounded-xl shadow-xs transition-colors cursor-pointer"
                      id="btn-google-drive-connect"
                    >
                      <svg className="w-4 h-4 fill-current text-white mr-1" viewBox="0 0 24 24">
                        <path d="M12.53 11.12v2.85h4.14c-.18 1.1-.98 2.03-2.07 2.62v2.18h3.35c1.96-1.81 3.09-4.48 3.09-7.65 0-.52-.05-1.02-.14-1.5H12.53z"/>
                        <path d="M12.53 19.34c-2.43 0-4.48-1.64-5.21-3.85H3.88v2.24A9.157 9.157 0 0 0 12.53 23c2.47 0 4.54-.81 6.06-2.22l-3.35-2.18c-.9.59-2.06.74-2.71.74z"/>
                        <path d="M7.32 15.49c-.19-.58-.3-1.2-.3-1.84 0-.64.11-1.26.3-1.84V9.57H3.88A9.157 9.157 0 0 0 3 13.65c0 1.5.36 2.92.99 4.18l3.44-2.24z"/>
                        <path d="M12.53 7.82c1.34 0 2.55.46 3.5 1.36l2.62-2.62C17.06 5.12 14.99 4.3 12.53 4.3a9.157 9.157 0 0 0-8.65 6.08l3.44 2.24c.73-2.21 2.78-3.85 5.21-3.85z"/>
                      </svg>
                      <span>Masuk dengan Google</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Google Logged-in Account details */}
                    <div className="flex items-center gap-3 bg-indigo-50/50 p-3 rounded-xl border border-indigo-100/50">
                      {googleUser?.picture ? (
                        <img
                          src={googleUser.picture}
                          alt={googleUser.name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full border border-indigo-200"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-indigo-600 flex items-center justify-center text-white text-sm font-bold">
                          {googleUser?.name?.charAt(0) || 'G'}
                        </div>
                      )}
                      <div className="overflow-hidden">
                        <h5 className="font-extrabold text-xs text-slate-800 truncate leading-snug">{googleUser?.name || 'Google User'}</h5>
                        <p className="text-[10px] text-slate-400 truncate leading-snug">{googleUser?.email}</p>
                        <span className="text-[9px] font-bold text-indigo-600 bg-white border border-indigo-100 px-1.5 py-0.5 rounded-md inline-block mt-1">Google Drive Terhubung</span>
                      </div>
                    </div>

                    {/* Synchronization Status Details & Metadata */}
                    <div className="text-[11px] bg-slate-50 p-3 rounded-xl border space-y-2 text-slate-600">
                      <div className="flex items-center justify-between text-[10px] border-b pb-1.5 border-slate-150">
                        <span className="font-semibold text-slate-400 uppercase">Berkas Awan</span>
                        <span className="font-mono font-bold text-slate-750">backup_galeri_pembelajaran_sync.json</span>
                      </div>
                      
                      {driveBackupInfo ? (
                        <div className="space-y-1">
                          <p className="flex justify-between">
                            <span>Status File di Drive:</span>
                            <span className="font-semibold text-emerald-600">Sesuai Cadangan</span>
                          </p>
                          <p className="flex justify-between">
                            <span>Pembaruan Terakhir:</span>
                            <span className="font-semibold text-slate-700">
                              {new Date(driveBackupInfo.modifiedTime).toLocaleString('id-ID', { hour12: false })} WIB
                            </span>
                          </p>
                        </div>
                      ) : (
                        <p className="text-slate-400 italic text-center py-1">
                          Belum ada file cadangan di Google Drive Anda. Lakukan "Unggah Galeri Baru" di bawah.
                        </p>
                      )}
                    </div>

                    {/* Folder Link / Info */}
                    <div className="bg-indigo-50/20 p-3 rounded-xl border border-indigo-100/30 space-y-2 text-slate-600 text-[11px]">
                      <div className="flex items-center justify-between text-[10px] border-b pb-1.5 border-slate-150">
                        <span className="font-semibold text-indigo-400 uppercase">Folder Penyimpanan</span>
                        {profile.driveFolderUrl ? (
                          <a 
                            href={profile.driveFolderUrl} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-indigo-600 hover:underline font-bold flex items-center gap-0.5"
                          >
                            Buka Folder ↗
                          </a>
                        ) : (
                          <span className="text-slate-400 italic">Root Drive (Default)</span>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-[10px] font-bold text-slate-400 uppercase mb-0.5">Edit Link Folder Google Drive</label>
                        <input
                          type="text"
                          value={profile.driveFolderUrl || ''}
                          onChange={(e) => {
                            const url = e.target.value;
                            const fId = extractFolderId(url);
                            const updated = { ...profile, driveFolderUrl: url, driveFolderId: fId };
                            setProfile(updated);
                            localStorage.setItem('admin_profile', JSON.stringify(updated));
                          }}
                          className="w-full text-[10px] font-mono p-1.5 border border-slate-200 rounded-md bg-white text-slate-600 outline-none focus:border-indigo-400"
                          placeholder="https://drive.google.com/drive/folders/..."
                        />
                        {profile.driveFolderId && (
                          <div className="text-[9px] text-indigo-650 font-bold leading-tight">
                            ID Folder Terdeteksi: <span className="font-mono bg-indigo-50 px-1 rounded text-indigo-700">{profile.driveFolderId}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Activity Indicator Log */}
                    {isSyncingDrive && (
                      <div className="flex items-center gap-2 bg-indigo-50 p-2.5 rounded-lg border border-indigo-100">
                        <RefreshCw size={13} className="text-indigo-600 animate-spin" />
                        <span className="text-[10px] font-semibold text-indigo-800 animate-pulse">{syncLog}</span>
                      </div>
                    )}

                    {/* Direct Synchronize Actions Buttons Bar */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => handleSyncToDrive('upload')}
                        disabled={isSyncingDrive}
                        className="flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-extrabold text-xs py-2.5 rounded-xl shadow-xs transition-colors cursor-pointer"
                        title="Simpan semua data luring saat ini ke file awan di Google Drive"
                      >
                        <Cloud size={13} />
                        <span>Unggah ke Drive</span>
                      </button>

                      <button
                        onClick={() => handleSyncToDrive('download')}
                        disabled={isSyncingDrive}
                        className="flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-xs py-2.5 rounded-xl shadow-xs transition-colors cursor-pointer"
                        title="Dapatkan file dari Drive dan satukan ke browser"
                      >
                        <RefreshCw size={12} />
                        <span>Unduh dari Drive</span>
                      </button>
                    </div>

                    <button
                      onClick={handleDisconnectDrive}
                      className="w-full flex items-center justify-center gap-1.5 hover:bg-slate-100 text-slate-500 hover:text-rose-600 font-bold text-[10px] py-1.5 rounded-lg transition-colors cursor-pointer"
                    >
                      <LogOut size={12} />
                      <span>Putuskan Sambungan Akun</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Column 3: Penyimpanan Awan Firebase (Live Firestore) */}
              <div className="bg-white rounded-2xl border border-slate-150 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h4 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                    <Sparkles size={16} className="text-orange-500 animate-pulse" />
                    <span>Live Database Firebase</span>
                  </h4>
                  {isFirebaseConnected ? (
                    <div className="flex items-center gap-1 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded-full text-[10px] font-bold text-emerald-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                      <span>Firestore Siap</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 bg-rose-50 border border-rose-100 px-2 py-0.5 rounded-full text-[10px] font-bold text-rose-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
                      <span>Offline atau Tutup</span>
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-500 leading-relaxed">
                  Layanan awan <strong>Google Firestore</strong> menyimpan seluruh aplikasi secara terpisah sebagai dokumen granular, menjamin data Anda tidak hilang dan tersinkronisasi instan.
                </p>

                {firebaseUser ? (
                  <div className="space-y-4">
                    <div className="bg-orange-50/50 border border-orange-100 p-2.5 rounded-xl text-[11px] leading-relaxed text-slate-750 flex items-start gap-2">
                       <div className="w-1.5 h-1.5 rounded-full bg-orange-500 mt-1 shrink-0 animate-pulse"></div>
                       <div className="overflow-hidden">
                         <span className="font-extrabold block text-slate-800 leading-tight">Akun Sesi Sinergi</span>
                         <span className="font-medium text-slate-400 font-mono text-[9px] truncate block max-w-full">{firebaseUser.email}</span>
                       </div>
                    </div>

                    {isSyncingFirebase && (
                      <div className="flex items-center gap-1.5 bg-orange-50 border border-orange-100 p-2 rounded-lg text-[10px] font-semibold text-orange-850 animate-pulse">
                        <RefreshCw size={12} className="animate-spin text-orange-600" />
                        <span>Sinkronisasi Live Firestore...</span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => handleSyncToFirebase('upload')}
                        disabled={isSyncingFirebase}
                        className="flex items-center justify-center gap-1 bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-extrabold text-[10px] py-2 px-1 rounded-xl shadow-xs transition-colors cursor-pointer"
                        title="Simpan data lokal Anda ke live database Firebase"
                      >
                        <Cloud size={11} />
                        <span>Kirim Awan</span>
                      </button>

                      <button
                        onClick={() => handleSyncToFirebase('download')}
                        disabled={isSyncingFirebase}
                        className="flex items-center justify-center gap-1 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-extrabold text-[10px] py-2 px-1 rounded-xl shadow-xs transition-colors cursor-pointer"
                        title="Gabungkan data dari live database Firebase ke komputer ini"
                      >
                        <RefreshCw size={11} />
                        <span>Tarik Awan</span>
                      </button>
                    </div>

                    <p className="text-[9px] text-slate-400 text-center leading-normal">
                      Setiap kali mengunggah modul baru atau favorit, data Anda otomatis tersimpan di Cloud Firebase secara live!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 bg-slate-50/70 p-3 rounded-xl border border-slate-100">
                    <p className="text-[10px] text-slate-500 leading-relaxed text-center">
                      Sesi Firebase Cloud tersambung dinamis saat Anda menghubungkan Google Drive di sebelah!
                    </p>
                    <button
                      onClick={handleConnectDrive}
                      className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-[10px] py-2 rounded-lg transition-colors cursor-pointer text-center"
                    >
                      Aktifkan Sesi Firebase ⚡
                    </button>
                  </div>
                )}
              </div>

              {/* Column 4: Local Storage System */}
              <div className="bg-white rounded-2xl border border-slate-150 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h4 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                    <Database size={16} className="text-emerald-600" />
                    <span>Penyimpanan Lokal Sandbox</span>
                  </h4>
                </div>
                
                <p className="text-xs text-slate-500 leading-relaxed">
                  Semua file diunggah diringkas ke database internal browser <strong>IndexedDB</strong> Anda. Berkas berjalan mandiri sepenuhnya tanpa membutuhkan data internet seluler.
                </p>

                <div className="grid grid-cols-2 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-100 text-[11px] font-bold text-slate-600">
                  <div className="text-center bg-white p-2 rounded-lg border border-slate-150">
                    <span className="block text-[9px] text-slate-400 font-medium uppercase">Total Modul</span>
                    <span className="text-[13px] text-slate-800">{stats.totalApps} aplikasi</span>
                  </div>
                  <div className="text-center bg-white p-2 rounded-lg border border-slate-150">
                    <span className="block text-[9px] text-slate-400 font-medium uppercase">Kapasitas</span>
                    <span className="text-[13px] text-slate-800">{stats.storageUsed}</span>
                  </div>
                </div>

                {/* Local JSON manual file controls */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleExportBackup}
                      className="flex-1 flex items-center justify-center gap-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
                      id="btn-export-backup"
                      title="Ekspor berkas cadangan lokal (.json) untuk disimpan sebagai file fisik"
                    >
                      <FileDown size={13} />
                      <span>Ekspor JSON</span>
                    </button>

                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 flex items-center justify-center gap-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
                      id="btn-trigger-import"
                      title="Impor berkas cadangan lokal (.json) fisik ke browser ini"
                    >
                      <FileUp size={13} />
                      <span>Impor JSON</span>
                    </button>
                  </div>

                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImportBackup}
                    accept=".json"
                    className="hidden"
                  />

                  <button
                    onClick={handleExportPDF}
                    className="w-full flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-750 text-white bg-indigo-600 hover:bg-indigo-700 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs hover:shadow-xs border border-indigo-500/30"
                    id="btn-export-pdf"
                    title="Cetak Laporan Inventaris Media Pembelajaran dalam Format PDF"
                  >
                    <Printer size={13} />
                    <span>Cetak Laporan Inventaris PDF</span>
                  </button>

                  <div className="flex items-center justify-between mt-3 px-1">
                    <button
                      type="button"
                      onClick={handleResetApps}
                      className="text-[10px] text-rose-500 hover:text-rose-700 hover:underline font-semibold cursor-pointer"
                      id="btn-reset-db"
                    >
                      Atur Ulang Database
                    </button>
                    <span className="text-[10px] text-slate-400 font-medium">Lokal Aktif: {stats.lastSynced} WIB</span>
                  </div>
                </div>
              </div>

              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hero Header Area / Description */}
      <header className="bg-gradient-to-b from-indigo-900 via-indigo-950 to-slate-950 text-white min-h-[220px] flex items-center py-10 px-6 relative overflow-hidden" id="hero-banner">
        {/* Decorative elements */}
        <div className="absolute top-10 right-10 opacity-10 animate-pulse text-indigo-300">
          <Layers size={220} />
        </div>
        <div className="absolute -bottom-12 -left-12 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl"></div>

        <div className="max-w-4xl mx-auto relative z-10 space-y-3 text-center sm:text-left">
          <div className="inline-flex items-center gap-1.5 bg-indigo-500/20 border border-indigo-400/30 px-3 py-1 rounded-full text-indigo-300 text-xs font-bold">
            <Sparkles size={12} className="text-amber-400" />
            <span>Koleksi Terbuka Selamanya</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            Satu Wadah Untuk Seluruh Media Ajar Elektronik Anda
          </h1>
          <p className="text-indigo-200/80 text-xs sm:text-sm max-w-2xl leading-relaxed">
            Kelola, uji, dan jalankan modul interaktif, sistem kuis penilaian, kalkulator raport, dan media visual berekstensi HTML di satu galeri yang disinkronkan secara luring di sekolah Anda.
          </p>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-6 mt-8" id="main-content">
        
        {/* Fast Search & Filters Area */}
        <section className="bg-white rounded-2xl border border-slate-100 p-5 shadow-xs mb-8" id="filters-section">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            
            {/* Search Box */}
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Pencarian cepat... (tekan '/' )"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-8 py-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 text-sm outline-hidden transition-all placeholder:text-slate-400 font-medium"
                id="search-input"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                  id="search-clear-btn"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Quick Helper Tips */}
            <div className="hidden lg:flex items-center gap-2 bg-amber-50 rounded-xl px-4 py-2 border border-amber-100 text-amber-800 text-[11px] leading-relaxed max-w-md">
              <span className="font-bold flex-shrink-0 bg-amber-200 text-amber-900 rounded-full w-4 h-4 flex items-center justify-center">?</span>
              <span>
                <strong>Tautan tidak terbuka?</strong> Pastikan situs web tujuan mendukung pemuatan di dalam <em>iframe</em>. Unggah file HTML mandiri jika ingin kompatibilitas offline penuh.
              </span>
            </div>
          </div>

          {/* Categories Tab Bar & Filters */}
          <div className="flex overflow-x-auto no-scrollbar items-center gap-1.5 mt-5 border-t border-slate-100 pt-5 pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 md:flex-wrap md:overflow-visible" id="category-tabs">
            <button
              onClick={() => setSelectedCategory('Semua')}
              className={`shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                selectedCategory === 'Semua'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Semua Aplikasi
            </button>
            
            <button
              onClick={() => setSelectedCategory('Favorit')}
              className={`shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                selectedCategory === 'Favorit'
                  ? 'bg-amber-500 text-white'
                  : 'text-amber-600 hover:bg-amber-50'
              }`}
            >
              <Star size={13} className="fill-current" />
              <span>Favorit Saya</span>
            </button>

            <button
              onClick={() => setSelectedCategory('Offline')}
              className={`shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                selectedCategory === 'Offline'
                  ? 'bg-emerald-600 text-white'
                  : 'text-emerald-700 hover:bg-emerald-50'
              }`}
            >
              <FileCode size={13} />
              <span>Dukung Offline</span>
            </button>

            <div className="h-5 w-px bg-slate-200 mx-2 shrink-0"></div>

            {(['Raport', 'Soal', 'Modul', 'Media', 'Lainnya'] as AppCategory[]).map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  selectedCategory === cat
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {cat === 'Raport' && '✏️ Raport'}
                {cat === 'Soal' && '📝 Soal'}
                {cat === 'Modul' && '📖 Modul'}
                {cat === 'Media' && '⚙️ Media'}
                {cat === 'Lainnya' && '📁 Lainnya'}
              </button>
            ))}
          </div>
        </section>

        {/* Gallery Apps Grid layout */}
        <div className="relative min-h-[300px]" id="gallery-grid-container">
          <AnimatePresence mode="popLayout">
            {filteredApps.length > 0 ? (
              <motion.div
                layout
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
                id="gallery-grid"
              >
                {filteredApps.map((app) => (
                  <AppCard
                    key={app.id}
                    app={app}
                    onLaunch={(a) => {
                      if (a.type === 'url') {
                        // Open the web app link directly in a new tab as requested
                        window.open(a.url, '_blank', 'noopener,noreferrer');
                      } else {
                        setRunningApp(a);
                      }
                    }}
                    onEdit={handleTriggerEdit}
                    onDelete={handleDeleteApp}
                    onToggleFavorite={handleToggleFavorite}
                    isAdmin={isAdminLoggedIn}
                  />
                ))}
              </motion.div>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="flex flex-col items-center justify-center p-16 text-center border-2 border-dashed border-slate-200 rounded-3xl"
                id="empty-gallery-state"
              >
                <FolderDot size={48} className="text-slate-300 mb-3 animate-pulse" />
                <h3 className="text-slate-700 font-bold text-base">Tidak ada aplikasi ditemukan</h3>
                <p className="text-slate-400 text-xs max-w-sm mt-1 leading-relaxed">
                  Coba sesuaikan kata kunci pencarian, ubah filter kategori, atau tambahkan aplikasi web edukasi Anda yang pertama!
                </p>
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('Semua');
                  }}
                  className="mt-4 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                  id="reset-filter-btn"
                >
                  Reset Semua Filter
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Popovers: New App/Edit Modal Dialog */}
      <AppModal
        isOpen={isModalOpen}
        appToEdit={appToEdit}
        onClose={() => {
          setIsModalOpen(false);
          setAppToEdit(null);
        }}
        onSave={handleSaveApp}
      />

      {/* Popovers: Active App Runner Shell Fullscreen Iframe */}
      <AnimatePresence>
        {runningApp && (
          <AppRunner
            app={runningApp}
            onClose={() => setRunningApp(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
