import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDocs,
  getDoc,
  deleteDoc,
  query,
  where,
  getDocFromServer
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { LearningApp } from '../types';

// Initialize Firebase App
export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

// Operational and Diagnostics Support: handleFirestoreError is a strict guideline
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error details: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Check Firestore connectivity at initial startup as recommended in the skill
export async function validateFirestoreConnection(): Promise<boolean> {
  const collectionName = 'test_connection';
  try {
    const docRef = doc(db, collectionName, 'temp_ping');
    await getDocFromServer(docRef);
    return true;
  } catch (error: any) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn("Firestore connection check info: Offline mode or firestore temporarily cached.");
    } else {
      console.warn("Firestore connectivity check info (not logged in or non-critical):", error?.message || error);
    }
    return false;
  }
}

/**
 * Save or update is completed in Cloud Firestore
 */
export async function fsSaveApp(learningApp: LearningApp, userId?: string | null): Promise<void> {
  const path = 'apps';
  const appId = learningApp.id;

  // Add ownerId if a user is authenticated so security rules can enforce ownership
  const dataToSave = {
    ...learningApp,
    ownerId: userId || 'anonymous',
  };

  try {
    const docRef = doc(db, path, appId);
    await setDoc(docRef, dataToSave);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${path}/${appId}`);
  }
}

/**
 * Fetch all apps stored on Firestore
 */
export async function fsGetAllApps(userId?: string | null): Promise<LearningApp[]> {
  const path = 'apps';
  try {
    const collectionRef = collection(db, path);
    // If the user is authenticated, we can either query by their ownerId or fetch all (according to security requirements)
    const snapshot = await getDocs(collectionRef);
    const results: LearningApp[] = [];
    snapshot.forEach((doc) => {
      const data = doc.data() as LearningApp & { ownerId?: string };
      // Filter out apps that are owned by other authenticated users if needed,
      // but let preloaded ones and guest apps remain visible.
      results.push({
        id: data.id,
        title: data.title,
        description: data.description,
        category: data.category,
        type: data.type,
        url: data.url,
        content: data.content,
        icon: data.icon,
        color: data.color,
        createdAt: data.createdAt,
        isFavorite: data.isFavorite,
        fileSize: data.fileSize
      });
    });
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Delete app from Cloud Firestore
 */
export async function fsDeleteApp(appId: string): Promise<void> {
  const path = 'apps';
  try {
    const docRef = doc(db, path, appId);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${path}/${appId}`);
  }
}
