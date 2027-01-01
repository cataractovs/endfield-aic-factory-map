import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
if (params.get('hud') === '0' || shotName) document.body.classList.add('hide-hud');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x10243a, 190, 560);

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.5, 1200);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.48;
controls.minDistance = 20;
controls.maxDistance = 380;

const CAMS = {
  overview: { pos: [-118, 96, 138], target: [8, 4, -2] },
  core:     { pos: [-42, 34, 62],   target: [0, 12, 0] },
  stream:   { pos: [124, 46, 86],   target: [86, -1, 0] },
  pipes:    { pos: [58, 28, 78],    target: [18, 6, 30] }
};
function applyCam(name) {
  const c = CAMS[name] || CAMS.overview;
  camera.position.set(...c.pos);
  controls.target.set(...c.target);
  camera.lookAt(...c.target);
  controls.update();
}
applyCam(shotName && CAMS[shotName] ? shotName : 'overview');
document.querySelectorAll('#cams button').forEach(b => b.onclick = () => applyCam(b.dataset.cam));

// ---------- procedural textures ----------
function canvasTex(w, h, draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeatX, repeatY);
  t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const floorTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#283341'; g.fillRect(0, 0, w, h);
  const cell = 128;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const v = 38 + ((x * 7 + y * 13) % 9);
    g.fillStyle = `rgb(${v},${v + 9},${v + 20})`;
    g.fillRect(x * cell + 3, y * cell + 3, cell - 6, cell - 6);
    g.fillStyle = 'rgba(0,229,255,0.16)';
    g.fillRect(x * cell + 6, y * cell + 6, 3, 3); g.fillRect(x * cell + cell - 9, y * cell + cell - 9, 3, 3);
    if ((x + y) % 3 === 0) {
      g.fillStyle = 'rgba(10,16,24,0.35)';
      g.fillRect(x * cell + 24, y * cell + 24, cell - 48, 8);
      g.fillRect(x * cell + 24, y * cell + 36, cell - 48, 4);
    }
  }
  g.strokeStyle = 'rgba(0,229,255,0.35)'; g.lineWidth = 2;
  g.strokeRect(1, 1, w - 2, h - 2);
  g.strokeStyle = 'rgba(8,12,20,0.85)'; g.lineWidth = 4;
  for (let i = 0; i <= 4; i++) {
    g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, h); g.stroke();
    g.beginPath(); g.moveTo(0, i * cell); g.lineTo(w, i * cell); g.stroke();
  }
}, 14, 14);

const hazardTex = canvasTex(128, 32, (g) => {
  g.fillStyle = '#f5b921'; g.fillRect(0, 0, 128, 32);
  g.fillStyle = '#141a22';
  for (let x = -32; x < 160; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 16, 0); g.lineTo(x, 32); g.lineTo(x - 16, 32); g.fill(); }
}, 12, 1);

const beltTex = canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#151b24'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) { g.fillStyle = '#232c3a'; g.fillRect(0, y, w, 4); }
  g.fillStyle = '#f5b921'; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h);
}, 1, 6);

const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,0.45)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();

const padTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#1c2533'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#f5b921'; g.lineWidth = 16; g.beginPath(); g.arc(256, 256, 210, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#00e5ff'; g.lineWidth = 4; g.beginPath(); g.arc(256, 256, 232, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#f5b921'; g.fillRect(190, 165, 30, 182); g.fillRect(292, 165, 30, 182); g.fillRect(210, 238, 92, 30);
});

// ---------- sky ----------
{
  const skyGeo = new THREE.SphereGeometry(800, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color(0x040b18) }, mid: { value: new THREE.Color(0x12314d) }, bot: { value: new THREE.Color(0x2c4b63) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 bot; void main(){ float h = normalize(vP).y; vec3 c = mix(bot, mid, smoothstep(0.0,0.22,h)); c = mix(c, top, smoothstep(0.2,0.75,h)); gl_FragColor = vec4(c,1.0); }'
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));
}

// ---------- materials ----------
const M = {
  white: new THREE.MeshStandardMaterial({ color: 0xd8e2ee, metalness: 0.35, roughness: 0.38 }),
  white2: new THREE.MeshStandardMaterial({ color: 0xaebccd, metalness: 0.45, roughness: 0.4 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x1b2431, metalness: 0.72, roughness: 0.42 }),
  mid: new THREE.MeshStandardMaterial({ color: 0x46566b, metalness: 0.65, roughness: 0.38 }),
  yellow: new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.25, roughness: 0.5 }),
  cyan: new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 1.25, roughness: 0.2 }),
  cyanSoft: new THREE.MeshStandardMaterial({ color: 0x38f2d2, emissive: 0x14d8c8, emissiveIntensity: 0.95, roughness: 0.25 }),
  orange: new THREE.MeshStandardMaterial({ color: 0xff7b29, emissive: 0xff5e14, emissiveIntensity: 1.05, roughness: 0.25 }),
  lamp: new THREE.MeshStandardMaterial({ color: 0xbffaff, emissive: 0x66eeff, emissiveIntensity: 1.6 }),
  redLamp: new THREE.MeshStandardMaterial({ color: 0xff3344, emissive: 0xff2233, emissiveIntensity: 3 }),
  hazard: new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.55, metalness: 0.3 }),
  belt: new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.8, metalness: 0.2 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x7ae8ff, transparent: true, opacity: 0.2, roughness: 0.08, metalness: 0.1, depthWrite: false }),
  rock: new THREE.MeshStandardMaterial({ color: 0x5a5248, roughness: 0.92, flatShading: true }),
  grass: new THREE.MeshStandardMaterial({ color: 0x4a6b3c, roughness: 1.0 }),
  silver: new THREE.MeshStandardMaterial({ color: 0x9fb0c4, metalness: 0.85, roughness: 0.26 })
};

