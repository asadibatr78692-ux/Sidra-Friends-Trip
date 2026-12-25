import * as THREE from 'three';
import type { AnimState, CharacterPreset } from './types';
import type { TextureBundle } from './textures';

export interface CharacterRig {
  group: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  nameSprite: THREE.Sprite | null;
  setNameplate: (text: string | null) => void;
  updateAnim: (dt: number, state: AnimState, elapsed: number) => void;
  setPreset: (preset: CharacterPreset) => void;
}

function makeNameplateTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.font = 'bold 40px "Plus Jakarta Sans", system-ui, sans-serif';
  const metrics = ctx.measureText(text);
  const pad = 28;
  const bw = Math.min(490, Math.max(150, metrics.width + pad * 2));
  const bx = (512 - bw) / 2;
  ctx.fillStyle = 'rgba(7, 26, 17, 0.86)';
  ctx.strokeStyle = 'rgba(229, 177, 58, 0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(bx, 16, bw, 64, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8f4ea';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 49);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createCharacterRig(
  preset: CharacterPreset,
  contactShadowTex: THREE.CanvasTexture,
  nameplateText: string | null = null
): CharacterRig {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: preset.skinColor, roughness: 0.72, metalness: 0.0 });
  const topMat = new THREE.MeshStandardMaterial({ color: preset.topColor, roughness: 0.85, metalness: 0.02 });
  const bottomMat = new THREE.MeshStandardMaterial({ color: preset.bottomColor, roughness: 0.88, metalness: 0.0 });
  const accentMat = new THREE.MeshStandardMaterial({ color: preset.accentColor, roughness: 0.45, metalness: 0.35 });
  const hairMat = new THREE.MeshStandardMaterial({ color: preset.hairColor, roughness: 0.9, metalness: 0.02 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#24201c', roughness: 0.6, metalness: 0.08 });
  const packMat = new THREE.MeshStandardMaterial({ color: preset.backpackColor, roughness: 0.82, metalness: 0.04 });

  // Ground contact shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.65 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  group.add(shadowPlane);

  // Pelvis / Hips pivot
  const torso = new THREE.Group();
  torso.position.y = 0.88;
  group.add(torso);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.22), bottomMat);
  pelvis.castShadow = true;
  torso.add(pelvis);

  // Chest / Kurta or Jacket
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.52, 0.24), topMat);
  chest.position.y = 0.32;
  chest.castShadow = true;
  chest.receiveShadow = true;
  torso.add(chest);

  // Collar / sash trim
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 12), accentMat);
  collar.position.y = 0.59;
  torso.add(collar);

  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.26), accentMat);
  sash.position.y = 0.09;
  torso.add(sash);

  // Explorer backpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.16), packMat);
  pack.position.set(0, 0.33, -0.18);
  pack.castShadow = true;
  torso.add(pack);
  const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.06), accentMat);
  packPocket.position.set(0, 0.23, -0.27);
  torso.add(packPocket);

  // Head
  const head = new THREE.Group();
  head.position.y = 0.64;
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 10), skinMat);
  neck.position.y = 0.03;
  head.add(neck);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), skinMat);
  cranium.scale.set(0.92, 1.05, 0.96);
  cranium.position.y = 0.19;
  cranium.castShadow = true;
  head.add(cranium);

  // Hair cap
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.148, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hair.position.set(0, 0.21, -0.01);
  head.add(hair);

  // Eyes (subtle dark recessed)
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#1b1410' });
  const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), eyeMat);
  lEye.position.set(-0.045, 0.2, 0.125);
  const rEye = lEye.clone();
  rEye.position.x = 0.045;
  head.add(lEye, rEye);

  // Optional Kufi or Trek cap
  const kufiGroup = new THREE.Group();
  const kufi = new THREE.Mesh(
    new THREE.CylinderGeometry(0.132, 0.142, 0.09, 16),
    new THREE.MeshStandardMaterial({ color: '#f3efe4', roughness: 0.85 })
  );
  kufi.position.y = 0.295;
  const kufiRim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.008, 6, 20), accentMat);
  kufiRim.rotation.x = Math.PI / 2;
  kufiRim.position.y = 0.255;
  kufiGroup.add(kufi, kufiRim);
  kufiGroup.visible = preset.capStyle === 'kufi';
  head.add(kufiGroup);

  const trekGroup = new THREE.Group();
  const capMat = new THREE.MeshStandardMaterial({ color: '#474f3b', roughness: 0.88 });
  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
    capMat
  );
  capDome.position.y = 0.23;
  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.14), capMat);
  capBrim.position.set(0, 0.23, 0.12);
  capBrim.rotation.x = 0.08;
  trekGroup.add(capDome, capBrim);
  trekGroup.visible = preset.capStyle === 'trek';
  head.add(trekGroup);

  // Arms
  const makeArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.26, 0.52, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.34, 10), topMat);
    sleeve.position.y = -0.15;
    sleeve.castShadow = true;
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.22, 10), skinMat);
    forearm.position.y = -0.39;
    forearm.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), skinMat);
    hand.position.y = -0.51;
    armPivot.add(sleeve, forearm, hand);
    torso.add(armPivot);
    return armPivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Legs
  const makeLeg = (side: -1 | 1) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.11, 0.84, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.42, 10), bottomMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.34, 10), bottomMat);
    calf.position.y = -0.57;
    calf.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.085, 0.23), shoeMat);
    shoe.position.set(0, -0.78, 0.045);
    shoe.castShadow = true;
    legPivot.add(thigh, calf, shoe);
    group.add(legPivot);
    return legPivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  let nameSprite: THREE.Sprite | null = null;
  let nameTex: THREE.CanvasTexture | null = null;

  const setNameplate = (text: string | null) => {
    if (nameTex) {
      nameTex.dispose();
      nameTex = null;
    }
    if (nameSprite) {
      group.remove(nameSprite);
      (nameSprite.material as THREE.SpriteMaterial).dispose();
      nameSprite = null;
    }
    if (!text) return;
    nameTex = makeNameplateTexture(text);
    const mat = new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthTest: false });
    nameSprite = new THREE.Sprite(mat);
    nameSprite.scale.set(2.3, 0.43, 1);
    nameSprite.position.set(0, 2.25, 0);
    nameSprite.renderOrder = 20;
    group.add(nameSprite);
  };

  if (nameplateText) setNameplate(nameplateText);

  let phase = Math.random() * Math.PI * 2;
  const updateAnim = (dt: number, state: AnimState, elapsed: number) => {
    if (state === 'sit') {
      torso.position.y = THREE.MathUtils.damp(torso.position.y, 0.56, 12, dt);
      leftLeg.position.y = 0.56;
      rightLeg.position.y = 0.56;
      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, -1.42, 12, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, -1.42, 12, dt);
      leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, -0.55, 10, dt);
      rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -0.55, 10, dt);
      head.rotation.x = Math.sin(elapsed * 1.1) * 0.04;
      shadowPlane.visible = false;
      return;
    }

    shadowPlane.visible = true;
    leftLeg.position.y = 0.84;
    rightLeg.position.y = 0.84;

    if (state === 'walk' || state === 'run') {
      const freq = state === 'run' ? 12.5 : 7.5;
      const amp = state === 'run' ? 0.78 : 0.48;
      phase += dt * freq;
      leftLeg.rotation.x = Math.sin(phase) * amp;
      rightLeg.rotation.x = -Math.sin(phase) * amp;
      leftArm.rotation.x = -Math.sin(phase) * amp * 0.85;
      rightArm.rotation.x = Math.sin(phase) * amp * 0.85;
      torso.position.y = 0.88 + Math.abs(Math.sin(phase)) * (state === 'run' ? 0.07 : 0.035);
      torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, state === 'run' ? 0.14 : 0.04, 10, dt);
    } else if (state === 'jump') {
      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0.35, 10, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, -0.45, 10, dt);
      leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, -1.1, 10, dt);
      rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -1.1, 10, dt);
      torso.position.y = THREE.MathUtils.damp(torso.position.y, 0.92, 10, dt);
      torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, 0.08, 10, dt);
    } else {
      // Gentle breathing idle
      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 10, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 10, dt);
      leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, 0.04 * Math.sin(elapsed * 1.4), 8, dt);
      rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -0.04 * Math.sin(elapsed * 1.4), 8, dt);
      torso.position.y = 0.88 + Math.sin(elapsed * 2.0) * 0.012;
      torso.rotation.x = THREE.MathUtils.damp(torso.rotation.x, 0, 10, dt);
    }
  };

  const setPreset = (p: CharacterPreset) => {
    skinMat.color.set(p.skinColor);
    topMat.color.set(p.topColor);
    bottomMat.color.set(p.bottomColor);
    accentMat.color.set(p.accentColor);
    hairMat.color.set(p.hairColor);
    packMat.color.set(p.backpackColor);
    kufiGroup.visible = p.capStyle === 'kufi';
    trekGroup.visible = p.capStyle === 'trek';
  };

  return { group, leftArm, rightArm, leftLeg, rightLeg, torso, head, nameSprite, setNameplate, updateAnim, setPreset };
}

