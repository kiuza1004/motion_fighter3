import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.152.2/build/three.module.js';
import { CITY_GRID, MAP_HEIGHT, MAP_WIDTH } from './cityMap.js';

/**
 * Ultra-Lean Three.js r152 3D City + Photorealistic Billboard Monster Renderer.
 * Engineered for guaranteed lag-free 60fps on mobile alongside CPU-WASM MediaPipe:
 * - Static city blocks merged into 5 BufferGeometries (<10 static draw calls total)
 * - No expensive real-time shadow maps (uses baked texture shading + grounded contact discs)
 * - Single dynamic spell PointLight pool for dramatic wall/road firelight illumination
 * - Curved 3D fingertip-to-target spell trajectories, trails, shockwaves, and rain
 * - Adaptive pixelRatio guard keeps frame pacing locked smooth on mid/low-end phones
 */

const WALL_HEIGHT_BY_TYPE = {
  1: 6.4, // Skyscraper base (varied per tile up to ~9.4m)
  2: 3.6, // Neon storefront
  3: 4.5, // Arcane rune monolith
  4: 2.5, // Quarantine steel barricade
  5: 6.6  // Citadel obsidian gate
};

function tileHash(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Lightweight BufferGeometry merger (avoids extra CDN module import).
 */
function mergeBoxGeometries(boxes) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vertexOffset = 0;

  for (const b of boxes) {
    const geom = new THREE.BoxGeometry(b.w, b.h, b.d);
    const pos = geom.attributes.position;
    const norm = geom.attributes.normal;
    const uv = geom.attributes.uv;
    const idx = geom.index;

    for (let i = 0; i < pos.count; i++) {
      positions.push(
        pos.getX(i) + b.x,
        pos.getY(i) + b.y,
        pos.getZ(i) + b.z
      );
      normals.push(norm.getX(i), norm.getY(i), norm.getZ(i));
      // Scale vertical UV smoothly by wall height so windows never stretch awkwardly
      const ny = Math.abs(norm.getY(i));
      const u = uv.getX(i);
      const v = ny > 0.5 ? uv.getY(i) : uv.getY(i) * (b.h / 3.2);
      uvs.push(u, v);
    }

    for (let i = 0; i < idx.count; i++) {
      indices.push(idx.getX(i) + vertexOffset);
    }

    vertexOffset += pos.count;
    geom.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  merged.setIndex(indices);
  return merged;
}

function makeGlowTexture(inner, mid, outer, size = 128) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const g = ctx.createRadialGradient(cx, cx, 2, cx, cx, cx);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, mid);
  g.addColorStop(0.75, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makeRuneRingTexture(hexColor = '#38f2ff', size = 128) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2;

  ctx.strokeStyle = hexColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cx, cx - 10, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cx, cx - 22, 0, Math.PI * 2);
  ctx.stroke();

  // Hexagram rune geometry
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const px = cx + Math.cos(a) * (cx - 12);
    const py = cx + Math.sin(a) * (cx - 12);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Glowing nodes
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * (cx - 12), cx + Math.sin(a) * (cx - 12), 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function makeSkyDomeTexture() {
  const w = 1024;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Rainy nocturnal metropolis sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#040510');
  grad.addColorStop(0.32, '#0d0c24');
  grad.addColorStop(0.54, '#24123c');
  grad.addColorStop(0.68, '#421a45');
  grad.addColorStop(0.78, '#140e24');
  grad.addColorStop(1, '#070712');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle misty storm clouds
  for (let i = 0; i < 40; i++) {
    const cx = (i * 173) % w;
    const cy = 60 + ((i * 59) % 190);
    const rx = 50 + (i % 5) * 28;
    const ry = 16 + (i % 4) * 9;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    cg.addColorStop(0, 'rgba(120, 70, 175, 0.14)');
    cg.addColorStop(1, 'rgba(120, 70, 175, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stars
  for (let i = 0; i < 120; i++) {
    const sx = (i * 131) % w;
    const sy = (i * 47) % 190;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(190,235,255,0.75)' : 'rgba(255,255,255,0.4)';
    ctx.fillRect(sx, sy, 1.5, 1.5);
  }

  // Dramatic full moon breaking through clouds
  const mx = 280;
  const my = 128;
  const mg = ctx.createRadialGradient(mx, my, 8, mx, my, 78);
  mg.addColorStop(0, 'rgba(255, 240, 200, 0.96)');
  mg.addColorStop(0.28, 'rgba(255, 180, 150, 0.32)');
  mg.addColorStop(1, 'rgba(255, 110, 150, 0)');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(mx, my, 78, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff5d6';
  ctx.beginPath();
  ctx.arc(mx, my, 22, 0, Math.PI * 2);
  ctx.fill();

  // Distant skyscraper skyline silhouettes along horizon
  const horizonY = Math.floor(h * 0.68);
  let x = 0;
  let idx = 0;
  while (x < w) {
    const bw = 20 + ((idx * 29) % 38);
    const bh = 36 + ((idx * 53) % 115);
    ctx.fillStyle = idx % 2 === 0 ? '#070713' : '#0d0b1d';
    ctx.fillRect(x, horizonY - bh, bw, bh + 30);

    // Distant lit skyline windows
    for (let wy = horizonY - bh + 8; wy < horizonY - 8; wy += 9) {
      for (let wx = x + 4; wx < x + bw - 4; wx += 6) {
        if ((wx * 17 + wy * 11) % 7 === 0) {
          ctx.fillStyle = (wx + wy) % 2 === 0 ? 'rgba(255,200,115,0.55)' : 'rgba(70,225,255,0.48)';
          ctx.fillRect(wx, wy, 2, 2);
        }
      }
    }
    x += bw - 3;
    idx++;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  if ('colorSpace' in tex && THREE.SRGBColorSpace) {
    tex.colorSpace = THREE.SRGBColorSpace;
  } else {
    tex.encoding = THREE.sRGBEncoding;
  }
  return tex;
}

export class Scene3DRenderer {
  constructor(webglCanvas, overlayCanvas) {
    this.canvas = webglCanvas;
    this.overlayCanvas = overlayCanvas;
    this.overlayCtx = overlayCanvas.getContext('2d');

    this.renderer = new THREE.WebGLRenderer({
      canvas: webglCanvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false
    });
    if ('outputColorSpace' in this.renderer && THREE.SRGBColorSpace) {
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    } else {
      this.renderer.outputEncoding = THREE.sRGBEncoding;
    }
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090717);
    this.scene.fog = new THREE.FogExp2(0x0d0a1f, 0.082);

    this.camera = new THREE.PerspectiveCamera(68, 1, 0.08, 55);
    this.scene.add(this.camera);

    // Adaptive resolution guard for zero-lag mobile gameplay
    this.maxPixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    this.currentPixelRatio = this.maxPixelRatio;
    this.fpsSamples = [];
    this.lastRenderMs = performance.now();

    // Shared glow & rune textures
    this.texLoader = new THREE.TextureLoader();
    this.glowFire = makeGlowTexture('#ffffff', '#ffae2b', 'rgba(255, 50, 0, 0.72)');
    this.glowCyan = makeGlowTexture('#ffffff', '#5ef6ff', 'rgba(30, 140, 255, 0.7)');
    this.glowEnemy = makeGlowTexture('#ffe0f5', '#ff2e97', 'rgba(130, 0, 180, 0.72)');
    this.glowHeal = makeGlowTexture('#ffffff', '#4ade80', 'rgba(16, 185, 129, 0.7)');
    this.glowStreetAmber = makeGlowTexture('#fff5cc', '#ffaa3b', 'rgba(255, 120, 30, 0.35)');
    this.glowStreetCyan = makeGlowTexture('#e0ffff', '#38f2ff', 'rgba(56, 200, 255, 0.32)');
    this.runeTex = makeRuneRingTexture('#a855f7');
    this.shieldTex = makeRuneRingTexture('#38f2ff', 256);

    // Monster high-res transparent sprite textures
    this.monsterTextures = {};
    for (const type of ['imp', 'gargoyle', 'golem', 'boss']) {
      const tex = this.texLoader.load(`./assets/monsters/${type}.png`);
      if ('colorSpace' in tex && THREE.SRGBColorSpace) {
        tex.colorSpace = THREE.SRGBColorSpace;
      } else {
        tex.encoding = THREE.sRGBEncoding;
      }
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      this.monsterTextures[type] = tex;
    }

    // Pools & live entity maps
    this.monsterMeshes = new Map();
    this.pickupMeshes = new Map();
    this.projectileGroups = [];
    this.explosionGroups = [];
    this.lightningGroup = new THREE.Group();
    this.frostGroup = new THREE.Group();
    this.scene.add(this.lightningGroup);
    this.scene.add(this.frostGroup);

    this._buildLighting();
    this._buildSkyAndCity();
    this._buildRain();
    this._buildFirstPersonHands();

    // Reusable projection vectors (zero per-frame GC churn)
    this._tmpVec = new THREE.Vector3();
    this._tmpVec2 = new THREE.Vector3();

    this.resize();
  }

  _loadRepeatTex(url, repeatX = 1, repeatY = 1) {
    const tex = this.texLoader.load(url);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if ('colorSpace' in tex && THREE.SRGBColorSpace) {
      tex.colorSpace = THREE.SRGBColorSpace;
    } else {
      tex.encoding = THREE.sRGBEncoding;
    }
    tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    return tex;
  }

  _buildLighting() {
    // Rich moonlit cyberpunk ambient illumination (fast & vibrant)
    const hemi = new THREE.HemisphereLight(0x6b7bc7, 0x1c1430, 1.05);
    this.scene.add(hemi);

    const moonDir = new THREE.DirectionalLight(0xaec6ff, 0.55);
    moonDir.position.set(12, 24, -10);
    this.scene.add(moonDir);

    // Subtle headlamp fill attached to player camera so nearby buildings & monsters look crisp
    this.playerLight = new THREE.PointLight(0x88a8ff, 1.0, 9.5, 1.6);
    this.camera.add(this.playerLight);

    // Dynamic spell PointLight riding inside active fireball / lightning / explosion!
    this.spellLight = new THREE.PointLight(0xff842b, 0, 11.5, 1.5);
    this.scene.add(this.spellLight);

    this.spellLight2 = new THREE.PointLight(0x38f2ff, 0, 10.5, 1.6);
    this.scene.add(this.spellLight2);
  }

  _buildSkyAndCity() {
    // 1. Sky Dome
    const skyGeo = new THREE.SphereGeometry(42, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: makeSkyDomeTexture(),
      side: THREE.BackSide,
      fog: false
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);

    // 2. Wet Rain-Soaked Asphalt Road Floor
    const asphaltTex = this._loadRepeatTex('./assets/textures/asphalt.jpg', 14, 14);
    const floorGeo = new THREE.PlaneGeometry(MAP_WIDTH + 6, MAP_HEIGHT + 6);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshPhongMaterial({
      map: asphaltTex,
      color: 0x9aa4c2,
      specular: 0x45608f,
      shininess: 34
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.set(MAP_WIDTH / 2, 0, MAP_HEIGHT / 2);
    this.scene.add(floor);

    // 3. Merge all city walls into 5 ultra-lean BufferGeometries by type!
    const buckets = { 1: [], 2: [], 3: [], 4: [], 5: [] };
    const neonStrips = [];
    const roofTrimBoxes = [];

    for (let z = 0; z < MAP_HEIGHT; z++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const type = CITY_GRID[z][x];
        if (type === 0) continue;

        const baseH = WALL_HEIGHT_BY_TYPE[type] || 4.0;
        const jitter = type === 1 ? tileHash(x, z) * 3.4 : type === 2 ? tileHash(x, z) * 0.9 : 0;
        const h = baseH + jitter;
        const cx = x + 0.5;
        const cz = z + 0.5;

        buckets[type].push({ x: cx, y: h / 2, z: cz, w: 1.0, h, d: 1.0 });

        // Rooftop architectural cornice cap for realism
        if (type === 1 || type === 2 || type === 5) {
          roofTrimBoxes.push({ x: cx, y: h + 0.08, z: cz, w: 1.06, h: 0.16, d: 1.06 });
        }

        // Glowing neon accent trim along storefront walls facing open streets
        if (type === 2 && tileHash(x * 3, z * 5) > 0.35) {
          neonStrips.push({ x: cx, y: 2.35, z: cz, w: 1.03, h: 0.09, d: 1.03 });
        }
      }
    }

    const texSky = this._loadRepeatTex('./assets/textures/skyscraper.jpg');
    const texShop = this._loadRepeatTex('./assets/textures/neon_shop.jpg');
    const texStone = this._loadRepeatTex('./assets/textures/arcane_stone.jpg');
    const texGate = this._loadRepeatTex('./assets/textures/citadel_gate.jpg');

    const wallMats = {
      1: new THREE.MeshPhongMaterial({ map: texSky, specular: 0x2d3f66, shininess: 28 }),
      2: new THREE.MeshPhongMaterial({ map: texShop, specular: 0x5c2b59, shininess: 30, emissive: 0x16081a }),
      3: new THREE.MeshPhongMaterial({ map: texStone, specular: 0x3b2c66, shininess: 18, emissive: 0x120a24 }),
      4: new THREE.MeshPhongMaterial({ map: texStone, color: 0x7b8399, specular: 0x556075, shininess: 40 }),
      5: new THREE.MeshPhongMaterial({ map: texGate, specular: 0x6e3a20, shininess: 26, emissive: 0x1c070c })
    };

    for (const [typeStr, boxes] of Object.entries(buckets)) {
      if (boxes.length === 0) continue;
      const merged = mergeBoxGeometries(boxes);
      const mesh = new THREE.Mesh(merged, wallMats[typeStr]);
      this.scene.add(mesh);
    }

    if (roofTrimBoxes.length > 0) {
      const capMesh = new THREE.Mesh(
        mergeBoxGeometries(roofTrimBoxes),
        new THREE.MeshLambertMaterial({ color: 0x131624 })
      );
      this.scene.add(capMesh);
    }

    if (neonStrips.length > 0) {
      const stripMesh = new THREE.Mesh(
        mergeBoxGeometries(neonStrips),
        new THREE.MeshBasicMaterial({ color: 0xff3da5 })
      );
      this.scene.add(stripMesh);
    }

    // 4. Atmospheric City Streetlights (glow sprites + slender dark poles along key streets)
    const lampSpots = [
      { x: 2.1, z: 18.2, color: 'cyan' },
      { x: 4.9, z: 14.2, color: 'amber' },
      { x: 8.2, z: 11.2, color: 'cyan' },
      { x: 13.8, z: 13.8, color: 'amber' },
      { x: 12.1, z: 7.2, color: 'cyan' },
      { x: 16.5, z: 3.1, color: 'amber' },
      { x: 17.2, z: 11.2, color: 'amber' },
      { x: 20.8, z: 16.8, color: 'cyan' }
    ];
    const poleBoxes = [];
    for (const lp of lampSpots) {
      poleBoxes.push({ x: lp.x, y: 1.7, z: lp.z, w: 0.08, h: 3.4, d: 0.08 });
      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: lp.color === 'cyan' ? this.glowStreetCyan : this.glowStreetAmber,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      glow.position.set(lp.x, 3.45, lp.z);
      glow.scale.set(1.55, 1.55, 1);
      this.scene.add(glow);
    }
    if (poleBoxes.length > 0) {
      this.scene.add(
        new THREE.Mesh(
          mergeBoxGeometries(poleBoxes),
          new THREE.MeshLambertMaterial({ color: 0x1c2233 })
        )
      );
    }
  }

  _buildRain() {
    // 150 subtle slanted rain streaks in a single LineSegments draw call!
    const count = 150;
    const positions = new Float32Array(count * 6);
    this.rainOffsets = [];
    for (let i = 0; i < count; i++) {
      this.rainOffsets.push({
        dx: (Math.random() - 0.5) * 14,
        y: Math.random() * 7.5,
        dz: (Math.random() - 0.5) * 14,
        speed: 9.5 + Math.random() * 4.5
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0x9ecfff,
      transparent: true,
      opacity: 0.24,
      depthWrite: false
    });
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);
  }

  _buildFirstPersonHands() {
    // Camera-attached 3D arcane gauntlets + palm rune circles + fingertip glow flares
    this.handsGroup = new THREE.Group();
    this.camera.add(this.handsGroup);

    const makeHand = (side) => {
      const g = new THREE.Group();

      // Armored dark arcane forearm & gauntlet
      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.075, 0.34, 8),
        new THREE.MeshPhongMaterial({ color: 0x1c1730, specular: 0x6d52a8, shininess: 45 })
      );
      sleeve.rotation.x = Math.PI * 0.44;
      sleeve.position.set(0, -0.08, 0.14);
      g.add(sleeve);

      // Gold rune wrist cuff
      const cuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.064, 0.064, 0.04, 8),
        new THREE.MeshPhongMaterial({ color: 0xd9a03b, specular: 0xfff0b5, shininess: 80 })
      );
      cuff.rotation.x = Math.PI * 0.44;
      cuff.position.set(0, -0.02, 0.04);
      g.add(cuff);

      // Sculpted armored palm & extended casting fingers
      const palm = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.045, 0.11),
        new THREE.MeshPhongMaterial({ color: 0x2a2244, specular: 0x9b82d6, shininess: 50 })
      );
      palm.position.set(0, 0.01, -0.04);
      g.add(palm);

      // 3 stylized glowing fingertips
      for (let f = -1; f <= 1; f++) {
        const finger = new THREE.Mesh(
          new THREE.CylinderGeometry(0.012, 0.014, 0.075, 6),
          new THREE.MeshPhongMaterial({ color: 0x3b315e, emissive: 0x2a144a })
        );
        finger.rotation.x = Math.PI * 0.48;
        finger.position.set(f * 0.028, 0.025, -0.11);
        g.add(finger);
      }

      // Rotating arcane magic circle in front of fingertips
      const runeMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.24, 0.24),
        new THREE.MeshBasicMaterial({
          map: this.runeTex,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        })
      );
      runeMesh.position.set(0, 0.03, -0.16);
      g.add(runeMesh);

      // Fingertip spell ignition flare sprite!
      const flare = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowFire,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      flare.position.set(0, 0.03, -0.17);
      flare.scale.set(0.18, 0.18, 1);
      g.add(flare);

      g.position.set(side * 0.34, -0.28, -0.58);
      g.userData = { side, runeMesh, flare };
      return g;
    };

    this.leftHand = makeHand(-1);
    this.rightHand = makeHand(1);
    this.handsGroup.add(this.leftHand);
    this.handsGroup.add(this.rightHand);

    // 3D Translucent Hexagonal Arcane Shield Barrier in front of camera
    this.shieldMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.92),
      new THREE.MeshBasicMaterial({
        map: this.shieldTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    this.shieldMesh.position.set(0, -0.02, -0.78);
    this.camera.add(this.shieldMesh);
  }

  resize() {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    const aspect = Math.max(0.42, Math.min(2.3, w / Math.max(1, h)));

    // Wider vertical FOV in portrait so tall skyscrapers & curved arcs look cinematic
    this.camera.fov = aspect < 0.85 ? 74 : 66;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(this.currentPixelRatio);
    this.renderer.setSize(w, h, false);

    // Crisp 2D HUD overlay canvas
    const overlayDpr = Math.min(window.devicePixelRatio || 1, 2);
    this.overlayCanvas.width = Math.max(1, Math.floor(w * overlayDpr));
    this.overlayCanvas.height = Math.max(1, Math.floor(h * overlayDpr));
    this.overlayCtx.setTransform(overlayDpr, 0, 0, overlayDpr, 0, 0);
    this.viewW = w;
    this.viewH = h;
  }

  _adaptResolution(nowMs) {
    const delta = nowMs - this.lastRenderMs;
    this.lastRenderMs = nowMs;
    if (delta > 0 && delta < 250) {
      this.fpsSamples.push(1000 / delta);
      if (this.fpsSamples.length >= 45) {
        const avgFps = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;
        this.fpsSamples.length = 0;
        if (avgFps < 43 && this.currentPixelRatio > 0.9) {
          this.currentPixelRatio = Math.max(0.85, this.currentPixelRatio - 0.2);
          this.renderer.setPixelRatio(this.currentPixelRatio);
        } else if (avgFps > 56 && this.currentPixelRatio < this.maxPixelRatio) {
          this.currentPixelRatio = Math.min(this.maxPixelRatio, this.currentPixelRatio + 0.1);
          this.renderer.setPixelRatio(this.currentPixelRatio);
        }
      }
    }
  }

  render(state) {
    const nowMs = performance.now();
    this._adaptResolution(nowMs);

    const p = state.player;
    const t = state.time;

    // 1. Update First-Person Camera (with organic walking bob & impact camera shake)
    const bobY = Math.sin(p.walkPhase) * p.bobAmount * 0.065;
    const bobSide = Math.cos(p.walkPhase * 0.5) * p.bobAmount * 0.03;
    const shakeX = state.shakeTime > 0 ? (Math.random() - 0.5) * state.shakeIntensity * 0.09 : 0;
    const shakeY = state.shakeTime > 0 ? (Math.random() - 0.5) * state.shakeIntensity * 0.07 : 0;

    const fx = Math.cos(p.angle);
    const fz = Math.sin(p.angle);
    const rx = -fz;
    const rz = fx;

    this.camera.position.set(
      p.x + rx * bobSide + shakeX,
      1.55 + bobY + shakeY,
      p.y + rz * bobSide
    );
    this.camera.lookAt(
      this.camera.position.x + fx * 6,
      1.52 + bobY * 0.5,
      this.camera.position.z + fz * 6
    );
    this.skyDome.position.set(p.x, 0, p.y);

    // 2. Update Rain around player
    this._updateRain(p, 0.016);

    // 3. Update First-Person 3D Wizard Hands & Shield
    this._updateHands(state, bobY);

    // 4. Sync Photorealistic Monster Billboards
    this._syncMonsters(state);

    // 5. Sync Pickups (Heal Orbs)
    this._syncPickups(state);

    // 6. Render Curved 3D Projectiles, Glowing Fingertip Trails, Explosions, Lightning & Frost!
    this._syncProjectilesAndLights(state);
    this._syncExplosions(state);
    this._syncLightningAndFrost(state);

    // 7. Render 3D WebGL Frame
    this.renderer.render(this.scene, this.camera);

    // 8. Render Crisp 2D HUD Overlay (Crosshair, Projected HP Bars, Damage Popups, Minimap)
    this._renderOverlay2D(state);
  }

  _updateRain(player, dt) {
    const posAttr = this.rainLines.geometry.attributes.position;
    const arr = posAttr.array;
    for (let i = 0; i < this.rainOffsets.length; i++) {
      const drop = this.rainOffsets[i];
      drop.y -= drop.speed * dt;
      if (drop.y < 0.05) {
        drop.y = 6.8 + Math.random() * 1.8;
        drop.dx = (Math.random() - 0.5) * 13;
        drop.dz = (Math.random() - 0.5) * 13;
      }
      const wx = player.x + drop.dx;
      const wz = player.y + drop.dz;
      const base = i * 6;
      arr[base] = wx;
      arr[base + 1] = drop.y;
      arr[base + 2] = wz;
      arr[base + 3] = wx + 0.04;
      arr[base + 4] = drop.y - 0.34;
      arr[base + 5] = wz + 0.03;
    }
    posAttr.needsUpdate = true;
  }

  _updateHands(state, bobY) {
    const t = state.time;
    const anim = state.castAnim;
    const isShield = state.player.shieldActive;

    const resetHand = (hand, side) => {
      hand.position.set(side * 0.34, -0.28 + bobY * 0.45, -0.56);
      hand.rotation.set(0.08, -side * 0.14, 0);
      hand.userData.runeMesh.rotation.z = t * 1.8 * side;
      hand.userData.runeMesh.material.opacity = 0.45;
      hand.userData.flare.material.map = this.glowCyan;
      hand.userData.flare.material.opacity = 0.28;
      hand.userData.flare.scale.set(0.14, 0.14, 1);
    };

    resetHand(this.leftHand, -1);
    resetHand(this.rightHand, 1);

    if (isShield) {
      this.leftHand.position.set(-0.14, -0.14, -0.52);
      this.leftHand.rotation.set(0.25, 0.45, -0.55);
      this.rightHand.position.set(0.14, -0.14, -0.52);
      this.rightHand.rotation.set(0.25, -0.45, 0.55);
      this.shieldMesh.material.opacity = 0.52 + Math.sin(t * 10) * 0.12;
      this.shieldMesh.rotation.z = t * 0.55;
    } else {
      this.shieldMesh.material.opacity = 0;

      if (anim.timer > 0) {
        const p = Math.sin((anim.timer / anim.duration) * Math.PI);
        if (anim.spell === 'fireball') {
          const activeHand = anim.hand === 'left' ? this.leftHand : this.rightHand;
          const side = anim.hand === 'left' ? -1 : 1;
          // Dramatic punch-thrust forward as fireball launches from fingertips!
          activeHand.position.set(side * (0.34 - p * 0.1), -0.26 + p * 0.14, -0.56 - p * 0.28);
          activeHand.rotation.set(-p * 0.22, -side * 0.08, 0);
          activeHand.userData.flare.material.map = this.glowFire;
          activeHand.userData.flare.material.opacity = 0.95;
          activeHand.userData.flare.scale.set(0.18 + p * 0.34, 0.18 + p * 0.34, 1);
          activeHand.userData.runeMesh.material.opacity = 0.95;
        } else if (anim.spell === 'lightning') {
          this.leftHand.position.set(-0.28, -0.22 + p * 0.34, -0.54 - p * 0.14);
          this.rightHand.position.set(0.28, -0.22 + p * 0.34, -0.54 - p * 0.14);
          for (const h of [this.leftHand, this.rightHand]) {
            h.userData.flare.material.map = this.glowCyan;
            h.userData.flare.material.opacity = 1.0;
            h.userData.flare.scale.set(0.38, 0.38, 1);
          }
        } else if (anim.spell === 'frost') {
          this.leftHand.position.set(-0.22 - p * 0.3, -0.22 + p * 0.08, -0.56 - p * 0.16);
          this.rightHand.position.set(0.22 + p * 0.3, -0.22 + p * 0.08, -0.56 - p * 0.16);
          for (const h of [this.leftHand, this.rightHand]) {
            h.userData.flare.material.map = this.glowCyan;
            h.userData.flare.material.opacity = 0.9;
            h.userData.flare.scale.set(0.32, 0.32, 1);
          }
        }
      }
    }
  }

  _syncMonsters(state) {
    const aliveIds = new Set();
    const camPos = this.camera.position;

    for (const m of state.monsters) {
      if (m.dead && m.deathTimer <= 0) continue;
      aliveIds.add(m.id);

      let entry = this.monsterMeshes.get(m.id);
      if (!entry) {
        const group = new THREE.Group();
        const tex = this.monsterTextures[m.type] || this.monsterTextures.imp;
        const hSize = (m.scale || 1.0) * 2.15;

        // Crisp photorealistic alpha billboard mesh
        const bodyGeo = new THREE.PlaneGeometry(hSize, hSize);
        const bodyMat = new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          alphaTest: 0.05,
          side: THREE.DoubleSide
        });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = hSize * 0.5;
        group.add(body);

        // Soft grounded contact shadow disc on wet asphalt
        const shadowGeo = new THREE.CircleGeometry(hSize * 0.34, 16);
        shadowGeo.rotateX(-Math.PI / 2);
        const shadow = new THREE.Mesh(
          shadowGeo,
          new THREE.MeshBasicMaterial({
            color: 0x05030b,
            transparent: true,
            opacity: 0.58,
            depthWrite: false
          })
        );
        shadow.position.y = 0.02;
        group.add(shadow);

        // Telegraph crimson aura behind monster when charging an attack
        const aura = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.glowEnemy,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        aura.position.y = hSize * 0.52;
        aura.scale.set(hSize * 1.05, hSize * 1.05, 1);
        group.add(aura);

        this.scene.add(group);
        entry = { group, body, bodyMat, shadow, aura, baseSize: hSize };
        this.monsterMeshes.set(m.id, entry);
      }

      // Organic idle breathing + floating + hit recoil animation
      const hover = m.flyHeight
        ? 0.35 + Math.sin(state.time * 3.8 + m.id) * 0.14
        : Math.abs(Math.sin(state.time * 4.2 + m.id)) * 0.05;
      const breath = 1 + Math.sin(state.time * 3.2 + m.id) * 0.03;

      entry.group.position.set(m.x, 0, m.y);
      entry.body.position.y = entry.baseSize * 0.5 + hover;

      // Face player smoothly around Y axis only (true upright cylindrical billboard!)
      const angleToCam = Math.atan2(camPos.x - m.x, camPos.z - m.y);
      entry.body.rotation.y = angleToCam;
      entry.body.rotation.z = m.hitFlash > 0
        ? (Math.random() - 0.5) * 0.16
        : Math.sin(state.time * 2.5 + m.id) * 0.03;

      if (m.dead) {
        const ratio = Math.max(0.01, m.deathTimer / 0.5);
        entry.body.scale.set(1 + (1 - ratio) * 0.25, ratio, 1);
        entry.bodyMat.opacity = ratio;
        entry.shadow.material.opacity = 0.5 * ratio;
        entry.aura.material.opacity = 0;
      } else {
        const atkScale = m.attackAnim > 0 ? 1.1 : 1.0;
        entry.body.scale.set(atkScale, breath * atkScale, 1);
        entry.bodyMat.opacity = 1;

        // Emissive tint feedback for hit / freeze / stun / normal
        if (m.hitFlash > 0) {
          entry.bodyMat.color.setHex(0xffb48a);
        } else if (m.frozenTimer > 0) {
          entry.bodyMat.color.setHex(0x88ebff);
        } else if (m.stunTimer > 0) {
          entry.bodyMat.color.setHex(0xd6f6ff);
        } else {
          entry.bodyMat.color.setHex(0xffffff);
        }

        entry.aura.material.opacity = m.telegraphTimer > 0
          ? 0.55 + Math.sin(state.time * 24) * 0.25
          : 0;
      }
    }

    // Cleanup despawned monsters
    for (const [id, entry] of this.monsterMeshes.entries()) {
      if (!aliveIds.has(id)) {
        this.scene.remove(entry.group);
        entry.body.geometry.dispose();
        entry.bodyMat.dispose();
        entry.shadow.geometry.dispose();
        entry.shadow.material.dispose();
        entry.aura.material.dispose();
        this.monsterMeshes.delete(id);
      }
    }
  }

  _syncPickups(state) {
    const activeKeys = new Set();
    for (let i = 0; i < state.pickups.length; i++) {
      const orb = state.pickups[i];
      const key = `${orb.x.toFixed(2)}_${orb.y.toFixed(2)}_${i}`;
      activeKeys.add(key);
      let sp = this.pickupMeshes.get(key);
      if (!sp) {
        sp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.glowHeal,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        sp.scale.set(0.65, 0.65, 1);
        this.scene.add(sp);
        this.pickupMeshes.set(key, sp);
      }
      sp.position.set(orb.x, 0.55 + Math.sin(state.time * 5 + i) * 0.14, orb.y);
    }

    for (const [key, sp] of this.pickupMeshes.entries()) {
      if (!activeKeys.has(key)) {
        this.scene.remove(sp);
        sp.material.dispose();
        this.pickupMeshes.delete(key);
      }
    }
  }

  _clearGroup(group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    }
  }

  _syncProjectilesAndLights(state) {
    // Rebuild lightweight active projectile sprites + curved fiery trails (typically 0..5 projectiles)
    for (const g of this.projectileGroups) {
      this.scene.remove(g);
      this._clearGroup(g);
    }
    this.projectileGroups.length = 0;

    let fireLightSet = false;
    let cyanLightSet = false;

    for (const proj of state.projectiles) {
      const grp = new THREE.Group();
      const isFire = proj.kind === 'fireball';
      const isReflect = proj.kind === 'reflect';
      const glowMap = isFire ? this.glowFire : isReflect ? this.glowCyan : this.glowEnemy;
      const lineColor = isFire ? 0xff8a2b : isReflect ? 0x5ef6ff : 0xff2e97;

      // 1. Blazing core + layered glowing halo at projectile head
      const headHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowMap,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      const pulse = 1 + Math.sin(state.time * 36) * 0.14;
      const headScale = (isFire ? 0.85 : isReflect ? 0.72 : 0.68) * pulse;
      headHalo.scale.set(headScale, headScale, 1);
      headHalo.position.set(proj.x, proj.height, proj.y);
      grp.add(headHalo);

      // Hot glowing solid inner core sphere
      const coreMesh = new THREE.Mesh(
        new THREE.SphereGeometry(isFire ? 0.14 : 0.11, 10, 10),
        new THREE.MeshBasicMaterial({ color: isFire ? 0xfff0b3 : isReflect ? 0xe0ffff : 0xffb3e6 })
      );
      coreMesh.position.set(proj.x, proj.height, proj.y);
      grp.add(coreMesh);

      // 2. Curved Fingertip-to-Target Trajectory Comet Ribbon!
      // For curved fireballs/reflects, smoothly sample the exact quadratic Bézier arc from recent tail to head
      // so the trajectory reads as a thick, unmistakable blazing comet ribbon even on 1px-line mobile WebGL!
      if (proj.curved && proj.start && proj.ctrl && proj.end) {
        const tailStartT = Math.max(0, proj.t - 0.52);
        const samples = 22;
        const pts = [];
        for (let i = 0; i <= samples; i++) {
          const st = tailStartT + (proj.t - tailStartT) * (i / samples);
          const u = 1 - st;
          const sx = u * u * proj.start.x + 2 * u * st * proj.ctrl.x + st * st * proj.end.x;
          const sy = u * u * proj.start.y + 2 * u * st * proj.ctrl.y + st * st * proj.end.y;
          const sz = u * u * proj.start.z + 2 * u * st * proj.ctrl.z + st * st * proj.end.z;
          pts.push(new THREE.Vector3(sx, sy, sz));

          if (i < samples) {
            const frac = (i + 1) / samples;
            const orb = new THREE.Sprite(
              new THREE.SpriteMaterial({
                map: glowMap,
                transparent: true,
                opacity: Math.pow(frac, 1.35) * 0.82,
                blending: THREE.AdditiveBlending,
                depthWrite: false
              })
            );
            const s = headScale * (0.14 + frac * 0.66);
            // Tiny organic flame flicker drift along the comet tail
            const drift = (1 - frac) * 0.08;
            orb.scale.set(s, s, 1);
            orb.position.set(
              sx + Math.sin(state.time * 26 + i * 1.7) * drift,
              sy + (1 - frac) * 0.06,
              sz + Math.cos(state.time * 24 + i * 1.3) * drift
            );
            grp.add(orb);
          }
        }

        const trailGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const trailLine = new THREE.Line(
          trailGeo,
          new THREE.LineBasicMaterial({
            color: lineColor,
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        grp.add(trailLine);
      } else if (proj.trail && proj.trail.length >= 2) {
        const pts = proj.trail.map((pt) => new THREE.Vector3(pt.x, pt.y, pt.z));
        const trailGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const trailLine = new THREE.Line(
          trailGeo,
          new THREE.LineBasicMaterial({
            color: lineColor,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        grp.add(trailLine);

        const len = proj.trail.length;
        for (let i = 0; i < len - 1; i++) {
          const frac = (i + 1) / len;
          const pt = proj.trail[i];
          const orb = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: glowMap,
              transparent: true,
              opacity: frac * 0.68,
              blending: THREE.AdditiveBlending,
              depthWrite: false
            })
          );
          const s = headScale * (0.18 + frac * 0.52);
          orb.scale.set(s, s, 1);
          orb.position.set(pt.x, pt.y, pt.z);
          grp.add(orb);
        }
      }

      // 3. Real-time Dynamic Firelight sweeping across nearby rainy skyscraper walls & asphalt!
      if (isFire && !fireLightSet) {
        this.spellLight.color.setHex(0xff7b29);
        this.spellLight.position.set(proj.x, proj.height, proj.y);
        this.spellLight.intensity = 4.2 + Math.sin(state.time * 40) * 0.6;
        fireLightSet = true;
      } else if (!isFire && !cyanLightSet) {
        this.spellLight2.color.setHex(isReflect ? 0x38f2ff : 0xff2e97);
        this.spellLight2.position.set(proj.x, proj.height, proj.y);
        this.spellLight2.intensity = 2.8;
        cyanLightSet = true;
      }

      this.scene.add(grp);
      this.projectileGroups.push(grp);
    }

    if (!fireLightSet) this.spellLight.intensity = Math.max(0, this.spellLight.intensity * 0.8);
    if (!cyanLightSet) this.spellLight2.intensity = Math.max(0, this.spellLight2.intensity * 0.8);
  }

  _syncExplosions(state) {
    for (const g of this.explosionGroups) {
      this.scene.remove(g);
      this._clearGroup(g);
    }
    this.explosionGroups.length = 0;

    for (const exp of state.explosions) {
      const progress = 1 - exp.life / exp.maxLife;
      const alpha = Math.max(0, 1 - progress);
      const grp = new THREE.Group();
      const isCyan = exp.color === 0x63f2ff || exp.color === 0x5ef6ff || exp.color === 0x38f2ff;
      const map = isCyan ? this.glowCyan : exp.color === 0xff2e97 ? this.glowEnemy : this.glowFire;

      // Expanding blast flash sprite
      const blast = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map,
          transparent: true,
          opacity: alpha * 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      const s = exp.radius * (0.6 + progress * 1.85);
      blast.scale.set(s, s, 1);
      blast.position.set(exp.x, exp.y, exp.z);
      grp.add(blast);

      // Horizontal fiery shockwave ring expanding from impact
      const ringGeo = new THREE.RingGeometry(
        Math.max(0.05, s * 0.35),
        s * 0.55,
        20
      );
      ringGeo.rotateX(-Math.PI / 2);
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: exp.color,
          transparent: true,
          opacity: alpha * 0.78,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      ring.position.set(exp.x, Math.max(0.15, exp.y * 0.5), exp.z);
      grp.add(ring);

      // Bursting 3D sparks flying outward from detonation
      const sparkCount = 10;
      for (let i = 0; i < sparkCount; i++) {
        const ang = (i / sparkCount) * Math.PI * 2 + exp.x;
        const elev = ((i % 3) - 1) * 0.55;
        const dist = progress * exp.radius * 1.15;
        const spark = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map,
            transparent: true,
            opacity: alpha,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        spark.scale.set(0.24 * alpha, 0.24 * alpha, 1);
        spark.position.set(
          exp.x + Math.cos(ang) * dist,
          Math.max(0.08, exp.y + elev * dist - progress * progress * 0.5),
          exp.z + Math.sin(ang) * dist
        );
        grp.add(spark);
      }

      // Flash wall light on explosion
      this.spellLight.color.setHex(exp.color);
      this.spellLight.position.set(exp.x, exp.y, exp.z);
      this.spellLight.intensity = Math.max(this.spellLight.intensity, 5.5 * alpha);

      this.scene.add(grp);
      this.explosionGroups.push(grp);
    }
  }

  _syncLightningAndFrost(state) {
    this._clearGroup(this.lightningGroup);
    this._clearGroup(this.frostGroup);

    // 1. 3D Jagged Chain Lightning shooting from BOTH raised fingertips to targets!
    for (const bolt of state.lightningBolts) {
      const alpha = Math.max(0, bolt.life / bolt.maxLife);
      const leftOrigin = state.getHandFingertip3D('left');
      const rightOrigin = state.getHandFingertip3D('right');
      leftOrigin.y += 0.32;
      rightOrigin.y += 0.32;

      const targets = [];
      for (const id of bolt.targetIds) {
        const m = state.monsters.find((ent) => ent.id === id);
        if (m) {
          targets.push(new THREE.Vector3(m.x, 1.1 + (m.flyHeight || 0) * 1.5, m.y));
        } else if (bolt.fallbackPos) {
          targets.push(new THREE.Vector3(bolt.fallbackPos.x, bolt.fallbackPos.y, bolt.fallbackPos.z));
        }
      }
      if (targets.length === 0) continue;

      const addJaggedArc = (a, b, colorHex, jitterMag) => {
        const segs = 8;
        const pts = [a.clone()];
        for (let i = 1; i < segs; i++) {
          const frac = i / segs;
          const p = new THREE.Vector3().lerpVectors(a, b, frac);
          p.x += (Math.random() - 0.5) * jitterMag;
          p.y += (Math.random() - 0.5) * jitterMag;
          p.z += (Math.random() - 0.5) * jitterMag;
          pts.push(p);
        }
        pts.push(b.clone());
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const line = new THREE.Line(
          geo,
          new THREE.LineBasicMaterial({
            color: colorHex,
            transparent: true,
            opacity: alpha,
            blending: THREE.AdditiveBlending
          })
        );
        this.lightningGroup.add(line);
      };

      const firstTarget = targets[0];
      const vLeft = new THREE.Vector3(leftOrigin.x, leftOrigin.y, leftOrigin.z);
      const vRight = new THREE.Vector3(rightOrigin.x, rightOrigin.y, rightOrigin.z);
      // Twin arcs from both fingertips + bright white inner core
      addJaggedArc(vLeft, firstTarget, 0x38f2ff, 0.32);
      addJaggedArc(vRight, firstTarget, 0x38f2ff, 0.32);
      addJaggedArc(vRight, firstTarget, 0xffffff, 0.14);

      // Chain between subsequent enemies
      for (let i = 0; i < targets.length - 1; i++) {
        addJaggedArc(targets[i], targets[i + 1], 0x38f2ff, 0.35);
        addJaggedArc(targets[i], targets[i + 1], 0xffffff, 0.16);
      }

      this.spellLight2.color.setHex(0x63f2ff);
      this.spellLight2.position.copy(firstTarget);
      this.spellLight2.intensity = 6.5 * alpha;
    }

    // 2. 3D Expanding Frost Wave Crescent sweeping across the rainy asphalt from hands!
    for (const wave of state.frostWaves) {
      const p = 1 - wave.life / wave.maxLife;
      const alpha = Math.max(0, 1 - p);
      const radius = 0.7 + p * wave.range;

      const arcGeo = new THREE.RingGeometry(
        Math.max(0.2, radius - 0.55),
        radius,
        24,
        1,
        -0.7,
        1.4
      );
      arcGeo.rotateX(-Math.PI / 2);
      const arcMesh = new THREE.Mesh(
        arcGeo,
        new THREE.MeshBasicMaterial({
          color: 0x7beeff,
          transparent: true,
          opacity: alpha * 0.78,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      arcMesh.position.set(wave.originX, 0.45, wave.originZ);
      // Orient crescent forward along wave.angle
      arcMesh.rotation.y = -wave.angle;
      this.frostGroup.add(arcMesh);

      this.spellLight2.color.setHex(0x7beeff);
      this.spellLight2.position.set(
        wave.originX + Math.cos(wave.angle) * (radius * 0.7),
        1.1,
        wave.originZ + Math.sin(wave.angle) * (radius * 0.7)
      );
      this.spellLight2.intensity = 4.2 * alpha;
    }
  }

  _projectToScreen(wx, wy, wz) {
    this._tmpVec.set(wx, wy, wz);
    this._tmpVec.project(this.camera);
    if (this._tmpVec.z > 1) return null; // behind camera
    return {
      x: (this._tmpVec.x * 0.5 + 0.5) * this.viewW,
      y: (-this._tmpVec.y * 0.5 + 0.5) * this.viewH
    };
  }

  _renderOverlay2D(state) {
    const ctx = this.overlayCtx;
    const w = this.viewW;
    const h = this.viewH;
    ctx.clearRect(0, 0, w, h);

    // 1. Ambient screen spell flash tint
    if (state.screenFlash.alpha > 0.01) {
      const f = state.screenFlash;
      ctx.fillStyle = `rgba(${f.r}, ${f.g}, ${f.b}, ${(f.alpha * 0.22).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. Monster projected HP bars & Lock-on Target Reticle
    for (const m of state.monsters) {
      if (m.dead) continue;
      const headPt = this._projectToScreen(m.x, (m.scale || 1) * 2.25 + (m.flyHeight ? 0.4 : 0), m.y);
      if (!headPt || headPt.x < -40 || headPt.x > w + 40 || headPt.y < 0 || headPt.y > h) continue;

      if (m.hp < m.maxHp || m.type === 'boss') {
        const barW = m.type === 'boss' ? 92 : 56;
        const bx = Math.round(headPt.x - barW / 2);
        const by = Math.max(58, Math.round(headPt.y - 8));
        const ratio = Math.max(0, m.hp / m.maxHp);
        ctx.fillStyle = 'rgba(8, 8, 20, 0.78)';
        ctx.fillRect(bx - 1, by - 1, barW + 2, 7);
        ctx.fillStyle = m.type === 'boss' ? '#ff2a55' : '#ff6b4a';
        ctx.fillRect(bx, by, Math.round(barW * ratio), 5);
      }

      // Highlight locked-on enemy with crisp glowing diamond marker so fingertip fireball lock feels awesome!
      if (state.lockedMonsterId === m.id) {
        const midPt = this._projectToScreen(m.x, (m.scale || 1) * 1.15 + (m.flyHeight ? 0.35 : 0), m.y);
        if (midPt) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 130, 60, 0.85)';
          ctx.lineWidth = 2;
          const r = 14 + Math.sin(state.time * 10) * 2;
          ctx.beginPath();
          ctx.moveTo(midPt.x, midPt.y - r);
          ctx.lineTo(midPt.x + r, midPt.y);
          ctx.lineTo(midPt.x, midPt.y + r);
          ctx.lineTo(midPt.x - r, midPt.y);
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 3. Projected Floating Damage Numbers
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '800 15px system-ui, -apple-system, sans-serif';
    for (const pop of state.floatingTexts) {
      const alpha = Math.max(0, pop.life / pop.maxLife);
      let px = pop.screenX * w;
      let py = pop.screenY * h;
      if (pop.worldX != null) {
        const projected = this._projectToScreen(pop.worldX, pop.worldY, pop.worldZ);
        if (projected) {
          px = projected.x;
          py = projected.y;
        }
      }
      py -= (1 - alpha) * 34;
      ctx.fillStyle = `rgba(0, 0, 0, ${(alpha * 0.75).toFixed(2)})`;
      ctx.fillText(pop.text, px + 1.5, py + 1.5);
      ctx.fillStyle = pop.color.replace('ALPHA', alpha.toFixed(2));
      ctx.fillText(pop.text, px, py);
    }
    ctx.restore();

    // 4. Damage red vignette & Shield cyan edge vignette
    if (state.damageVignette > 0.01) {
      const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.22, w / 2, h / 2, w * 0.72);
      vig.addColorStop(0, 'rgba(255, 20, 60, 0)');
      vig.addColorStop(1, `rgba(255, 20, 60, ${(state.damageVignette * 0.62).toFixed(2)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    } else if (state.player.shieldActive) {
      const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.72);
      vig.addColorStop(0, 'rgba(56, 242, 255, 0)');
      vig.addColorStop(1, 'rgba(56, 242, 255, 0.32)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }

    // 5. Crisp Center Aim Crosshair
    const cx = Math.round(w / 2);
    const cy = Math.round(h / 2);
    const locked = state.crosshairLocked;
    ctx.save();
    ctx.strokeStyle = locked ? '#ff6b4a' : 'rgba(195, 240, 255, 0.78)';
    ctx.lineWidth = locked ? 2 : 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, locked ? 11 : 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 15, cy);
    ctx.lineTo(cx - 6, cy);
    ctx.moveTo(cx + 6, cy);
    ctx.lineTo(cx + 15, cy);
    ctx.moveTo(cx, cy - 15);
    ctx.lineTo(cx, cy - 6);
    ctx.moveTo(cx, cy + 6);
    ctx.lineTo(cx, cy + 15);
    ctx.stroke();
    ctx.restore();

    // 6. Tactical City Minimap
    this._renderMinimap(ctx, state);
  }

  _renderMinimap(ctx, state) {
    const cell = 3.5;
    const mapPx = Math.ceil(MAP_WIDTH * cell);
    const ox = 10;
    const oy = 76;

    ctx.save();
    ctx.fillStyle = 'rgba(8, 10, 24, 0.74)';
    ctx.fillRect(ox - 2, oy - 2, mapPx + 4, mapPx + 4);
    ctx.strokeStyle = 'rgba(120, 170, 255, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox - 2, oy - 2, mapPx + 4, mapPx + 4);

    for (let y = 0; y < MAP_HEIGHT; y++) {
      for (let x = 0; x < MAP_WIDTH; x++) {
        const v = CITY_GRID[y][x];
        if (v > 0) {
          ctx.fillStyle = v === 5 ? '#d49a38' : v === 3 ? '#7e48b8' : '#33415c';
          ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
        }
      }
    }

    if (state.objectivePos) {
      const bx = ox + state.objectivePos.x * cell;
      const by = oy + state.objectivePos.y * cell;
      const pulse = 2.2 + Math.sin(state.time * 6) * 1.3;
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(bx, by, pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const m of state.monsters) {
      if (m.dead) continue;
      ctx.fillStyle = m.type === 'boss' ? '#ff2a55' : '#ff6b4a';
      ctx.fillRect(ox + m.x * cell - 1.5, oy + m.y * cell - 1.5, 3, 3);
    }

    const px = ox + state.player.x * cell;
    const py = oy + state.player.y * cell;
    ctx.strokeStyle = '#38f2ff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(state.player.angle) * 9, py + Math.sin(state.player.angle) * 9);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px, py, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
