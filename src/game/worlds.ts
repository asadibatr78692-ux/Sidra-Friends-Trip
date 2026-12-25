import * as THREE from 'three';
import type { ZoneId } from './types';
import type { TextureBundle } from './textures';
import {
  CHARACTER_PRESETS,
  CHEMBRA_LAKE_LEVEL,
  KURUVA_WATER_LEVEL,
  PHOTO_SPOTS,
  PLAQUES,
  RELICS,
  chembraHeartLakeDepth,
  groundHeightAt,
  kuruvaRiverMask,
} from './worldData';
import {
  createBambooCluster,
  createCharacterRig,
  createCoconutPalm,
  createPhotoMarker,
  createPlaqueStand,
  createRainforestTree,
  createRelicMesh,
} from './models';

export interface CircleCollider {
  x: number;
  z: number;
  r: number;
}

export interface BuiltZone {
  id: ZoneId;
  group: THREE.Group;
  colliders: CircleCollider[];
  relicMeshes: Map<string, THREE.Group>;
  waterShaders: THREE.ShaderMaterial[];
  clouds: THREE.Object3D[];
  waterfallTex?: THREE.CanvasTexture;
  update: (elapsed: number, dt: number) => void;
}

function createWaterShaderMaterial(deepHex: string, shallowHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(deepHex) },
      uShallow: { value: new THREE.Color(shallowHex) },
      uSunDir: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float wave = sin(pos.x * 0.42 + uTime * 1.4) * 0.045
                   + cos(pos.y * 0.36 + uTime * 1.1) * 0.04;
        pos.z += wave;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uSunDir;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vec2 p = vWorldPos.xz;
        float n1 = sin(p.x * 0.65 + uTime * 1.2) * cos(p.y * 0.55 - uTime * 0.9);
        float n2 = sin(p.x * 1.35 - uTime * 1.7 + p.y * 0.9);
        float ripple = 0.5 + 0.25 * n1 + 0.25 * n2;
        vec3 base = mix(uDeep, uShallow, ripple * 0.68);

        vec3 normal = normalize(vec3(n1 * 0.14, 1.0, n2 * 0.14));
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 halfVec = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(normal, halfVec), 0.0), 42.0) * 0.55;
        float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0) * 0.32;

        vec3 foam = vec3(0.84, 0.94, 0.95) * smoothstep(0.84, 0.97, ripple) * 0.28;
        vec3 col = base + vec3(1.0, 0.96, 0.85) * spec + vec3(0.55, 0.78, 0.88) * fresnel + foam;
        gl_FragColor = vec4(col, 0.84);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

function buildTerrainMesh(
  zone: ZoneId,
  size: number,
  segs: number,
  textures: TextureBundle,
  vertexColorFn?: (x: number, y: number, z: number, out: THREE.Color) => void
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = vertexColorFn ? new Float32Array(pos.count * 3) : null;
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = groundHeightAt(zone, x, z);
    pos.setY(i, y);
    if (vertexColorFn && colors) {
      vertexColorFn(x, y, z, tmpColor);
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }
  }
  if (colors) {
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: textures.grass,
    roughness: 0.94,
    metalness: 0.0,
    vertexColors: Boolean(colors),
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function addZoneInteractables(
  zone: ZoneId,
  group: THREE.Group,
  textures: TextureBundle,
  colliders: CircleCollider[],
  relicMeshes: Map<string, THREE.Group>
) {
  PLAQUES.filter((p) => p.zone === zone).forEach((p) => {
    const stand = createPlaqueStand(textures);
    const y = groundHeightAt(zone, p.x, p.z);
    stand.position.set(p.x, y, p.z);
    // Face south toward approaching students
    stand.rotation.y = zone === 'kuruva' ? Math.PI * 0.4 : 0;
    group.add(stand);
    colliders.push({ x: p.x, z: p.z, r: 0.55 });
  });

  RELICS.filter((r) => r.zone === zone).forEach((r) => {
    const mesh = createRelicMesh(r.color);
    const y = groundHeightAt(zone, r.x, r.z);
    mesh.position.set(r.x, y, r.z);
    group.add(mesh);
    relicMeshes.set(r.id, mesh);
  });

  PHOTO_SPOTS.filter((ps) => ps.zone === zone).forEach((ps) => {
    const marker = createPhotoMarker();
    const y = groundHeightAt(zone, ps.x, ps.z);
    marker.position.set(ps.x, y, ps.z);
    group.add(marker);
  });
}

function createSoftCloud(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: '#eef2f5',
    roughness: 1,
    metalness: 0,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const puffs: [number, number, number, number][] = [
    [0, 0, 0, 4.2],
    [3.8, -0.4, 0.8, 3.2],
    [-3.6, -0.5, -0.6, 3.4],
    [1.6, 1.2, -0.8, 2.8],
  ];
  puffs.forEach(([x, y, z, r]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat);
    m.position.set(x, y, z);
    m.scale.set(1.4, 0.46, 1.1);
    g.add(m);
  });
  g.scale.setScalar(scale);
  return g;
}

function createWaterfallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0, 'rgba(130, 195, 210, 0.35)');
  grad.addColorStop(0.25, 'rgba(215, 240, 246, 0.85)');
  grad.addColorStop(0.5, 'rgba(165, 220, 232, 0.7)');
  grad.addColorStop(0.75, 'rgba(235, 248, 252, 0.88)');
  grad.addColorStop(1, 'rgba(130, 195, 210, 0.35)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 65; i++) {
    const x = (i * 19) % 128;
    const y = (i * 37) % 256;
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(x, y, 4, 26 + (i % 24));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// 1. DARUL HUDA ISLAMIC UNIVERSITY
// ---------------------------------------------------------------------------
export function buildCampusZone(textures: TextureBundle): BuiltZone {
  const group = new THREE.Group();
  const colliders: CircleCollider[] = [];
  const relicMeshes = new Map<string, THREE.Group>();
  const clouds: THREE.Object3D[] = [];

  const terrain = buildTerrainMesh('campus', 220, 56, textures);
  group.add(terrain);

  // Main courtyard paver plaza
  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 36),
    new THREE.MeshStandardMaterial({ map: textures.courtyard, roughness: 0.82, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, 0.04, 2);
  plaza.receiveShadow = true;
  group.add(plaza);

  // Asphalt driveway loop passing right under the parked tourist coach
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 90),
    new THREE.MeshStandardMaterial({ map: textures.asphalt, roughness: 0.86, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  road.rotation.x = -Math.PI / 2;
  road.rotation.z = Math.PI / 2;
  road.position.set(0, 0.05, 13.5);
  road.receiveShadow = true;
  group.add(road);

  // Grand Indo-Islamic Entrance Gateway Archway
  const stuccoMat = new THREE.MeshStandardMaterial({ map: textures.stucco, roughness: 0.72 });
  const greenArchMat = new THREE.MeshStandardMaterial({ color: '#0f472d', roughness: 0.45, metalness: 0.12 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#dfa82b', roughness: 0.25, metalness: 0.82 });

  const archGroup = new THREE.Group();
  archGroup.position.set(0, 0, -3.5);

  for (const sx of [-6.8, 6.8]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 8.6, 2.4), stuccoMat);
    pillar.position.set(sx, 4.3, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.55, 2.8), greenArchMat);
    cap.position.set(sx, 8.8, 0);
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.5, 8), goldMat);
    finial.position.set(sx, 9.8, 0);
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.9, 2.9), greenArchMat);
    base.position.set(sx, 0.45, 0);
    archGroup.add(pillar, cap, finial, base);
    colliders.push({ x: sx, z: -3.5, r: 1.8 });
  }

  // Cross lintel & Islamic arch motif
  const beam = new THREE.Mesh(new THREE.BoxGeometry(17.2, 2.4, 2.3), greenArchMat);
  beam.position.set(0, 7.6, 0);
  beam.castShadow = true;
  const beamTrim = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.24, 2.5), goldMat);
  beamTrim.position.set(0, 8.85, 0);
  const beamTrimLow = beamTrim.clone();
  beamTrimLow.position.y = 6.38;
  archGroup.add(beam, beamTrim, beamTrimLow);

  // Welcome sign mounted on both sides of the entrance arch
  const signFront = new THREE.Mesh(
    new THREE.PlaneGeometry(10.8, 2.7),
    new THREE.MeshStandardMaterial({ map: textures.welcomeSign, roughness: 0.45, metalness: 0.1 })
  );
  signFront.position.set(0, 7.6, 1.18);
  const signBack = signFront.clone();
  signBack.rotation.y = Math.PI;
  signBack.position.z = -1.18;
  archGroup.add(signFront, signBack);

  // Central Golden Dome on Gateway
  const domeDrum = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.15, 0.9, 20), stuccoMat);
  domeDrum.position.set(0, 9.3, 0);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.05, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    goldMat
  );
  dome.position.set(0, 9.6, 0);
  dome.castShadow = true;
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 1.6, 8), goldMat);
  spire.position.set(0, 12.2, 0);
  const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 8, 16, Math.PI * 1.45), goldMat);
  crescent.position.set(0, 13.05, 0);
  crescent.rotation.z = Math.PI * 0.65;
  archGroup.add(domeDrum, dome, spire, crescent);
  group.add(archGroup);

  // Academic Main Building Facade behind the gate
  const mainBldg = new THREE.Group();
  mainBldg.position.set(0, 0, -24);
  const hall = new THREE.Mesh(new THREE.BoxGeometry(36, 9.5, 11), stuccoMat);
  hall.position.y = 4.75;
  hall.castShadow = true;
  hall.receiveShadow = true;
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(37, 0.85, 11.6), greenArchMat);
  cornice.position.y = 9.7;
  const mainDome = new THREE.Mesh(
    new THREE.SphereGeometry(3.8, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
    greenArchMat
  );
  mainDome.position.set(0, 10.1, 0);
  const mainFinial = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.8, 8), goldMat);
  mainFinial.position.set(0, 14.4, 0);
  mainBldg.add(hall, cornice, mainDome, mainFinial);

  // Colonnade windows
  const winMat = new THREE.MeshStandardMaterial({ color: '#1b362b', roughness: 0.25, metalness: 0.4 });
  for (let i = -5; i <= 5; i++) {
    const wx = i * 3.0;
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.4, 0.14), winMat);
    win.position.set(wx, 6.2, 5.54);
    const winLow = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.6, 0.14), winMat);
    winLow.position.set(wx, 2.6, 5.54);
    mainBldg.add(win, winLow);
  }
  group.add(mainBldg);
  for (let cx = -16; cx <= 16; cx += 4) {
    colliders.push({ x: cx, z: -20, r: 2.2 });
  }

  // Ornamental campus fountain & benches
  const fountain = new THREE.Group();
  fountain.position.set(0, 0, -13);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.72, 20), stuccoMat);
  basin.position.y = 0.36;
  basin.castShadow = true;
  const fWater = new THREE.Mesh(
    new THREE.CylinderGeometry(2.25, 2.25, 0.15, 20),
    new THREE.MeshStandardMaterial({ color: '#2b8a8e', roughness: 0.1, metalness: 0.3 })
  );
  fWater.position.y = 0.68;
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 1.5, 12), greenArchMat);
  spout.position.y = 1.25;
  fountain.add(basin, fWater, spout);
  group.add(fountain);
  colliders.push({ x: 0, z: -13, r: 2.9 });

  // Waiting wooden benches
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodPlank, roughness: 0.8 });
  [
    [-11, 6, 0],
    [-15, -4, Math.PI / 2],
    [11, 2, -Math.PI / 2],
  ].forEach(([bx, bz, rot]) => {
    const bench = new THREE.Group();
    bench.position.set(bx, 0, bz);
    bench.rotation.y = rot;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.62), woodMat);
    seat.position.y = 0.5;
    seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.12), woodMat);
    back.position.set(0, 0.82, -0.26);
    const lLeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.56), greenArchMat);
    lLeg.position.set(-1.1, 0.25, 0);
    const rLeg = lLeg.clone();
    rLeg.position.x = 1.1;
    bench.add(seat, back, lLeg, rLeg);
    group.add(bench);
  });

  // Campus garden lamp posts
  [
    [-9, 10],
    [9, 10],
    [-9, 1],
    [9, 1],
    [-13, -10],
    [13, -10],
  ].forEach(([lx, lz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.6, 8), greenArchMat);
    pole.position.set(lx, 1.8, lz);
    pole.castShadow = true;
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#fff0c4', emissive: '#e5a934', emissiveIntensity: 1.2 })
    );
    bulb.position.set(lx, 3.7, lz);
    group.add(pole, bulb);
    colliders.push({ x: lx, z: lz, r: 0.35 });
  });

  // Coconut palms & tropical trees framing the university perimeter
  const palmSpots: [number, number, number][] = [
    [-20, 4, 1.05],
    [-22, 18, 0.95],
    [22, 18, 1.08],
    [21, -2, 0.92],
    [-21, -12, 1.12],
    [22, -14, 1.0],
    [-14, 26, 0.9],
    [14, 26, 1.0],
  ];
  palmSpots.forEach(([x, z, s]) => {
    const p = createCoconutPalm(s);
    p.position.set(x, groundHeightAt('campus', x, z), z);
    group.add(p);
    colliders.push({ x, z, r: 0.55 });
  });

  const treeSpots: [number, number, number, string][] = [
    [-28, -2, 1.2, '#2d5c25'],
    [28, 4, 1.15, '#356a2c'],
    [-26, -24, 1.35, '#264d21'],
    [26, -24, 1.3, '#2f5f28'],
    [-32, 22, 1.2, '#3a6f2e'],
    [32, 22, 1.25, '#2c5925'],
    [0, 38, 1.3, '#2c5c26'],
    [-18, 36, 1.15, '#386b2e'],
    [18, 36, 1.22, '#274f21'],
    [-38, -14, 1.4, '#244a1f'],
    [38, -14, 1.45, '#2d5c25'],
    [-24, 11, 0.9, '#8c3b28'], // Gulmohar flowering accent
    [24, 25, 0.95, '#9b442b'],
  ];
  treeSpots.forEach(([x, z, s, c]) => {
    const t = createRainforestTree(s, c);
    t.position.set(x, groundHeightAt('campus', x, z), z);
    group.add(t);
    colliders.push({ x, z, r: 0.7 });
  });

  // Wooden Wayanad trail signpost near the coach
  const signPost = new THREE.Group();
  signPost.position.set(6.5, 0, 10.5);
  const spPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.8, 8), woodMat);
  spPole.position.y = 1.4;
  const spBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.65, 0.12),
    new THREE.MeshStandardMaterial({ map: textures.roadSign, roughness: 0.7 })
  );
  spBoard.position.y = 2.5;
  signPost.add(spPole, spBoard);
  group.add(signPost);

  // Scenic campus students waiting near the bus (no nameplates, strictly ambient scenery)
  const waitingStudents: { x: number; z: number; yaw: number; preset: number }[] = [
    { x: 5.8, z: 16.5, yaw: 0.7, preset: 0 },
    { x: 4.5, z: 17.6, yaw: 1.0, preset: 1 },
    { x: -4.2, z: 6.2, yaw: 0.25, preset: 3 },
  ];
  const npcRigs = waitingStudents.map((ws) => {
    const rig = createCharacterRig(CHARACTER_PRESETS[ws.preset], textures.contactShadow, null);
    rig.group.position.set(ws.x, 0, ws.z);
    rig.group.rotation.y = ws.yaw;
    group.add(rig.group);
    return rig;
  });

  addZoneInteractables('campus', group, textures, colliders, relicMeshes);

  for (let i = 0; i < 6; i++) {
    const c = createSoftCloud(1.3 + (i % 2) * 0.4);
    c.position.set(-55 + i * 24, 34 + (i % 3) * 4, -35 + (i % 2) * 28);
    group.add(c);
    clouds.push(c);
  }

  return {
    id: 'campus',
    group,
    colliders,
    relicMeshes,
    waterShaders: [],
    clouds,
    update: (elapsed, dt) => {
      npcRigs.forEach((r) => r.updateAnim(dt, 'idle', elapsed));
      clouds.forEach((c, idx) => {
        c.position.x += dt * (0.9 + (idx % 3) * 0.3);
        if (c.position.x > 95) c.position.x = -95;
      });
    },
  };
}

