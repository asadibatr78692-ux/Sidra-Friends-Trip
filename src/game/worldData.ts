import type {
  BadgeInfo,
  CharacterPreset,
  DestinationInfo,
  MissionItem,
  PlaqueInfo,
  RelicInfo,
  ZoneId,
} from './types';

export const CHARACTER_PRESETS: CharacterPreset[] = [
  {
    id: 'kurta-emerald',
    name: 'Classic Scholar',
    role: 'Emerald Kurta & White Kufi',
    topColor: '#17593d',
    bottomColor: '#e8e4d8',
    accentColor: '#d9a426',
    skinColor: '#c48f68',
    hairColor: '#1d1612',
    capStyle: 'kufi',
    backpackColor: '#3f3428',
  },
  {
    id: 'ivory-jubba',
    name: 'Heritage Ivory',
    role: 'Ivory Kurta & Forest Sash',
    topColor: '#ede8da',
    bottomColor: '#dfd9c9',
    accentColor: '#144c33',
    skinColor: '#b9815a',
    hairColor: '#18120e',
    capStyle: 'kufi',
    backpackColor: '#254736',
  },
  {
    id: 'explorer-khaki',
    name: 'Trail Explorer',
    role: 'Khaki Field Jacket & Pack',
    topColor: '#8d7a56',
    bottomColor: '#2e353b',
    accentColor: '#d9a426',
    skinColor: '#cc9872',
    hairColor: '#241a13',
    capStyle: 'trek',
    backpackColor: '#7a4b2a',
  },
  {
    id: 'varsity-green',
    name: 'Campus Guide',
    role: 'Darul Huda Varsity Polo',
    topColor: '#0f3d28',
    bottomColor: '#2c3440',
    accentColor: '#f2c752',
    skinColor: '#b57b55',
    hairColor: '#15100d',
    capStyle: 'none',
    backpackColor: '#20262b',
  },
  {
    id: 'saffron-trekker',
    name: 'Peak Trekker',
    role: 'Amber Shell & Cargo Trousers',
    topColor: '#b86827',
    bottomColor: '#3c423a',
    accentColor: '#f5e9c8',
    skinColor: '#c9936d',
    hairColor: '#261b14',
    capStyle: 'trek',
    backpackColor: '#1b382b',
  },
  {
    id: 'slate-hoodie',
    name: 'Mist Traveller',
    role: 'Slate Jacket & Navy Trousers',
    topColor: '#394b59',
    bottomColor: '#1f2833',
    accentColor: '#d9a426',
    skinColor: '#ba835c',
    hairColor: '#1c1511',
    capStyle: 'none',
    backpackColor: '#5c4033',
  },
];

export const DESTINATIONS: Record<ZoneId, DestinationInfo> = {
  campus: {
    id: 'campus',
    title: 'Darul Huda Islamic University',
    shortTitle: 'Darul Huda',
    region: 'Chemmad, Malappuram',
    elevation: '42 m',
    summary: 'Starting point of our class trip. Gather by the grand gateway and board the Darul Huda tourist coach to begin climbing into the misty Western Ghats.',
    spawn: { x: 0, z: 18, yaw: Math.PI },
    busPosition: { x: 11, z: 12, yaw: Math.PI * 0.5 },
    mapRadius: 56,
  },
  edakkal: {
    id: 'edakkal',
    title: 'Edakkal Caves',
    shortTitle: 'Edakkal Caves',
    region: 'Ambukuthi Hills, Wayanad',
    elevation: '1,200 m',
    summary: 'Natural granite cleft cave sheltering Neolithic petroglyphs dating back over 6,000 years, etched across towering stone chambers.',
    spawn: { x: 0, z: 32, yaw: Math.PI },
    busPosition: { x: -12, z: 36, yaw: Math.PI * 0.48 },
    mapRadius: 62,
  },
  kuruva: {
    id: 'kuruva',
    title: 'Kuruva Islands',
    shortTitle: 'Kuruva Islands',
    region: 'Kabini River Delta, Wayanad',
    elevation: '720 m',
    summary: 'A protected cluster of evergreen river islands laced with bamboo forests, wooden footbridges, and calm emerald channels to cross by bamboo raft.',
    spawn: { x: -29, z: 9, yaw: Math.PI * 0.5 },
    busPosition: { x: -34, z: -10, yaw: 0 },
    mapRadius: 64,
  },
  chembra: {
    id: 'chembra',
    title: 'Chembra Peak',
    shortTitle: 'Chembra Peak',
    region: 'Meppadi, Wayanad',
    elevation: '2,100 m',
    summary: 'The highest summit in Wayanad, famous for rolling emerald meadows, cloud-swept trekking trails, and the perennial heart-shaped lake Hridaya Saras.',
    spawn: { x: 0, z: 44, yaw: Math.PI },
    busPosition: { x: 13, z: 46, yaw: -Math.PI * 0.52 },
    mapRadius: 72,
  },
};