export interface TouristBusRig {
  group: THREE.Group;
  wheels: THREE.Group[];
  door: THREE.Mesh;
  seatOffsets: THREE.Vector3[];
  doorWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  setDoorOpen: (open: boolean, dt: number) => void;
  spinWheels: (speed: number, dt: number) => void;
}

export function createTouristBus(textures: TextureBundle): TouristBusRig {
  const group = new THREE.Group();

  const whiteBody = new THREE.MeshStandardMaterial({ color: '#f4f0e5', roughness: 0.28, metalness: 0.12 });
  const greenTrim = new THREE.MeshStandardMaterial({ color: '#10492e', roughness: 0.34, metalness: 0.15 });
  const goldTrim = new THREE.MeshStandardMaterial({ color: '#dba62c', roughness: 0.28, metalness: 0.72 });
  const sideLivery = new THREE.MeshStandardMaterial({ map: textures.busSide, roughness: 0.32, metalness: 0.1 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#1b3538',
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#1e1f21', roughness: 0.88, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#c4cad0', roughness: 0.24, metalness: 0.82 });
  const seatMat = new THREE.MeshStandardMaterial({ color: '#1c4f38', roughness: 0.78, metalness: 0.04 });
  const floorMat = new THREE.MeshStandardMaterial({ map: textures.woodPlank, roughness: 0.72, metalness: 0.02 });
  const darkTrim = new THREE.MeshStandardMaterial({ color: '#18201d', roughness: 0.55, metalness: 0.25 });

  // Soft grounded shadow under coach
  const busShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 13.4),
    new THREE.MeshBasicMaterial({ map: textures.contactShadow, transparent: true, depthWrite: false, opacity: 0.82 })
  );
  busShadow.rotation.x = -Math.PI / 2;
  busShadow.position.y = 0.05;
  group.add(busShadow);

  // Chassis base
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.52, 11.4), darkTrim);
  chassis.position.y = 0.78;
  chassis.castShadow = true;
  group.add(chassis);

  // Interior floor (passengers stand/sit above this)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.1, 10.9), floorMat);
  floor.position.y = 1.08;
  group.add(floor);

  // Lower body skirts with Darul Huda livery on left/right
  const lowerLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 11.2), sideLivery);
  lowerLeft.position.set(-1.34, 1.56, 0);
  lowerLeft.castShadow = true;
  const lowerRight = lowerLeft.clone();
  lowerRight.position.x = 1.34;
  group.add(lowerLeft, lowerRight);

  // Front face (faces +Z)
  const frontLower = new THREE.Mesh(new THREE.BoxGeometry(2.78, 1.18, 0.22), whiteBody);
  frontLower.position.set(0, 1.56, 5.62);
  frontLower.castShadow = true;
  group.add(frontLower);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.42, 0.26), darkTrim);
  grille.position.set(0, 1.15, 5.64);
  group.add(grille);

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.34, 0.32), greenTrim);
  frontBumper.position.set(0, 0.85, 5.66);
  group.add(frontBumper);

  // Destination LED board above windshield
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 0.42),
    new THREE.MeshBasicMaterial({ map: textures.busFront })
  );
  banner.position.set(0, 3.16, 5.73);
  group.add(banner);

  // Headlights
  const hlMat = new THREE.MeshStandardMaterial({ color: '#fff4d4', emissive: '#ffdf9e', emissiveIntensity: 1.6, roughness: 0.15 });
  const lHead = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.1), hlMat);
  lHead.position.set(-0.98, 1.24, 5.72);
  const rHead = lHead.clone();
  rHead.position.x = 0.98;
  group.add(lHead, rHead);

  // Rear face (-Z)
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(2.78, 2.7, 0.24), greenTrim);
  rearWall.position.set(0, 2.34, -5.62);
  rearWall.castShadow = true;
  group.add(rearWall);

  const rearGold = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.28), goldTrim);
  rearGold.position.set(0, 2.1, -5.63);
  group.add(rearGold);

  const tlMat = new THREE.MeshStandardMaterial({ color: '#c42b23', emissive: '#aa1e16', emissiveIntensity: 1.2, roughness: 0.2 });
  const lTail = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.08), tlMat);
  lTail.position.set(-0.96, 1.38, -5.73);
  const rTail = lTail.clone();
  rTail.position.x = 0.96;
  group.add(lTail, rTail);

  // Pillars framing panoramic windows
  const pillarZ = [-5.4, -3.4, -1.4, 0.6, 2.6, 4.4, 5.55];
  pillarZ.forEach((pz) => {
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 0.22), whiteBody);
    pL.position.set(-1.33, 2.86, pz);
    const pR = pL.clone();
    pR.position.x = 1.33;
    group.add(pL, pR);
  });

  // Panoramic tinted windows (transparent so players inside can enjoy the Wayanad scenery!)
  const leftWin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.25, 10.6), glassMat);
  leftWin.position.set(-1.34, 2.78, 0.05);
  leftWin.renderOrder = 5;
  const rightWin = leftWin.clone();
  rightWin.position.x = 1.34;
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.58, 1.38, 0.06), glassMat);
  windshield.position.set(0, 2.72, 5.6);
  windshield.renderOrder = 5;
  group.add(leftWin, rightWin, windshield);

  // Roof cap + green upper valance + AC units
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, 11.45), whiteBody);
  roof.position.y = 3.64;
  roof.castShadow = true;
  group.add(roof);

  const roofRim = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.14, 11.48), greenTrim);
  roofRim.position.y = 3.48;
  group.add(roofRim);

  for (const az of [-2.4, 1.6]) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.28, 2.1), new THREE.MeshStandardMaterial({ color: '#e6e2d7', roughness: 0.45 }));
    ac.position.set(0, 3.9, az);
    ac.castShadow = true;
    group.add(ac);
  }

  // Interior warm ceiling light strip
  const cabinLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.05, 8.8),
    new THREE.MeshBasicMaterial({ color: '#ffebc2' })
  );
  cabinLight.position.set(0, 3.47, -0.2);
  group.add(cabinLight);

  // Wing mirrors
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 0.06), darkTrim);
    arm.position.set(s * 1.52, 2.75, 5.25);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.12), darkTrim);
    mirror.position.set(s * 1.68, 2.58, 5.25);
    group.add(arm, mirror);
  }

  // Passenger seat rows + seatOffsets for real players
  const seatOffsets: THREE.Vector3[] = [];
  for (let row = 0; row < 5; row++) {
    const rz = 2.6 - row * 1.6;
    for (const sx of [-0.82, 0.82]) {
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.56), seatMat);
      cushion.position.set(sx, 1.48, rz);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.68, 0.12), seatMat);
      back.position.set(sx, 1.86, rz - 0.24);
      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.1), goldTrim);
      headrest.position.set(sx, 2.24, rz - 0.24);
      group.add(cushion, back, headrest);
      seatOffsets.push(new THREE.Vector3(sx, 1.24, rz + 0.02));
    }
  }

  // Dashboard & steering wheel
  const dash = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.56, 0.72), darkTrim);
  dash.position.set(0, 1.52, 5.02);
  group.add(dash);

  const steer = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 20), darkTrim);
  steer.position.set(0.78, 1.98, 4.72);
  steer.rotation.x = Math.PI * 0.34;
  group.add(steer);

  // Driver character seated in the coach
  const driverPreset: CharacterPreset = {
    id: 'driver',
    name: 'Driver',
    role: 'Coach Driver',
    topColor: '#2d5370',
    bottomColor: '#1f2833',
    accentColor: '#d9a426',
    skinColor: '#b77f59',
    hairColor: '#1d1612',
    capStyle: 'kufi',
    backpackColor: '#2d5370',
  };
  const driver = createCharacterRig(driverPreset, textures.contactShadow, null);
  driver.group.position.set(0.78, 1.12, 4.22);
  driver.updateAnim(0.1, 'sit', 0);
  // Hide driver's backpack inside cabin
  driver.torso.children[3].visible = false;
  group.add(driver.group);

  // Sliding boarding door on the LEFT side near the front
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.15, 1.15), glassMat);
  door.position.set(-1.39, 2.12, 3.6);
  group.add(door);

  // 6 Rotating wheels
  const wheelCoords: [number, number][] = [
    [-1.32, 3.5],
    [1.32, 3.5],
    [-1.32, -2.5],
    [1.32, -2.5],
    [-1.32, -3.7],
    [1.32, -3.7],
  ];
  const wheels: THREE.Group[] = [];
  wheelCoords.forEach(([wx, wz]) => {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.56, wz);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.34, 20), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.36, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.52), greenTrim);
    wg.add(tire, rim, hub);
    group.add(wg);
    wheels.push(wg);
  });

  let doorTargetOffset = 0;
  const setDoorOpen = (open: boolean, dt: number) => {
    doorTargetOffset = THREE.MathUtils.damp(doorTargetOffset, open ? 1.05 : 0, 8, dt);
    door.position.z = 3.6 + doorTargetOffset;
  };

  const spinWheels = (speed: number, dt: number) => {
    const dAngle = (speed / 0.56) * dt;
    wheels.forEach((w) => {
      w.rotation.x += dAngle;
    });
  };

  const doorWorldPos = (out: THREE.Vector3) => {
    out.set(-2.3, 0, 3.6);
    return group.localToWorld(out);
  };

  return { group, wheels, door, seatOffsets, doorWorldPos, setDoorOpen, spinWheels };
}

