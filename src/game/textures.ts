import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function makeTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export interface TextureBundle {
  grass: THREE.CanvasTexture;
  soil: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  granite: THREE.CanvasTexture;
  petroglyph: THREE.CanvasTexture;
  courtyard: THREE.CanvasTexture;
  stucco: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  bamboo: THREE.CanvasTexture;
  busSide: THREE.CanvasTexture;
  busFront: THREE.CanvasTexture;
  welcomeSign: THREE.CanvasTexture;
  roadSign: THREE.CanvasTexture;
  plaqueFace: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): TextureBundle {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Lush Wayanad Grass Texture
  const [grassC, gCtx] = createCanvas(512, 512);
  gCtx.fillStyle = '#3b5c2e';
  gCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = hash2(i, 1.3) * 512;
    const y = hash2(i, 7.9) * 512;
    const len = 3 + hash2(i, 4.1) * 7;
    const hueShift = hash2(i, 9.2);
    gCtx.strokeStyle =
      hueShift < 0.35 ? '#2f4e23' : hueShift < 0.72 ? '#476e35' : '#587f3f';
    gCtx.lineWidth = 1.2;
    gCtx.beginPath();
    gCtx.moveTo(x, y);
    gCtx.lineTo(x + (hash2(i, 2.7) - 0.5) * 4, y - len);
    gCtx.stroke();
  }
  const grass = makeTex(grassC, 18, 18, aniso);

  // 2. Kerala Laterite Soil / Trail Texture
  const [soilC, sCtx] = createCanvas(512, 512);
  sCtx.fillStyle = '#8b573b';
  sCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const x = hash2(i, 2.1) * 512;
    const y = hash2(i, 5.5) * 512;
    const r = 1 + hash2(i, 8.2) * 4;
    sCtx.fillStyle =
      hash2(i, 3.3) > 0.5 ? 'rgba(110, 62, 38, 0.45)' : 'rgba(165, 108, 72, 0.35)';
    sCtx.beginPath();
    sCtx.arc(x, y, r, 0, Math.PI * 2);
    sCtx.fill();
  }
  const soil = makeTex(soilC, 12, 12, aniso);

  // 3. Mountain Ghat Asphalt Road Texture
  const [roadC, rCtx] = createCanvas(512, 512);
  rCtx.fillStyle = '#2d3133';
  rCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    const x = hash2(i, 1.1) * 512;
    const y = hash2(i, 6.7) * 512;
    const v = 35 + Math.floor(hash2(i, 4.4) * 32);
    rCtx.fillStyle = `rgb(${v},${v + 2},${v + 3})`;
    rCtx.fillRect(x, y, 2, 2);
  }
  // Edge lines
  rCtx.fillStyle = '#d4b357';
  rCtx.fillRect(28, 0, 10, 512);
  rCtx.fillRect(474, 0, 10, 512);
  // Dashed center line
  rCtx.fillStyle = '#dcd9cc';
  for (let y = 0; y < 512; y += 64) {
    rCtx.fillRect(250, y, 12, 36);
  }
  const asphalt = makeTex(roadC, 1, 6, aniso);

  // 4. Stratified Granite Cave Rock Texture
  const [granC, grCtx] = createCanvas(512, 512);
  grCtx.fillStyle = '#5a554c';
  grCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 6) {
    const shade = 75 + Math.floor(Math.sin(y * 0.08) * 14 + (hash2(y, 3.1) - 0.5) * 18);
    grCtx.fillStyle = `rgba(${shade + 6}, ${shade + 2}, ${shade - 6}, 0.55)`;
    grCtx.fillRect(0, y, 512, 6);
  }
  for (let i = 0; i < 3800; i++) {
    const x = hash2(i, 3.7) * 512;
    const y = hash2(i, 9.1) * 512;
    const w = 4 + hash2(i, 2.2) * 16;
    const h = 2 + hash2(i, 5.4) * 6;
    const d = hash2(i, 7.6) > 0.5 ? 'rgba(34,30,26,0.22)' : 'rgba(130,122,108,0.2)';
    grCtx.fillStyle = d;
    grCtx.fillRect(x, y, w, h);
  }
  const granite = makeTex(granC, 3, 3, aniso);

  // 5. Edakkal Neolithic Petroglyphs Wall Texture
  const [petroC, pCtx] = createCanvas(1024, 512);
  pCtx.drawImage(granC, 0, 0, 1024, 512);
  // Warm torch-lit sandstone wash across carving zone
  const pGrad = pCtx.createRadialGradient(512, 260, 40, 512, 260, 420);
  pGrad.addColorStop(0, 'rgba(145, 118, 86, 0.35)');
  pGrad.addColorStop(1, 'rgba(42, 36, 30, 0.65)');
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, 1024, 512);

  const drawCarvedFigure = (cx: number, cy: number, scale: number, crowned = false) => {
    pCtx.save();
    pCtx.translate(cx, cy);
    pCtx.scale(scale, scale);
    pCtx.lineCap = 'round';
    pCtx.lineJoin = 'round';
    const pass = (color: string, width: number, ox: number, oy: number) => {
      pCtx.strokeStyle = color;
      pCtx.lineWidth = width;
      pCtx.save();
      pCtx.translate(ox, oy);
      // Head
      pCtx.beginPath();
      pCtx.arc(0, -58, 12, 0, Math.PI * 2);
      pCtx.stroke();
      // Tribal headdress rays inspired by Edakkal carvings
      if (crowned) {
        for (let a = -3; a <= 3; a++) {
          pCtx.beginPath();
          pCtx.moveTo(a * 3, -68);
          pCtx.lineTo(a * 7, -88);
          pCtx.stroke();
        }
      }
      // Torso diamond
      pCtx.beginPath();
      pCtx.moveTo(0, -45);
      pCtx.lineTo(-18, -14);
      pCtx.lineTo(0, 18);
      pCtx.lineTo(18, -14);
      pCtx.closePath();
      pCtx.stroke();
      // Arms raised
      pCtx.beginPath();
      pCtx.moveTo(-16, -34);
      pCtx.lineTo(-42, -52);
      pCtx.lineTo(-46, -72);
      pCtx.moveTo(16, -34);
      pCtx.lineTo(42, -52);
      pCtx.lineTo(46, -72);
      pCtx.stroke();
      // Legs
      pCtx.beginPath();
      pCtx.moveTo(-10, 18);
      pCtx.lineTo(-22, 62);
      pCtx.lineTo(-30, 62);
      pCtx.moveTo(10, 18);
      pCtx.lineTo(22, 62);
      pCtx.lineTo(30, 62);
      pCtx.stroke();
      pCtx.restore();
    };
    pass('rgba(28, 22, 16, 0.8)', 7, 2, 2);
    pass('rgba(222, 200, 162, 0.9)', 3.6, 0, 0);
    pCtx.restore();
  };

  drawCarvedFigure(230, 270, 1.35, true);
  drawCarvedFigure(415, 290, 1.05, false);
  drawCarvedFigure(605, 260, 1.45, true);
  drawCarvedFigure(785, 305, 1.0, false);

  // Ancient wheel / sun symbols & deer-like motif
  pCtx.strokeStyle = 'rgba(218, 195, 152, 0.82)';
  pCtx.lineWidth = 3.2;
  const drawWheel = (wx: number, wy: number, r: number) => {
    pCtx.beginPath();
    pCtx.arc(wx, wy, r, 0, Math.PI * 2);
    pCtx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pCtx.beginPath();
      pCtx.moveTo(wx, wy);
      pCtx.lineTo(wx + Math.cos(a) * r, wy + Math.sin(a) * r);
      pCtx.stroke();
    }
  };
  drawWheel(325, 130, 26);
  drawWheel(705, 135, 30);
  // Stylized geometric chevron band
  pCtx.beginPath();
  for (let x = 140; x <= 880; x += 28) {
    pCtx.lineTo(x, (x / 28) % 2 === 0 ? 415 : 438);
  }
  pCtx.stroke();
  const petroglyph = makeTex(petroC, 1, 1, aniso);

  // 6. Campus Courtyard Pavers
  const [courtC, cCtx] = createCanvas(512, 512);
  cCtx.fillStyle = '#c8bfad';
  cCtx.fillRect(0, 0, 512, 512);
  const tile = 64;
  for (let y = 0; y < 512; y += tile) {
    for (let x = 0; x < 512; x += tile) {
      const shift = Math.floor((hash2(x, y) - 0.5) * 18);
      cCtx.fillStyle = `rgb(${205 + shift}, ${196 + shift}, ${178 + shift})`;
      cCtx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      cCtx.strokeStyle = 'rgba(110, 102, 88, 0.35)';
      cCtx.lineWidth = 2;
      cCtx.strokeRect(x + 1, y + 1, tile - 2, tile - 2);
    }
  }
  const courtyard = makeTex(courtC, 10, 10, aniso);

  // 7. Cream Stucco Wall Texture
  const [stuccoC, stCtx] = createCanvas(256, 256);
  stCtx.fillStyle = '#ece5d4';
  stCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const x = hash2(i, 4.2) * 256;
    const y = hash2(i, 8.8) * 256;
    stCtx.fillStyle = hash2(i, 1.5) > 0.5 ? 'rgba(255,252,244,0.35)' : 'rgba(195,185,165,0.22)';
    stCtx.fillRect(x, y, 3, 3);
  }
  const stucco = makeTex(stuccoC, 3, 2, aniso);

  // 8. Weathered Teak Wood Planks
  const [woodC, wCtx] = createCanvas(512, 256);
  wCtx.fillStyle = '#6c4829';
  wCtx.fillRect(0, 0, 512, 256);
  for (let p = 0; p < 8; p++) {
    const py = p * 32;
    const tone = Math.floor((hash2(p, 2.3) - 0.5) * 22);
    wCtx.fillStyle = `rgb(${112 + tone}, ${74 + Math.floor(tone * 0.7)}, ${43 + Math.floor(tone * 0.5)})`;
    wCtx.fillRect(0, py + 2, 512, 28);
    wCtx.fillStyle = 'rgba(40, 24, 12, 0.35)';
    wCtx.fillRect(0, py, 512, 2);
    for (let g = 0; g < 18; g++) {
      wCtx.strokeStyle = 'rgba(55, 34, 16, 0.28)';
      wCtx.beginPath();
      wCtx.moveTo(0, py + 4 + g * 1.4);
      wCtx.lineTo(512, py + 4 + g * 1.4 + Math.sin(g) * 1.5);
      wCtx.stroke();
    }
  }
  const woodPlank = makeTex(woodC, 3, 2, aniso);

  // 9. Jointed Bamboo Bark
  const [bamC, bCtx] = createCanvas(128, 256);
  const bg = bCtx.createLinearGradient(0, 0, 128, 0);
  bg.addColorStop(0, '#4f6e2d');
  bg.addColorStop(0.5, '#7c9f44');
  bg.addColorStop(1, '#486627');
  bCtx.fillStyle = bg;
  bCtx.fillRect(0, 0, 128, 256);
  for (let y = 32; y < 256; y += 64) {
    bCtx.fillStyle = '#3c5020';
    bCtx.fillRect(0, y - 3, 128, 6);
    bCtx.fillStyle = '#a4bd6a';
    bCtx.fillRect(0, y + 3, 128, 2);
  }
  const bamboo = makeTex(bamC, 1, 3, aniso);

  // 10. Darul Huda Tourist Coach Side Livery (Matches attached emblem!)
  const [busC, busCtx] = createCanvas(1024, 384);
  busCtx.fillStyle = '#f5f2e9';
  busCtx.fillRect(0, 0, 1024, 384);
  // Swooping forest-green stripe
  busCtx.fillStyle = '#114d31';
  busCtx.beginPath();
  busCtx.moveTo(0, 290);
  busCtx.bezierCurveTo(310, 250, 620, 355, 1024, 210);
  busCtx.lineTo(1024, 384);
  busCtx.lineTo(0, 384);
  busCtx.closePath();
  busCtx.fill();
  // Gold accent pinstripe
  busCtx.strokeStyle = '#d9a426';
  busCtx.lineWidth = 8;
  busCtx.beginPath();
  busCtx.moveTo(0, 282);
  busCtx.bezierCurveTo(310, 242, 620, 347, 1024, 202);
  busCtx.stroke();
  // Dark green upper valance
  busCtx.fillStyle = '#0e3c27';
  busCtx.fillRect(0, 0, 1024, 30);
  // Subtle dome silhouette mark
  busCtx.fillStyle = '#114d31';
  busCtx.beginPath();
  busCtx.arc(415, 222, 26, Math.PI, 0);
  busCtx.fill();
  busCtx.fillRect(389, 222, 52, 22);
  busCtx.fillStyle = '#d9a426';
  busCtx.beginPath();
  busCtx.arc(415, 192, 6, 0, Math.PI * 2);
  busCtx.fill();
  // Brand wordmark
  busCtx.fillStyle = '#0e4229';
  busCtx.font = 'bold 56px Georgia, serif';
  busCtx.textBaseline = 'middle';
  busCtx.fillText('DARUL HUDA', 462, 222);
  busCtx.fillStyle = '#f2e8c4';
  busCtx.font = 'bold 22px system-ui, sans-serif';
  busCtx.fillText('WAYANAD EXPLORER  •  CLASS TRIP COACH', 100, 338);
  const busSide = makeTex(busC, 1, 1, aniso);

  // 11. Bus Front Destination Banner
  const [busFC, bfCtx] = createCanvas(512, 128);
  bfCtx.fillStyle = '#081b12';
  bfCtx.fillRect(0, 0, 512, 128);
  bfCtx.strokeStyle = '#d9a426';
  bfCtx.lineWidth = 4;
  bfCtx.strokeRect(8, 8, 496, 112);
  bfCtx.fillStyle = '#f2c752';
  bfCtx.font = 'bold 34px Georgia, serif';
  bfCtx.textAlign = 'center';
  bfCtx.textBaseline = 'middle';
  bfCtx.fillText('WAYANAD SPECIAL', 256, 48);
  bfCtx.fillStyle = '#dce8e0';
  bfCtx.font = '600 20px system-ui, sans-serif';
  bfCtx.fillText('DARUL HUDA ISLAMIC UNIVERSITY', 256, 86);
  const busFront = makeTex(busFC, 1, 1, aniso);

  // 12. University Entrance Welcome Sign
  const [wsC, wsCtx] = createCanvas(1024, 256);
  wsCtx.fillStyle = '#0c3523';
  wsCtx.fillRect(0, 0, 1024, 256);
  wsCtx.strokeStyle = '#e5b13a';
  wsCtx.lineWidth = 10;
  wsCtx.strokeRect(12, 12, 1000, 232);
  wsCtx.strokeStyle = 'rgba(229, 177, 58, 0.45)';
  wsCtx.lineWidth = 2;
  wsCtx.strokeRect(26, 26, 972, 204);
  wsCtx.fillStyle = '#e5b13a';
  wsCtx.font = 'bold 34px Georgia, serif';
  wsCtx.textAlign = 'center';
  wsCtx.fillText('WELCOME TO', 512, 74);
  wsCtx.fillStyle = '#f8f4ea';
  wsCtx.font = 'bold 54px Georgia, serif';
  wsCtx.fillText('DARUL HUDA ISLAMIC UNIVERSITY', 512, 146);
  wsCtx.fillStyle = '#ebd082';
  wsCtx.font = '600 26px system-ui, sans-serif';
  wsCtx.fillText('WAYANAD EXPLORER  •  VIRTUAL CLASS TRIP', 512, 198);
  const welcomeSign = makeTex(wsC, 1, 1, aniso);

  // 13. Wooden Wayanad Trail Signpost
  const [rsC, rsCtx] = createCanvas(512, 128);
  rsCtx.fillStyle = '#5c3b1e';
  rsCtx.fillRect(0, 0, 512, 128);
  rsCtx.strokeStyle = '#d9a426';
  rsCtx.lineWidth = 4;
  rsCtx.strokeRect(8, 8, 496, 112);
  rsCtx.fillStyle = '#f7efe0';
  rsCtx.font = 'bold 30px Georgia, serif';
  rsCtx.textAlign = 'center';
  rsCtx.textBaseline = 'middle';
  rsCtx.fillText('EDAKKAL • KURUVA • CHEMBRA', 256, 64);
  const roadSign = makeTex(rsC, 1, 1, aniso);

  // 14. Educational Plaque Board Texture
  const [plC, plCtx] = createCanvas(256, 192);
  plCtx.fillStyle = '#123827';
  plCtx.fillRect(0, 0, 256, 192);
  plCtx.strokeStyle = '#e0ad38';
  plCtx.lineWidth = 8;
  plCtx.strokeRect(8, 8, 240, 176);
  plCtx.fillStyle = '#e5b13a';
  plCtx.font = 'bold 22px Georgia, serif';
  plCtx.textAlign = 'center';
  plCtx.fillText('WAYANAD', 128, 52);
  plCtx.fillStyle = '#f2ede0';
  plCtx.font = '600 18px system-ui, sans-serif';
  plCtx.fillText('FIELD GUIDE', 128, 84);
  plCtx.fillStyle = '#c8c0a8';
  plCtx.fillRect(46, 110, 164, 6);
  plCtx.fillRect(58, 128, 140, 6);
  plCtx.fillRect(72, 146, 112, 6);
  const plaqueFace = makeTex(plC, 1, 1, aniso);

  // 15. Radial Contact Shadow Texture
  const [csC, csCtx] = createCanvas(128, 128);
  const cg = csCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  cg.addColorStop(0, 'rgba(6, 16, 10, 0.52)');
  cg.addColorStop(0.55, 'rgba(6, 16, 10, 0.22)');
  cg.addColorStop(1, 'rgba(6, 16, 10, 0)');
  csCtx.fillStyle = cg;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = makeTex(csC, 1, 1, 1);

  const all = [
    grass,
    soil,
    asphalt,
    granite,
    petroglyph,
    courtyard,
    stucco,
    woodPlank,
    bamboo,
    busSide,
    busFront,
    welcomeSign,
    roadSign,
    plaqueFace,
    contactShadow,
  ];

  return {
    grass,
    soil,
    asphalt,
    granite,
    petroglyph,
    courtyard,
    stucco,
    woodPlank,
    bamboo,
    busSide,
    busFront,
    welcomeSign,
    roadSign,
    plaqueFace,
    contactShadow,
    dispose: () => all.forEach((t) => t.dispose()),
  };
}
