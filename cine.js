// スクロールで進む3Dの映像：クローゼットが開く → 服が飛び出す → AIスキャン → コーデが組み上がる → 30日カレンダー → 〇〇系 → はじめる
import * as THREE from "./vendor/three.min.js";

const sec = document.getElementById("cine");
if (sec) main();

function main() {
  const P = window.CA_PHOTOS, canvas = sec.querySelector("canvas"), pin = sec.querySelector(".cpin");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const isJa = () => (document.documentElement.lang || "ja").startsWith("ja");

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); }
  catch (e) { sec.classList.add("no3d"); return; }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const BG = new THREE.Color(0x06070b);
  const scene = new THREE.Scene(); scene.background = BG.clone(); scene.fog = new THREE.Fog(0x06070b, 7, 24);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(2, 5, 6); scene.add(key);
  const cyan = new THREE.PointLight(0x7cf7ff, 30, 14); cyan.position.set(-3, 2, 2); scene.add(cyan);
  const pink = new THREE.PointLight(0xff7ad9, 30, 14); pink.position.set(3, 1, 1); scene.add(pink);
  const inner = new THREE.PointLight(0xb9b2ff, 0, 7); inner.position.set(0, 0.6, -1.6); scene.add(inner);

  // 床：光るグリッド
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uT: { value: 0 } },
    vertexShader: "varying vec2 vP; void main(){ vec4 w = modelMatrix*vec4(position,1.); vP = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }",
    fragmentShader: "varying vec2 vP; uniform float uT; void main(){ vec2 g = abs(fract(vP*0.8)-0.5)/fwidth(vP*0.8); float l = 1.-min(min(g.x,g.y),1.); float d = length(vP); float f = exp(-d*0.14); vec3 c = mix(vec3(.49,.97,1.), vec3(1.,.48,.85), .5+.5*sin(vP.x*.15+uT*.3)); gl_FragColor = vec4(c, l*f*.35 + f*.04); }"
  }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.75; scene.add(floor);

  // クローゼット：枠と2枚の扉
  const wd = new THREE.Group(); wd.position.set(0, 0, -2.2); scene.add(wd);
  const metal = new THREE.MeshStandardMaterial({ color: 0x171826, metalness: 0.7, roughness: 0.32 });
  const edge = new THREE.MeshBasicMaterial({ color: 0x9fe9ff });
  [[-1.25, 0, 0.1, 3.5], [1.25, 0, 0.1, 3.5], [0, 1.72, 2.6, 0.1], [0, -1.72, 2.6, 0.1]].forEach(([x, y, w, h]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.6), metal); m.position.set(x, y, 0); wd.add(m); });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.35), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uI: { value: 0 } },
    vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "varying vec2 vU; uniform float uI; void main(){ vec2 d = vU-.5; float r = 1.-smoothstep(0.,.75,length(d*vec2(1.,.75))); vec3 c = mix(vec3(.49,.97,1.), vec3(.66,.6,1.), vU.y); gl_FragColor = vec4(c*r*uI, 1.); }"
  }));
  glow.position.z = -0.28; wd.add(glow);
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.3, 12), new THREE.MeshStandardMaterial({ color: 0xd7dcff, metalness: 1, roughness: 0.2 }));
  rail.rotation.z = Math.PI / 2; rail.position.set(0, 1.2, -0.05); wd.add(rail);
  const doors = [-1, 1].map(s => {
    const hinge = new THREE.Group(); hinge.position.set(1.2 * s, 0, 0.32); wd.add(hinge);
    const d = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.36, 0.06), metal); d.position.x = -0.6 * s; hinge.add(d);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 3.0, 0.07), edge); strip.position.x = -1.12 * s; hinge.add(strip);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.6, 0.05), edge); handle.position.set(-1.02 * s, 0, 0.05); hinge.add(handle);
    return { hinge, s };
  });
  // 扉から出る光の帯
  const beams = new THREE.Group(); beams.position.set(0, 0, -1.8); scene.add(beams);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uI: { value: 0 } },
    vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "varying vec2 vU; uniform float uI; void main(){ float a = (1.-vU.y)*smoothstep(0.,.5,vU.x)*smoothstep(1.,.5,vU.x); gl_FragColor = vec4(vec3(.7,.85,1.)*a*uI*.35, 1.); }"
  });
  for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 9), beamMat); b.rotation.x = -Math.PI / 2 + 0.25; b.rotation.y = (k - 2) * 0.28; b.position.z = 4.2; b.position.y = -0.4; beams.add(b); }

  // 服：本物の写真を、布のようにゆれる板にはる
  const clothVS = `uniform float uT, uSway, uPh; varying vec2 vU; varying float vSh;
    void main(){ vU = uv; vec3 p = position; float h = pow(1.-uv.y, 1.4);
      float w = sin(uT*1.7 + p.y*3.2 + uPh)*.09*uSway*h + sin(p.x*5. + uT*1.1 + uPh)*.025*uSway*h;
      p.z += w; p.x += sin(uT*.9 + uPh)*.04*uSway*h; vSh = .85 + w*2.4;
      gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
  const clothFS = `uniform sampler2D map; uniform float uA, uScan, uHas; uniform vec3 uCol; uniform vec2 uOff; varying vec2 vU; varying float vSh;
    float rr(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
    void main(){ float d = rr(vU-.5, vec2(.5,.5), .07); if(d > 0.) discard;
      vec3 c = uHas > .5 ? texture2D(map, (vU-.5)*.94+.5+uOff).rgb : uCol;
      c *= vSh; float e = smoothstep(-.035, 0., d); c = mix(c, vec3(.49,.97,1.), e*uScan*.9) + vec3(.49,.97,1.)*uScan*.12;
      gl_FragColor = vec4(c, uA); }`;
  const loader = new THREE.TextureLoader(); loader.setCrossOrigin("anonymous");
  const ITEMS = P.SAMPLE, ROLE = { shirt: "top", tshirt: "top", sweater: "top", blazer: "outer", coat: "outer", down: "outer", jeans: "bottom", dress: "dress", sneakers: "shoes", leather: "shoes", boots: "shoes", bag: "acc" };
  const geo = new THREE.PlaneGeometry(1, 1.25, 14, 18);
  const G = ITEMS.map((it, i) => {
    const u = { map: { value: null }, uT: { value: 0 }, uSway: { value: 1 }, uPh: { value: i * 1.7 }, uA: { value: 1 }, uScan: { value: 0 }, uHas: { value: 0 }, uCol: { value: new THREE.Color(it.color) }, uOff: { value: new THREE.Vector2(0, 0) } };
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: clothVS, fragmentShader: clothFS, transparent: true, side: THREE.DoubleSide }));
    m.renderOrder = 2; scene.add(m);
    const g = { it, i, m, u, role: ROLE[it.kind] || "top", tex: null };
    loader.load(P.U(it.photo, 480, 600), t => { t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; g.tex = t; u.map.value = t; u.uHas.value = 1; texReady(); }, undefined, () => {});
    return g;
  });
  const byId = id => G.find(g => g.it.id === id);
  // 3つのコーデ（縦に 上・下・くつ）
  const OUTFITS = [["s2", "s5", "s10"], ["s7", "s6", "s11"], ["s8", "s14", "s12"]];
  const AES = [
    { name: "OLD MONEY", ja: "オールドマネー系", ids: ["s7", "s3", "s5", "s11"], bg: 0x0d0b08, tint: [0xf0d9a8, 0x7f6a4a] },
    { name: "STREETWEAR", ja: "ストリート系", ids: ["s9", "s2", "s6", "s10"], bg: 0x05070d, tint: [0x7cf7ff, 0xff7ad9] },
    { name: "MINIMAL", ja: "ミニマル系", ids: ["s14", "s13", "s12", "s4"], bg: 0x0a0a0c, tint: [0xffffff, 0x8e8e98] }
  ];
  // 〇〇系の近さ：色（くすみ・明るさ）と種類から計算する
  const AES_RULE = {
    "OLD MONEY": { kinds: ["shirt", "sweater", "blazer", "coat", "leather", "trousers", "chinos"], tone: c => { const [h, s, l] = hsl(c); return (s < 0.35 && l > 0.15) || (h > 20 && h < 50 && s < 0.5) ? 1 : 0.3; } },
    "STREETWEAR": { kinds: ["tshirt", "hoodie", "jeans", "sneakers", "down", "cap"], tone: c => { const [, s, l] = hsl(c); return l < 0.25 || l > 0.85 || s > 0.5 ? 1 : 0.5; } },
    "MINIMAL": { kinds: ["dress", "tshirt", "shirt", "bag", "boots", "leather", "trousers"], tone: c => { const [, s] = hsl(c); return s < 0.18 ? 1 : 0.25; } }
  };
  function hsl(hex) { const n = parseInt(hex.slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0; const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0; if (d) h = mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4); return [(h + 360) % 360, s, l]; }
  function aesScore(name) { const R = AES_RULE[name]; let s = 0; for (const it of ITEMS) s += (R.kinds.includes(it.kind) ? 0.6 : 0.15) + R.tone(it.color) * 0.4; return Math.round(Math.min(98, s / ITEMS.length * 100 + 8)); }
  AES.forEach(a => { a.score = aesScore(a.name); });

  // 30日カレンダー：30通りのちがうコーデを1枚の絵にまとめて、タイルにはる
  const pools = { top: ["s1", "s2", "s3", "s4"], bottom: ["s5", "s6"], shoes: ["s10", "s11", "s12"], outer: [null, "s7", "s8"] };
  const DAYS = []; outer: for (const o of pools.outer) for (const s of pools.shoes) for (const b of pools.bottom) for (const t of pools.top) { DAYS.push([o, t, b, s]); if (DAYS.length >= 30) break outer; }
  for (let k = DAYS.length - 1; k > 0; k--) { const j = (k * 7 + 3) % (k + 1); [DAYS[k], DAYS[j]] = [DAYS[j], DAYS[k]]; }
  const COLS = 6, ROWS = 5, CW = 200, CH = 250, atlas = document.createElement("canvas"); atlas.width = COLS * CW; atlas.height = ROWS * CH;
  const atex = new THREE.CanvasTexture(atlas); atex.colorSpace = THREE.SRGBColorSpace;
  function drawAtlas() {
    const x = atlas.getContext("2d");
    DAYS.forEach((d, k) => {
      const cx = (k % COLS) * CW, cy = Math.floor(k / COLS) * CH;
      x.fillStyle = "#12141f"; x.fillRect(cx, cy, CW, CH); x.fillStyle = "#1c1f2e"; x.fillRect(cx + 4, cy + 4, CW - 8, CH - 8);
      const cell = (id, X, Y, W, H) => { if (!id) return; const g = byId(id), img = g.tex && g.tex.image; if (img && img.complete && img.naturalWidth) { const s = Math.max(W / img.naturalWidth, H / img.naturalHeight), w = W / s, h = H / s; try { x.drawImage(img, (img.naturalWidth - w) / 2, (img.naturalHeight - h) / 2, w, h, cx + X, cy + Y, W, H); return; } catch (e) {} } x.fillStyle = g.it.color; x.fillRect(cx + X, cy + Y, W, H); };
      const [o, t, b, s] = d;
      if (o) { cell(o, 10, 34, 88, 104); cell(t, 102, 34, 88, 104); } else cell(t, 10, 34, 180, 104);
      cell(b, 10, 142, 120, 96); cell(s, 134, 166, 56, 56);
      x.fillStyle = "#7cf7ff"; x.font = "700 22px Inter, sans-serif"; x.fillText(String(k + 1).padStart(2, "0"), cx + 12, cy + 26);
    });
    atex.needsUpdate = true;
  }
  let loaded = 0, drawT = 0;
  function texReady() { loaded++; clearTimeout(drawT); drawT = setTimeout(drawAtlas, 120); }
  drawAtlas();
  const tileVS = "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }";
  const tileFS = "uniform sampler2D map; uniform float uA, uHot; varying vec2 vU; void main(){ vec3 c = gl_FrontFacing ? texture2D(map, vU).rgb : vec3(.07,.08,.12); c += vec3(.49,.97,1.)*uHot*.35; gl_FragColor = vec4(c, uA); }";
  const wall = new THREE.Group(); wall.position.set(0, 0.15, -0.6); scene.add(wall);
  const TW = 0.62, TH = 0.775, GAP = 0.07;
  const tiles = DAYS.map((d, k) => {
    const g = new THREE.PlaneGeometry(TW, TH), uv = g.attributes.uv, c = k % COLS, r = Math.floor(k / COLS);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (c + uv.getX(i)) / COLS, 1 - (r + 1 - uv.getY(i)) / ROWS);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { map: { value: atex }, uA: { value: 0 }, uHot: { value: 0 } }, vertexShader: tileVS, fragmentShader: tileFS, transparent: true, side: THREE.DoubleSide }));
    m.position.set((c - (COLS - 1) / 2) * (TW + GAP), ((ROWS - 1) / 2 - r) * (TH + GAP), 0); wall.add(m); return m;
  });

  // スキャンの光
  const laser = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 5), new THREE.MeshBasicMaterial({ color: 0x7cf7ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  const laserGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uI: { value: 0 } }, vertexShader: tileVS, fragmentShader: "varying vec2 vU; uniform float uI; void main(){ float a = 1.-abs(vU.x-.5)*2.; gl_FragColor = vec4(vec3(.49,.97,1.)*a*a*uI*.5, 1.); }" }));
  laser.add(laserGlow); laser.position.set(-4, 0.3, 0.2); scene.add(laser);

  // ちらちら光る粒
  const N = 260, pg = new THREE.BufferGeometry(), pa = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pa[i * 3] = (Math.random() - 0.5) * 16; pa[i * 3 + 1] = Math.random() * 6 - 1.6; pa[i * 3 + 2] = (Math.random() - 0.5) * 14 - 2; }
  pg.setAttribute("position", new THREE.BufferAttribute(pa, 3));
  const dust = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xbfd8ff, size: 0.03, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  // 服の位置：場面ごとの「形」を作って、スクロールに合わせて間をつなぐ
  const n = G.length;
  const pose = (x, y, z, ry = 0, rz = 0, s = 1, a = 1, sway = 1) => ({ x, y, z, ry, rz, s, a, sway });
  const mix = (A, B, t) => pose(lerp(A.x, B.x, t), lerp(A.y, B.y, t), lerp(A.z, B.z, t), lerp(A.ry, B.ry, t), lerp(A.rz, B.rz, t), lerp(A.s, B.s, t), lerp(A.a, B.a, t), lerp(A.sway, B.sway, t));
  const railPose = i => pose(-0.95 + (i / (n - 1)) * 1.9, 0.55, -2.25, Math.PI / 2 * 0.82, 0, 0.62, 1, 0.4);
  let portrait = false;
  const arcPose = i => {
    if (portrait) { const a = (i / (n - 1) - 0.5) * Math.PI * 2.4, R = 1.35; return pose(Math.sin(a) * R, 1.75 - i * 0.27, Math.cos(a) * R * 0.6 + 0.2, Math.sin(a) * 0.5, 0, 0.72, 1, 1); }
    const a = (i / (n - 1) - 0.5) * Math.PI * 1.15, R = 3.1; return pose(Math.sin(a) * R, 0.35 + Math.sin(i * 1.3) * 0.55, -Math.cos(a) * R + 0.9, -a, Math.sin(i) * 0.08, 0.95, 1, 1);
  };
  const outfitPose = g => {
    for (let c = 0; c < 3; c++) { const r = OUTFITS[c].indexOf(g.it.id); if (r >= 0) { const L = portrait ? 0.66 : 0.62, sc = (r === 2 ? 0.55 : 0.92) * L, y = [1.05, -0.05, -1.0][r] * L - (portrait ? 0.25 : 0); return pose((c - 1) * 1.55 * L, y, 0.7, 0, 0, sc, 1, 0.6); } }
    return pose((g.i % 5 - 2) * 2.2, 2.4 + (g.i % 3) * 0.3, -4.5, 0, 0, 0.8, 0.18, 1);
  };
  const hidePose = g => pose((g.i % 7 - 3) * 1.4, -0.2 + (g.i % 4) * 0.8, -7.5, (g.i % 2 ? 1 : -1) * 0.6, 0, 0.8, 0, 1);
  const aesPose = (g, k) => {
    const j = AES[k].ids.indexOf(g.it.id);
    const L = [pose(-0.62, 0.5, 0.9, 0, 0.06, 1.15), pose(0.62, 0.62, 0.95, 0, -0.05, 0.92), pose(0.05, -0.72, 1.0, 0, 0.03, 1.0), pose(0.78, -1.08, 1.05, 0, -0.1, 0.55)];
    if (j >= 0) { const q = L[j], f = portrait ? 0.7 : 0.64; return pose(q.x * f, q.y * f - 0.1, q.z - (portrait ? 0.4 : 0.6), 0.12 * Math.sin(g.i), q.rz, q.s * f, 1, 0.55); }
    return hidePose(g);
  };
  const ringPose = (g, t) => { const a = g.i / n * Math.PI * 2 + t * 0.25, R = 3.3; return pose(Math.sin(a) * R, -0.1 + Math.sin(a * 2 + t) * 0.35, Math.cos(a) * R - 0.4, a + Math.PI, 0, 0.8, 1, 0.8); };

  function garmentPose(g, p, t) {
    if (p < 0.14) return railPose(g.i);
    if (p < 0.28) { const e = ease(clamp(seg(p, 0.14, 0.28) * 1.6 - g.i * 0.045)), q = mix(railPose(g.i), arcPose(g.i), e); q.y += Math.sin(Math.PI * e) * 0.7; q.ry += Math.sin(Math.PI * e) * 1.2; return q; }
    if (p < 0.40) return arcPose(g.i);
    if (p < 0.48) return mix(arcPose(g.i), outfitPose(g), ease(seg(p, 0.40, 0.48)));
    if (p < 0.58) return outfitPose(g);
    if (p < 0.64) return mix(outfitPose(g), hidePose(g), ease(seg(p, 0.58, 0.64)));
    if (p < 0.745) return hidePose(g);
    if (p < 0.79) return mix(hidePose(g), aesPose(g, 0), ease(seg(p, 0.745, 0.79)));
    if (p < 0.81) return aesPose(g, 0);
    if (p < 0.83) return mix(aesPose(g, 0), aesPose(g, 1), ease(seg(p, 0.81, 0.83)));
    if (p < 0.855) return aesPose(g, 1);
    if (p < 0.875) return mix(aesPose(g, 1), aesPose(g, 2), ease(seg(p, 0.855, 0.875)));
    if (p < 0.9) return aesPose(g, 2);
    return mix(aesPose(g, 2), ringPose(g, t), ease(seg(p, 0.9, 0.95)));
  }
  // カメラの道すじ
  const K = [[0, 0.3, 9.5, 0, 0.2, -2.2], [0.05, 0.3, 8.6, 0, 0.2, -2.2], [0.14, 0.4, 6.3, 0, 0.3, -2], [0.28, 0.6, 4.4, 0, 0.35, 0], [0.4, 0.5, 4.6, 0, 0.3, 0], [0.48, 0.1, 5.3, 0, 0.05, 0.4], [0.58, 0.1, 5.1, 0, 0.05, 0.4], [0.64, 0.3, 4.6, 0, 0.15, -0.6], [0.745, 0.15, 4.2, 0, 0.15, -0.6], [0.79, 0.1, 4.0, 0, 0, 0.9], [0.9, 0.1, 3.9, 0, 0, 0.9], [1, 1.4, 7.6, 0, 0, -0.4]];
  function camAt(p, fz) {
    let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++;
    const A = K[i], B = K[i + 1], e = ease(seg(p, A[0], B[0]));
    const y = lerp(A[1], B[1], e), z = lerp(A[2], B[2], e), tx = lerp(A[3], B[3], e), ty = lerp(A[4], B[4], e), tz = lerp(A[5], B[5], e);
    return { x: 0, y, z: tz + (z - tz) * fz, tx, ty, tz };
  }

  // 文字の層
  const caps = [...sec.querySelectorAll(".ccap")], labels = sec.querySelector(".clabels"), cnt = sec.querySelector(".ccount b"), cntBox = sec.querySelector(".ccount");
  const dayBox = sec.querySelector(".cday"), dayN = sec.querySelector(".cday b"), stamp = sec.querySelector(".cstamp"), aes = sec.querySelector(".caes"), hint = sec.querySelector(".chint");
  const SCAN_IDS = ["s7", "s2", "s5", "s10", "s8", "s4"];
  labels.innerHTML = SCAN_IDS.map(id => `<div class="clab" data-id="${id}"><i></i><span></span></div>`).join("");
  const labEls = [...labels.children];
  const v3 = new THREE.Vector3();

  let W = 0, H = 0, fz = 1;
  function resize() { W = pin.clientWidth; H = pin.clientHeight; renderer.setSize(W, H, false); camera.aspect = W / H; fz = camera.aspect < 0.8 ? 1.75 : camera.aspect < 1.2 ? 1.25 : 1; camera.fov = camera.aspect < 0.8 ? 46 : 38; camera.updateProjectionMatrix(); portrait = camera.aspect < 0.8; wall.scale.setScalar(portrait ? 0.58 : camera.aspect < 1.2 ? 0.6 : 0.5); wall.position.y = portrait ? 0.15 : -0.1; }
  addEventListener("resize", resize); resize();

  let target = 0, prog = 0, visible = true, last = performance.now(), t = 0;
  const readScroll = () => { const r = sec.getBoundingClientRect(); target = clamp(-r.top / Math.max(1, r.height - innerHeight)); };
  addEventListener("scroll", readScroll, { passive: true }); readScroll(); prog = target;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { rootMargin: "100px" }).observe(sec);
  const bgA = new THREE.Color(), bgB = new THREE.Color(), tA = new THREE.Color(), tB = new THREE.Color();

  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || document.hidden) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    prog += (target - prog) * (still ? 1 : Math.min(1, dt * 6));
    const p = prog;
    // 扉と光
    const open = ease(seg(p, 0.04, 0.13));
    doors.forEach(d => { d.hinge.rotation.y = -d.s * open * 1.95; });
    glow.material.uniforms.uI.value = 0.25 + open * 1.4 - seg(p, 0.3, 0.45) * 1.2;
    beamMat.uniforms.uI.value = open * (1 - seg(p, 0.26, 0.4));
    inner.intensity = open * 25 * (1 - seg(p, 0.3, 0.45));
    wd.position.y = -seg(p, 0.3, 0.45) * 0.4; wd.visible = p < 0.5;
    beams.visible = p < 0.42;
    floor.material.uniforms.uT.value = t;
    // 服
    for (const g of G) {
      const q = garmentPose(g, p, t);
      g.m.position.set(q.x, q.y + Math.sin(t * 0.8 + g.i) * 0.04 * (p > 0.14 ? 1 : 0), q.z); g.m.rotation.set(0, q.ry, q.rz); g.m.scale.setScalar(q.s);
      g.u.uA.value = q.a; g.u.uSway.value = q.sway; g.u.uT.value = t; g.m.visible = q.a > 0.01;
      // くるくる回りながら服が入れかわる（スロットのように）
      g.u.map.value = g.tex; g.u.uHas.value = g.tex ? 1 : 0;
      if (p > 0.48 && p < 0.58) {
        let c = -1, r = -1; OUTFITS.forEach((o, ci) => { const ri = o.indexOf(g.it.id); if (ri >= 0) { c = ci; r = ri; } });
        if (c >= 0) {
          const ls = seg(p, 0.48, 0.565), turns = ease(ls) * (3 + c), rot = turns * Math.PI * 2; g.m.rotation.y += rot;
          const pool = r === 0 ? [...pools.top, "s7", "s8", "s9"] : r === 1 ? [...pools.bottom, "s14"] : pools.shoes;
          const k = Math.floor(turns * 2 + 0.5), alt = byId(pool[(pool.indexOf(g.it.id) + k) % pool.length] || g.it.id);
          if (ls < 0.999 && alt && alt.tex) { g.u.map.value = alt.tex; g.u.uHas.value = 1; }
        }
      }
      // スキャンの光が通ったら光る
      const lx = laser.position.x, sc = p > 0.29 && p < 0.42 ? clamp(1 - Math.abs(lx - g.m.position.x) * 0.9) : 0;
      g.u.uScan.value = Math.max(sc, p > 0.3 && p < 0.4 && lx > g.m.position.x ? 0.35 : 0);
    }
    // スキャンの光
    const ls = seg(p, 0.29, 0.39); laser.position.x = lerp(-4.2, 4.2, ls); laser.material.opacity = ls > 0 && ls < 1 ? 1 : 0; laserGlow.material.uniforms.uI.value = laser.material.opacity;
    // カレンダー
    const ws = seg(p, 0.6, 0.71);
    tiles.forEach((m, k) => { const e = ease(clamp(ws * 1.8 - (k % COLS + Math.floor(k / COLS)) * 0.08)); m.rotation.y = Math.PI * (1 - e); m.material.uniforms.uA.value = (p > 0.59 && p < 0.76 ? 1 : 0) * clamp(e * 3) * (1 - seg(p, 0.74, 0.76)); m.material.uniforms.uHot.value = e > 0 && e < 1 ? 1 - e : 0; m.position.z = Math.sin(e * Math.PI) * 0.5; });
    wall.visible = p > 0.58 && p < 0.77;
    // 〇〇系で色が変わる
    let ai = -1; if (p > 0.76 && p < 0.905) ai = p < 0.82 ? 0 : p < 0.865 ? 1 : 2;
    const A = ai >= 0 ? AES[ai] : null;
    bgA.set(A ? A.bg : 0x06070b); scene.background.lerp(bgA, Math.min(1, dt * 4)); scene.fog.color.copy(scene.background);
    tA.set(A ? A.tint[0] : 0x7cf7ff); tB.set(A ? A.tint[1] : 0xff7ad9); cyan.color.lerp(tA, Math.min(1, dt * 4)); pink.color.lerp(tB, Math.min(1, dt * 4));
    // 粒
    dust.rotation.y = t * 0.02; dust.position.y = Math.sin(t * 0.3) * 0.1;
    // カメラ
    const c = camAt(p, fz), sway = still ? 0 : 1;
    camera.position.set(c.x + Math.sin(t * 0.35) * 0.08 * sway + (p > 0.9 ? Math.sin(t * 0.25) * 1.2 * seg(p, 0.92, 1) : 0), c.y + Math.sin(t * 0.5) * 0.05 * sway, c.z);
    camera.lookAt(c.tx, c.ty, c.tz);
    renderer.render(scene, camera);
    overlay(p);
  }

  let lastAi = -2, lastLang = "";
  function overlay(p) {
    const ja = isJa();
    caps.forEach(el => { const a = +el.dataset.a, b = +el.dataset.b, o = clamp(Math.min((p - a) / 0.025, (b - p) / 0.025)); el.style.opacity = o; el.style.transform = `translate3d(0,${(1 - o) * 18}px,0)`; el.style.visibility = o > 0.01 ? "visible" : "hidden"; });
    hint.style.opacity = 1 - seg(p, 0.01, 0.04);
    // スキャンのラベル：服の位置に出す
    const showL = p > 0.3 && p < 0.42;
    labEls.forEach(el => {
      const g = byId(el.dataset.id); if (!showL || !g || g.u.uScan.value < 0.3) { el.classList.remove("on"); return; }
      v3.set(0, 0.68 * g.m.scale.y, 0).applyMatrix4(g.m.matrixWorld).project(camera);
      if (v3.z > 1) { el.classList.remove("on"); return; }
      el.style.transform = `translate3d(${(v3.x * 0.5 + 0.5) * W}px,${(-v3.y * 0.5 + 0.5) * H}px,0)`;
      const sp = el.querySelector("span"), txt = (ja ? g.it.name_ja : g.it.name_en) + " · " + ({ top: ja ? "トップス" : "TOP", outer: ja ? "アウター" : "OUTER", bottom: ja ? "ボトムス" : "BOTTOM", shoes: ja ? "くつ" : "SHOES", dress: ja ? "ワンピース" : "DRESS", acc: ja ? "小物" : "ACC" }[g.role]);
      if (sp.textContent !== txt) sp.textContent = txt; el.classList.add("on");
    });
    const cs = seg(p, 0.48, 0.565); cntBox.style.opacity = p > 0.47 && p < 0.59 ? 1 : 0; cnt.textContent = Math.round(ease(cs) * 216);
    const ws = seg(p, 0.6, 0.71); dayBox.style.opacity = p > 0.595 && p < 0.745 ? 1 : 0; dayN.textContent = Math.max(1, Math.round(ws * 30));
    stamp.classList.toggle("on", p > 0.71 && p < 0.745);
    let ai = -1; if (p > 0.77 && p < 0.905) ai = p < 0.82 ? 0 : p < 0.865 ? 1 : 2;
    if (ai !== lastAi || lastLang !== (ja ? "ja" : "en")) { lastAi = ai; lastLang = ja ? "ja" : "en"; aes.classList.toggle("on", ai >= 0); if (ai >= 0) { const A = AES[ai]; aes.innerHTML = `<small>${ja ? "あなたの服の近さ" : "Your closet match"}</small><b>${A.name}</b><em>${ja ? A.ja + " " : ""}${A.score}%</em>`; aes.classList.remove("pop"); void aes.offsetWidth; aes.classList.add("pop"); } }
  }
  requestAnimationFrame(frame);
  sec.classList.add("ready");
}