// ---------------------------------------------------------------------------
// 2. EDAKKAL CAVES
// ---------------------------------------------------------------------------
export function buildEdakkalZone(textures: TextureBundle): BuiltZone {
  const group = new THREE.Group();
  const colliders: CircleCollider[] = [];
  const relicMeshes = new Map<string, THREE.Group>();
  const clouds: THREE.Object3D[] = [];

  const terrain = buildTerrainMesh('edakkal', 220, 72, textures, (x, y, z, out) => {
    const isTrail = Math.abs(x) < 4.5 && z > -22 && z < 34;
    if (isTrail) {
      out.set('#b88966');
    } else if (y > 9) {
      out.set('#6d695e');
    } else if (z > 29 && Math.abs(x) < 20) {
      out.set('#80796d');
    } else {
      out.set('#8ea878');
    }
  });
  group.add(terrain);

  // Parking pad asphalt
  const pad = new THREE.Mesh(
    new THREE.PlaneGeometry(32, 12),
    new THREE.MeshStandardMaterial({ map: textures.asphalt, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(-4, 0.06, 36);
  pad.receiveShadow = true;
  group.add(pad);

  const graniteMat = new THREE.MeshStandardMaterial({ map: textures.granite, roughness: 0.92, metalness: 0.04 });
  const darkCaveMat = new THREE.MeshStandardMaterial({ map: textures.granite, color: '#403a32', roughness: 0.96 });
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodPlank, roughness: 0.85 });

  // Stone stairway & timber handrail climbing toward the cleft entrance
  for (let i = 0; i < 18; i++) {
    const sz = 28 - i * 1.45;
    const sy = groundHeightAt('edakkal', 0, sz);
    const step = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.36, 1.4), graniteMat);
    step.position.set(0, sy - 0.08, sz);
    step.receiveShadow = true;
    step.castShadow = true;
    group.add(step);

    if (i % 3 === 0) {
      for (const side of [-2.4, 2.4]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 7), woodMat);
        post.position.set(side, sy + 0.55, sz);
        group.add(post);
      }
    }
  }

  // Towering Split Granite Cleft Walls (Edakkal's iconic "Stone in Between")
  const leftWall = new THREE.Mesh(new THREE.DodecahedronGeometry(9.5, 2), graniteMat);
  leftWall.scale.set(0.85, 1.75, 1.85);
  leftWall.position.set(-10.2, 11.5, -6.5);
  leftWall.rotation.set(0.08, 0.18, -0.14);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;

  const rightWall = new THREE.Mesh(new THREE.DodecahedronGeometry(9.8, 2), graniteMat);
  rightWall.scale.set(0.85, 1.8, 1.9);
  rightWall.position.set(10.5, 11.8, -6.5);
  rightWall.rotation.set(-0.06, -0.22, 0.16);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;

  // Giant wedged keystone boulder overhead forming the cave roof!
  const keystone = new THREE.Mesh(new THREE.DodecahedronGeometry(8.6, 2), darkCaveMat);
  keystone.scale.set(1.25, 0.72, 1.65);
  keystone.position.set(0.2, 15.6, -7.2);
  keystone.rotation.set(0.12, 0.08, -0.09);
  keystone.castShadow = true;
  keystone.receiveShadow = true;

  // Back wall closing off the cavern smoothly
  const backCliff = new THREE.Mesh(new THREE.DodecahedronGeometry(11.5, 2), darkCaveMat);
  backCliff.scale.set(1.45, 1.5, 0.75);
  backCliff.position.set(0, 12.2, -21.5);
  backCliff.receiveShadow = true;

  group.add(leftWall, rightWall, keystone, backCliff);

  // Add rock colliders along cave walls (leaving wide walkable central cleft!)
  for (let cz = -20; cz <= 4; cz += 4) {
    colliders.push({ x: -7.6, z: cz, r: 2.3 });
    colliders.push({ x: 7.6, z: cz, r: 2.3 });
  }
  for (let cx = -7; cx <= 7; cx += 3.5) {
    colliders.push({ x: cx, z: -19.5, r: 2.5 });
  }

  // Famous Ancient Neolithic Petroglyph Panels inside the cave walls
  const petroMat = new THREE.MeshStandardMaterial({
    map: textures.petroglyph,
    roughness: 0.88,
    metalness: 0.02,
    emissive: '#382a1a',
    emissiveIntensity: 0.25,
  });

  const leftPetro = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 5.4), petroMat);
  leftPetro.position.set(-4.95, 7.6, -7.5);
  leftPetro.rotation.y = Math.PI * 0.48;
  const rightPetro = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 5.4), petroMat);
  rightPetro.position.set(4.95, 7.6, -7.2);
  rightPetro.rotation.y = -Math.PI * 0.48;
  const backPetro = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 4.4), petroMat);
  backPetro.position.set(0, 7.6, -15.2);
  group.add(leftPetro, rightPetro, backPetro);

  // Warm ambient cavern fill light to highlight petroglyphs
  const caveLight = new THREE.PointLight('#ffdca0', 22, 26, 1.5);
  caveLight.position.set(0, 10.5, -8.5);
  group.add(caveLight);

  // Subtle sunlit ray shaft entering the cleft gap
  const rayMat = new THREE.MeshBasicMaterial({
    color: '#ffe9b8',
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rayCone = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 4.8, 13, 12, 1, true), rayMat);
  rayCone.position.set(0.4, 9.8, -6.5);
  rayCone.rotation.z = 0.14;
  group.add(rayCone);

  // Scenic rock boulders & Ambukuthi lush trees
  [
    [-16, 16, 2.2],
    [15, 19, 2.5],
    [-19, 6, 3.1],
    [18, 8, 2.9],
    [12, 26, 1.8],
    [-14, 24, 1.7],
  ].forEach(([bx, bz, r]) => {
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), graniteMat);
    const by = groundHeightAt('edakkal', bx, bz);
    boulder.position.set(bx, by + r * 0.35, bz);
    boulder.scale.set(1.2, 0.78, 1.0);
    boulder.castShadow = true;
    boulder.receiveShadow = true;
    group.add(boulder);
    colliders.push({ x: bx, z: bz, r: r * 0.85 });
  });

  for (let i = 0; i < 24; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (11 + (i % 5) * 6.5) + Math.sin(i * 2.1) * 3;
    const z = 34 - i * 2.6;
    if (Math.abs(x) < 9 && z < 6 && z > -22) continue;
    const t = createRainforestTree(0.95 + (i % 3) * 0.25, i % 3 === 0 ? '#244e21' : '#35662b');
    t.position.set(x, groundHeightAt('edakkal', x, z), z);
    group.add(t);
    if (Math.hypot(x, z) < 35) colliders.push({ x, z, r: 0.7 });
  }

  addZoneInteractables('edakkal', group, textures, colliders, relicMeshes);

  for (let i = 0; i < 7; i++) {
    const c = createSoftCloud(1.5 + (i % 2) * 0.5);
    c.position.set(-65 + i * 22, 32 + (i % 3) * 4, -22 + (i % 2) * 26);
    group.add(c);
    clouds.push(c);
  }

  return {
    id: 'edakkal',
    group,
    colliders,
    relicMeshes,
    waterShaders: [],
    clouds,
    update: (_elapsed, dt) => {
      clouds.forEach((c, idx) => {
        c.position.x += dt * (0.8 + (idx % 3) * 0.35);
        if (c.position.x > 95) c.position.x = -95;
      });
    },
  };
}

