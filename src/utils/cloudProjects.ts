import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { BackgroundConfig, DesignLayer, DesignMode, DesignProject } from '../types/design';

export interface CloudProjectDoc {
  projectId: string;
  userId: string;
  title: string;
  mode: DesignMode;
  width: number;
  height: number;
  layerCount: number;
  selectedLayerId: string;
  background: {
    type: BackgroundConfig['type'];
    color: string;
    gradient: string;
    imageUrl: string;
    scrimOpacity: number;
    scrimColor: string;
    blur: number;
  };
  layers: DesignLayer[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

const VALID_MODES: DesignMode[] = [
  'text-to-image',
  'banner',
  'logo',
  'advertisement',
  'icard',
  'certificate',
];

const VALID_BG_TYPES: BackgroundConfig['type'][] = [
  'ai-image',
  'template',
  'solid',
  'gradient',
  'user-upload',
];

const VALID_LAYER_TYPES = new Set(['text', 'motif', 'badge', 'image', 'shape', 'qrcode']);

export function sanitizeFirestoreProjectId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `proj_${Date.now()}`;
}

export function extractMillis(ts: unknown): number {
  if (!ts) return Date.now();
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? parsed : Date.now();
  }
  const obj = ts as { toMillis?: () => number; seconds?: number };
  if (typeof obj.toMillis === 'function') return obj.toMillis();
  if (typeof obj.seconds === 'number') return obj.seconds * 1000;
  return Date.now();
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

async function compressDataUrlIfLarge(
  dataUrl: string,
  maxChars: number
): Promise<{ url: string; compressed: boolean }> {
  if (!dataUrl || !dataUrl.startsWith('data:image/') || dataUrl.length <= maxChars) {
    return { url: dataUrl, compressed: false };
  }
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return { url: dataUrl, compressed: false };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const attempts = [
          { maxDim: 1280, quality: 0.78 },
          { maxDim: 960, quality: 0.68 },
          { maxDim: 720, quality: 0.56 },
          { maxDim: 540, quality: 0.45 },
        ];
        for (const attempt of attempts) {
          const scale = Math.min(1, attempt.maxDim / Math.max(img.width || 1, img.height || 1));
          const targetW = Math.max(32, Math.round((img.width || 512) * scale));
          const targetH = Math.max(32, Math.round((img.height || 512) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) break;
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const candidate = canvas.toDataURL('image/webp', attempt.quality);
          if (candidate.length <= maxChars) {
            resolve({ url: candidate, compressed: true });
            return;
          }
          const jpegCandidate = canvas.toDataURL('image/jpeg', attempt.quality);
          if (jpegCandidate.length <= maxChars) {
            resolve({ url: jpegCandidate, compressed: true });
            return;
          }
        }
        resolve({ url: dataUrl, compressed: false });
      } catch {
        resolve({ url: dataUrl, compressed: false });
      }
    };
    img.onerror = () => resolve({ url: dataUrl, compressed: false });
    img.src = dataUrl;
  });
}

