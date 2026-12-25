import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  AnimState,
  BoatState,
  BusState,
  CameraMode,
  GameSettings,
  HudSnapshot,
  InteractPrompt,
  PlayerState,
  WeatherId,
  ZoneId,
} from './types';
import {
  CHARACTER_PRESETS,
  DESTINATIONS,
  PHOTO_SPOTS,
  PLAQUES,
  RELICS,
  chembraHeartLakeDepth,
  groundHeightAt,
  isOnKuruvaBridge,
  kuruvaRiverMask,
} from './worldData';
import { createProceduralTextures, type TextureBundle } from './textures';
import {
  createBambooRaft,
  createCharacterRig,
  createTouristBus,
  type CharacterRig,
  type RaftRig,
  type TouristBusRig,
} from './models';
import {
  buildCampusZone,
  buildChembraZone,
  buildEdakkalZone,
  buildGhatRoadScene,
  buildKuruvaZone,
  type BuiltZone,
  type GhatRoadScene,
} from './worlds';
import { TripAudio } from './audio';

// Module-scoped reusable math helpers (zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onInteract: (prompt: InteractPrompt) => void;
  onMissionComplete: (missionId: string, label: string) => void;
  onLocalPlayerEmit: (payload: {
    zone: ZoneId;
    x: number;
    y: number;
    z: number;
    yaw: number;
    anim: AnimState;
    seatedInBus: boolean;
    seatIndex: number;
    inBoat: boolean;
  }) => void;
  onBoatEmit: (payload: { x: number; z: number; yaw: number; driving: boolean }) => void;
  onReady: () => void;
  onContextLost: (lost: boolean) => void;
}

