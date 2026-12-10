#version 300 es
precision highp float;

uniform sampler2D wallpaper;
uniform sampler2D waterHeight;
uniform vec2 surfaceSize;
uniform float time;
in vec2 uv;
out vec4 color;

const vec3 up = vec3(0, 0, 1);
const float airToWater = 1.0 / 1.333;

vec3 surfaceNormal(vec2 pixel) {
  vec2 cell = 1.0 / vec2(textureSize(waterHeight, 0));
  vec2 at = pixel / surfaceSize;
  vec2 wake = vec2(
    texture(waterHeight, at + vec2(cell.x, 0)).r - texture(waterHeight, at - vec2(cell.x, 0)).r,
    texture(waterHeight, at + vec2(0, cell.y)).r - texture(waterHeight, at - vec2(0, cell.y)).r
  );
  float swell = sin(dot(pixel, vec2(0.009, 0.014)) - time * 0.48);
  float crossWave = sin(dot(pixel, vec2(-0.022, 0.012)) + time * 0.62 + 0.7 * swell);
  float drift = cos(dot(pixel, vec2(0.013, 0.008)) + time * 0.33);
  float ripple = sin(dot(pixel, vec2(0.11, -0.065)) + 2.4 * crossWave + time * 1.15);
  vec2 slope = vec2(0.042, 0.065) * swell + vec2(-0.060, 0.033) * crossWave
             + vec2(0.034, 0.021) * drift + vec2(0.028, -0.017) * ripple + wake * 0.31;
  return normalize(vec3(-slope, 1.0));
}

vec2 offsetToBed(vec3 ray, float depth) {
  return ray.xy * (depth / -ray.z);
}

vec3 skyRadiance(vec3 ray, vec3 sun) {
  float sky = smoothstep(-0.65, 0.7, ray.y);
  vec3 daylight = mix(vec3(0.46, 0.66, 0.94), vec3(1.18, 1.32, 1.48), sky);
  vec3 separation = ray - sun;
  float angleSquared = dot(separation, separation);
  float halo = 3.0 * exp(-48.0 * angleSquared);
  float sunDisc = 35.0 * exp(-1250.0 * angleSquared);
  return daylight + vec3(1.0, 0.92, 0.78) * (halo + sunDisc);
}

float rayFootprint(vec2 point) {
  return abs(determinant(mat2(dFdx(point), dFdy(point))));
}

void main() {
  vec2 pixel = uv * surfaceSize;
  vec3 normal = surfaceNormal(pixel);
  vec3 incident = normalize(vec3((uv - 0.5) * surfaceSize, -1.6 * max(surfaceSize.x, surfaceSize.y)));
  vec3 sun = normalize(vec3(-0.19, -0.13, 1.0));
  float depth = clamp(min(surfaceSize.x, surfaceSize.y) * 0.14, 48.0, 96.0);
  vec3 transmitted = refract(incident, normal, airToWater);
  vec2 bedHit = pixel + offsetToBed(transmitted, depth);
  vec2 distortion = bedHit - pixel - offsetToBed(refract(incident, up, airToWater), depth);
  vec2 imageSize = vec2(textureSize(wallpaper, 0));
  vec2 cover = surfaceSize / (imageSize * max(surfaceSize.x / imageSize.x, surfaceSize.y / imageSize.y));
  vec2 sampleAt = (uv - 0.5 + distortion / surfaceSize) * cover + 0.5;
  vec3 bed = texture(wallpaper, sampleAt).rgb;

  vec2 sunEntry = bedHit - offsetToBed(refract(-sun, up, airToWater), depth);
  vec3 sunlight = refract(-sun, surfaceNormal(sunEntry), airToWater);
  vec2 sunHit = sunEntry + offsetToBed(sunlight, depth);
  float concentration = clamp(rayFootprint(sunEntry) / max(rayFootprint(sunHit), 0.001), 0.45, 2.2);
  float waterPath = depth / -transmitted.z + depth / -sunlight.z;
  vec3 transmission = exp(-vec3(0.0019, 0.00085, 0.0006) * waterPath);
  vec3 submerged = bed * bed * transmission * mix(1.0, concentration, 0.72)
                 + (1.0 - transmission) * vec3(0.035, 0.12, 0.14);

  float facing = clamp(dot(-incident, normal), 0.0, 1.0);
  float fresnel = 0.0204 + 0.9796 * pow(1.0 - facing, 5.0);
  vec3 reflected = skyRadiance(reflect(incident, normal), sun);
  color = vec4(sqrt(mix(submerged, reflected, fresnel)), 1.0);
}