export const DESTINATION_ORDER: ZoneId[] = ['campus', 'edakkal', 'kuruva', 'chembra'];

export const PLAQUES: PlaqueInfo[] = [
  {
    id: 'plaque-campus-1',
    zone: 'campus',
    x: -7.5,
    z: 9.5,
    title: 'Welcome to the Wayanad Class Trip',
    subtitle: 'Darul Huda Islamic University',
    body: 'Established in 1986 at Chemmad, Darul Huda blends Islamic scholarship with modern humanities and sciences. Today our batch departs east toward the Western Ghats.',
    fact: 'The drive from Malappuram to Wayanad climbs through the scenic Thamarassery Ghat with nine hairpin bends.',
  },
  {
    id: 'plaque-edakkal-1',
    zone: 'edakkal',
    x: 6.5,
    z: 18,
    title: 'A Natural Split Cleft',
    subtitle: 'Ambukuthi Hills Geology',
    body: 'Edakkal is not a true tunnel cave—it is a dramatic cleft formed when a massive granite boulder wedged itself between two towering vertical rock faces.',
    fact: 'The Malayalam word "Edakkal" literally translates to "a stone in between".',
  },
  {
    id: 'plaque-edakkal-2',
    zone: 'edakkal',
    x: -1.8,
    z: -4.5,
    title: 'Neolithic Petroglyphs',
    subtitle: '6,000+ Years of Living History',
    body: 'Carvings on these dark granite walls depict human figures with tall headdresses, wheeled carts, animals, and geometric symbols from the late Stone Age.',
    fact: 'Fred Fawcett documented these prehistoric rock engravings in 1890, linking Wayanad to ancient trade routes.',
  },
  {
    id: 'plaque-kuruva-1',
    zone: 'kuruva',
    x: -22,
    z: 4.5,
    title: 'Kabini River Ecosystem',
    subtitle: 'Kuruva Dweep Sanctuary',
    body: 'Spread across 950 acres of uninhabited islands on a tributary of the Kabini River, Kuruva stays cool and shaded beneath dense bamboo and evergreen canopies.',
    fact: 'Over 150 species of birds and rare orchids thrive inside the quiet riverine microclimate.',
  },
  {
    id: 'plaque-kuruva-2',
    zone: 'kuruva',
    x: 16,
    z: -5,
    title: 'Bamboo Craft & Crossings',
    subtitle: 'Sustainable River Travel',
    body: 'Local communities have long navigated these shallow emerald channels on hand-lashed bamboo rafts and built raised timber walkways that protect the island floor.',
    fact: 'Bamboo is one of the fastest-growing woody grasses on Earth and anchors the riverbanks against monsoon erosion.',
  },
  {
    id: 'plaque-chembra-1',
    zone: 'chembra',
    x: -5.5,
    z: 27,
    title: 'Hridaya Saras',
    subtitle: 'The Heart-Shaped Lake',
    body: 'Halfway up the grassy ridge sits Wayanad’s most beloved natural landmark—a crystal-clear heart-shaped tarn framed by green rolling slopes and drifting mist.',
    fact: 'Locals say the heart-shaped lake has never dried up completely, even during peak summer months.',
  },
  {
    id: 'plaque-chembra-2',
    zone: 'chembra',
    x: 3.5,
    z: -21,
    title: 'Chembra Summit Ridge',
    subtitle: '2,100 Metres Above Sea Level',
    body: 'Standing atop the highest peak in Wayanad, travellers look out across the Nilgiri hills, tea estates of Meppadi, and cloud valleys of the Western Ghats.',
    fact: 'The Western Ghats are a UNESCO World Heritage biodiversity hotspot older than the Himalayas.',
  },
];

