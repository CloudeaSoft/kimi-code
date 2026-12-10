<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { isAbsoluteLocalPath } from '@moonshot-ai/app-core/lib';
import { Button, Input } from '@moonshot-ai/app-ui';
import { listWallpaperFiles, saveWallpaperSettings, validInterval, wallpaperIssue, wallpaperSettings } from '../../lib/wallpaperSettings';

const { t } = useI18n();
const directory = ref(wallpaperSettings.value.directory);
const interval = ref(String(wallpaperSettings.value.intervalSeconds));
const error = ref('');
const saving = ref(false);
const applied = ref(false);
const issue = computed(() => error.value || wallpaperIssue.value);

async function apply(): Promise<void> {
  const path = directory.value.trim();
  const seconds = Number(interval.value);
  error.value = '';
  applied.value = false;
  if (!validInterval(seconds)) {
    error.value = 'invalidInterval';
    return;
  }
  if (path && !isAbsoluteLocalPath(path)) {
    error.value = 'invalidPath';
    return;
  }
  saving.value = true;
  try {
    const files = path ? await listWallpaperFiles(path) : [];
    if (path && files.length === 0) {
      error.value = 'empty';
      return;
    }
    saveWallpaperSettings({ directory: path, intervalSeconds: seconds }, files);
    applied.value = true;
  } catch {
    error.value = 'folderError';
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <form class="background-settings" novalidate @input="applied = false; error = ''" @submit.prevent="apply">
    <label>
      {{ t('settings.background.folder') }}
      <Input v-model="directory" :disabled="saving" spellcheck="false" />
      <small>{{ t('settings.background.folderHint') }}</small>
    </label>
    <label>
      {{ t('settings.background.seconds') }}
      <Input v-model="interval" class="seconds" type="number" min="1" step="1" :disabled="saving" />
    </label>
    <div class="actions">
      <Button type="submit" size="sm" :loading="saving">{{ t('settings.background.apply') }}</Button>
      <small v-if="issue" class="error" role="alert">{{ t(`settings.background.${issue}`) }}</small>
      <small v-else-if="applied" role="status">{{ t('settings.background.applied') }}</small>
    </div>
  </form>
</template>

<style scoped>
.background-settings, label { display: grid; }
.background-settings { gap: var(--space-5); }
label { gap: var(--space-2); font-size: var(--text-sm); color: var(--color-text); }
small { font-size: var(--text-xs); color: var(--color-text-muted); }
.seconds { width: 10em; }
.actions { display: flex; align-items: center; gap: var(--space-3); }
.error { color: var(--color-danger); }
</style>