// ---------------------------------------------------------------------------
// 3. KURUVA ISLANDS
// ---------------------------------------------------------------------------
export function buildKuruvaZone(textures: TextureBundle): BuiltZone {
  const group = new THREE.Group();
  const colliders: CircleCollider[] = [];
  const relicMeshes = new Map<string, THREE.Group>();
  const clouds: THREE.Object3D[] = [];

  const terrain = buildTerrainMesh('kuruva', 200, 76, textures, (x, y, z, out) => {
    const r = kuruvaRiverMask(x, z);
    if (r > 0.22) {
      out.set('#69604d'); // Wet sandy riverbed
    } else if (y < 0.48) {
      out.set('#a89b79'); // Shoreline pebbles/sand
    } else {
      out.set('#7fa368'); // Lush evergreen island moss
    }
  });
  group.add(terrain);

  // Animated GLSL River Water
  const riverMat = createWaterShaderMaterial('#0e4d4f', '#2d9387');
  const waterPlane = new THREE.Mesh(new THREE.PlaneGeometry(180, 180, 32, 32), riverMat);
  waterPlane.rotation.x = -Math.PI / 2;
  waterPlane.position.y = KURUVA_WATER_LEVEL;
  group.add(waterPlane);

  // Small scenic waterfall cascading into the northern river pool
  const waterfallTex = createWaterfallTexture();
  const cliffBack = new THREE.Mesh(
    new THREE.DodecahedronGeometry(9.5, 1),
    new THREE.MeshStandardMaterial({ map: textures.granite, roughness: 0.92 })
  );
  cliffBack.scale.set(1.8, 1.35, 0.9);
  cliffBack.position.set(0, 4.8, -36);
  group.add(cliffBack);

  const fallMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 11.5),
    new THREE.MeshBasicMaterial({ map: waterfallTex, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  fallMesh.position.set(0, 5.2, -29.2);
  group.add(fallMesh);

  const mistPool = new THREE.Mesh(
    new THREE.CircleGeometry(5.5, 20),
    new THREE.MeshBasicMaterial({ color: '#e6f5f7', transparent: true, opacity: 0.34, depthWrite: false })
  );
  mistPool.rotation.x = -Math.PI / 2;
  mistPool.position.set(0, 0.08, -28);
  group.add(mistPool);

  // Build Wooden Arched Footbridges connecting mainland -> center island -> east island
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodPlank, roughness: 0.82 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#5c4223', roughness: 0.92 });

  const buildBridge = (xStart: number, xEnd: number, zCenter: number, archH: number) => {
    const segs = 16;
    const width = 3.8;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const tm = (t0 + t1) / 2;
      const x = THREE.MathUtils.lerp(xStart, xEnd, tm);
      const y = 0.72 + Math.sin(tm * Math.PI) * archH;
      const plankLen = (xEnd - xStart) / segs + 0.08;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(plankLen, 0.22, width), woodMat);
      plank.position.set(x, y, zCenter);
      plank.castShadow = true;
      plank.receiveShadow = true;
      group.add(plank);

      if (i % 3 === 0 || i === segs - 1) {
        for (const sz of [-width / 2 + 0.12, width / 2 - 0.12]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.35, 7), ropeMat);
          post.position.set(x, y + 0.68, zCenter + sz);
          group.add(post);
        }
      }
    }
    // Side rope handrails
    for (const sz of [-width / 2 + 0.12, width / 2 - 0.12]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        pts.push(
          new THREE.Vector3(
            THREE.MathUtils.lerp(xStart, xEnd, t),
            0.72 + Math.sin(t * Math.PI) * archH + 1.18,
            zCenter + sz
          )
        );
      }
      const rope = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.055, 6, false),
        ropeMat
      );
      group.add(rope);
    }
  };

  buildBridge(-23, -4, 1.5, 1.15);
  buildBridge(5, 19, -3.0, 0.95);

  // Small wooden raft dock on west shore
  const dock = new THREE.Mesh(new THREE.BoxGeometry(6, 0.24, 3.6), woodMat);
  dock.position.set(-20.2, 0.55, 8.2);
  dock.receiveShadow = true;
  group.add(dock);

  // Parking pad on west road edge
  const pad = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 24),
    new THREE.MeshStandardMaterial({ map: textures.asphalt, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(-34, 0.62, -10);
  pad.receiveShadow = true;
  group.add(pad);

  // Dense lush Bamboo Groves across islands
  const bambooCoords: [number, number][] = [
    [-25, 16], [-27, -14], [-24, 22], [-3, 14], [3, -12], [-2, -18],
    [4, 8], [22, 4], [25, -8], [21, 18], [28, 11], [23, -18], [-29, -2],
    [1, 19], [-28, 22],
  ];
  bambooCoords.forEach(([bx, bz]) => {
    if (kuruvaRiverMask(bx, bz) > 0.16) return;
    const cl = createBambooCluster(textures, 7.5 + Math.random() * 2.5);
    cl.position.set(bx, groundHeightAt('kuruva', bx, bz), bz);
    group.add(cl);
    colliders.push({ x: bx, z: bz, r: 1.0 });
  });

  // Evergreen rainforest trees around outer perimeter & islands
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const dist = 36 + (i % 3) * 11;
    const x = Math.cos(a) * dist;
    const z = Math.sin(a) * dist;
    if (kuruvaRiverMask(x, z) > 0.18) continue;
    const t = createRainforestTree(1.0 + (i % 3) * 0.25, i % 2 === 0 ? '#224d23' : '#2f642c');
    t.position.set(x, groundHeightAt('kuruva', x, z), z);
    group.add(t);
  }

  addZoneInteractables('kuruva', group, textures, colliders, relicMeshes);

  for (let i = 0; i < 6; i++) {
    const c = createSoftCloud(1.3);
    c.position.set(-55 + i * 22, 30 + (i % 3) * 3, -25 + (i % 2) * 30);
    group.add(c);
    clouds.push(c);
  }

  return {
    id: 'kuruva',
    group,
    colliders,
    relicMeshes,
    waterShaders: [riverMat],
    clouds,
    waterfallTex,
    update: (elapsed, dt) => {
      riverMat.uniforms.uTime.value = elapsed;
      if (waterfallTex) {
        waterfallTex.offset.y = -elapsed * 0.85;
      }
      clouds.forEach((c, idx) => {
        c.position.x += dt * (0.75 + (idx % 2) * 0.35);
        if (c.position.x > 95) c.position.x = -95;
      });
    },
  };
}