async function prepareCloudPayload(
  userId: string,
  rawProject: DesignProject
): Promise<{
  payload: Omit<CloudProjectDoc, 'createdAt' | 'updatedAt'>;
  wasCompressed: boolean;
}> {
  const projectId = sanitizeFirestoreProjectId(rawProject.id);
  const title = (rawProject.title || 'Untitled Design').trim().slice(0, 120) || 'Untitled Design';
  const mode: DesignMode = VALID_MODES.includes(rawProject.mode) ? rawProject.mode : 'banner';
  const width = Math.min(8000, Math.max(64, Math.round(Number(rawProject.width) || 1200)));
  const height = Math.min(8000, Math.max(64, Math.round(Number(rawProject.height) || 630)));

  let wasCompressed = false;
  let bgImageUrl = String(rawProject.background?.imageUrl || '');
  if (bgImageUrl.startsWith('data:image/') && bgImageUrl.length > 260_000) {
    const res = await compressDataUrlIfLarge(bgImageUrl, 240_000);
    bgImageUrl = res.url;
    if (res.compressed) wasCompressed = true;
  }
  if (bgImageUrl.length > 395_000) {
    throw new Error('CLOUD_IMAGE_TOO_LARGE');
  }

  const rawLayers = Array.isArray(rawProject.layers) ? rawProject.layers.slice(0, 80) : [];
  const sanitizedLayers: DesignLayer[] = [];

  for (let i = 0; i < rawLayers.length; i++) {
    const layer = stripUndefinedDeep({ ...rawLayers[i] }) as DesignLayer;
    const safeId = sanitizeFirestoreProjectId(String(layer.id || `layer_${i + 1}`));
    const safeType = VALID_LAYER_TYPES.has(layer.type) ? layer.type : 'shape';
    layer.id = safeId;
    (layer as { type: string }).type = safeType;

    if (layer.type === 'image' && typeof layer.src === 'string' && layer.src.startsWith('data:image/')) {
      const targetMax = rawLayers.length > 3 ? 120_000 : 200_000;
      if (layer.src.length > targetMax) {
        const res = await compressDataUrlIfLarge(layer.src, targetMax);
        layer.src = res.url;
        if (res.compressed) wasCompressed = true;
      }
    }
    sanitizedLayers.push(layer);
  }

  const bgType = VALID_BG_TYPES.includes(rawProject.background?.type)
    ? rawProject.background.type
    : 'solid';

  const payload: Omit<CloudProjectDoc, 'createdAt' | 'updatedAt'> = {
    projectId,
    userId,
    title,
    mode,
    width,
    height,
    layerCount: sanitizedLayers.length,
    selectedLayerId: String(rawProject.selectedLayerId || '').slice(0, 128),
    background: {
      type: bgType,
      color: String(rawProject.background?.color || '#0F172A').slice(0, 40),
      gradient: String(rawProject.background?.gradient || '').slice(0, 300),
      imageUrl: bgImageUrl,
      scrimOpacity: Math.min(1, Math.max(0, Number(rawProject.background?.scrimOpacity ?? 0))),
      scrimColor: String(rawProject.background?.scrimColor || '#000000').slice(0, 40),
      blur: Math.min(100, Math.max(0, Number(rawProject.background?.blur ?? 0))),
    },
    layers: sanitizedLayers,
  };

  const approxBytes = new TextEncoder().encode(JSON.stringify(payload)).length;
  if (approxBytes > 900_000) {
    throw new Error('CLOUD_PROJECT_TOO_LARGE');
  }

  return { payload, wasCompressed };
}

export function cloudDocToDesignProject(docData: CloudProjectDoc): DesignProject {
  return {
    id: docData.projectId,
    title: docData.title,
    width: docData.width,
    height: docData.height,
    mode: docData.mode,
    background: {
      type: docData.background.type,
      color: docData.background.color || undefined,
      gradient: docData.background.gradient || undefined,
      imageUrl: docData.background.imageUrl || undefined,
      scrimOpacity: docData.background.scrimOpacity ?? 0,
      scrimColor: docData.background.scrimColor || '#000000',
      blur: docData.background.blur ?? 0,
    },
    layers: Array.isArray(docData.layers) ? docData.layers : [],
    selectedLayerId: docData.selectedLayerId || null,
  };
}

export function subscribeCloudProjects(
  userId: string,
  onData: (projects: CloudProjectDoc[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const colPath = `users/${userId}/projects`;
  const q = query(collection(db, 'users', userId, 'projects'), orderBy('updatedAt', 'desc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as CloudProjectDoc);
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, colPath);
    }
  );
}

export async function saveCloudProject(
  userId: string,
  project: DesignProject
): Promise<{ projectId: string; wasCompressed: boolean; isNew: boolean }> {
  const { payload, wasCompressed } = await prepareCloudPayload(userId, project);
  const docPath = `users/${userId}/projects/${payload.projectId}`;
  const docRef = doc(db, 'users', userId, 'projects', payload.projectId);

  let existsAlready = false;
  try {
    const snap = await getDoc(docRef);
    existsAlready = snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, docPath);
  }

  try {
    if (existsAlready) {
      await updateDoc(docRef, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
      return { projectId: payload.projectId, wasCompressed, isNew: false };
    } else {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { projectId: payload.projectId, wasCompressed, isNew: true };
    }
  } catch (err) {
    handleFirestoreError(err, existsAlready ? OperationType.UPDATE : OperationType.CREATE, docPath);
  }
}

export async function deleteCloudProject(userId: string, projectId: string): Promise<void> {
  const safeId = sanitizeFirestoreProjectId(projectId);
  const docPath = `users/${userId}/projects/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'projects', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}