export class WayanadGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fillLight!: THREE.DirectionalLight;
  private isSoftwareGl = false;

  private textures!: TextureBundle;
  private zones: Record<ZoneId, BuiltZone>;
  private ghatRoad!: GhatRoadScene;
  private busRig!: TouristBusRig;
  private raftRig!: RaftRig;
  private localRig!: CharacterRig;
  private remoteRigs = new Map<string, { rig: CharacterRig; target: PlayerState; presetId: string }>();
  private rainPoints!: THREE.Points;
  private audio = new TripAudio();

  private activeZone: ZoneId = 'campus';
  private inMenu = true;
  private cameraMode: CameraMode = 'third';
  private settings: GameSettings;
  private playerName = 'Student';
  private presetId = CHARACTER_PRESETS[0].id;
  private collectedRelics = new Set<string>();
  private completedMissions = new Set<string>();

  // Player physics state
  private px = 0;
  private py = 0;
  private pz = 18;
  private vy = 0;
  private onGround = true;
  private yaw = Math.PI;
  private camYaw = Math.PI;
  private camPitch = 0.24;
  private stamina = 100;
  private animState: AnimState = 'idle';
  private seatedInBus = false;
  private seatIndex = 0;
  private inBoat = false;

  // Bus & Boat synchronized state
  private busState: BusState = {
    zone: 'campus',
    travelling: false,
    fromZone: 'campus',
    toZone: 'campus',
    progress: 0,
    startedAt: 0,
    durationMs: 14000,
    doorOpen: true,
    hornSeq: 0,
  };
  private lastHornSeq = 0;
  private boatState: BoatState = { x: -14, z: 8, yaw: 0.4, driverId: null };
  private boatMovedLocally = false;

  // Input state
  private keys: Record<string, boolean> = {};
  private joystick = { x: 0, y: 0 };
  private mobileRun = false;
  private pointerDown = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private touchLookId: number | null = null;
  private lastTouchX = 0;
  private lastTouchY = 0;

  // Loop & timers
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;
  private netEmitAccum = 0;
  private currentPrompt: InteractPrompt | null = null;
  private busTravelCamExterior = false;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.settings = initialSettings;
    this.callbacks = callbacks;
    this.zones = {} as Record<ZoneId, BuiltZone>;

    this.initRenderer();
    this.initScene();
    this.bindEvents();
    this.callbacks.onReady();
    this.lastTime = performance.now();
    this.tick();
  }

  private detectSoftwareGl(): boolean {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private initRenderer() {
    this.isSoftwareGl = this.detectSoftwareGl();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.quality !== 'mobile',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    const maxDpr = this.isSoftwareGl ? 1 : this.settings.quality === 'mobile' ? 1.25 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.quality === 'high';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.callbacks.onContextLost(true);
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.callbacks.onContextLost(false);
    });
  }

  private initScene() {
    this.scene = new THREE.Scene();

    // Studio procedural environment reflection map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      60,
      (this.container.clientWidth || window.innerWidth) / Math.max(1, this.container.clientHeight || window.innerHeight),
      0.2,
      360
    );

    // Warm/cool outdoor three-point rig
    this.sunLight = new THREE.DirectionalLight('#fff0d1', 2.1);
    this.sunLight.position.set(42, 68, 38);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 180;
    const d = 48;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight('#9bd0f0', '#3d5232', 0.95);
    this.scene.add(this.hemiLight);

    this.fillLight = new THREE.DirectionalLight('#8ec5e8', 0.45);
    this.fillLight.position.set(-40, 28, -32);
    this.scene.add(this.fillLight);

    // Generate all procedural PBR textures
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Build all 4 Wayanad destinations + Ghat Road travel scene
    this.zones = {
      campus: buildCampusZone(this.textures),
      edakkal: buildEdakkalZone(this.textures),
      kuruva: buildKuruvaZone(this.textures),
      chembra: buildChembraZone(this.textures),
    };
    Object.values(this.zones).forEach((z) => {
      z.group.visible = z.id === 'campus';
      this.scene.add(z.group);
    });

    this.ghatRoad = buildGhatRoadScene(this.textures);
    this.ghatRoad.group.visible = false;
    this.scene.add(this.ghatRoad.group);

    // Tourist Bus (moves between active zone parking & ghat road!)
    this.busRig = createTouristBus(this.textures);
    this.placeBusAtZone('campus');
    this.scene.add(this.busRig.group);

    // Bamboo Raft (in Kuruva Islands)
    this.raftRig = createBambooRaft(this.textures);
    this.raftRig.group.position.set(this.boatState.x, 0.08, this.boatState.z);
    this.raftRig.group.rotation.y = this.boatState.yaw;
    this.zones.kuruva.group.add(this.raftRig.group);

    // Local Player Rig
    const preset = CHARACTER_PRESETS.find((p) => p.id === this.presetId) || CHARACTER_PRESETS[0];
    this.localRig = createCharacterRig(preset, this.textures.contactShadow, null);
    this.scene.add(this.localRig.group);

    // Light rain particle system for Wayanad Rain weather preset (must exist before spawnInZone/applyWeather)
    const rainCount = 650;
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 60;
      rainPos[i * 3 + 1] = Math.random() * 28;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: '#c8dce8', size: 0.14, transparent: true, opacity: 0.55 })
    );
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);

    this.spawnInZone('campus');
    this.audio.setEnabled(this.settings.soundEnabled);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private placeBusAtZone(zone: ZoneId) {
    const d = DESTINATIONS[zone];
    const by = groundHeightAt(zone, d.busPosition.x, d.busPosition.z);
    this.busRig.group.position.set(d.busPosition.x, by, d.busPosition.z);
    this.busRig.group.rotation.y = d.busPosition.yaw;
  }

  public applyWeather(weather: WeatherId) {
    const palettes: Record<
      WeatherId,
      { sky: string; fog: number; sun: string; sunInt: number; sunPos: [number, number, number]; hemiSky: string; hemiInt: number }
    > = {
      morning: { sky: '#9ec6df', fog: 0.0085, sun: '#fff1d6', sunInt: 2.15, sunPos: [42, 68, 38], hemiSky: '#9ed2f0', hemiInt: 0.95 },
      golden: { sky: '#d9a473', fog: 0.01, sun: '#ffc880', sunInt: 2.35, sunPos: [58, 28, -32], hemiSky: '#e8b68c', hemiInt: 0.85 },
      mist: { sky: '#b8c9c7', fog: 0.019, sun: '#e6ece8', sunInt: 1.35, sunPos: [30, 56, 30], hemiSky: '#c6d6d4', hemiInt: 1.1 },
      rain: { sky: '#6f858f', fog: 0.021, sun: '#b8c8d1', sunInt: 0.95, sunPos: [20, 60, 20], hemiSky: '#7c929c', hemiInt: 0.95 },
    };
    const p = palettes[weather];
    this.scene.background = new THREE.Color(p.sky);
    const zoneFogBoost = this.activeZone === 'chembra' ? 1.25 : 1.0;
    this.scene.fog = new THREE.FogExp2(p.sky, p.fog * zoneFogBoost);
    this.sunLight.color.set(p.sun);
    this.sunLight.intensity = p.sunInt;
    this.sunLight.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);
    this.hemiLight.color.set(p.hemiSky);
    this.hemiLight.intensity = p.hemiInt;
    this.rainPoints.visible = weather === 'rain';
  }

  public updateSettings(next: GameSettings) {
    const prevQ = this.settings.quality;
    this.settings = next;
    this.audio.setEnabled(next.soundEnabled);
    this.applyWeather(next.weather);
    if (prevQ !== next.quality) {
      const maxDpr = this.isSoftwareGl ? 1 : next.quality === 'mobile' ? 1.25 : 2;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      this.renderer.shadowMap.enabled = !this.isSoftwareGl && next.quality === 'high';
    }
  }

  public setMenuMode(inMenu: boolean) {
    this.inMenu = inMenu;
    if (!inMenu) {
      this.audio.unlock();
      this.audio.setZone(this.activeZone);
    }
  }

  public setPlayerIdentity(name: string, presetId: string) {
    this.playerName = name;
    this.presetId = presetId;
    const preset = CHARACTER_PRESETS.find((p) => p.id === presetId) || CHARACTER_PRESETS[0];
    this.localRig.setPreset(preset);
  }

  public toggleCameraMode() {
    if (this.busState.travelling) {
      this.busTravelCamExterior = !this.busTravelCamExterior;
    } else {
      this.cameraMode = this.cameraMode === 'third' ? 'first' : 'third';
    }
    this.emitHudNow();
  }

  public setJoystick(x: number, y: number) {
    this.joystick.x = x;
    this.joystick.y = y;
  }

  public setMobileRun(active: boolean) {
    this.mobileRun = active;
  }

  public triggerJump() {
    if (!this.inMenu && !this.seatedInBus && !this.inBoat && this.onGround) {
      this.vy = 6.9;
      this.onGround = false;
    }
  }

  public triggerInteract() {
    if (this.inMenu) return;
    this.audio.unlock();
    if (this.currentPrompt) {
      this.callbacks.onInteract(this.currentPrompt);
    }
  }

  public playHorn() {
    this.audio.unlock();
    this.audio.playHorn();
  }

  public playChime() {
    this.audio.unlock();
    this.audio.playChime();
  }

  public playShutter() {
    this.audio.unlock();
    this.audio.playShutter();
  }

  public setCollectedRelics(ids: string[]) {
    this.collectedRelics = new Set(ids);
    Object.values(this.zones).forEach((z) => {
      z.relicMeshes.forEach((mesh, id) => {
        mesh.visible = !this.collectedRelics.has(id);
      });
    });
  }

  public setCompletedMissions(ids: string[]) {
    this.completedMissions = new Set(ids);
  }

  public spawnInZone(zone: ZoneId) {
    this.activeZone = zone;
    this.seatedInBus = false;
    this.inBoat = false;
    Object.values(this.zones).forEach((z) => {
      z.group.visible = z.id === zone;
    });
    this.ghatRoad.group.visible = false;
    this.busRig.group.visible = this.busState.zone === zone && !this.busState.travelling;
    if (this.busRig.group.visible) {
      this.placeBusAtZone(zone);
    }

    const d = DESTINATIONS[zone];
    this.px = d.spawn.x;
    this.pz = d.spawn.z;
    this.py = groundHeightAt(zone, this.px, this.pz);
    this.yaw = d.spawn.yaw;
    this.camYaw = d.spawn.yaw;
    this.camPitch = 0.24;
    this.vy = 0;
    this.onGround = true;
    this.localRig.group.visible = true;
    this.audio.setZone(zone);
    this.applyWeather(this.settings.weather);

    if (zone === 'edakkal' && !this.completedMissions.has('visit-edakkal')) {
      this.callbacks.onMissionComplete('visit-edakkal', 'Reached Edakkal Caves');
    } else if (zone === 'kuruva' && !this.completedMissions.has('visit-kuruva')) {
      this.callbacks.onMissionComplete('visit-kuruva', 'Arrived at Kuruva Islands');
    } else if (zone === 'chembra' && !this.completedMissions.has('visit-chembra')) {
      this.callbacks.onMissionComplete('visit-chembra', 'Reached Chembra Foothills');
    }
    this.emitHudNow();
  }

  public boardBus(seatIndex = 0) {
    if (this.busState.travelling) return;
    this.audio.unlock();
    this.seatedInBus = true;
    this.inBoat = false;
    this.seatIndex = seatIndex % this.busRig.seatOffsets.length;
    this.animState = 'sit';
    this.busTravelCamExterior = false;
    this.camYaw = 0.85;
    this.camPitch = 0.08;
    this.emitHudNow();
  }

  public exitBus() {
    if (this.busState.travelling) return;
    this.audio.unlock();
    this.seatedInBus = false;
    this.activeZone = this.busState.zone;
    Object.values(this.zones).forEach((z) => {
      z.group.visible = z.id === this.activeZone;
    });
    this.ghatRoad.group.visible = false;
    this.busRig.group.visible = true;
    this.placeBusAtZone(this.activeZone);
    this.busRig.doorWorldPos(_v1);
    this.px = _v1.x;
    this.pz = _v1.z;
    this.py = groundHeightAt(this.activeZone, this.px, this.pz);
    this.localRig.group.visible = true;
    this.emitHudNow();
  }

  public boardBoat() {
    if (this.activeZone !== 'kuruva') return;
    this.inBoat = true;
    this.seatedInBus = false;
    this.animState = 'sit';
    this.px = this.boatState.x;
    this.pz = this.boatState.z;
    this.py = 0.56;
    this.yaw = this.boatState.yaw;
    this.camYaw = this.boatState.yaw;
    this.audio.unlock();
    this.emitHudNow();
  }

  public exitBoat() {
    this.inBoat = false;
    // Place safely on nearest island bank
    const bankCandidates: [number, number][] = [
      [-21, 8.2],
      [-5, 6.0],
      [6.5, 4.0],
      [18.5, 3.0],
    ];
    let best = bankCandidates[0];
    let bestD = Infinity;
    for (const c of bankCandidates) {
      const dist = Math.hypot(this.boatState.x - c[0], this.boatState.z - c[1]);
      if (dist < bestD) {
        bestD = dist;
        best = c;
      }
    }
    this.px = best[0];
    this.pz = best[1];
    this.py = groundHeightAt('kuruva', this.px, this.pz);
    this.callbacks.onBoatEmit({ x: this.boatState.x, z: this.boatState.z, yaw: this.boatState.yaw, driving: false });
    this.emitHudNow();
  }

  public applyBusState(next: BusState) {
    const wasTravelling = this.busState.travelling;
    this.busState = { ...next };

    if (next.hornSeq > this.lastHornSeq) {
      this.lastHornSeq = next.hornSeq;
      if (!this.inMenu) this.audio.playHorn();
    }

    if (next.travelling) {
      this.audio.setBusEngine(this.seatedInBus);
      if (this.seatedInBus) {
        Object.values(this.zones).forEach((z) => (z.group.visible = false));
        this.ghatRoad.group.visible = true;
        this.busRig.group.visible = true;
        this.busRig.group.position.set(2.4, 0.04, 0);
        this.busRig.group.rotation.y = 0;
      } else {
        this.busRig.group.visible = false;
      }
    } else {
      this.audio.setBusEngine(false);
      this.ghatRoad.group.visible = false;
      if (wasTravelling && this.seatedInBus) {
        // Arrived! Switch scene to new destination while seated
        this.activeZone = next.zone;
        Object.values(this.zones).forEach((z) => (z.group.visible = z.id === next.zone));
        this.busRig.group.visible = true;
        this.placeBusAtZone(next.zone);
        if (next.zone === 'edakkal' && !this.completedMissions.has('visit-edakkal')) {
          this.callbacks.onMissionComplete('visit-edakkal', 'Reached Edakkal Caves');
        } else if (next.zone === 'kuruva' && !this.completedMissions.has('visit-kuruva')) {
          this.callbacks.onMissionComplete('visit-kuruva', 'Arrived at Kuruva Islands');
        } else if (next.zone === 'chembra' && !this.completedMissions.has('visit-chembra')) {
          this.callbacks.onMissionComplete('visit-chembra', 'Reached Chembra Foothills');
        }
      } else {
        Object.values(this.zones).forEach((z) => (z.group.visible = z.id === this.activeZone));
        this.busRig.group.visible = this.busState.zone === this.activeZone;
        if (this.busRig.group.visible) {
          this.placeBusAtZone(this.activeZone);
        }
      }
    }
    this.emitHudNow();
  }

  public applyBoatState(next: BoatState) {
    if (!this.inBoat) {
      this.boatState = { ...next };
    }
  }

  public syncRemotePlayers(players: PlayerState[], selfId: string | null) {
    const aliveIds = new Set<string>();
    for (const p of players) {
      if (p.id === selfId) continue;
      aliveIds.add(p.id);
      const existing = this.remoteRigs.get(p.id);
      if (!existing) {
        const preset = CHARACTER_PRESETS.find((pr) => pr.id === p.presetId) || CHARACTER_PRESETS[0];
        const rig = createCharacterRig(preset, this.textures.contactShadow, p.name);
        rig.group.position.set(p.x, p.y, p.z);
        rig.group.rotation.y = p.yaw;
        this.scene.add(rig.group);
        this.remoteRigs.set(p.id, { rig, target: { ...p }, presetId: p.presetId });
      } else {
        existing.target = { ...p };
        if (existing.presetId !== p.presetId) {
          const preset = CHARACTER_PRESETS.find((pr) => pr.id === p.presetId) || CHARACTER_PRESETS[0];
          existing.rig.setPreset(preset);
          existing.presetId = p.presetId;
        }
      }
    }

    for (const [id, entry] of this.remoteRigs) {
      if (!aliveIds.has(id)) {
        this.scene.remove(entry.rig.group);
        entry.rig.setNameplate(null);
        this.remoteRigs.delete(id);
      }
    }
  }

  public captureGroupPhoto(): string {
    this.audio.unlock();
    this.audio.playShutter();
    // Synchronously render right before toDataURL so buffer is crisp & non-blank
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('touchstart', this.onTouchStart, { passive: false });
    el.addEventListener('touchmove', this.onTouchMove, { passive: false });
    el.addEventListener('touchend', this.onTouchEnd);
  }

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keys[e.code] = true;
    if (this.inMenu) return;
    if (e.code === 'KeyC') {
      this.toggleCameraMode();
    } else if (e.code === 'KeyE') {
      this.triggerInteract();
    } else if (e.code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    this.pointerDown = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.audio.unlock();
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.pointerDown || this.inMenu || e.pointerType === 'touch') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    const sens = 0.0048 * this.settings.sensitivity;
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, -0.35, 1.15);
  };

  private onPointerUp = () => {
    this.pointerDown = false;
  };

  private onTouchStart = (e: TouchEvent) => {
    if (this.inMenu) return;
    this.audio.unlock();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      // Assign camera drag to touches outside joystick corner
      if (this.touchLookId === null && t.clientX > window.innerWidth * 0.28) {
        this.touchLookId = t.identifier;
        this.lastTouchX = t.clientX;
        this.lastTouchY = t.clientY;
      }
    }
  };

  private onTouchMove = (e: TouchEvent) => {
    if (this.touchLookId === null || this.inMenu) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.touchLookId) {
        const dx = t.clientX - this.lastTouchX;
        const dy = t.clientY - this.lastTouchY;
        this.lastTouchX = t.clientX;
        this.lastTouchY = t.clientY;
        const sens = 0.0062 * this.settings.sensitivity;
        this.camYaw -= dx * sens;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, -0.3, 1.05);
      }
    }
  };

  private onTouchEnd = (e: TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.touchLookId) {
        this.touchLookId = null;
      }
    }
  };

  private resolveCollisions(nx: number, nz: number): [number, number] {
    const zoneObj = this.zones[this.activeZone];
    const radiusLimit = DESTINATIONS[this.activeZone].mapRadius - 6;
    const distOrigin = Math.hypot(nx, nz);
    if (distOrigin > radiusLimit) {
      const s = radiusLimit / distOrigin;
      nx *= s;
      nz *= s;
    }

    // Circle colliders (pillars, cave walls, plaques, trees)
    const pRad = 0.55;
    for (const c of zoneObj.colliders) {
      const dx = nx - c.x;
      const dz = nz - c.z;
      const dist = Math.hypot(dx, dz);
      const minDist = c.r + pRad;
      if (dist < minDist && dist > 0.0001) {
        const push = (minDist - dist) / dist;
        nx += dx * push;
        nz += dz * push;
      }
    }

    // Parked tourist bus box approximation
    if (this.busRig.group.visible && !this.seatedInBus) {
      const bp = DESTINATIONS[this.activeZone].busPosition;
      const dx = nx - bp.x;
      const dz = nz - bp.z;
      const cos = Math.cos(-bp.yaw);
      const sin = Math.sin(-bp.yaw);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      const halfW = 1.95;
      const halfL = 6.0;
      if (Math.abs(lx) < halfW && Math.abs(lz) < halfL) {
        const pushX = halfW - Math.abs(lx);
        const pushZ = halfL - Math.abs(lz);
        let nlx = lx;
        let nlz = lz;
        if (pushX < pushZ) nlx = lx < 0 ? -halfW : halfW;
        else nlz = lz < 0 ? -halfL : halfL;
        const ic = Math.cos(bp.yaw);
        const is = Math.sin(bp.yaw);
        nx = bp.x + (nlx * ic - nlz * is);
        nz = bp.z + (nlx * is + nlz * ic);
      }
    }

    // Prevent wading into deep water at Kuruva (unless on wooden bridges!)
    if (this.activeZone === 'kuruva' && !isOnKuruvaBridge(nx, nz)) {
      if (kuruvaRiverMask(nx, nz) > 0.28) {
        return [this.px, this.pz];
      }
    }

    // Prevent walking into Chembra heart-shaped lake water
    if (this.activeZone === 'chembra' && chembraHeartLakeDepth(nx, nz) > 0.14) {
      return [this.px, this.pz];
    }

    return [nx, nz];
  }

  private updatePlayerAndVehicle(dt: number) {
    if (this.inMenu) return;

    // Input vector
    let forward = (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) - (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    let strafe = (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) - (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);
    if (Math.abs(this.joystick.x) > 0.08 || Math.abs(this.joystick.y) > 0.08) {
      forward = -this.joystick.y;
      strafe = this.joystick.x;
    }

    if (this.seatedInBus) {
      this.animState = 'sit';
      // Put local character inside chosen bus seat
      const offset = this.busRig.seatOffsets[this.seatIndex] || this.busRig.seatOffsets[0];
      _v1.copy(offset);
      this.busRig.group.localToWorld(_v1);
      this.localRig.group.position.copy(_v1);
      this.localRig.group.rotation.y = this.busRig.group.rotation.y;
      this.localRig.updateAnim(dt, 'sit', this.elapsed);
      this.localRig.group.visible = !(!this.busTravelCamExterior && this.busState.travelling);
      this.audio.tickFootstep(dt, false, false, false);
      return;
    }

    if (this.inBoat && this.activeZone === 'kuruva') {
      const steer = -strafe;
      const throttle = forward;
      const moving = Math.abs(throttle) > 0.05 || Math.abs(steer) > 0.05;
      this.boatState.yaw += steer * dt * 1.45;
      const speed = throttle * 6.2;
      const nx = this.boatState.x + Math.sin(this.boatState.yaw) * speed * dt;
      const nz = this.boatState.z + Math.cos(this.boatState.yaw) * speed * dt;
      if (kuruvaRiverMask(nx, nz) > 0.12 && Math.hypot(nx, nz) < 42) {
        this.boatState.x = nx;
        this.boatState.z = nz;
      }
      this.px = this.boatState.x;
      this.pz = this.boatState.z;
      this.py = 0.56 + Math.sin(this.elapsed * 2.2) * 0.04;
      this.yaw = this.boatState.yaw;
      this.localRig.group.position.set(this.px, this.py, this.pz);
      this.localRig.group.rotation.y = this.yaw;
      this.localRig.updateAnim(dt, 'sit', this.elapsed);
      this.localRig.group.visible = this.cameraMode === 'third';
      this.raftRig.updatePaddle(dt, moving, this.elapsed);
      this.boatMovedLocally = true;

      if (!this.completedMissions.has('cross-river') && this.boatState.x > -4) {
        this.callbacks.onMissionComplete('cross-river', 'Crossed the Kabini River by Bamboo Raft');
      }
      this.audio.tickFootstep(dt, false, false, false);
      return;
    }

    // Regular on-foot movement
    const inputLen = Math.hypot(forward, strafe);
    const wantsRun = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.mobileRun);
    const isMoving = inputLen > 0.05;
    const isRunning = isMoving && wantsRun && this.stamina > 2;

    if (isRunning) this.stamina = Math.max(0, this.stamina - dt * 18);
    else this.stamina = Math.min(100, this.stamina + dt * 14);

    const speed = isRunning ? 10.6 : 5.6;
    if (isMoving) {
      const nf = forward / Math.max(1, inputLen);
      const ns = strafe / Math.max(1, inputLen);
      // Forward vector relative to camera yaw
      const fx = -Math.sin(this.camYaw);
      const fz = -Math.cos(this.camYaw);
      const rx = Math.cos(this.camYaw);
      const rz = -Math.sin(this.camYaw);
      const mx = fx * nf + rx * ns;
      const mz = fz * nf + rz * ns;
      const [rxPos, rzPos] = this.resolveCollisions(this.px + mx * speed * dt, this.pz + mz * speed * dt);
      this.px = rxPos;
      this.pz = rzPos;
      const targetYaw = Math.atan2(mx, mz);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 12);
    }

    // Gravity & terrain grounding
    const groundY = groundHeightAt(this.activeZone, this.px, this.pz);
    this.vy -= 18.5 * dt;
    this.py += this.vy * dt;
    if (this.py <= groundY) {
      this.py = groundY;
      this.vy = 0;
      this.onGround = true;
    }

    if (!this.onGround) this.animState = 'jump';
    else if (isRunning) this.animState = 'run';
    else if (isMoving) this.animState = 'walk';
    else this.animState = 'idle';

    this.localRig.group.position.set(this.px, this.py, this.pz);
    this.localRig.group.rotation.y = this.yaw;
    this.localRig.group.visible = this.cameraMode === 'third';
    this.localRig.updateAnim(dt, this.animState, this.elapsed);

    const onWood = this.activeZone === 'kuruva' && isOnKuruvaBridge(this.px, this.pz);
    this.audio.tickFootstep(dt, isMoving && this.onGround, isRunning, onWood);

    // Zone activity milestone triggers
    if (this.activeZone === 'edakkal' && this.pz < -2.5 && Math.abs(this.px) < 6 && !this.completedMissions.has('explore-cavern')) {
      this.callbacks.onMissionComplete('explore-cavern', 'Explored the Edakkal Petroglyph Cleft');
    }
    if (this.activeZone === 'chembra' && this.pz < -17 && Math.abs(this.px) < 8 && !this.completedMissions.has('summit-trek')) {
      this.callbacks.onMissionComplete('summit-trek', 'Reached Chembra Peak Viewpoint Pavilion');
    }
  }

  private computeInteractPrompt(): InteractPrompt | null {
    if (this.inMenu) return null;
    if (this.seatedInBus) {
      if (this.busState.travelling) return null;
      return {
        id: 'bus-exit',
        label: `Exit Tourist Bus (${DESTINATIONS[this.busState.zone].shortTitle})`,
        actionType: 'bus_exit',
      };
    }
    if (this.inBoat) {
      return {
        id: 'boat-exit',
        label: 'Step onto Riverbank',
        actionType: 'boat_exit',
      };
    }

    // Check Bus Door
    if (this.busRig.group.visible && !this.busState.travelling) {
      this.busRig.doorWorldPos(_v1);
      if (Math.hypot(this.px - _v1.x, this.pz - _v1.z) < 4.4) {
        return { id: 'bus-board', label: 'Board Darul Huda Tourist Bus', actionType: 'bus_board' };
      }
    }

    // Check Bamboo Raft in Kuruva
    if (this.activeZone === 'kuruva') {
      if (Math.hypot(this.px - this.boatState.x, this.pz - this.boatState.z) < 5.6) {
        return { id: 'boat-board', label: 'Board Bamboo Raft', actionType: 'boat_board' };
      }
    }

    // Check Hidden Relics
    for (const r of RELICS) {
      if (r.zone !== this.activeZone || this.collectedRelics.has(r.id)) continue;
      if (Math.hypot(this.px - r.x, this.pz - r.z) < 3.0) {
        return { id: r.id, label: `Collect ${r.title}`, actionType: 'relic', targetId: r.id };
      }
    }

    // Check Educational Plaques
    for (const p of PLAQUES) {
      if (p.zone !== this.activeZone) continue;
      if (Math.hypot(this.px - p.x, this.pz - p.z) < 3.2) {
        return { id: p.id, label: `Read: ${p.title}`, actionType: 'plaque', targetId: p.id };
      }
    }

    // Check Scenic Photo Spots
    for (const ps of PHOTO_SPOTS) {
      if (ps.zone !== this.activeZone) continue;
      if (Math.hypot(this.px - ps.x, this.pz - ps.z) < 3.4) {
        return { id: ps.id, label: `Take ${ps.title}`, actionType: 'photo_spot', targetId: ps.id };
      }
    }

    return null;
  }

  private updateCamera(dt: number) {
    if (this.inMenu) {
      // Slow cinematic sweeping orbit over Darul Huda campus entrance & parked coach
      const angle = this.elapsed * 0.14;
      const radius = 26;
      const cx = Math.sin(angle) * radius;
      const cz = 10 + Math.cos(angle) * 20;
      this.camera.position.set(cx, 7.6 + Math.sin(this.elapsed * 0.25) * 1.1, cz);
      this.camera.lookAt(3.5, 3.6, 2.0);
      return;
    }

    if (this.seatedInBus) {
      if (this.busState.travelling && this.busTravelCamExterior) {
        // Exterior chase camera cruising along the Wayanad ghat road
        _v1.set(this.busRig.group.position.x + Math.sin(this.camYaw) * 12.5, 5.2 + this.camPitch * 4, this.busRig.group.position.z - Math.cos(this.camYaw) * 11.5);
        this.camera.position.lerp(_v1, Math.min(1, dt * 6));
        this.camera.lookAt(this.busRig.group.position.x, 2.2, this.busRig.group.position.z + 2.5);
        return;
      }
      // Interior scenic window view inside the bus looking out at the passing Western Ghats
      const offset = this.busRig.seatOffsets[this.seatIndex] || this.busRig.seatOffsets[0];
      _v1.set(offset.x, offset.y + 1.05, offset.z + 0.15);
      this.busRig.group.localToWorld(_v1);
      this.camera.position.lerp(_v1, Math.min(1, dt * 10));
      const lookYaw = this.busRig.group.rotation.y + (this.camYaw - 0.85) * 1.1;
      _lookTarget.set(
        _v1.x + Math.sin(lookYaw) * 12,
        _v1.y - Math.sin(this.camPitch) * 6,
        _v1.z + Math.cos(lookYaw) * 12
      );
      this.camera.lookAt(_lookTarget);
      return;
    }

    if (this.cameraMode === 'first') {
      _v1.set(this.px, this.py + 1.62, this.pz);
      this.camera.position.lerp(_v1, Math.min(1, dt * 18));
      _lookTarget.set(
        _v1.x - Math.sin(this.camYaw) * Math.cos(this.camPitch) * 10,
        _v1.y - Math.sin(this.camPitch) * 10,
        _v1.z - Math.cos(this.camYaw) * Math.cos(this.camPitch) * 10
      );
      this.camera.lookAt(_lookTarget);
      return;
    }

    // Third-person smooth follow camera
    const dist = this.inBoat ? 9.5 : 6.4;
    const height = this.inBoat ? 4.2 : 2.5;
    _v1.set(
      this.px + Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist,
      this.py + height + Math.sin(this.camPitch) * dist * 0.72,
      this.pz + Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist
    );
    const camGround = groundHeightAt(this.activeZone, _v1.x, _v1.z) + 0.8;
    if (_v1.y < camGround) _v1.y = camGround;
    this.camera.position.lerp(_v1, Math.min(1, dt * 11));
    _lookTarget.set(this.px, this.py + 1.35, this.pz);
    this.camera.lookAt(_lookTarget);
  }

  private updateRemotePlayers(dt: number) {
    for (const entry of this.remoteRigs.values()) {
      const p = entry.target;
      const visibleInZone =
        (this.busState.travelling && this.seatedInBus && p.seatedInBus) ||
        (!this.busState.travelling && p.zone === this.activeZone);
      entry.rig.group.visible = visibleInZone;
      if (!visibleInZone) continue;

      if (p.seatedInBus && this.busRig.group.visible) {
        const offset = this.busRig.seatOffsets[p.seatIndex % this.busRig.seatOffsets.length];
        _v2.copy(offset);
        this.busRig.group.localToWorld(_v2);
        entry.rig.group.position.copy(_v2);
        entry.rig.group.rotation.y = this.busRig.group.rotation.y;
        entry.rig.updateAnim(dt, 'sit', this.elapsed);
      } else {
        entry.rig.group.position.lerp(_v3.set(p.x, p.y, p.z), Math.min(1, dt * 12));
        let diff = p.yaw - entry.rig.group.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        entry.rig.group.rotation.y += diff * Math.min(1, dt * 10);
        entry.rig.updateAnim(dt, p.anim, this.elapsed);
      }
    }
  }

  private updateRain(dt: number) {
    if (!this.rainPoints.visible) return;
    const pos = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - dt * 26;
      if (y < 0) {
        y = 26;
        pos.setX(i, this.px + (Math.random() - 0.5) * 56);
        pos.setZ(i, this.pz + (Math.random() - 0.5) * 56);
      }
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }

  private emitHudNow() {
    const others = Array.from(this.remoteRigs.values()).map((r) => r.target);
    this.callbacks.onHudUpdate({
      zone: this.activeZone,
      cameraMode: this.cameraMode,
      stamina: Math.round(this.stamina),
      seatedInBus: this.seatedInBus,
      busTravelling: this.busState.travelling,
      busFromZone: this.busState.fromZone,
      busToZone: this.busState.toZone,
      busProgress: this.busState.travelling
        ? Math.min(1, (Date.now() - this.busState.startedAt) / this.busState.durationMs)
        : 0,
      busDoorOpen: this.busState.doorOpen,
      inBoat: this.inBoat,
      interactPrompt: this.currentPrompt,
      playerPos: { x: this.px, y: this.py, z: this.pz, yaw: this.yaw },
      boatPos: { x: this.boatState.x, z: this.boatState.z, yaw: this.boatState.yaw },
      otherPlayers: others,
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    // Update active world & animated relics
    const zoneObj = this.zones[this.activeZone];
    if (zoneObj.group.visible) {
      zoneObj.update(this.elapsed, dt);
      zoneObj.relicMeshes.forEach((mesh) => {
        if (mesh.visible) {
          mesh.rotation.y += dt * 1.4;
          mesh.position.y += Math.sin(this.elapsed * 2.5) * 0.0025;
        }
      });
    }

    // Update tourist bus door & wheels / Ghat Road scroll
    this.busRig.setDoorOpen(this.busState.doorOpen && !this.busState.travelling, dt);
    if (this.busState.travelling && this.seatedInBus) {
      this.ghatRoad.update(this.elapsed, dt);
      this.busRig.spinWheels(22, dt);
      this.busRig.group.position.y = 0.04 + Math.sin(this.elapsed * 14) * 0.018;
    }

    // Sync bamboo raft visual
    this.raftRig.group.position.set(this.boatState.x, 0.08 + Math.sin(this.elapsed * 2.1) * 0.04, this.boatState.z);
    this.raftRig.group.rotation.y = this.boatState.yaw;

    this.updatePlayerAndVehicle(dt);
    this.updateRemotePlayers(dt);
    this.updateCamera(dt);
    this.updateRain(dt);

    // Keep shadow frustum centered near player for crisp shadows everywhere
    if (this.renderer.shadowMap.enabled) {
      this.sunLight.target.position.set(this.px, this.py, this.pz);
      this.sunLight.position.set(this.px + 42, this.py + 68, this.pz + 38);
    }

    // Update interaction prompt & emit HUD at ~10 Hz
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.currentPrompt = this.computeInteractPrompt();
      this.emitHudNow();
    }

    // Emit network transform at ~12 Hz
    this.netEmitAccum += dt;
    if (this.netEmitAccum >= 0.085 && !this.inMenu) {
      this.netEmitAccum = 0;
      this.callbacks.onLocalPlayerEmit({
        zone: this.activeZone,
        x: this.px,
        y: this.py,
        z: this.pz,
        yaw: this.yaw,
        anim: this.animState,
        seatedInBus: this.seatedInBus,
        seatIndex: this.seatIndex,
        inBoat: this.inBoat,
      });
      if (this.boatMovedLocally) {
        this.boatMovedLocally = false;
        this.callbacks.onBoatEmit({
          x: this.boatState.x,
          z: this.boatState.z,
          yaw: this.boatState.yaw,
          driving: this.inBoat,
        });
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
  }
}
