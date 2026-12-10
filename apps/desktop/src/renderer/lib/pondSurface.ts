import fragmentSource from './pond.frag?raw';
import { PondWaves } from './pondWaves';

const vertexSource = `#version 300 es
out vec2 uv;
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(corner.x, 1.0 - corner.y);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

function waterProgram(gl: WebGL2RenderingContext): WebGLProgram | null {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]] as const) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  gl.deleteProgram(program);
  return null;
}

export function mountPondSurface(canvas: HTMLCanvasElement, source: string): (() => void) | undefined {
  if (typeof WebGL2RenderingContext === 'undefined') return;
  const context = canvas.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'low-power' });
  if (!context) return;
  const gl = context;
  const program = waterProgram(gl);
  if (!program) return;
  gl.useProgram(program);

  const textures = ['wallpaper', 'waterHeight'].map((name, unit) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
    return texture;
  });
  const sizeUniform = gl.getUniformLocation(program, 'surfaceSize');
  const timeUniform = gl.getUniformLocation(program, 'time');
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  let pond: PondWaves;
  let width = 0;
  let height = 0;
  let activeSteps = 0;
  let pointer: { x: number; y: number } | undefined;

  function resize(): void {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(1, 1600 / Math.max(1, width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(sizeUniform, Math.max(1, width), Math.max(1, height));
    const spacing = Math.max(4, width / 320, height / 240);
    pond = new PondWaves(Math.max(3, Math.ceil(width / spacing)), Math.max(3, Math.ceil(height / spacing)));
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, pond.columns, pond.rows, 0, gl.RED, gl.FLOAT, pond.height);
    pointer = undefined;
    activeSteps = 0;
  }

  function endStroke(): void {
    pointer = undefined;
  }

  function move(event: PointerEvent): void {
    if (event.pointerType !== 'mouse' || document.hidden || !width || !height) return;
    const bounds = canvas.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / width * pond.columns;
    const y = (event.clientY - bounds.top) / height * pond.rows;
    if (x < 0 || y < 0 || x >= pond.columns || y >= pond.rows) {
      endStroke();
      return;
    }
    if (pointer && (pointer.x !== x || pointer.y !== y)) {
      pond.stroke(pointer.x, pointer.y, x, y);
      activeSteps = 240;
    }
    pointer = { x, y };
  }

  let frame = 0;
  let last = 0;
  let ready = false;
  const interval = 1000 / 30;
  function draw(now: number): void {
    frame = requestAnimationFrame(draw);
    if (now - last < interval || !width || !height) return;
    last = now - (now - last) % interval;
    if (activeSteps > 0) {
      pond.step();
      activeSteps--;
      gl.activeTexture(gl.TEXTURE1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, pond.columns, pond.rows, gl.RED, gl.FLOAT, pond.height);
    }
    gl.uniform1f(timeUniform, now / 1000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function visibilityChanged(): void {
    cancelAnimationFrame(frame);
    endStroke();
    if (ready && !document.hidden) frame = requestAnimationFrame(draw);
  }

  const image = new Image();
  image.onload = () => {
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    ready = true;
    visibilityChanged();
  };
  image.src = source;
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  window.addEventListener('pointermove', move, { capture: true, passive: true });
  document.documentElement.addEventListener('pointerleave', endStroke);
  window.addEventListener('blur', endStroke);
  document.addEventListener('visibilitychange', visibilityChanged);
  return () => {
    image.onload = null;
    cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener('pointermove', move, true);
    document.documentElement.removeEventListener('pointerleave', endStroke);
    window.removeEventListener('blur', endStroke);
    document.removeEventListener('visibilitychange', visibilityChanged);
    for (const texture of textures) gl.deleteTexture(texture);
    gl.deleteProgram(program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
}
