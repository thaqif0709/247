// Pixel-art look: render the scene small, then dither it onto a limited palette.
// Strongly coloured things (June's yellow jacket, tail lights) keep their colour as accents.
// The same pass draws the eyelids (blinking), fades to black and headlight glare, so they are dithered too.
import * as THREE from 'three';

export const PALETTES = {
  teal: { name: 'Teal night', colors: ['#03080a', '#0a1a1d', '#113134', '#1b5550', '#36857b', '#7cc4b0', '#d4f0dc'], accent: 1 },
  sepia: { name: 'Sepia', colors: ['#0e0a06', '#241b11', '#3f3020', '#66523a', '#94805c', '#c9b68a', '#ece0bf'], accent: 0.8 },
  cream: { name: 'Ink & cream', colors: ['#1d1829', '#2f2842', '#4b4563', '#8f8f7c', '#e6ebcb'], accent: 1 },
};

const vert = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const frag = /* glsl */`
uniform sampler2D tScene;
uniform vec2 uRes;
uniform vec3 uPal[8];
uniform int uCount;
uniform float uExposure;
uniform float uAccent;
uniform float uTime;
uniform float uBlink;   // 0 open .. 1 closed
uniform float uBlack;   // 0 visible .. 1 black
uniform vec3 uGlare;    // x, y (0..1 screen), strength
varying vec2 vUv;

float bayer(vec2 p) {
  int x = int(mod(p.x, 4.0)), y = int(mod(p.y, 4.0));
  int i = x + y * 4;
  float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
  return (m[i] + 0.5) / 16.0;
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec2 px = floor(vUv * uRes);
  vec3 c = texture2D(tScene, (px + 0.5) / uRes).rgb * uExposure;
  c = c / (1.0 + c);                 // tone map
  c = pow(c, vec3(1.0 / 2.2));       // to display gamma
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  l = pow(l, 0.85);
  float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));

  vec2 q = vUv - 0.5;
  l *= 1.0 - 0.9 * dot(q, q);                                   // vignette
  l += (hash(px + floor(uTime * 12.0)) - 0.5) * 0.035;          // grain
  float g = uGlare.z * exp(-dot((vUv - uGlare.xy) * vec2(uRes.x / uRes.y, 1.0), (vUv - uGlare.xy) * vec2(uRes.x / uRes.y, 1.0)) * 18.0);
  l += g;
  l *= 1.0 - uBlack;

  float b = bayer(px);
  float n = float(uCount - 1);
  int idx = int(clamp(floor(l * n + b), 0.0, n));
  vec3 col = uPal[idx];

  // Accent colours: posterise the original colour where it is strongly saturated.
  vec3 acc = floor(c * 3.0 * (1.0 - uBlack) + b) / 3.0;
  float a = smoothstep(0.22, 0.4, sat) * uAccent * step(0.12, l);
  col = mix(col, acc, a);

  // Eyelids: curved, closing from top and bottom.
  float lid = (1.0 - uBlink) * 0.5 * (1.0 - 0.35 * q.x * q.x * 4.0);
  if (abs(q.y) > lid + (b - 0.5) * 0.02) col = uPal[0];

  gl_FragColor = vec4(col, 1.0);
}`;

export class PixelPass {
  constructor(renderer, height = 240) {
    this.renderer = renderer;
    this.height = height;
    this.rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
    this.rt.texture.minFilter = this.rt.texture.magFilter = THREE.NearestFilter;
    this.uniforms = {
      tScene: { value: this.rt.texture },
      uRes: { value: new THREE.Vector2(16, 16) },
      uPal: { value: Array.from({ length: 8 }, () => new THREE.Color()) },
      uCount: { value: 2 },
      uExposure: { value: 1.6 },
      uAccent: { value: 1 },
      uTime: { value: 0 },
      uBlink: { value: 0 },
      uBlack: { value: 0 },
      uGlare: { value: new THREE.Vector3(0.5, 0.5, 0) },
    };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: vert, fragmentShader: frag, depthTest: false, depthWrite: false,
    }));
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene();
    this.quadScene.add(this.quad);
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.setPalette('teal');
  }

  setPalette(key) {
    const p = PALETTES[key];
    this.paletteKey = key;
    // The shader writes straight to the screen, so the palette stays in sRGB.
    p.colors.forEach((hex, i) => this.uniforms.uPal.value[i].set(hex).convertLinearToSRGB());
    this.uniforms.uCount.value = p.colors.length;
    this.uniforms.uAccent.value = p.accent;
  }

  setSize(w, h) {
    const rh = this.height, rw = Math.round((rh * w) / h);
    this.rt.setSize(rw, rh);
    this.uniforms.uRes.value.set(rw, rh);
  }

  render(scene, camera) {
    const r = this.renderer;
    r.setRenderTarget(this.rt);
    r.render(scene, camera);
    r.setRenderTarget(null);
    r.render(this.quadScene, this.quadCam);
  }
}