export interface RaftRig {
  group: THREE.Group;
  paddle: THREE.Group;
  updatePaddle: (dt: number, moving: boolean, elapsed: number) => void;
}

export function createBambooRaft(textures: TextureBundle): RaftRig {
  const group = new THREE.Group();
  const bamMat = new THREE.MeshStandardMaterial({ map: textures.bamboo, roughness: 0.68, metalness: 0.02 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#6b4e2b', roughness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.woodPlank, roughness: 0.78 });

  // 8 lashed bamboo poles
  for (let i = 0; i < 8; i++) {
    const px = -1.15 + i * 0.33;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 5.2, 10), bamMat);
    pole.rotation.x = Math.PI / 2;
    pole.position.set(px, 0.08, 0);
    pole.castShadow = true;
    pole.receiveShadow = true;
    group.add(pole);
  }

  // Cross lashes
  for (const cz of [-1.7, 0, 1.7]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.14, 0.2), ropeMat);
    beam.position.set(0, 0.24, cz);
    group.add(beam);
  }

  // Wooden passenger bench
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.65), woodMat);
  bench.position.set(0, 0.56, -0.35);
  bench.castShadow = true;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 0.52), woodMat);
  legL.position.set(-0.68, 0.38, -0.35);
  const legR = legL.clone();
  legR.position.x = 0.68;
  group.add(bench, legL, legR);

  // Brass bow lantern
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.35, 8), ropeMat);
  post.position.set(-0.95, 0.85, 2.05);
  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.12, 0.24, 8),
    new THREE.MeshStandardMaterial({ color: '#ffd984', emissive: '#e5a432', emissiveIntensity: 1.5 })
  );
  lantern.position.set(-0.95, 1.48, 2.05);
  group.add(post, lantern);

  // Animated rowing bamboo pole/paddle
  const paddle = new THREE.Group();
  paddle.position.set(1.22, 0.85, 0.25);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.9, 8), bamMat);
  shaft.rotation.z = 0.48;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.04), woodMat);
  blade.position.set(0.68, -1.25, 0);
  blade.rotation.z = 0.48;
  paddle.add(shaft, blade);
  group.add(paddle);

  const updatePaddle = (dt: number, moving: boolean, elapsed: number) => {
    if (moving) {
      paddle.rotation.x = Math.sin(elapsed * 4.5) * 0.55;
      paddle.rotation.z = Math.cos(elapsed * 4.5) * 0.22;
    } else {
      paddle.rotation.x = THREE.MathUtils.damp(paddle.rotation.x, 0, 5, dt);
      paddle.rotation.z = THREE.MathUtils.damp(paddle.rotation.z, 0, 5, dt);
    }
  };

  return { group, paddle, updatePaddle };
}