export const RELICS: RelicInfo[] = [
  {
    id: 'relic-compass',
    zone: 'campus',
    x: -16,
    z: -5,
    title: 'Brass Scholar Compass',
    description: 'An antique pocket compass tucked beside the university garden bench—perfect for orienting our trek.',
    color: '#e5b13a',
  },
  {
    id: 'relic-chisel',
    zone: 'edakkal',
    x: 15,
    z: -11,
    title: 'Ancient Granite Chisel',
    description: 'A replica Stone Age carving tool left near the upper overlook beside the petroglyph cliff.',
    color: '#d8c29d',
  },
  {
    id: 'relic-flute',
    zone: 'kuruva',
    x: 24,
    z: 14,
    title: 'River Bamboo Flute',
    description: 'A handcrafted bamboo flute resting on the far eastern island beneath the shaded groves.',
    color: '#7ed17b',
  },
  {
    id: 'relic-orchid',
    zone: 'chembra',
    x: -19,
    z: -14,
    title: 'Golden Mountain Orchid',
    description: 'A rare Western Ghats highland orchid blooming in the mist above Hridaya Saras.',
    color: '#f5b841',
  },
];

export const PHOTO_SPOTS: { id: string; zone: ZoneId; x: number; z: number; title: string }[] = [
  { id: 'photo-campus', zone: 'campus', x: 0, z: 4, title: 'University Gate Group Photo' },
  { id: 'photo-edakkal', zone: 'edakkal', x: 0, z: 8, title: 'Edakkal Cliff Arch Photo' },
  { id: 'photo-kuruva', zone: 'kuruva', x: 1, z: -2, title: 'Kuruva Bridge Group Photo' },
  { id: 'photo-chembra', zone: 'chembra', x: 0, z: -17, title: 'Heart Lake Ridge Panorama' },
];

export const MISSIONS: MissionItem[] = [
  { id: 'visit-edakkal', zone: 'edakkal', title: 'Reach Edakkal Caves', description: 'Ride the tourist bus up to Ambukuthi Hills.', category: 'explore' },
  { id: 'explore-cavern', zone: 'edakkal', title: 'Enter the Petroglyph Cleft', description: 'Walk deep inside the ancient granite cavern.', category: 'activity' },
  { id: 'visit-kuruva', zone: 'kuruva', title: 'Arrive at Kuruva Islands', description: 'Travel to the Kabini river island sanctuary.', category: 'explore' },
  { id: 'cross-river', zone: 'kuruva', title: 'Cross the River by Raft', description: 'Board the bamboo raft and paddle across the channel.', category: 'activity' },
  { id: 'visit-chembra', zone: 'chembra', title: 'Reach Chembra Foothills', description: 'Drive past Meppadi tea slopes to the trailhead.', category: 'explore' },
  { id: 'summit-trek', zone: 'chembra', title: 'Complete the Summit Trek', description: 'Climb past the heart-shaped lake to the viewpoint pavilion.', category: 'activity' },
  { id: 'relic-compass', zone: 'campus', title: 'Find Brass Scholar Compass', description: 'Hidden object in the Darul Huda gardens.', category: 'relic' },
  { id: 'relic-chisel', zone: 'edakkal', title: 'Find Ancient Granite Chisel', description: 'Hidden object near the Edakkal rocky cliffs.', category: 'relic' },
  { id: 'relic-flute', zone: 'kuruva', title: 'Find River Bamboo Flute', description: 'Hidden object on the far island of Kuruva.', category: 'relic' },
  { id: 'relic-orchid', zone: 'chembra', title: 'Find Golden Mountain Orchid', description: 'Hidden object on the misty upper ridge.', category: 'relic' },
  { id: 'read-3-facts', zone: 'any', title: 'Discover 3 Wayanad Facts', description: 'Read educational plaques across the destinations.', category: 'fact' },
  { id: 'take-photo', zone: 'any', title: 'Capture a Class Photo', description: 'Take a virtual group photograph for the memories album.', category: 'photo' },
];

