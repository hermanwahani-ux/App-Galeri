import { LearningApp } from '../types';
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { auth } from './firebase';

// Default Client ID that can be customized in Admin Profile
export const DEFAULT_CLIENT_ID = '816223186386-omr0st2tkm2gh5m81p9gcl695sh16bpt.apps.googleusercontent.com'; // Fallback Client ID

export interface GoogleDriveUser {
  name: string;
  email: string;
  picture: string;
}

export interface DriveFileInfo {
  id: string;
  name: string;
  modifiedTime: string;
  size?: string;
}

/**
 * Initiates the Google OAuth2 Implicit Flow
 */
export function initiateGoogleDriveAuth(clientId: string = DEFAULT_CLIENT_ID): void {
  // Use state to confirm origin on return
  const state = 'drive-sync';
  const redirectUri = window.location.origin + window.location.pathname;
  const scope = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email';
  
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
    `client_id=${encodeURIComponent(clientId)}&` +
    `redirect_uri=${encodeURIComponent(redirectUri)}&` +
    `response_type=token&` +
    `scope=${encodeURIComponent(scope)}&` +
    `state=${encodeURIComponent(state)}`;
    
  // Redirect to authorization screen
  window.location.href = authUrl;
}

/**
 * Checks for access token in URL hash on load
 */
export function parseAuthHash(): string | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  if (!hash || !hash.includes('access_token')) return null;

  try {
    const params = new URLSearchParams(hash.substring(1));
    const token = params.get('access_token');
    const state = params.get('state');
    
    if (token && state === 'drive-sync') {
      // Clear hash from address bar silently
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      return token;
    }
  } catch (error) {
    console.error('Failed to parse OAuth hash:', error);
  }
  return null;
}

/**
 * Fetches user profile using the access token
 */
export async function fetchGoogleUserProfile(accessToken: string): Promise<GoogleDriveUser | null> {
  try {
    const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!response.ok) throw new Error('Failed to fetch user profile');
    return await response.json();
  } catch (error) {
    console.error('Error fetching Google User Profile:', error);
    return null;
  }
}

/**
 * Extracts Google Drive Folder ID from a URL or raw ID
 */
export function extractFolderId(urlOrId: string): string {
  if (!urlOrId) return '';
  const trimmed = urlOrId.trim();
  if (trimmed.includes('drive.google.com') || trimmed.includes('/folders/')) {
    const matches = trimmed.match(/\/folders\/([a-zA-Z0-9_\-]+)/);
    if (matches && matches[1]) {
      return matches[1];
    }
  }
  return trimmed;
}

/**
 * Finds the backup file named 'backup_galeri_pembelajaran_sync.json' in User's Drive
 */
export async function findBackupFileOnDrive(accessToken: string, folderId?: string | null): Promise<DriveFileInfo | null> {
  try {
    let q = "name = 'backup_galeri_pembelajaran_sync.json' and trashed = false";
    if (folderId) {
      q += ` and '${folderId}' in parents`;
    }
    const query = encodeURIComponent(q);
    const response = await fetch(`https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,modifiedTime,size)&spaces=drive`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    
    if (!response.ok) throw new Error('Search failed');
    const data = await response.json();
    if (data.files && data.files.length > 0) {
      return data.files[0];
    }
    return null;
  } catch (error) {
    console.error('Error finding backup file in Drive:', error);
    throw error;
  }
}

/**
 * Downloads file content from Google Drive
 */
export async function downloadBackupFromDrive(accessToken: string, fileId: string): Promise<LearningApp[]> {
  try {
    const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    
    if (!response.ok) throw new Error('Download failed');
    return await response.json();
  } catch (error) {
    console.error('Error downloading backup file from Drive:', error);
    throw error;
  }
}

/**
 * Creates or updates the backup file in Google Drive
 */
export async function uploadBackupToDrive(
  accessToken: string,
  appsData: LearningApp[],
  existingFileId?: string | null,
  folderId?: string | null
): Promise<DriveFileInfo> {
  const boundary = '-------314159265358979323846';
  const delimiter = `\r\n--${boundary}\r\n`;
  const closeDelimiter = `\r\n--${boundary}--`;
  const fileName = 'backup_galeri_pembelajaran_sync.json';
  
  const metadata: any = {
    name: fileName,
    mimeType: 'application/json',
  };
  
  if (folderId) {
    metadata.parents = [folderId];
  }
  
  const rBody = 
    delimiter +
    'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(metadata) +
    delimiter +
    'Content-Type: application/json\r\n\r\n' +
    JSON.stringify(appsData, null, 2) +
    closeDelimiter;

  try {
    let url = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,size';
    let method = 'POST';

    if (existingFileId) {
      url = `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart&fields=id,name,modifiedTime,size`;
      method = 'PATCH'; // Overwrite
    }

    const response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: rBody,
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Upload failed: ${errText}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error uploading backup file to Drive:', error);
    throw error;
  }
}

/**
 * Modern popup-based sign in using Firebase Auth Google credentials
 */
export async function signInWithGoogleFirebase(): Promise<{ user: GoogleDriveUser; accessToken: string }> {
  try {
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/drive');
    provider.addScope('https://www.googleapis.com/auth/userinfo.profile');
    provider.addScope('https://www.googleapis.com/auth/userinfo.email');
    
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken;
    if (!accessToken) {
      throw new Error('Gagal mendapatkan token akses dari masuk Google.');
    }
    
    return {
      user: {
        name: result.user.displayName || 'Google Member',
        email: result.user.email || '',
        picture: result.user.photoURL || '',
      },
      accessToken,
    };
  } catch (err: any) {
    console.error('Firebase Pop-up OAuth Error:', err);
    throw err;
  }
}

/**
 * Signs out from Firebase Auth session
 */
export async function firebaseSignOut(): Promise<void> {
  try {
    await signOut(auth);
  } catch (err) {
    console.error('Sign Out Error:', err);
  }
}