export function createCoconutPalm(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b533b', roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#2f6327', roughness: 0.72, side: THREE.DoubleSide });

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.25, 2.4, 0.1),
    new THREE.Vector3(0.55, 5.2, -0.15),
    new THREE.Vector3(0.45, 7.6, -0.35),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.22, 8, false), trunkMat);
  trunk.castShadow = true;
  g.add(trunk);

  const crown = new THREE.Vector3(0.45, 7.6, -0.35);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const frond = new THREE.Group();
    frond.position.copy(crown);
    frond.rotation.y = a;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.42, 3.6, 4), leafMat);
    blade.scale.set(1, 1, 0.18);
    blade.rotation.z = Math.PI * 0.62;
    blade.position.set(1.65, -0.25, 0);
    blade.castShadow = true;
    frond.add(blade);
    g.add(frond);
  }
  g.scale.setScalar(scale);
  return g;
}

export function createRainforestTree(scale = 1, tintHex = '#2a5624'): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#4d3a28', roughness: 0.92 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: tintHex, roughness: 0.82 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 3.8, 8), trunkMat);
  trunk.position.y = 1.9;
  trunk.castShadow = true;
  g.add(trunk);

  const puffs: [number, number, number, number][] = [
    [0, 4.4, 0, 2.1],
    [1.2, 3.9, 0.6, 1.45],
    [-1.1, 4.0, -0.5, 1.55],
    [0.2, 5.5, -0.3, 1.5],
  ];
  puffs.forEach(([x, y, z, r]) => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), foliageMat);
    m.position.set(x, y, z);
    m.scale.set(1.15, 0.8, 1.1);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  });

  g.scale.setScalar(scale);
  return g;
}

