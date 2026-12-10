import { ref, shallowRef } from 'vue';
import { getDeviceApi } from '@moonshot-ai/app-client/client';
import { isAbsoluteLocalPath, isWindowsPath, joinWorkspacePathCandidate, safeGetJson, safeGetString, safeSetJson } from '@moonshot-ai/app-core/lib';

interface WallpaperSettings {
  directory: string;
  intervalSeconds: number;
}

const storageKey = 'kimi-web.wallpaper';
const defaults: WallpaperSettings = { directory: '', intervalSeconds: 300 };
const saved = safeGetJson<Partial<WallpaperSettings>>(storageKey);

export function validInterval(seconds: number): boolean {
  return Number.isInteger(seconds) && seconds >= 1 && seconds <= 2_147_483;
}

function validSettings(value: Partial<WallpaperSettings> | null): value is WallpaperSettings {
  return typeof value?.directory === 'string' && (value.directory === '' || isAbsoluteLocalPath(value.directory))
    && typeof value.intervalSeconds === 'number' && validInterval(value.intervalSeconds);
}

export const wallpaperSettings = shallowRef<WallpaperSettings & { initialFiles?: string[] }>(validSettings(saved) ? saved : defaults);
export const wallpaperIssue = ref<'' | 'folderError' | 'empty' | 'imageError' | 'invalidSettings'>(
  safeGetString(storageKey) !== null && !validSettings(saved) ? 'invalidSettings' : '',
);

export function saveWallpaperSettings(settings: WallpaperSettings, initialFiles: string[]): void {
  safeSetJson(storageKey, settings);
  wallpaperIssue.value = '';
  wallpaperSettings.value = { ...settings, initialFiles };
}

export async function listWallpaperFiles(directory: string): Promise<string[]> {
  const seen = new Set<string>();
  const files: string[] = [];
  const separator = isWindowsPath(directory) && directory.lastIndexOf('\\') > directory.lastIndexOf('/') ? '\\' : '/';
  const api = getDeviceApi(undefined);
  for (;;) {
    const excludeGlobs = [...seen].map(name => name.replace(/[\\*?[\]{}()!+@|"^$]/g, '\\$&'));
    const page = await api.listWorkspaceDirectory(directory, { depth: 1, limit: 1000, showHidden: true, followGitignore: false, excludeGlobs });
    const before = seen.size;
    for (const entry of page.items) {
      if (seen.has(entry.name)) continue;
      seen.add(entry.name);
      if (entry.kind === 'file' && /\.(?:avif|bmp|gif|jpe?g|png|webp)$/i.test(entry.name)) {
        files.push(joinWorkspacePathCandidate(directory, entry.name, separator));
      }
    }
    if (!page.truncated) break;
    if (seen.size === before) throw new Error('Incomplete wallpaper directory listing');
  }
  return files.toSorted(new Intl.Collator(undefined, { numeric: true }).compare);
}

export async function loadWallpaperUrl(path: string): Promise<string> {
  const blob = await getDeviceApi(undefined).downloadHostFile(path);
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return url;
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}