// ---------------------------------------------------------------------------
// 4. CHEMBRA PEAK & HEART-SHAPED LAKE (HRIDAYA SARAS)
// ---------------------------------------------------------------------------
export function buildChembraZone(textures: TextureBundle): BuiltZone {
  const group = new THREE.Group();
  const colliders: CircleCollider[] = [];
  const relicMeshes = new Map<string, THREE.Group>();
  const clouds: THREE.Object3D[] = [];

  const terrain = buildTerrainMesh('chembra', 240, 84, textures, (x, y, z, out) => {
    const trailX = Math.sin((z - 10) * 0.08) * 11.5;
    const isTrail = z > -22 && z < 46 && Math.abs(x - trailX) < 2.2;
    const heart = chembraHeartLakeDepth(x, z);
    if (heart > 0) {
      out.set('#3d5e58'); // Deep submerged tarn bed
    } else if (isTrail) {
      out.set('#b9906c'); // Mountain trekking path
    } else if (y > 22) {
      out.set('#4c6b42'); // Alpine mist ridge
    } else if (y > 12) {
      out.set('#6f9654'); // Bright highland shola meadow
    } else {
      out.set('#567d3f');
    }
  });
  group.add(terrain);

  // Iconic Heart-Shaped Lake (Hridaya Saras) water plane
  const lakeShape = new THREE.Shape();
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3) * 0.72;
    const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.72;
    if (i === 0) lakeShape.moveTo(hx, hy);
    else lakeShape.lineTo(hx, hy);
  }
  const lakeGeo = new THREE.ShapeGeometry(lakeShape, 24);
  const lakeMat = createWaterShaderMaterial('#0b4f6c', '#38a3a5');
  const lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
  lakeMesh.rotation.x = -Math.PI / 2;
  lakeMesh.position.set(0, CHEMBRA_LAKE_LEVEL, 4.0);
  group.add(lakeMesh);

  // Parking pad at trailhead
  const pad = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 12),
    new THREE.MeshStandardMaterial({ map: textures.asphalt, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(6, 0.22, 46);
  pad.receiveShadow = true;
  group.add(pad);

  // Summit Viewpoint Pavilion overlooking the Heart Lake
  const pavGroup = new THREE.Group();
  const pavY = groundHeightAt('chembra', 0, -21);
  pavGroup.position.set(0, pavY, -21);
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodPlank, roughness: 0.82 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#134a31', roughness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#dba62c', roughness: 0.3, metalness: 0.75 });

  const deck = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 0.5, 8), woodMat);
  deck.position.y = 0.25;
  deck.receiveShadow = true;
  pavGroup.add(deck);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 8), woodMat);
    post.position.set(Math.cos(a) * 3.5, 2.0, Math.sin(a) * 3.5);
    post.castShadow = true;
    pavGroup.add(post);
  }
  const pavRoof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.1, 8), roofMat);
  pavRoof.position.y = 4.65;
  pavRoof.castShadow = true;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), goldMat);
  finial.position.y = 5.85;
  pavGroup.add(pavRoof, finial);
  group.add(pavGroup);

  // Trekking trail wooden guide posts leading from trailhead up past the heart lake to summit
  for (let z = 36; z >= -18; z -= 6.5) {
    const tx = Math.sin((z - 10) * 0.08) * 11.5;
    if (chembraHeartLakeDepth(tx, z) > 0) continue;
    const ty = groundHeightAt('chembra', tx, z);
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.15, 0.18), woodMat);
    marker.position.set(tx + 2.2, ty + 0.52, z);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.22), goldMat);
    cap.position.set(tx + 2.2, ty + 1.1, z);
    group.add(marker, cap);
  }

  // Enormous dramatic distant Western Ghats peak silhouettes
  const peakMat = new THREE.MeshStandardMaterial({ color: '#2b4f39', roughness: 0.96 });
  [
    [-46, -54, 28, 34],
    [48, -58, 30, 38],
    [0, -78, 36, 42],
    [-68, -12, 24, 26],
    [68, -16, 26, 28],
  ].forEach(([px, pz, r, h]) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), peakMat);
    cone.position.set(px, h * 0.42 + 6, pz);
    cone.rotation.y = px * 0.05;
    group.add(cone);
  });

  // Highland trees flanking the lower slopes
  for (let i = 0; i < 20; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (16 + (i % 4) * 7.5);
    const z = 40 - i * 3.4;
    if (chembraHeartLakeDepth(x, z) > 0) continue;
    const t = createRainforestTree(0.85 + (i % 3) * 0.28, i % 2 === 0 ? '#2b592c' : '#3a6f35');
    t.position.set(x, groundHeightAt('chembra', x, z), z);
    group.add(t);
  }

  // Drifting low mountain clouds sweeping across the valley ridges
  for (let i = 0; i < 12; i++) {
    const c = createSoftCloud(1.8 + (i % 3) * 0.65);
    c.position.set(-75 + (i % 6) * 28, 17 + (i % 4) * 5.5, -35 + Math.floor(i / 6) * 44);
    group.add(c);
    clouds.push(c);
  }

  addZoneInteractables('chembra', group, textures, colliders, relicMeshes);

  return {
    id: 'chembra',
    group,
    colliders,
    relicMeshes,
    waterShaders: [lakeMat],
    clouds,
    update: (elapsed, dt) => {
      lakeMat.uniforms.uTime.value = elapsed;
      clouds.forEach((c, idx) => {
        c.position.x += dt * (1.2 + (idx % 3) * 0.45);
        if (c.position.x > 105) c.position.x = -105;
      });
    },
  };
}