const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 20),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
  sph: new THREE.SphereGeometry(1, 24, 16),
  cone: new THREE.ConeGeometry(1, 1, 20),
  torus: new THREE.TorusGeometry(1, 0.06, 8, 40),
  dode: new THREE.DodecahedronGeometry(1, 0)
};

function box(parent, mat, w, h, d, x, y, z, ry = 0) {
  const m = new THREE.Mesh(GEO.box, mat);
  m.scale.set(w, h, d); m.position.set(x, y, z); m.rotation.y = ry;
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function cyl(parent, mat, r, h, x, y, z, rTop = r, seg = 20) {
  const g = rTop === r ? (seg === 8 ? GEO.cyl8 : GEO.cyl) : new THREE.CylinderGeometry(rTop, r, 1, seg);
  const m = new THREE.Mesh(g, mat);
  m.scale.set(r, h, r);
  if (rTop !== r) m.scale.set(1, h, 1);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function ring(parent, mat, R, tube, x, y, z, horizontal = true) {
  const g = new THREE.TorusGeometry(R, tube, 10, 48);
  const m = new THREE.Mesh(g, mat); m.position.set(x, y, z);
  if (horizontal) m.rotation.x = Math.PI / 2;
  m.castShadow = true; parent.add(m); return m;
}
function glowSprite(parent, color, size, x, y, z, opacity = 0.55) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.set(size, size, 1); s.position.set(x, y, z); parent.add(s); return s;
}

// ---------- lighting ----------
scene.add(new THREE.HemisphereLight(0x8cc4ff, 0x1c2633, 0.72));
const sun = new THREE.DirectionalLight(0xffd3a6, 1.85);
sun.position.set(-95, 115, 70); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -135, right: 135, top: 135, bottom: -135, near: 10, far: 380 });
sun.shadow.bias = -0.0006;
scene.add(sun);
const rim = new THREE.DirectionalLight(0x38b6ff, 1.1); rim.position.set(120, 60, -110); scene.add(rim);
const coreLight = new THREE.PointLight(0x00e5ff, 900, 90, 1.8); coreLight.position.set(0, 18, 0); scene.add(coreLight);

// ---------- flat sci-fi plain (AIC raised deck) + river channel ----------
box(scene, M.dark, 162, 3, 164, -5, -1.5, 0);
const deckTop = new THREE.Mesh(new THREE.PlaneGeometry(158, 160), new THREE.MeshStandardMaterial({ map: floorTex, metalness: 0.55, roughness: 0.42 }));
deckTop.rotation.x = -Math.PI / 2; deckTop.position.set(-5, 0.02, 0); deckTop.receiveShadow = true; scene.add(deckTop);
box(scene, M.hazard, 1.6, 0.5, 160, 73.6, 0.25, 0);
box(scene, M.white2, 1.2, 2.6, 160, 74.4, -1.3, 0);
box(scene, M.hazard, 160, 0.5, 1.4, -5, 0.25, -79.5);
box(scene, M.hazard, 160, 0.5, 1.4, -5, 0.25, 79.5);

const riverX = z => 89 + Math.sin(z * 0.028) * 3.5;
function ribbon(xOffInner, xOffOuter, yInner, yOuter, mat) {
  const seg = 120, pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const z = -130 + (260 * i) / seg, cx = riverX(z);
    pos.push(cx + xOffInner, yInner, z, cx + xOffOuter, yOuter, z);
    if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; scene.add(m); return m;
}
ribbon(-15, -6.2, 0.2, -3.8, M.rock);
ribbon(6.2, 15, -3.8, 0.6, M.rock);
ribbon(15, 130, 0.6, 1.2, M.grass);
box(scene, M.grass, 300, 2, 520, -238, -4.5, 0);
box(scene, M.grass, 300, 2, 120, -5, -4.5, -144);
box(scene, M.grass, 300, 2, 120, -5, -4.5, 144);
for (let i = 0; i < 46; i++) {
  const a = (i / 46) * Math.PI * 2, R = 390 + (i % 5) * 22;
  const x = Math.cos(a) * R, z = Math.sin(a) * R;
  const h = 14 + (i * 37 % 22);
  cyl(scene, M.grass, 58 + (i % 4) * 14, h, x, h / 2 - 4, z, 22, 12);
}

