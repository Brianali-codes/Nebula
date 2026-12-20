import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import type { TrackCategory, TrackId, TrackMeta } from '../audio/mixerEngine';

const CUSTOM_TRACKS_STORAGE_KEY = '@nebula_custom_tracks_v1';

export interface StoredCustomTrack {
  id: TrackId;
  name: string;
  subtitle: string;
  accent: string;
  category: TrackCategory;
  uri: string;
  createdAt: number;
}

export const CUSTOM_ACCENT_SWATCHES = [
  '#f472b6',
  '#c084fc',
  '#38bdf8',
  '#34d399',
  '#f59e0b',
  '#fb7185',
] as const;

export function toCustomTrackMeta(stored: StoredCustomTrack): TrackMeta {
  return {
    id: stored.id,
    name: stored.name,
    subtitle: stored.subtitle,
    accent: stored.accent,
    category: stored.category,
    supporterOnly: false,
    isCustom: true,
    source: { uri: stored.uri },
  };
}

export function formatFilenameToTitle(filename?: string | null): string {
  if (!filename) return 'My Custom Sound';
  const withoutExt = filename.replace(/\.[^/.]+$/, '');
  const cleaned = withoutExt.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'My Custom Sound';
  return cleaned
    .split(' ')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ')
    .slice(0, 32);
}

export async function pickAudioFile(): Promise<{
  uri: string;
  name: string;
  ext: string;
} | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['audio/*', 'public.audio'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  const extMatch = asset.name?.match(/\.([a-zA-Z0-9]+)$/);
  const ext = extMatch ? extMatch[1].toLowerCase() : 'm4a';

  return {
    uri: asset.uri,
    name: asset.name || `custom.${ext}`,
    ext,
  };
}

async function copyAudioToAppStorage(sourceUri: string, id: string, ext: string): Promise<string> {
  if (Platform.OS === 'web') return sourceUri;

  const fsAny = FileSystem as any;

  try {
    // Expo SDK <= 53 / legacy API
    if (typeof fsAny.documentDirectory === 'string' && typeof fsAny.copyAsync === 'function') {
      const dir = `${fsAny.documentDirectory}custom_sounds/`;
      await fsAny.makeDirectoryAsync(dir, { intermediates: true });
      const dest = `${dir}${id}.${ext}`;
      await fsAny.copyAsync({ from: sourceUri, to: dest });
      return dest;
    }

    // Expo SDK 54+ modern File / Directory / Paths API
    if (fsAny.Paths?.document && fsAny.Directory && fsAny.File) {
      const dir = new fsAny.Directory(fsAny.Paths.document, 'custom_sounds');
      if (!dir.exists) dir.create({ intermediates: true });
      const srcFile = new fsAny.File(sourceUri);
      const destFile = new fsAny.File(dir, `${id}.${ext}`);
      srcFile.copy(destFile);
      return destFile.uri as string;
    }
  } catch {
    // Fallback to picker URI if copying fails
  }

  return sourceUri;
}

async function deleteStoredFile(uri: string) {
  if (Platform.OS === 'web' || !uri.startsWith('file://')) return;
  const fsAny = FileSystem as any;
  try {
    if (typeof fsAny.deleteAsync === 'function') {
      await fsAny.deleteAsync(uri, { idempotent: true });
    } else if (fsAny.File) {
      const file = new fsAny.File(uri);
      if (file.exists) file.delete();
    }
  } catch {
    // Ignore missing files
  }
}

export async function loadCustomTracks(): Promise<StoredCustomTrack[]> {
  try {
    const raw = await AsyncStorage.getItem(CUSTOM_TRACKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredCustomTrack =>
        Boolean(item && typeof item.id === 'string' && typeof item.uri === 'string')
    );
  } catch {
    return [];
  }
}

export async function saveNewCustomTrack(input: {
  sourceUri: string;
  ext: string;
  name: string;
  category: TrackCategory;
  accent: string;
}): Promise<StoredCustomTrack[]> {
  const id = `custom_${Date.now()}` as TrackId;
  const persistedUri = await copyAudioToAppStorage(input.sourceUri, id, input.ext);

  const entry: StoredCustomTrack = {
    id,
    name: input.name.trim() || 'My Custom Sound',
    subtitle: input.category === 'asmr' ? 'Uploaded ASMR audio' : 'Uploaded ambient audio',
    accent: input.accent,
    category: input.category,
    uri: persistedUri,
    createdAt: Date.now(),
  };

  const existing = await loadCustomTracks();
  const next = [entry, ...existing];
  await AsyncStorage.setItem(CUSTOM_TRACKS_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export async function removeCustomTrack(id: TrackId): Promise<StoredCustomTrack[]> {
  const existing = await loadCustomTracks();
  const target = existing.find((t) => t.id === id);
  if (target) {
    await deleteStoredFile(target.uri);
  }
  const next = existing.filter((t) => t.id !== id);
  await AsyncStorage.setItem(CUSTOM_TRACKS_STORAGE_KEY, JSON.stringify(next));
  return next;
}