// ---------------------------------------------------------------------------
// 5. SCENIC GHAT ROAD TRAVEL SCENE (Played while riding the tourist bus!)
// ---------------------------------------------------------------------------
export interface GhatRoadScene {
  group: THREE.Group;
  update: (elapsed: number, dt: number) => void;
}

export function buildGhatRoadScene(textures: TextureBundle): GhatRoadScene {
  const group = new THREE.Group();

  // Endless scrolling asphalt highway ribbon
  const roadMat = new THREE.MeshStandardMaterial({ map: textures.asphalt, roughness: 0.86 });
  const roadTex = textures.asphalt;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 180), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0.02;
  road.receiveShadow = true;
  group.add(road);

  // Rolling lush hillside terrain flanking the mountain road
  const hillGeo = new THREE.PlaneGeometry(240, 200, 48, 40);
  hillGeo.rotateX(-Math.PI / 2);
  const pos = hillGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let y = -0.08;
    if (x < -8) y = Math.pow((-8 - x) * 0.12, 1.45) * 4.2 + Math.sin(z * 0.08) * 2.5;
    if (x > 8) y = -Math.pow((x - 8) * 0.1, 1.3) * 2.2 + Math.cos(z * 0.07) * 1.4;
    pos.setY(i, y);
  }
  hillGeo.computeVertexNormals();
  const hill = new THREE.Mesh(
    hillGeo,
    new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 0.95 })
  );
  hill.receiveShadow = true;
  group.add(hill);

  // Guardrails along valley drop-off
  const railMat = new THREE.MeshStandardMaterial({ color: '#cfd4d6', roughness: 0.35, metalness: 0.72 });
  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 180), railMat);
  railL.position.set(-7.1, 0.65, 0);
  const railR = railL.clone();
  railR.position.x = 7.1;
  group.add(railL, railR);

  // Scrolling roadside trees
  const scrollingTrees: THREE.Object3D[] = [];
  for (let i = 0; i < 28; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (9.5 + (i % 4) * 4.2);
    const z = -90 + (i / 28) * 180;
    const tree = i % 3 === 0 ? createCoconutPalm(0.95) : createRainforestTree(1.0 + (i % 2) * 0.3, '#2b5d25');
    const ty = side < 0 ? Math.pow((-8 - x) * 0.12, 1.45) * 3.8 : -Math.pow((x - 8) * 0.1, 1.3) * 1.8;
    tree.position.set(x, ty, z);
    group.add(tree);
    scrollingTrees.push(tree);
  }

  // Distant valley mountain peaks
  const peakMat = new THREE.MeshStandardMaterial({ color: '#274938', roughness: 0.96 });
  for (let i = 0; i < 6; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(28, 44, 7), peakMat);
    cone.position.set(58 + (i % 2) * 24, 14, -100 + i * 42);
    group.add(cone);
  }

  const clouds: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const c = createSoftCloud(1.9);
    c.position.set(-40 + i * 24, 24 + (i % 3) * 4, -60 + i * 22);
    group.add(c);
    clouds.push(c);
  }

  return {
    group,
    update: (_elapsed, dt) => {
      const speed = 22;
      roadTex.offset.y -= dt * (speed / 30);
      scrollingTrees.forEach((t) => {
        t.position.z -= dt * speed;
        if (t.position.z < -90) t.position.z += 180;
      });
      clouds.forEach((c) => {
        c.position.z -= dt * 4.5;
        if (c.position.z < -90) c.position.z += 180;
      });
    },
  };
}