export const BADGES: BadgeInfo[] = [
  {
    id: 'badge-historian',
    title: 'Stone Age Historian',
    description: 'Explored Edakkal Caves and found the Granite Chisel.',
    requirementIds: ['explore-cavern', 'relic-chisel'],
  },
  {
    id: 'badge-river',
    title: 'Kabini Navigator',
    description: 'Crossed Kuruva Islands by bamboo raft and found the Flute.',
    requirementIds: ['cross-river', 'relic-flute'],
  },
  {
    id: 'badge-summit',
    title: 'Chembra Summiteer',
    description: 'Completed the mountain trek and found the Golden Orchid.',
    requirementIds: ['summit-trek', 'relic-orchid'],
  },
  {
    id: 'badge-scholar',
    title: 'Wayanad Scholar',
    description: 'Discovered 3 educational facts across the class trip.',
    requirementIds: ['read-3-facts'],
  },
  {
    id: 'badge-memories',
    title: 'Memory Keeper',
    description: 'Captured a virtual group photo of the journey.',
    requirementIds: ['take-photo'],
  },
  {
    id: 'badge-explorer',
    title: 'Grand Explorer',
    description: 'Found all 4 hidden artifacts across the entire trip.',
    requirementIds: ['relic-compass', 'relic-chisel', 'relic-flute', 'relic-orchid'],
  },
];

// --- Deterministic Terrain Height & River Helpers ---

export function isOnKuruvaBridge(x: number, z: number): boolean {
  // Bridge 1: West mainland (-21.5) to center island (-5.5) around z = 1.5
  if (x >= -23 && x <= -4 && Math.abs(z - 1.5) <= 2.3) return true;
  // Bridge 2: Center island (6.5) to east island (17.5) around z = -3.0
  if (x >= 5 && x <= 19 && Math.abs(z + 3.0) <= 2.3) return true;
  return false;
}

export function kuruvaBridgeHeight(x: number, z: number): number | null {
  if (x >= -23 && x <= -4 && Math.abs(z - 1.5) <= 2.3) {
    const t = (x + 23) / 19;
    return 0.72 + Math.sin(t * Math.PI) * 1.15;
  }
  if (x >= 5 && x <= 19 && Math.abs(z + 3.0) <= 2.3) {
    const t = (x - 5) / 14;
    return 0.72 + Math.sin(t * Math.PI) * 0.95;
  }
  return null;
}

// Smooth heart-shaped signed mask for Chembra's Hridaya Saras lake
export function chembraHeartLakeDepth(x: number, z: number): number {
  // Centered around (x = 0, z = 4)
  const lx = x / 11.5;
  const lz = -(z - 4.0) / 10.5 + 0.12;
  const a = lx * lx + lz * lz - 1.0;
  const val = a * a * a - lx * lx * lz * lz * lz;
  if (val < 0) {
    return Math.min(1, Math.abs(val) * 1.6);
  }
  return 0;
}

export function kuruvaRiverMask(x: number, z: number): number {
  // Returns > 0 when inside the river channel
  const channel1Center = -13.5 + Math.sin(z * 0.065) * 3.8;
  const channel2Center = 12.0 + Math.cos(z * 0.07 + 0.6) * 3.2;
  const d1 = Math.abs(x - channel1Center);
  const d2 = Math.abs(x - channel2Center);
  const halfW1 = 5.4;
  const halfW2 = 4.6;
  const m1 = Math.max(0, 1 - d1 / halfW1);
  const m2 = Math.max(0, 1 - d2 / halfW2);
  // Subtle northern & southern pool widening
  const pool = Math.max(0, 1 - Math.hypot(x - 0, z - 28) / 13) * 0.9;
  return Math.max(m1, m2, pool);
}