export function createBambooCluster(textures: TextureBundle, height = 8.5): THREE.Group {
  const g = new THREE.Group();
  const stalkMat = new THREE.MeshStandardMaterial({ map: textures.bamboo, roughness: 0.65 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#4c7c32', roughness: 0.78 });

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 0.25 + Math.random() * 0.5;
    const h = height * (0.75 + Math.random() * 0.35);
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, h, 7), stalkMat);
    stalk.position.set(Math.cos(a) * dist, h * 0.48, Math.sin(a) * dist);
    stalk.rotation.z = (Math.random() - 0.5) * 0.14;
    stalk.rotation.x = (Math.random() - 0.5) * 0.14;
    stalk.castShadow = true;
    g.add(stalk);

    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), leafMat);
    canopy.scale.set(1.2, 0.65, 1.2);
    canopy.position.set(Math.cos(a) * (dist + 0.35), h * 0.9, Math.sin(a) * (dist + 0.35));
    g.add(canopy);
  }
  return g;
}

export function createPlaqueStand(textures: TextureBundle): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#563920', roughness: 0.85 });
  const brass = new THREE.MeshStandardMaterial({ color: '#d9a426', roughness: 0.3, metalness: 0.75 });
  const face = new THREE.MeshStandardMaterial({ map: textures.plaqueFace, roughness: 0.45, metalness: 0.1 });

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 0.16), wood);
  post.position.y = 0.75;
  post.castShadow = true;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 0.16, 8), wood);
  base.position.y = 0.08;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.88, 0.1), brass);
  frame.position.set(0, 1.48, 0);
  frame.rotation.x = -0.35;
  frame.castShadow = true;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.76), face);
  board.position.set(0, 1.485, 0.056);
  board.rotation.x = -0.35;
  g.add(post, base, frame, board);
  return g;
}

export function createRelicMesh(colorHex: string): THREE.Group {
  const g = new THREE.Group();
  const main = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.34, 0),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.78,
    })
  );
  main.position.y = 1.05;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.48, 0.035, 8, 24),
    new THREE.MeshStandardMaterial({ color: '#f2c955', emissive: '#c28b1a', emissiveIntensity: 0.4, roughness: 0.3, metalness: 0.85 })
  );
  ring.position.y = 1.05;
  g.add(main, ring);
  return g;
}

export function createPhotoMarker(): THREE.Group {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: '#e5b13a', roughness: 0.3, metalness: 0.75 });
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.06, 8, 32), brass);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.08;
  const stand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 1.4, 8),
    new THREE.MeshStandardMaterial({ color: '#1b3528', roughness: 0.5 })
  );
  stand.position.set(1.2, 0.7, 0);
  const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.22), new THREE.MeshStandardMaterial({ color: '#24292e', roughness: 0.4, metalness: 0.5 }));
  camBody.position.set(1.2, 1.46, 0);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 12), brass);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(1.2, 1.46, 0.14);
  g.add(baseRing, stand, camBody, lens);
  return g;
}
