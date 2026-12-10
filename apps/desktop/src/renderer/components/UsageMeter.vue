<script setup lang="ts">
import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { authStore } from '@moonshot-ai/app-client/stores';
import { formatQuotaLabel, usagePercent } from '@moonshot-ai/app-core/lib';
import { Tooltip } from '@moonshot-ai/app-ui';

const { t } = useI18n();
const auth = authStore();
const account = computed(() => auth.usageAccount?.membership === 'member' ? auth.usageAccount : null);
const quota = computed(() => account.value && auth.usageResult?.kind === 'ok' ? auth.usageResult.quota : null);
const fiveHourRatio = computed(() => quota.value?.usages.limit5h?.usedRatio);
const monthRatio = computed(() => quota.value?.usages.monthTotal?.usedRatio);
const fiveHourPercent = computed(() => 100 - usagePercent(fiveHourRatio.value ?? 0));
const monthPercent = computed(() => 100 - usagePercent(monthRatio.value ?? 0));
const hasUsage = computed(() => fiveHourRatio.value !== undefined || monthRatio.value !== undefined);
const fiveHourLabel = computed(() => formatQuotaLabel('limit5h', t));
const monthLabel = computed(() => formatQuotaLabel('monthTotal', t));
const fiveHourTitle = computed(() => t('sidebar.fiveHourRemaining', { pct: fiveHourPercent.value }));
const monthTitle = computed(() => t('sidebar.monthRemaining', { pct: monthPercent.value }));
const fiveHourColor = computed(() => {
  const percent = fiveHourPercent.value;
  if (percent >= 30) return 'var(--color-text-muted)';
  if (percent > 15) {
    const warningMix = (30 - percent) / 15 * 100;
    return `color-mix(in srgb, var(--color-warning) ${warningMix}%, var(--color-text-muted))`;
  }
  if (percent > 0) {
    const dangerMix = (15 - percent) / 15 * 100;
    return `color-mix(in srgb, var(--color-danger) ${dangerMix}%, var(--color-warning))`;
  }
  return 'var(--color-danger)';
});

watch(account, (current, _, onCleanup) => {
  if (!current) return;
  const refresh = () => {
    if (!document.hidden) void auth.getUsage();
  };
  refresh();
  const timer = window.setInterval(refresh, 60_000);
  document.addEventListener('visibilitychange', refresh);
  onCleanup(() => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', refresh);
  });
}, { immediate: true });
</script>

<template>
  <div v-if="hasUsage" class="usage-meter">
    <Tooltip v-if="fiveHourRatio !== undefined" :text="fiveHourTitle">
      <span
        class="usage-meter__item"
        role="progressbar"
        :aria-label="fiveHourLabel"
        :aria-valuenow="fiveHourPercent"
        :aria-valuetext="fiveHourTitle"
        aria-valuemin="0"
        aria-valuemax="100"
        tabindex="0"
      >
        <svg class="usage-meter__circle" viewBox="0 0 24 24" aria-hidden="true">
          <circle
            cx="12"
            cy="12"
            r="9"
            fill="none"
            stroke="var(--color-line)"
            stroke-width="1.5"
          />
          <circle
            class="usage-meter__five-hour-progress"
            cx="12"
            cy="12"
            r="9"
            pathLength="100"
            fill="none"
            :stroke="fiveHourColor"
            stroke-width="1.5"
            :stroke-linecap="fiveHourPercent > 0 ? 'round' : 'butt'"
            :stroke-dasharray="`${fiveHourPercent} 100`"
            transform="translate(24 0) scale(-1 1) rotate(-90 12 12)"
          />
        </svg>
      </span>
    </Tooltip>
    <Tooltip v-if="monthRatio !== undefined" :text="monthTitle">
      <span
        class="usage-meter__item usage-meter__month"
        role="progressbar"
        :aria-label="monthLabel"
        :aria-valuenow="monthPercent"
        :aria-valuetext="monthTitle"
        aria-valuemin="0"
        aria-valuemax="100"
        tabindex="0"
      >
        <span class="usage-meter__month-shape">
          <span
            class="usage-meter__month-fill"
            :style="{ height: `${monthPercent}%` }"
          ></span>
        </span>
      </span>
    </Tooltip>
  </div>
</template>

<style scoped>
.usage-meter {
  display: grid;
  width: 32px;
  height: 32px;
  flex: none;
}

.usage-meter__item {
  grid-area: 1 / 1;
  display: grid;
  place-items: center;
}

.usage-meter__month {
  pointer-events: none;
}

.usage-meter__item:is(:hover, :focus-visible) > * {
  transform: scale(1.12);
}

.usage-meter__circle,
.usage-meter__month-shape {
  transition: transform var(--duration-fast) var(--ease-out);
}

.usage-meter__circle {
  width: 32px;
  height: 32px;
}

.usage-meter__five-hour-progress {
  transition:
    stroke var(--duration-slow) var(--ease-out),
    stroke-dasharray var(--duration-slow) var(--ease-out);
}

.usage-meter__month-shape {
  pointer-events: auto;
  position: relative;
  width: 10px;
  height: 10px;
  box-sizing: border-box;
  background: var(--color-line);
  overflow: hidden;
  clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%);
}

.usage-meter__month-fill {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  background: var(--color-text-muted);
}

</style>