export function groundHeightAt(zone: ZoneId, x: number, z: number): number {
  switch (zone) {
    case 'campus': {
      // Flat manicured courtyard with gentle outer hills
      const dist = Math.hypot(x, z);
      const hill = dist > 40 ? Math.pow((dist - 40) * 0.09, 1.55) * 1.6 : 0;
      const wave = dist > 38 ? Math.sin(x * 0.07) * Math.cos(z * 0.07) * 1.2 : 0;
      return Math.max(0, hill + wave);
    }

    case 'edakkal': {
      // Sloping ascent north (-Z) toward Ambukuthi cave cliffs
      const slope = z < 32 ? Math.max(0, (32 - z) * 0.145) : 0;
      const trailFlat = Math.abs(x) < 5.5 && z > -24 && z < 34 ? 1 : 0;
      const sideRidge =
        Math.abs(x) > 12 ? Math.pow((Math.abs(x) - 12) * 0.12, 1.45) * 2.2 : 0;
      const rockNoise =
        (Math.sin(x * 0.12) * Math.cos(z * 0.1) * 0.7 +
          Math.sin((x + z) * 0.06) * 0.9) *
        (trailFlat ? 0.12 : 0.75);
      // Flat terrace at cave entrance and upper overlook
      let h = Math.max(0, slope + sideRidge + rockNoise);
      if (z >= -20 && z <= 4 && Math.abs(x) <= 7.5) {
        h = 3.8 + Math.max(0, (4 - z) * 0.08);
      }
      // Steep back cliff wall behind the cave
      if (z < -21) {
        h += Math.pow((-21 - z) * 0.25, 1.5) * 3.8;
      }
      // Parking apron flat at south end
      if (z > 29 && Math.abs(x) < 22) {
        return Math.max(0, (34 - z) * 0.04);
      }
      return h;
    }

    case 'kuruva': {
      const bridgeH = kuruvaBridgeHeight(x, z);
      if (bridgeH !== null) return bridgeH;

      const river = kuruvaRiverMask(x, z);
      if (river > 0.25) {
        // Riverbed drops gently below water surface (water level y = 0)
        return -0.2 - (river - 0.25) * 1.45;
      }
      const bank = Math.max(0, 1 - river / 0.25);
      const islandUndulation =
        0.55 +
        Math.sin(x * 0.11) * Math.cos(z * 0.09) * 0.35 +
        Math.cos((x - z) * 0.06) * 0.25;
      const outerHills =
        Math.hypot(x, z) > 46
          ? Math.pow((Math.hypot(x, z) - 46) * 0.11, 1.5) * 2.2
          : 0;
      return -0.15 + bank * islandUndulation + outerHills;
    }

    case 'chembra': {
      // Expansive rolling mountain ridge climbing northward (-Z)
      const dist = Math.hypot(x, z);
      const baseSlope = z < 48 ? Math.max(0, (48 - z) * 0.21) : 0;
      // Dramatic valley cradling the heart-shaped lake at (0, 4)
      const bowlDist = Math.hypot(x * 0.85, z - 4);
      const bowlFlatten = Math.exp(-(bowlDist * bowlDist) / 340);
      const heartDepth = chembraHeartLakeDepth(x, z);

      // Sweeping side mountain peaks flanking the view
      const flankingPeaks =
        Math.abs(x) > 18
          ? Math.pow((Math.abs(x) - 18) * 0.085, 1.55) * 5.2
          : 0;

      // Towering summit ridge behind the lake
      const summitPush =
        z < -12 ? Math.pow((-12 - z) * 0.085, 1.45) * 3.8 : 0;

      const organic =
        Math.sin(x * 0.065) * Math.cos(z * 0.055) * 1.4 +
        Math.sin((x + z) * 0.035) * 1.8;

      let h = baseSlope + flankingPeaks + summitPush + organic * (1 - bowlFlatten * 0.7);
      // Blend toward calm meadow level around the heart lake
      const lakeSurface = 8.4;
      h = h * (1 - bowlFlatten * 0.82) + lakeSurface * (bowlFlatten * 0.82);

      // Carve the heart lake basin
      if (heartDepth > 0) {
        h = lakeSurface - 0.15 - heartDepth * 1.45;
      }

      // Smooth trekking trail flat ribbon along east side of the lake up to summit
      const trailX = Math.sin((z - 10) * 0.08) * 11.5;
      const distToTrail = Math.abs(x - trailX);
      if (z > -20 && z < 46 && distToTrail < 3.5 && heartDepth === 0) {
        const trailH = baseSlope + (z < -12 ? Math.pow((-12 - z) * 0.085, 1.45) * 2.1 : 0);
        const blend = (1 - distToTrail / 3.5) * 0.35;
        h = h * (1 - blend) + trailH * blend;
      }

      // Outer mountain horizon ring
      if (dist > 60) {
        h += Math.pow((dist - 60) * 0.1, 1.55) * 4.5;
      }
      // Keep parking apron flat
      if (z > 41 && Math.abs(x) < 22) {
        return Math.max(0, (48 - z) * 0.08);
      }
      return Math.max(0, h);
    }
  }
}

export const CHEMBRA_LAKE_LEVEL = 8.28;
export const KURUVA_WATER_LEVEL = 0.0;
