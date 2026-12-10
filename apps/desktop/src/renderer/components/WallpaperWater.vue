<script setup lang="ts">
import { onMounted, onBeforeUnmount, useTemplateRef } from 'vue';
import { mountPondSurface } from '../lib/pondSurface';

const props = defineProps<{ src: string }>();
const surface = useTemplateRef<HTMLCanvasElement>('surface');
let dispose: (() => void) | undefined;
onMounted(() => {
  if (surface.value) dispose = mountPondSurface(surface.value, props.src);
});
onBeforeUnmount(() => dispose?.());
</script>

<template>
  <canvas ref="surface" class="wallpaper-water"></canvas>
</template>

<style scoped>
.wallpaper-water {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
</style>
