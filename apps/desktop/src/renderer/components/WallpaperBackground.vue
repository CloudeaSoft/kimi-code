<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue';
import WallpaperWater from './WallpaperWater.vue';
import { listWallpaperFiles, loadWallpaperUrl, wallpaperIssue, wallpaperSettings } from '../lib/wallpaperSettings';

const builtIn = '/wallpaper-white.png';
const wallpaperUrl = ref(builtIn);
const ownedUrls = new Set<string>();
let currentFile = '';
const animateWater = ref(false);
let motionPreference: MediaQueryList | undefined;

function updateMotion(): void {
  animateWater.value = !motionPreference?.matches;
}

function selectBuiltIn(): void {
  wallpaperUrl.value = builtIn;
  currentFile = '';
}

function releaseUrl(url: string): void {
  if (ownedUrls.delete(url)) URL.revokeObjectURL(url);
}

watch(wallpaperSettings, (settings, previous, onCleanup) => {
  if (!settings.directory) {
    selectBuiltIn();
    return;
  }
  let active = true;
  let timer: number;
  onCleanup(() => {
    active = false;
    window.clearTimeout(timer);
  });

  async function rotate(initialFiles?: string[]): Promise<void> {
    try {
      const files = initialFiles ?? await listWallpaperFiles(settings.directory);
      if (!active) return;
      const first = files.indexOf(currentFile) + 1;
      for (let offset = 0; offset < files.length; offset++) {
        const file = files[(first + offset) % files.length]!;
        if (file === currentFile) {
          wallpaperIssue.value = offset === 0 ? '' : 'imageError';
          return;
        }
        try {
          const url = await loadWallpaperUrl(file);
          if (!active) {
            URL.revokeObjectURL(url);
            return;
          }
          ownedUrls.add(url);
          wallpaperUrl.value = url;
          currentFile = file;
          wallpaperIssue.value = '';
          return;
        } catch {
          if (!active) return;
        }
      }
      wallpaperIssue.value = files.length ? 'imageError' : 'empty';
      selectBuiltIn();
    } catch {
      if (!active) return;
      wallpaperIssue.value = 'folderError';
      selectBuiltIn();
    } finally {
      if (active) timer = window.setTimeout(() => void rotate(), settings.intervalSeconds * 1000);
    }
  }

  if (settings.directory !== previous?.directory || !currentFile) {
    void rotate(previous ? settings.initialFiles : undefined);
  } else {
    timer = window.setTimeout(() => void rotate(), settings.intervalSeconds * 1000);
  }
}, { immediate: true });

onMounted(() => {
  motionPreference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  motionPreference?.addEventListener('change', updateMotion);
  updateMotion();
});

onUnmounted(() => {
  for (const url of ownedUrls) releaseUrl(url);
  motionPreference?.removeEventListener('change', updateMotion);
});
</script>

<template>
  <div class="wallpaper-background" aria-hidden="true">
    <Transition name="wallpaper-fade" @after-leave="el => releaseUrl(el.getAttribute('data-wallpaper') ?? '')">
      <div
        :key="wallpaperUrl"
        class="wallpaper-background__image"
        :data-wallpaper="wallpaperUrl"
        :style="{ '--wallpaper-image': `url('${wallpaperUrl}')` }"
      >
        <WallpaperWater v-if="animateWater" :src="wallpaperUrl" />
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.wallpaper-background {
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background-color: #17191f;
}

.wallpaper-background__image {
  position: absolute;
  inset: 0;
  background-image: var(--wallpaper-image);
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
}

.wallpaper-background::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(
    color-mix(in srgb, var(--color-bg) var(--wallpaper-overlay, 60%), transparent),
    color-mix(in srgb, var(--color-bg) var(--wallpaper-overlay, 60%), transparent)
  );
}

.wallpaper-fade-enter-active,
.wallpaper-fade-leave-active {
  transition: opacity 1.2s ease;
}

.wallpaper-fade-enter-from,
.wallpaper-fade-leave-to {
  opacity: 0;
}

</style>