const waterUniforms = { t: { value: 0 } };
{
  const seg = 140, pos = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const z = -150 + (300 * i) / seg, cx = riverX(z);
    pos.push(cx - 6.6, -1.75, z, cx + 6.6, -1.75, z);
    uv.push(0, i / seg * 20, 1, i / seg * 20);
    if (i < seg) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide,
    uniforms: waterUniforms,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec2 vUv; varying vec3 vW; uniform float t;
      void main(){
        float f1 = sin(vW.z*0.45 - t*2.2 + sin(vW.x*1.1)*2.2)*0.5+0.5;
        float f2 = sin(vW.z*1.1 - t*3.5 + vW.x*0.7)*0.5+0.5;
        float foam = smoothstep(0.78, 0.97, f1*0.6 + f2*0.4);
        float edge = smoothstep(0.38, 0.5, abs(vUv.x - 0.5));
        vec3 col = mix(vec3(0.02,0.28,0.40), vec3(0.04,0.62,0.72), f2*0.5);
        col = mix(col, vec3(0.62,0.98,1.0), max(foam*0.55, edge*0.35));
        gl_FragColor = vec4(col * 1.35, 0.96);
      }`
  });
  const w = new THREE.Mesh(g, mat); scene.add(w);
}
for (let i = 0; i < 70; i++) {
  const z = -115 + i * 3.3 + (i % 3) * 0.6;
  if (Math.abs(z - (-34)) < 8 || Math.abs(z - 30) < 8) continue;
  const side = i % 2 ? 1 : -1;
  const r = 1.1 + (i % 4) * 0.45;
  const rock = new THREE.Mesh(GEO.dode, M.rock);
  rock.scale.set(r * 1.3, r, r * 1.1); rock.position.set(riverX(z) + side * (7.8 + (i % 3)), -0.3, z);
  rock.rotation.set(i, i * 2, 0); rock.castShadow = true; scene.add(rock);
  if (i % 4 === 0 && side < 0) {
    box(scene, M.dark, 0.25, 2.4, 0.25, riverX(z) - 7.2, 1.0, z);
    box(scene, M.cyan, 0.4, 0.22, 0.4, riverX(z) - 7.2, 2.25, z);
  }
}

// =====================================================================
// MACHINERY BUILDERS — Endfield AIC style
// =====================================================================
const animators = [];

function conveyor(x1, z1, x2, z2, y = 1.4, width = 2.4, itemKind = 'ore') {
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz), ang = Math.atan2(dx, dz);
  const g = new THREE.Group(); g.position.set(x1, 0, z1); g.rotation.y = ang; scene.add(g);
  box(g, M.dark, width + 0.5, 0.5, len, 0, y - 0.25, len / 2);
  box(g, M.belt, width, 0.12, len, 0, y + 0.04, len / 2);
  box(g, M.yellow, 0.18, 0.45, len, -width / 2 - 0.2, y + 0.18, len / 2);
  box(g, M.yellow, 0.18, 0.45, len, width / 2 + 0.2, y + 0.18, len / 2);
  box(g, M.cyan, 0.08, 0.08, len, -width / 2 - 0.3, y + 0.42, len / 2);
  box(g, M.cyan, 0.08, 0.08, len, width / 2 + 0.3, y + 0.42, len / 2);
  for (let s = 1; s < len; s += 6) {
    box(g, M.mid, 0.3, y - 0.3, 0.3, -width / 2, (y - 0.3) / 2, s);
    box(g, M.mid, 0.3, y - 0.3, 0.3, width / 2, (y - 0.3) / 2, s);
  }
  cyl(g, M.mid, width * 0.38, width + 0.2, 0, y, 0).rotation.z = Math.PI / 2;
  cyl(g, M.mid, width * 0.38, width + 0.2, 0, y, len).rotation.z = Math.PI / 2;
  const items = [];
  const n = Math.max(3, Math.floor(len / 4.5));
  for (let i = 0; i < n; i++) {
    const it = new THREE.Group();
    if (itemKind === 'ingot') {
      box(it, M.yellow, 1.2, 0.55, 1.8, 0, 0.3, 0);
      box(it, M.white, 0.9, 0.2, 1.4, 0, 0.68, 0);
    } else if (itemKind === 'crate') {
      box(it, M.white2, 1.6, 1.3, 1.8, 0, 0.68, 0);
      box(it, M.cyan, 1.64, 0.16, 0.3, 0, 0.8, 0);
    } else {
      const m = new THREE.Mesh(GEO.dode, M.rock); m.scale.set(1.0, 0.85, 1.1); m.position.y = 0.75; m.castShadow = true; it.add(m);
      const m2 = new THREE.Mesh(GEO.dode, M.orange); m2.scale.set(0.42, 0.4, 0.45); m2.position.set(0.25, 1.1, 0.2); it.add(m2);
    }
    g.add(it); items.push(it);
  }
  animators.push(t => {
    items.forEach((it, i) => {
      it.position.z = ((t * 3.2 + (i + 0.5) * (len / n)) % len);
      it.position.y = y + 0.1;
    });
  });
  return g;
}

function gantry(x, z, span = 14, h = 13, rotY = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g);
  [-1, 1].forEach(s => {
    box(g, M.yellow, 0.9, h, 0.9, s * span / 2, h / 2, -1.6);
    box(g, M.yellow, 0.9, h, 0.9, s * span / 2, h / 2, 1.6);
    box(g, M.dark, 2.2, 0.6, 4.4, s * span / 2, 0.3, 0);
    box(g, M.white, 0.5, h * 0.8, 0.5, s * span / 2, h / 2, 0).rotation.x = 0.12;
  });
  box(g, M.yellow, span + 3, 1.4, 3.2, 0, h, 0);
  box(g, M.hazard, span + 3.2, 0.45, 3.25, 0, h - 0.85, 0);
  box(g, M.cyan, span + 2, 0.15, 0.2, 0, h + 0.75, 1.4);
  const trolley = new THREE.Group(); trolley.position.set(0, h - 1.2, 0); g.add(trolley);
  box(trolley, M.dark, 2.6, 1.4, 2.8, 0, 0, 0);
  box(trolley, M.cyan, 2.7, 0.2, 0.4, 0, -0.5, 1.42);
  box(trolley, M.mid, 0.14, 5.5, 0.14, -0.5, -3.2, 0);
  box(trolley, M.mid, 0.14, 5.5, 0.14, 0.5, -3.2, 0);
  box(trolley, M.yellow, 3.4, 1.6, 2.6, 0, -6.4, 0);
  animators.push(t => { trolley.position.x = Math.sin(t * 0.55 + x) * (span * 0.32); });
}

function robotArm(x, z, rotY = 0) {
  const base = new THREE.Group(); base.position.set(x, 0, z); base.rotation.y = rotY; scene.add(base);
  cyl(base, M.dark, 2.0, 0.8, 0, 0.4, 0);
  cyl(base, M.yellow, 1.4, 1.4, 0, 1.4, 0);
  const turret = new THREE.Group(); turret.position.set(0, 2.0, 0); base.add(turret);
  box(turret, M.white, 2.6, 2.2, 2.6, 0, 1.0, 0);
  box(turret, M.cyan, 2.7, 0.25, 0.4, 0, 1.3, 1.31);
  const shoulder = new THREE.Group(); shoulder.position.set(0, 2.0, 0); turret.add(shoulder);
  cyl(shoulder, M.dark, 1.0, 2.8, 0, 0, 0).rotation.z = Math.PI / 2;
  box(shoulder, M.white, 1.5, 7.5, 1.8, 0, 3.6, 0);
  box(shoulder, M.yellow, 1.6, 2.2, 1.9, 0, 3.6, 0);
  const elbow = new THREE.Group(); elbow.position.set(0, 7.2, 0); shoulder.add(elbow);
  cyl(elbow, M.dark, 0.85, 2.2, 0, 0, 0).rotation.z = Math.PI / 2;
  box(elbow, M.white, 1.2, 6.2, 1.4, 0, 2.9, 0);
  box(elbow, M.cyan, 1.26, 2.5, 0.3, 0, 2.9, 0.6);
  const wrist = new THREE.Group(); wrist.position.set(0, 6.0, 0); elbow.add(wrist);
  box(wrist, M.yellow, 2.6, 0.6, 1.8, 0, 0.2, 0);
  box(wrist, M.dark, 0.4, 1.8, 0.5, -1.0, -0.8, 0);
  box(wrist, M.dark, 0.4, 1.8, 0.5, 1.0, -0.8, 0);
  animators.push(t => {
    turret.rotation.y = Math.sin(t * 0.7 + x * 0.3) * 0.9;
    shoulder.rotation.x = -0.55 + Math.sin(t * 1.1 + z) * 0.28;
    elbow.rotation.x = 1.1 + Math.cos(t * 1.1 + z) * 0.45;
    wrist.rotation.y = t * 1.4;
  });
}

function silo(x, z, r = 3.2, h = 13) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  for (let a = 0; a < 4; a++) {
    const ang = a * Math.PI / 2 + Math.PI / 4;
    box(g, M.dark, 0.5, 4.5, 0.5, Math.cos(ang) * (r * 0.75), 2.25, Math.sin(ang) * (r * 0.75));
  }
  cyl(g, M.white, r, h, 0, 4.5 + h / 2, 0);
  cyl(g, M.yellow, r, h * 0.16, 0, 4.5 + h * 0.4, 0, r * 0.25);
  const cone = new THREE.Mesh(GEO.cyl, M.white2); cone.scale.set(r, 3.2, r); cone.position.set(0, 3.0, 0); cone.rotation.x = Math.PI; g.add(cone);
  ring(g, M.cyan, r + 0.06, 0.12, 0, 4.5 + h - 0.8, 0);
  ring(g, M.dark, r + 0.1, 0.22, 0, 4.5 + h * 0.65, 0);
  box(g, M.dark, 0.35, h + 2, 0.5, r + 0.25, 4.5 + h / 2, 0);
  const cap = new THREE.Mesh(GEO.sph, M.white); cap.scale.set(r, 1.1, r); cap.position.set(0, 4.5 + h, 0); g.add(cap);
}

function pipeRoute(pts, radius = 0.65, kind = 'liquid') {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.08);
  const len = curve.getLength();
  const bodyMat = kind === 'liquid' ? M.white2 : M.silver;
  const glowMat = kind === 'liquid' ? M.cyan : M.orange;
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(24, Math.floor(len * 1.4)), radius, 12, false), bodyMat);
  tube.castShadow = true; tube.receiveShadow = true; scene.add(tube);
  const offPts = curve.getPoints(Math.floor(len / 3)).map(p => p.clone().add(new THREE.Vector3(radius * 0.85, radius * 0.75, 0)));
  const tracer = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(offPts), Math.floor(len), radius * 0.2, 6, false), glowMat);
  scene.add(tracer);
  const nFl = Math.floor(len / 5);
  for (let i = 1; i < nFl; i++) {
    const u = i / nFl, p = curve.getPointAt(u), tan = curve.getTangentAt(u);
    const fl = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.18, radius * 0.22, 8, 20), i % 3 === 0 ? glowMat : M.dark);
    fl.position.copy(p); fl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan); scene.add(fl);
    if (p.y > 1.2) {
      box(scene, M.dark, 0.35, p.y - radius, 0.35, p.x, (p.y - radius) / 2, p.z);
      box(scene, M.yellow, radius * 3.2, 0.25, 0.5, p.x, p.y - radius - 0.15, p.z);
    }
  }
  const slugs = [];
  const nS = Math.max(3, Math.floor(len / 18));
  for (let i = 0; i < nS; i++) {
    const s = new THREE.Mesh(GEO.sph, glowMat); s.scale.setScalar(radius * 0.92); scene.add(s); slugs.push(s);
  }
  animators.push(t => {
    slugs.forEach((s, i) => {
      const u = ((t * (kind === 'liquid' ? 0.07 : 0.11) + i / nS) % 1);
      s.position.copy(curve.getPointAt(u));
    });
  });
}

function sphereTank(x, z, r = 4.2) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const y0 = r + 2.2;
  const s = new THREE.Mesh(GEO.sph, M.white); s.scale.setScalar(r); s.position.y = y0; s.castShadow = true; s.receiveShadow = true; g.add(s);
  ring(g, M.cyan, r + 0.05, 0.16, 0, y0, 0);
  ring(g, M.dark, r + 0.08, 0.25, 0, y0, 0);
  for (let a = 0; a < 6; a++) {
    const ang = a * Math.PI / 3;
    box(g, M.dark, 0.55, y0, 0.55, Math.cos(ang) * r * 0.78, y0 / 2, Math.sin(ang) * r * 0.78);
  }
  cyl(g, M.mid, 0.5, 3.5, 0, y0 + r + 1, 0);
  ring(g, M.yellow, r * 0.85, 0.12, 0, y0 + r * 0.55, 0);
  box(g, M.hazard, r * 1.4, 0.7, 0.2, 0, y0 - 0.5, r + 0.05);
}

function pumpStation(x, z, rotY = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g);
  box(g, M.dark, 6, 0.8, 5, 0, 0.4, 0);
  box(g, M.white, 4.4, 3.2, 3.6, 0, 2.4, 0);
  box(g, M.cyan, 4.5, 0.22, 0.4, 0, 3.4, 1.82);
  const wheel = new THREE.Group(); wheel.position.set(0, 2.3, 2.05); g.add(wheel);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.22, 10, 24), M.yellow));
  for (let i = 0; i < 4; i++) { const sp = box(wheel, M.mid, 0.2, 2.4, 0.2, 0, 0, 0); sp.rotation.z = i * Math.PI / 4; }
  animators.push(t => { wheel.rotation.z = t * 4.2; });
  cyl(g, M.silver, 0.7, 4, -3.2, 1.4, 0).rotation.z = Math.PI / 2;
}

function smokestack(x, z, h = 30, r = 2.2, color = 0xffa66b) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  box(g, M.dark, r * 3, 3.5, r * 3, 0, 1.75, 0);
  cyl(g, M.white, r * 1.35, 5, 0, 4, 0, r);
  cyl(g, M.white, r, h - 8, 0, 6.5 + (h - 8) / 2, 0, r * 0.78);
  for (let y = 10; y < h - 2; y += 6) ring(g, M.yellow, r * (1 - (y / h) * 0.2) + 0.05, 0.14, 0, y, 0);
  ring(g, M.orange, r * 0.78 + 0.08, 0.22, 0, h - 1.4, 0);
  box(g, M.redLamp, 0.5, 0.5, 0.5, r * 0.6, h - 0.8, 0);
  const sprites = [];
  for (let i = 0; i < 12; i++) {
    const sm = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xd8e4ee, transparent: true, opacity: 0.16, depthWrite: false }));
    scene.add(sm); sprites.push(sm);
  }
  animators.push(t => {
    sprites.forEach((s, i) => {
      const life = ((t * 0.22 + i / sprites.length) % 1);
      s.position.set(x + Math.sin(life * 5 + i) * (0.8 + life * 2.5) + life * 3.5, h + life * 22, z + Math.cos(life * 4 + i) * (0.8 + life * 2.2));
      const sc = 4 + life * 13; s.scale.set(sc, sc, 1);
      s.material.opacity = Math.sin(life * Math.PI) * 0.15;
    });
  });
}

function coolingTower(x, z, r = 6.5, h = 20) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const u = i / 10;
    pts.push(new THREE.Vector2(r * (1 - 0.26 * Math.sin(u * Math.PI * 0.85)), u * h));
  }
  const shell = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), M.white);
  shell.material.side = THREE.DoubleSide; shell.position.y = 1.5; shell.castShadow = true; shell.receiveShadow = true; g.add(shell);
  box(g, M.dark, r * 2.5, 1.5, r * 2.5, 0, 0.75, 0);
  ring(g, M.cyan, r * 0.74, 0.18, 0, h + 1.6, 0);
  const fan = new THREE.Group(); fan.position.y = h * 0.62; g.add(fan);
  for (let i = 0; i < 6; i++) {
    const b = box(fan, M.dark, r * 1.3, 0.3, 1.8, 0, 0, 0); b.rotation.y = i * Math.PI / 3; b.position.set(Math.cos(i * Math.PI / 3) * r * 0.32, 0, Math.sin(i * Math.PI / 3) * r * 0.32);
  }
  animators.push(t => { fan.rotation.y = t * 3.5; });
  glowSprite(scene, 0x88eeff, r * 4, x, h + 6, z, 0.22);
}

function gasHolder(x, z, r = 5) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const s = new THREE.Mesh(GEO.sph, M.silver); s.scale.setScalar(r); s.position.y = r + 2.5; s.castShadow = true; g.add(s);
  ring(g, M.orange, r + 0.06, 0.14, 0, r + 2.5, 0);
  for (let a = 0; a < 4; a++) {
    const ang = a * Math.PI / 2;
    box(g, M.yellow, 0.7, r + 2.5, 0.7, Math.cos(ang) * r * 0.85, (r + 2.5) / 2, Math.sin(ang) * r * 0.85);
  }
  cyl(g, M.dark, 0.6, 4, 0, 0, r + 1).rotation.x = Math.PI / 2;
}

// CENTRAL AIC CORE
{
  const g = new THREE.Group(); scene.add(g);
  cyl(g, M.dark, 15, 1.6, 0, 0.8, 0, 15, 8);
  cyl(g, M.white2, 13.5, 1.4, 0, 2.3, 0, 13.5, 8);
  cyl(g, M.yellow, 12.5, 0.5, 0, 3.2, 0, 12.5, 8);
  ring(g, M.cyan, 13.8, 0.2, 0, 3.0, 0);
  ring(g, M.cyan, 18, 0.12, 0, 0.12, 0);
  cyl(g, M.glass, 5.2, 22, 0, 14, 0);
  cyl(g, new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.1 }), 1.6, 20, 0, 13.5, 0);
  glowSprite(g, 0x00e5ff, 26, 0, 15, 0, 0.25);
  cyl(g, M.dark, 6.5, 2.2, 0, 25.8, 0);
  cyl(g, M.white, 5.0, 2.5, 0, 28.0, 0, 3.2);
  cyl(g, M.mid, 0.6, 14, 0, 35.5, 0, 0.2);
  const beacon = new THREE.Mesh(GEO.sph, M.redLamp); beacon.scale.setScalar(0.7); beacon.position.set(0, 42.6, 0); g.add(beacon);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * 11.2, z = Math.sin(a) * 11.2;
    box(g, M.white, 2.0, 15, 2.6, x, 10.5, z, -a).lookAt(0, 10.5, 0);
    box(g, M.cyan, 0.35, 11, 0.35, Math.cos(a) * 12.3, 10, Math.sin(a) * 12.3);
    const kx = Math.cos(a) * 19.5, kz = Math.sin(a) * 19.5;
    box(g, M.dark, 3.2, 1.6, 2.2, kx, 0.8, kz, -a);
    const scr = box(g, M.cyanSoft, 2.6, 1.4, 0.2, kx, 2.1, kz, -a); scr.rotation.x = -0.4;
  }
  for (let i = 0; i < 3; i++) {
    const rg = new THREE.Group(); rg.position.set(0, 10 + i * 5.2, 0); rg.rotation.z = (i - 1) * 0.35; g.add(rg);
    ring(rg, i === 1 ? M.yellow : M.white, 8.5 + i * 1.8, 0.38, 0, 0, 0);
    ring(rg, M.cyan, 8.5 + i * 1.8 + 0.42, 0.09, 0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      box(rg, M.dark, 1.4, 1.4, 1.4, Math.cos(a) * (8.5 + i * 1.8), Math.sin(a) * (8.5 + i * 1.8), 0);
    }
    animators.push(t => { rg.rotation.z = (i - 1) * 0.35 + t * (0.25 + i * 0.12) * (i % 2 ? -1 : 1); });
  }
  animators.push(t => { coreLight.intensity = 480 + Math.sin(t * 3) * 80; });
}

// SOLID ZONE
conveyor(-76, -42, -22, -42, 1.6, 2.6, 'ore');
conveyor(-76, -36, -22, -36, 1.6, 2.6, 'ingot');
conveyor(-76, -30, -22, -30, 1.6, 2.6, 'crate');
conveyor(-76, 6, -22, 6, 1.6, 2.6, 'ore');
conveyor(-76, 12, -22, 12, 1.6, 2.6, 'ingot');
conveyor(-76, 18, -22, 18, 1.6, 2.6, 'crate');
conveyor(-68, -66, -68, -44, 1.6, 2.4, 'ore');
conveyor(-52, -66, -52, -44, 1.6, 2.4, 'ingot');
conveyor(-36, -66, -36, -44, 1.6, 2.4, 'crate');
conveyor(-68, 44, -68, 20, 1.6, 2.4, 'ore');
conveyor(-52, 44, -52, 20, 1.6, 2.4, 'ingot');
conveyor(-36, 44, -36, 20, 1.6, 2.4, 'crate');
gantry(-62, -36, 22, 14, 0);
gantry(-42, -36, 22, 14, 0);
gantry(-62, 12, 22, 14, 0);
gantry(-42, 12, 22, 14, 0);
gantry(-62, -58, 18, 12, Math.PI / 2);
gantry(-52, 32, 18, 12, Math.PI / 2);
for (let i = 0; i < 4; i++) {
  robotArm(-58 + i * 11, -21, 0);
  robotArm(-58 + i * 11, -1, Math.PI);
}
robotArm(-26, -10, -Math.PI / 2);
robotArm(-26, 24, Math.PI / 2);
for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
  const x = -58 + c * 11, z = -13 + r * 11;
  box(scene, M.dark, 6.5, 1.0, 5.5, x, 0.5, z);
  box(scene, M.white, 5.6, 3.8, 4.6, x, 2.8, z);
  box(scene, M.yellow, 5.8, 0.5, 4.8, x, 4.9, z);
  box(scene, M.cyan, 3.2, 1.1, 0.2, x, 3.0, z + 2.35);
  cyl(scene, M.mid, 0.7, 2.5, x - 1.5, 5.8, z);
}
for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) silo(-72 + c * 10, -73, 3.0, 11 + (c % 2) * 3);
for (let c = 0; c < 5; c++) silo(-74 + c * 9.5, -72, 3.1, 12 + (c % 3) * 2);

// LIQUID ZONE
const liquidPipes = [
  [[6, 4.5, 16], [16, 4.5, 26], [30, 4.5, 30], [48, 4.5, 30], [64, 4.5, 30]],
  [[8, 5.8, 12], [20, 5.8, 22], [34, 5.8, 36], [52, 5.8, 36], [66, 5.8, 38]],
  [[-4, 3.5, 18], [-4, 3.5, 34], [8, 3.5, 44], [28, 3.5, 48], [46, 3.5, 54], [62, 3.5, 56]],
  [[22, 7.5, 30], [22, 7.5, 46], [36, 7.5, 62], [58, 7.5, 66]],
  [[42, 4.2, 14], [42, 4.2, 24], [58, 4.2, 24], [70, 4.2, 14], [70, 4.2, -10]],
  [[-10, 6.2, 22], [-14, 6.2, 40], [-6, 6.2, 60], [14, 6.2, 66], [26, 6.2, 62]]
];
liquidPipes.forEach(p => pipeRoute(p, 0.68, 'liquid'));
for (let i = 0; i < 6; i++) {
  const z = 26 + i * 7.5;
  pipeRoute([[4, 2.4, z], [18, 2.4, z + 2], [32, 2.4, z]], 0.38, 'liquid');
}
sphereTank(14, 30, 4.0); sphereTank(28, 20, 4.4); sphereTank(48, 46, 4.5);
sphereTank(14, 52, 3.8); sphereTank(34, 56, 4.0); sphereTank(56, 60, 4.2);
sphereTank(58, 20, 4.0);
for (let i = 0; i < 5; i++) {
  const x = 6 + i * 12, z = 74;
  const cap = new THREE.Mesh(new THREE.CapsuleGeometry(2.1, 7, 6, 16), M.white2);
  cap.rotation.z = Math.PI / 2; cap.position.set(x, 3.4, z); cap.castShadow = true; scene.add(cap);
  box(scene, M.cyan, 6, 0.35, 0.25, x, 3.4, z + 2.1);
  box(scene, M.dark, 1, 1.5, 3.6, x - 2.5, 0.75, z); box(scene, M.dark, 1, 1.5, 3.6, x + 2.5, 0.75, z);
}
pumpStation(20, 38, 0); pumpStation(40, 26, Math.PI / 2); pumpStation(44, 62, 0); pumpStation(8, 62, -Math.PI / 2); pumpStation(62, 44, Math.PI);

// GAS ZONE
const gasDucts = [
  [[-12, 3.2, -20], [-12, 3.2, -34], [-22, 3.2, -44], [-22, 3.2, -62]],
  [[-4, 4.4, -20], [-4, 4.4, -40], [8, 4.4, -52], [8, 4.4, -70]],
  [[6, 5.6, -18], [14, 5.6, -30], [28, 5.6, -30], [42, 5.6, -44], [62, 5.6, -44], [70, 5.6, -30]],
  [[20, 3.2, -66], [36, 3.2, -66], [52, 3.2, -58], [68, 3.2, -58], [70, 3.2, -64]],
  [[30, 7.4, -22], [48, 7.4, -24], [60, 7.4, -14], [70, 7.4, -12]]
];
gasDucts.forEach(p => pipeRoute(p, 1.35, 'gas'));
for (let i = 0; i < 4; i++) {
  const x = 18 + i * 12;
  pipeRoute([[x, 2.2, -74], [x + 2, 2.2, -52], [x + 2, 2.2, -40]], 0.9, 'gas');
}
smokestack(-28, -58, 36, 2.4); smokestack(-6, -62, 42, 2.8); smokestack(14, -58, 34, 2.2);
smokestack(32, -62, 38, 2.5, 0x9ad8ff); smokestack(64, -68, 32, 2.0); smokestack(-28, -34, 28, 2.0);
coolingTower(24, -44, 6.5, 21); coolingTower(48, -56, 7.2, 23); coolingTower(62, -34, 6.0, 19); coolingTower(-18, -74, 6.0, 19);
gasHolder(38, -34, 4.6); gasHolder(54, -22, 4.2); gasHolder(-34, -50, 4.4); gasHolder(66, -52, 4.0);
pumpStation(16, -38, Math.PI); pumpStation(44, -38, -Math.PI / 2);

for (let i = 0; i < 8; i++) {
  const a = i * Math.PI / 4 + 0.2, r = 29;
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  if (z > 18 || x < -20) continue;
  box(scene, M.dark, 7, 1.2, 7, x, 0.6, z, -a);
  box(scene, M.white, 5.6, 5.5, 5.6, x, 3.8, z, -a);
  box(scene, M.cyan, 5.7, 0.35, 5.7, x, 5.6, z, -a);
  cyl(scene, M.yellow, 1.6, 4, x, 8.5, z);
}

// CROSS-RIVER BRIDGES
function riverBridge(z) {
  const x1 = 68, x2 = 122, len = x2 - x1, cx = (x1 + x2) / 2;
  box(scene, M.dark, len, 0.7, 5.2, cx, 4.4, z);
  [-2.4, 2.4].forEach(dz => {
    box(scene, M.yellow, len, 0.45, 0.45, cx, 10.5, z + dz);
    for (let x = x1; x < x2; x += 6.75) {
      box(scene, M.yellow, 0.4, 6, 0.4, x, 7.5, z + dz);
      const d = box(scene, M.mid, 0.3, 7.8, 0.3, x + 3.3, 7.5, z + dz); d.rotation.z = 0.72;
    }
  });
  pipeRoute([[x1 - 8, 5.4, z - 1.4], [x1, 5.4, z - 1.4], [x2, 5.4, z - 1.4], [x2 + 12, 3.0, z - 1.4]], 0.62, 'liquid');
  pipeRoute([[x1 - 8, 5.4, z + 1.4], [x1, 5.4, z + 1.4], [x2, 5.4, z + 1.4], [x2 + 12, 3.0, z + 1.4]], 0.95, 'gas');
  [82, 96, 110].forEach(x => {
    box(scene, M.dark, 1.8, 8, 5.8, x, 0.5, z);
    box(scene, M.cyan, 2.0, 0.25, 6.0, x, 4.85, z);
  });
  box(scene, M.dark, 12, 1.2, 12, 128, 1.0, z);
  box(scene, M.white, 9, 7, 9, 128, 4.8, z);
  box(scene, M.cyan, 9.2, 0.4, 9.2, 128, 6.8, z);
  silo(139, z - 6, 2.6, 10); silo(139, z + 6, 2.6, 10);
}
riverBridge(-34);
riverBridge(30);

// LANDING PAD + CARGO DRONES
{
  const px = -52, pz = 60;
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(12, 12.8, 0.8, 40), new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.6, metalness: 0.4 }));
  pad.position.set(px, 0.4, pz); pad.receiveShadow = true; scene.add(pad);
  ring(scene, M.cyan, 12.6, 0.12, px, 0.85, pz);
  function drone() {
    const d = new THREE.Group(); scene.add(d);
    box(d, M.white, 3.6, 1.1, 3.6, 0, 0, 0);
    box(d, M.yellow, 2.4, 0.6, 3.8, 0, -0.1, 0);
    box(d, M.cyan, 1.8, 0.3, 0.2, 0, 0.1, 1.82);
    const rotors = [];
    [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]].forEach(([x, z]) => {
      box(d, M.dark, Math.abs(x) * 1.1, 0.25, 0.25, x / 2, 0.2, z / 2).rotation.y = Math.atan2(z, x);
      const r = new THREE.Group(); r.position.set(x, 0.55, z); d.add(r);
      box(r, M.mid, 3.2, 0.08, 0.35, 0, 0, 0);
      box(r, M.mid, 0.35, 0.08, 3.2, 0, 0, 0);
      ring(r, M.cyan, 1.9, 0.05, 0, 0, 0);
      rotors.push(r);
    });
    box(d, M.yellow, 2.6, 1.4, 2.6, 0, -1.3, 0);
    return { d, rotors };
  }
  const p1 = drone(); p1.d.position.set(px - 3, 2.8, pz + 2);
  animators.push(t => p1.rotors.forEach(r => r.rotation.y = t * 20));
  for (let k = 0; k < 5; k++) {
    const dr = drone();
    animators.push(t => {
      const a = t * (0.16 + k * 0.02) + k * 1.4;
      const R = 52 + k * 7;
      dr.d.position.set(Math.cos(a) * R - 6, 26 + k * 4 + Math.sin(t * 1.5 + k) * 1.5, Math.sin(a) * R * 0.85);
      dr.d.rotation.y = -a + Math.PI / 2;
      dr.d.rotation.z = 0.12;
      dr.rotors.forEach(r => r.rotation.y = t * 28 + k);
    });
  }
}

for (let z = -74; z <= 74; z += 14) {
  box(scene, M.mid, 0.35, 9, 0.35, 71.5, 4.5, z);
  box(scene, M.lamp, 0.5, 0.25, 2.4, 71.2, 9.1, z);
  glowSprite(scene, 0x66eeff, 7, 71.2, 8.8, z, 0.35);
}
for (let x = -78; x <= 66; x += 16) {
  box(scene, M.mid, 0.35, 8, 0.35, x, 4, -77);
  box(scene, M.lamp, 1.6, 0.25, 0.4, x, 8.1, -76.8);
}
const pockets = [[-14, -6], [-14, 4], [-16, -66], [64, -2], [58, 4], [-26, 54], [-24, 66], [4, 74], [-14, 74], [64, 72], [-78, -8], [-78, 32], [62, -70]];
pockets.forEach(([x, z], i) => {
  box(scene, M.dark, 4.4, 0.6, 4.4, x, 0.3, z);
  box(scene, M.white, 3.2, 2.8, 3.2, x, 2.0, z);
  box(scene, i % 2 ? M.cyan : M.orange, 3.3, 0.25, 0.3, x, 2.6, z + 1.62);
  box(scene, M.yellow, 1.4, 1.4, 1.4, x + 3.2, 0.7, z + 1.2);
  box(scene, M.mid, 1.4, 1.4, 1.4, x + 3.2, 0.7, z - 0.5);
});

// POST-PROCESSING
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.32, 0.45, 0.88));
composer.addPass(new OutputPass());

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});

function updateSim(t) {
  waterUniforms.t.value = t;
  beltTex.offset.y = -(t * 0.25) % 1;
  animators.forEach(fn => fn(t));
}

window.renderShot = (name, t = 6.4, w, h) => {
  if (w && h) {
    renderer.setSize(w, h); composer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  applyCam(name);
  updateSim(t);
  scene.updateMatrixWorld(true);
  composer.render();
  return true;
};

if (shotName) {
  window.renderShot(shotName, Number(params.get('t') || 6.4));
  document.title = 'SHOT_READY';
  window.__SHOT_DONE = true;
} else {
  const clock = new THREE.Clock();
  let simT = 6.4;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(0.05, clock.getDelta());
    simT += dt;
    updateSim(simT);
    controls.update();
    composer.render();
  });
}
