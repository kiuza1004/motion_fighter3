/**
 * 5 Distinct Selectable 24x24 Stages / Biomes for Arcane Doom: Motion Fighter 3.
 *
 * Unified Tile Legend:
 * 0: Walkable ground (asphalt / promenade / trail / grass / concrete)
 * 1: Primary tall structure (skyscraper / waterfront tower / mountain cliff / ancient spire / factory hall)
 * 2: Secondary mid structure (neon shop / riverside terrace / mossy crag / mossy ruin wall / rusty warehouse)
 * 3: Landmark monolith (rune pillar / bridge lantern pier / shrine stone / stonehenge megalith / furnace stack)
 * 4: Low cover / barrier (barricade / low stone railing / boulder / ruin low-wall / container)
 * 5: Boss sanctuary gate (citadel gate / grand bridge gate / mountain shrine gate / ancient arch / reactor gate)
 * 8: 3D Tree tile (pine / meadow oak - blocks walk, open canopy vista)
 * 9: Shimmering River Water (blocks walk, open sightline & spells fly right over!)
 */

export const MAP_WIDTH = 24;
export const MAP_HEIGHT = 24;

// 1. 🏙️ 네온 고층 도시 (빌딩 많은 도시)
// prettier-ignore
const GRID_METRO = [
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,2,2,1,1,3,0,0,0,0,0,3,1,2,2,1,1,2,2,1,1,1,1,1],
  [1,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,1,1,1],
  [1,1,0,0,0,2,2,4,0,0,3,0,0,0,0,0,0,0,0,0,0,2,1,1],
  [1,1,0,0,1,1,1,1,0,0,1,1,0,0,0,2,2,0,0,0,0,1,1,1],
  [1,2,0,0,1,1,1,1,0,0,1,1,0,0,0,1,1,0,0,0,0,2,1,1],
  [1,2,0,0,0,0,2,1,0,0,2,2,0,0,0,1,1,0,0,0,0,1,1,1],
  [1,1,1,4,0,0,2,1,0,0,1,1,0,0,0,4,5,0,0,0,5,4,1,1],
  [1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,1,5,0,0,0,5,1,1,1],
  [1,2,2,1,0,0,1,1,3,0,0,0,0,0,0,1,1,0,0,0,1,1,1,1],
  [1,2,0,0,0,0,1,1,0,0,0,0,0,0,3,1,3,0,0,0,0,3,1,1],
  [1,1,0,0,0,0,2,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,1],
  [1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,5,1],
  [1,2,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,1,1],
  [1,2,0,0,0,2,2,1,0,0,0,0,0,0,3,1,0,0,0,0,0,0,1,1],
  [1,1,0,0,0,1,1,1,3,0,0,0,0,1,1,1,0,0,0,0,0,0,5,1],
  [1,2,0,0,0,1,1,2,2,4,0,0,0,2,1,1,0,0,0,0,0,0,5,1],
  [1,2,0,0,0,2,1,1,1,1,0,0,0,2,1,3,0,0,0,0,0,0,5,1],
  [1,1,0,0,0,1,1,1,1,1,0,0,0,1,1,5,0,0,0,0,0,0,5,1],
  [1,2,0,0,0,2,2,0,0,0,0,0,0,0,0,5,0,0,0,0,0,0,5,1],
  [1,2,0,0,0,0,0,0,0,0,2,2,0,0,0,3,0,0,0,0,0,3,5,1],
  [1,1,0,0,0,0,0,0,0,0,1,1,1,1,1,1,5,5,5,5,5,5,1,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
];

// 2. 🌊 강변 수변 도시 (강물 + 수변 산책로 + 돌다리 + 강변 고층 야경)
// prettier-ignore
const GRID_RIVERSIDE = [
  [1,1,1,1,1,1,9,9,9,9,9,9,9,9,9,1,1,1,1,1,1,1,1,1],
  [1,9,9,9,9,9,9,9,9,9,9,9,9,9,9,9,2,2,1,1,1,1,1,1],
  [9,9,9,9,9,9,9,9,9,9,9,9,9,9,9,9,0,0,0,0,0,2,1,1],
  [9,9,9,9,9,9,3,0,0,0,0,0,0,3,9,9,0,0,0,0,0,0,2,1],
  [9,9,9,9,9,9,0,0,0,0,0,0,0,0,9,9,0,0,8,0,0,0,1,1],
  [9,9,9,9,9,9,0,0,0,0,0,0,0,0,5,0,0,0,0,0,0,0,2,1],
  [9,9,9,9,9,9,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,1],
  [9,9,9,9,9,9,3,0,0,0,0,0,0,3,5,0,0,0,0,0,0,0,5,1],
  [9,9,9,9,9,9,9,9,0,0,0,9,9,9,9,9,0,0,0,0,0,0,5,1],
  [9,9,9,9,9,9,9,9,0,0,0,9,9,9,9,9,0,0,0,0,0,0,5,1],
  [9,9,9,9,9,9,9,9,0,0,0,9,9,9,9,9,0,0,0,0,0,0,1,1],
  [9,9,9,9,9,9,9,9,0,0,0,9,9,9,9,9,4,0,0,0,0,4,1,1],
  [9,9,9,9,9,9,4,0,0,0,0,0,0,4,9,9,2,0,0,0,0,2,1,1],
  [9,9,9,9,9,9,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1],
  [9,9,9,9,9,9,0,0,0,0,0,0,0,0,0,0,8,0,0,0,0,1,1,1],
  [9,9,9,9,9,9,0,0,0,0,0,0,0,0,2,2,0,0,0,0,0,2,1,1],
  [9,9,9,9,9,9,0,0,0,0,0,0,0,0,1,2,0,0,0,0,0,1,1,1],
  [9,9,9,9,9,9,0,0,0,0,8,0,0,0,1,1,0,0,0,0,0,2,1,1],
  [9,9,9,9,9,9,0,0,0,0,0,0,0,0,2,1,0,0,0,0,0,1,1,1],
  [9,9,9,9,9,9,0,0,0,0,0,0,0,0,2,2,0,0,0,0,0,2,1,1],
  [9,9,9,9,9,9,3,0,0,0,0,0,0,0,0,0,0,0,0,0,3,1,1,1],
  [9,9,9,9,9,9,4,4,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1],
  [1,9,9,9,9,9,1,1,2,2,1,1,2,2,1,1,1,1,1,1,1,1,1,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
];

// 3. ⛰️ 안개 낀 산 기슭 (암벽 절벽 + 소나무 숲 + 구불구불한 산길 + 산정 사당 광장)
// prettier-ignore
const GRID_MOUNTAIN = [
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,1,2,2,1,1,1,2,2,1,1,1,1,1,2,2,1,1,1,1,1,1,1,1],
  [1,2,8,0,0,0,8,2,1,1,2,8,0,0,0,0,0,8,2,1,1,1,1,1],
  [1,2,0,0,0,0,0,0,8,2,0,0,0,0,0,0,0,0,0,8,2,1,1,1],
  [1,1,0,0,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,1,1],
  [1,2,0,0,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,0,0,5,1,1],
  [1,2,8,0,0,0,0,8,2,1,0,0,0,0,0,0,0,0,0,0,0,5,1,1],
  [1,1,2,2,0,0,0,2,1,1,8,0,0,0,0,0,0,0,0,0,0,5,1,1],
  [1,1,1,2,0,0,0,0,8,2,2,0,0,0,0,0,0,0,0,0,0,5,1,1],
  [1,2,8,0,0,0,0,0,0,0,0,0,0,0,3,0,0,0,0,0,8,2,1,1],
  [1,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,8,2,2,1,1,1,1,1],
  [1,1,0,0,0,4,0,0,0,0,0,0,0,0,0,8,2,1,1,1,1,1,1,1],
  [1,2,0,0,0,0,0,0,8,2,2,1,8,0,0,0,0,0,8,2,1,1,1,1],
  [1,2,8,0,0,0,0,2,1,1,1,1,2,0,0,0,0,0,0,2,1,1,1,1],
  [1,1,2,0,0,0,0,2,1,1,2,8,0,0,0,0,0,0,0,0,2,1,1,1],
  [1,1,2,0,0,0,0,0,8,0,0,0,0,0,0,4,0,0,0,0,2,1,1,1],
  [1,2,8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,8,1,1,1],
  [1,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,1,1,1],
  [1,1,0,0,0,3,0,0,0,8,2,2,1,2,8,0,0,0,0,0,2,1,1,1],
  [1,2,0,0,0,0,0,0,0,2,1,1,1,1,2,0,0,0,0,8,1,1,1,1],
  [1,2,0,0,0,0,0,0,8,1,1,1,1,1,1,8,0,0,0,2,1,1,1,1],
  [1,1,2,0,0,0,0,8,2,1,1,1,1,1,1,2,2,2,2,1,1,1,1,1],
  [1,1,1,2,2,2,2,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
];

// 4. 🌿 바람 부는 초원 (탁 트인 푸른 평원 + 고대 스톤헨지 유적 + 외곽 숲)
// prettier-ignore
const GRID_MEADOW = [
  [8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8],
  [8,8,0,0,0,0,8,0,0,0,0,0,0,0,0,0,0,8,0,0,0,0,8,8],
  [8,0,0,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,8],
  [8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,8],
  [8,0,0,0,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,0,0,0,8],
  [8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,8],
  [8,8,0,0,0,0,0,0,3,0,0,0,0,0,0,3,0,0,0,0,0,0,8,8],
  [8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,8],
  [8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,0,8],
  [8,0,0,8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,8],
  [8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,8],
  [8,0,0,0,0,0,0,0,0,0,0,4,0,0,0,0,0,0,0,0,0,0,0,8],
  [8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,8],
  [8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,8],
  [8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,8],
  [8,0,0,0,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,8,0,0,8],
  [8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,8],
  [8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,8],
  [8,0,0,0,4,0,0,0,0,0,0,0,0,0,4,0,0,0,0,0,0,0,0,8],
  [8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,8],
  [8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,8],
  [8,8,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,8,8],
  [8,8,8,0,0,0,0,0,8,0,0,0,0,0,0,8,0,0,0,0,0,8,8,8],
  [8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8,8]
];

// 5. 🏭 증기 공장지대 (녹슨 철판 창고 + 파이프라인 + 컨테이너 + 용광로 보스 구역)
// prettier-ignore
const GRID_FACTORY = [
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,1,2,2,1,1,3,0,0,0,0,0,0,0,3,1,1,2,2,1,1,1,1,1],
  [1,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,1,1,1],
  [1,2,0,0,0,0,0,0,0,4,4,0,0,0,0,0,0,0,0,0,0,2,1,1],
  [1,1,0,0,0,1,1,2,0,0,0,0,0,2,1,1,0,0,0,0,0,1,1,1],
  [1,1,0,0,0,1,1,2,0,0,0,0,0,2,1,1,0,0,0,0,0,5,1,1],
  [1,2,0,0,0,2,2,0,0,0,0,0,0,0,2,2,0,0,0,0,0,5,1,1],
  [1,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,1,1],
  [1,1,0,0,0,0,0,0,0,3,0,0,3,0,0,0,0,0,0,0,0,5,1,1],
  [1,1,4,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5,1,1],
  [1,2,2,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1],
  [1,1,1,2,0,0,0,0,0,0,0,0,0,0,0,0,2,2,4,0,0,1,1,1],
  [1,1,1,2,0,0,0,0,4,4,0,0,0,4,4,0,1,1,2,0,0,2,1,1],
  [1,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,0,0,2,1,1],
  [1,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,2,0,0,0,1,1,1],
  [1,1,0,0,0,2,2,1,1,0,0,0,0,1,1,2,0,0,0,0,0,1,1,1],
  [1,1,0,0,0,2,2,1,1,0,0,0,0,1,1,2,0,0,0,0,0,2,1,1],
  [1,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,1,1],
  [1,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,0,1,1,1],
  [1,1,0,0,0,0,0,0,4,0,0,0,0,4,0,0,0,0,0,0,0,1,1,1],
  [1,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,1,1,1],
  [1,1,2,2,0,0,0,0,0,0,0,0,0,0,0,0,2,2,2,2,1,1,1,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
];

export const STAGES = [
  {
    id: 'metro',
    name: '네온 고층 도시',
    shortName: '고층 도시',
    icon: '🏙️',
    badge: 'RAINY METROPOLIS',
    description: '비 내리는 한밤의 마천루와 네온 상가가 밀집한 현대 도시',
    grid: GRID_METRO,
    start: { x: 3.0, y: 20.5, angle: -Math.PI / 2 },
    zones: [
      {
        id: 'metro_1',
        name: '네온 진입로',
        triggerX: 3.0,
        triggerY: 16.5,
        triggerRadius: 3.2,
        monsters: [
          { type: 'imp', x: 2.6, y: 12.8 },
          { type: 'imp', x: 4.1, y: 12.2 }
        ]
      },
      {
        id: 'metro_2',
        name: '중앙 마법 사거리',
        triggerX: 8.5,
        triggerY: 12.8,
        triggerRadius: 3.6,
        monsters: [
          { type: 'imp', x: 11.2, y: 11.2 },
          { type: 'gargoyle', x: 12.8, y: 12.8 },
          { type: 'golem', x: 11.8, y: 14.0 }
        ]
      },
      {
        id: 'metro_3',
        name: '그림자 골목길',
        triggerX: 13.0,
        triggerY: 7.5,
        triggerRadius: 3.5,
        monsters: [
          { type: 'gargoyle', x: 12.8, y: 3.5 },
          { type: 'imp', x: 14.5, y: 3.2 },
          { type: 'golem', x: 17.5, y: 3.5 }
        ]
      },
      {
        id: 'metro_4',
        name: '시타델 보스 광장',
        triggerX: 18.8,
        triggerY: 11.5,
        triggerRadius: 4.2,
        isBossZone: true,
        monsters: [
          { type: 'imp', x: 17.0, y: 15.2 },
          { type: 'gargoyle', x: 20.8, y: 15.2 },
          { type: 'boss', x: 19.0, y: 18.0 }
        ]
      }
    ],
    waypoints: [
      { x: 3.0, y: 16.8, lookAt: { x: 3.3, y: 12.5 } },
      { x: 3.0, y: 12.8 },
      { x: 8.2, y: 12.8, lookAt: { x: 12.0, y: 12.6 } },
      { x: 12.8, y: 12.2 },
      { x: 13.0, y: 7.6, lookAt: { x: 13.5, y: 3.4 } },
      { x: 13.4, y: 3.4 },
      { x: 18.8, y: 3.4 },
      { x: 18.8, y: 11.8, lookAt: { x: 19.0, y: 17.8 } },
      { x: 19.0, y: 15.5 }
    ],
    theme: {
      bgHex: 0x090717,
      fogHex: 0x0d0a1f,
      fogDensity: 0.082,
      hemiSky: 0x6b7bc7,
      hemiGround: 0x1c1430,
      hemiInt: 1.05,
      dirColor: 0xaec6ff,
      dirInt: 0.55,
      skyStops: ['#040510', '#0d0c24', '#24123c', '#421a45', '#140e24'],
      skylineStyle: 'city',
      moonColor: '#fff5d6',
      moonGlow: 'rgba(255, 130, 160, 0.32)',
      weather: 'rain',
      floorTex: './assets/textures/asphalt.jpg',
      floorRepeat: 14,
      floorTint: 0x9aa4c2,
      floorShininess: 34,
      wallTextures: {
        1: './assets/textures/skyscraper.jpg',
        2: './assets/textures/neon_shop.jpg',
        3: './assets/textures/arcane_stone.jpg',
        4: './assets/textures/arcane_stone.jpg',
        5: './assets/textures/citadel_gate.jpg'
      },
      wallHeights: { 1: 6.4, 2: 3.6, 3: 4.5, 4: 2.4, 5: 6.6 },
      wallJitter: { 1: 3.4, 2: 0.9, 3: 0, 4: 0, 5: 0 },
      neonTrimColor: 0xff3da5,
      treeStyle: 'oak',
      lamps: [
        { x: 2.1, z: 18.2, color: 'cyan' },
        { x: 4.9, z: 14.2, color: 'amber' },
        { x: 8.2, z: 11.2, color: 'cyan' },
        { x: 13.8, z: 13.8, color: 'amber' },
        { x: 12.1, z: 7.2, color: 'cyan' },
        { x: 16.5, z: 3.1, color: 'amber' },
        { x: 17.2, z: 11.2, color: 'amber' },
        { x: 20.8, z: 16.8, color: 'cyan' }
      ]
    }
  },
  {
    id: 'riverside',
    name: '강변 수변 도시',
    shortName: '강변 도시',
    icon: '🌊',
    badge: 'MOONLIT WATERFRONT',
    description: '달빛이 비치는 넓은 강물, 수변 산책로와 석조 다리가 펼쳐진 강변 도시',
    grid: GRID_RIVERSIDE,
    start: { x: 9.5, y: 20.5, angle: -Math.PI / 2 },
    zones: [
      {
        id: 'river_1',
        name: '남쪽 강변 산책로',
        triggerX: 9.5,
        triggerY: 16.8,
        triggerRadius: 3.6,
        monsters: [
          { type: 'imp', x: 8.0, y: 13.5 },
          { type: 'gargoyle', x: 11.8, y: 13.2 }
        ]
      },
      {
        id: 'river_2',
        name: '달빛 중앙 대교',
        triggerX: 9.5,
        triggerY: 11.0,
        triggerRadius: 3.6,
        monsters: [
          { type: 'gargoyle', x: 8.4, y: 6.2 },
          { type: 'imp', x: 11.5, y: 6.0 },
          { type: 'golem', x: 9.8, y: 4.5 }
        ]
      },
      {
        id: 'river_3',
        name: '북쪽 수변 광장',
        triggerX: 13.0,
        triggerY: 6.0,
        triggerRadius: 3.6,
        monsters: [
          { type: 'imp', x: 17.5, y: 4.2 },
          { type: 'gargoyle', x: 19.5, y: 5.5 }
        ]
      },
      {
        id: 'river_4',
        name: '동쪽 수문 보스 부두',
        triggerX: 18.8,
        triggerY: 10.5,
        triggerRadius: 4.2,
        isBossZone: true,
        monsters: [
          { type: 'gargoyle', x: 17.6, y: 15.8 },
          { type: 'golem', x: 20.0, y: 16.5 },
          { type: 'boss', x: 18.8, y: 18.8 }
        ]
      }
    ],
    waypoints: [
      { x: 9.5, y: 16.8, lookAt: { x: 9.5, y: 13.0 } },
      { x: 9.5, y: 11.0, lookAt: { x: 9.5, y: 6.0 } },
      { x: 9.5, y: 6.0 },
      { x: 13.0, y: 6.0, lookAt: { x: 18.5, y: 5.0 } },
      { x: 18.8, y: 6.0 },
      { x: 18.8, y: 10.8, lookAt: { x: 18.8, y: 18.0 } },
      { x: 18.8, y: 14.8 }
    ],
    theme: {
      bgHex: 0x06101f,
      fogHex: 0x0a172b,
      fogDensity: 0.058,
      hemiSky: 0x70b8ff,
      hemiGround: 0x16243a,
      hemiInt: 1.15,
      dirColor: 0xc2e6ff,
      dirInt: 0.65,
      skyStops: ['#030814', '#081b36', '#12365c', '#1c4d73', '#0a182b'],
      skylineStyle: 'city',
      moonColor: '#e8f6ff',
      moonGlow: 'rgba(100, 210, 255, 0.36)',
      weather: 'fireflies',
      hasWater: true,
      waterTex: './assets/textures/river_water.jpg',
      floorTex: './assets/textures/promenade.jpg',
      floorRepeat: 14,
      floorTint: 0xb6c4db,
      floorShininess: 40,
      wallTextures: {
        1: './assets/textures/river_wall.jpg',
        2: './assets/textures/neon_shop.jpg',
        3: './assets/textures/arcane_stone.jpg',
        4: './assets/textures/promenade.jpg',
        5: './assets/textures/citadel_gate.jpg'
      },
      wallHeights: { 1: 5.8, 2: 3.4, 3: 3.8, 4: 1.1, 5: 5.2 },
      wallJitter: { 1: 2.6, 2: 0.6, 3: 0, 4: 0, 5: 0 },
      neonTrimColor: 0x38f2ff,
      treeStyle: 'oak',
      lamps: [
        { x: 6.5, z: 18.5, color: 'cyan' },
        { x: 12.5, z: 14.5, color: 'amber' },
        { x: 8.2, z: 10.0, color: 'cyan' },
        { x: 10.8, z: 7.5, color: 'amber' },
        { x: 16.5, z: 4.5, color: 'cyan' },
        { x: 17.5, z: 12.5, color: 'amber' },
        { x: 20.5, z: 17.5, color: 'cyan' }
      ]
    }
  },
  {
    id: 'mountain',
    name: '안개 낀 산 기슭',
    shortName: '산 기슭',
    icon: '⛰️',
    badge: 'TWILIGHT FOOTHILLS',
    description: '붉은 황혼 안개 속 가파른 암벽, 소나무 숲길과 고대 산정 사당',
    grid: GRID_MOUNTAIN,
    start: { x: 4.5, y: 20.0, angle: -Math.PI / 2 },
    zones: [
      {
        id: 'mtn_1',
        name: '소나무 산길 초입',
        triggerX: 5.0,
        triggerY: 16.5,
        triggerRadius: 3.6,
        monsters: [
          { type: 'imp', x: 4.2, y: 12.5 },
          { type: 'gargoyle', x: 6.6, y: 10.6 }
        ]
      },
      {
        id: 'mtn_2',
        name: '안개 협곡 갈림길',
        triggerX: 6.0,
        triggerY: 10.2,
        triggerRadius: 3.8,
        monsters: [
          { type: 'golem', x: 11.5, y: 9.8 },
          { type: 'imp', x: 13.0, y: 10.8 },
          { type: 'gargoyle', x: 12.5, y: 8.5 }
        ]
      },
      {
        id: 'mtn_3',
        name: '고대 석축 능선',
        triggerX: 13.5,
        triggerY: 6.2,
        triggerRadius: 3.6,
        monsters: [
          { type: 'gargoyle', x: 16.5, y: 4.2 },
          { type: 'imp', x: 18.2, y: 5.0 }
        ]
      },
      {
        id: 'mtn_4',
        name: '산정 사당 보스 분지',
        triggerX: 16.0,
        triggerY: 13.5,
        triggerRadius: 4.2,
        isBossZone: true,
        monsters: [
          { type: 'golem', x: 14.5, y: 16.8 },
          { type: 'gargoyle', x: 18.5, y: 16.5 },
          { type: 'boss', x: 17.0, y: 18.2 }
        ]
      }
    ],
    waypoints: [
      { x: 4.8, y: 16.5, lookAt: { x: 5.0, y: 12.0 } },
      { x: 5.5, y: 10.2, lookAt: { x: 12.0, y: 9.8 } },
      { x: 12.5, y: 10.2 },
      { x: 13.5, y: 6.2, lookAt: { x: 17.5, y: 4.5 } },
      { x: 17.5, y: 6.2 },
      { x: 13.5, y: 10.5 },
      { x: 15.8, y: 13.5, lookAt: { x: 17.0, y: 18.0 } },
      { x: 16.5, y: 15.5 }
    ],
    theme: {
      bgHex: 0x1b101d,
      fogHex: 0x261626,
      fogDensity: 0.068,
      hemiSky: 0xffa07a,
      hemiGround: 0x29202e,
      hemiInt: 1.15,
      dirColor: 0xffc090,
      dirInt: 0.72,
      skyStops: ['#120a1c', '#2d1533', '#5c233c', '#9c403e', '#361b26'],
      skylineStyle: 'mountains',
      moonColor: '#ffe0a3',
      moonGlow: 'rgba(255, 145, 90, 0.42)',
      weather: 'embers',
      floorTex: './assets/textures/mountain_trail.jpg',
      floorRepeat: 12,
      floorTint: 0xc2b5a8,
      floorShininess: 12,
      wallTextures: {
        1: './assets/textures/mountain_rock.jpg',
        2: './assets/textures/mountain_rock.jpg',
        3: './assets/textures/arcane_stone.jpg',
        4: './assets/textures/mountain_rock.jpg',
        5: './assets/textures/citadel_gate.jpg'
      },
      wallHeights: { 1: 7.2, 2: 4.2, 3: 4.0, 4: 1.5, 5: 5.8 },
      wallJitter: { 1: 3.6, 2: 1.4, 3: 0, 4: 0.4, 5: 0 },
      neonTrimColor: null,
      treeStyle: 'pine',
      lamps: [
        { x: 3.5, z: 18.0, color: 'amber' },
        { x: 7.2, z: 10.2, color: 'amber' },
        { x: 12.2, z: 5.2, color: 'amber' },
        { x: 19.5, z: 6.5, color: 'amber' },
        { x: 16.5, z: 14.5, color: 'amber' }
      ]
    }
  },
  {
    id: 'meadow',
    name: '바람 부는 초원',
    shortName: '넓은 초원',
    icon: '🌿',
    badge: 'GOLDEN HIGHLANDS',
    description: '사방이 탁 트인 황금빛 황혼 초원과 고대 거석 마법 유적지',
    grid: GRID_MEADOW,
    start: { x: 11.5, y: 20.5, angle: -Math.PI / 2 },
    zones: [
      {
        id: 'mdw_1',
        name: '남쪽 들꽃 평원',
        triggerX: 11.5,
        triggerY: 17.5,
        triggerRadius: 4.0,
        monsters: [
          { type: 'imp', x: 9.2, y: 14.0 },
          { type: 'imp', x: 13.8, y: 14.0 },
          { type: 'gargoyle', x: 11.5, y: 12.5 }
        ]
      },
      {
        id: 'mdw_2',
        name: '중앙 거석 유적',
        triggerX: 11.5,
        triggerY: 12.5,
        triggerRadius: 4.2,
        monsters: [
          { type: 'golem', x: 8.5, y: 8.8 },
          { type: 'gargoyle', x: 14.5, y: 8.8 },
          { type: 'imp', x: 11.5, y: 7.8 }
        ]
      },
      {
        id: 'mdw_3',
        name: '서쪽 바람 언덕',
        triggerX: 7.0,
        triggerY: 7.0,
        triggerRadius: 4.0,
        monsters: [
          { type: 'gargoyle', x: 5.5, y: 3.8 },
          { type: 'golem', x: 9.2, y: 3.5 }
        ]
      },
      {
        id: 'mdw_4',
        name: '동쪽 고대 제단 보스 구역',
        triggerX: 16.2,
        triggerY: 6.8,
        triggerRadius: 4.6,
        isBossZone: true,
        monsters: [
          { type: 'imp', x: 18.2, y: 3.5 },
          { type: 'gargoyle', x: 20.5, y: 6.0 },
          { type: 'boss', x: 19.8, y: 10.0 }
        ]
      }
    ],
    waypoints: [
      { x: 11.5, y: 17.5, lookAt: { x: 11.5, y: 13.5 } },
      { x: 11.5, y: 12.5, lookAt: { x: 11.5, y: 8.5 } },
      { x: 7.0, y: 7.2, lookAt: { x: 7.0, y: 3.5 } },
      { x: 11.5, y: 6.5 },
      { x: 16.6, y: 7.4, lookAt: { x: 19.5, y: 9.5 } },
      { x: 17.8, y: 9.0 }
    ],
    theme: {
      bgHex: 0x162436,
      fogHex: 0x223242,
      fogDensity: 0.042, // Wide, crystal-clear open meadow visibility!
      hemiSky: 0xb5e2ff,
      hemiGround: 0x2f4d32,
      hemiInt: 1.35,
      dirColor: 0xffe4a8,
      dirInt: 0.85,
      skyStops: ['#0c1c38', '#1f426b', '#4d6f8a', '#d99862', '#3b5245'],
      skylineStyle: 'hills',
      moonColor: '#fff5c8',
      moonGlow: 'rgba(255, 210, 120, 0.45)',
      weather: 'fireflies',
      floorTex: './assets/textures/meadow_grass.jpg',
      floorRepeat: 16,
      floorTint: 0xcfe0c5,
      floorShininess: 8,
      wallTextures: {
        1: './assets/textures/ruin_stone.jpg',
        2: './assets/textures/ruin_stone.jpg',
        3: './assets/textures/ruin_stone.jpg',
        4: './assets/textures/ruin_stone.jpg',
        5: './assets/textures/citadel_gate.jpg'
      },
      wallHeights: { 1: 4.6, 2: 3.0, 3: 3.8, 4: 1.2, 5: 4.8 },
      wallJitter: { 1: 1.2, 2: 0.6, 3: 0.8, 4: 0.3, 5: 0 },
      neonTrimColor: null,
      treeStyle: 'oak',
      lamps: [
        { x: 8.2, z: 15.2, color: 'amber' },
        { x: 15.2, z: 6.2, color: 'cyan' },
        { x: 11.2, z: 2.2, color: 'amber' },
        { x: 19.2, z: 4.2, color: 'amber' }
      ]
    }
  },
  {
    id: 'factory',
    name: '증기 공장지대',
    shortName: '공장 지대',
    icon: '🏭',
    badge: 'INDUSTRIAL FOUNDRY',
    description: '녹슨 철골 창고, 컨테이너와 불꽃 튀는 용광로가 즐비한 중공업 폐공장',
    grid: GRID_FACTORY,
    start: { x: 11.5, y: 20.5, angle: -Math.PI / 2 },
    zones: [
      {
        id: 'fac_1',
        name: '컨테이너 하역장',
        triggerX: 11.5,
        triggerY: 17.2,
        triggerRadius: 3.6,
        monsters: [
          { type: 'imp', x: 9.8, y: 13.8 },
          { type: 'golem', x: 12.8, y: 13.5 }
        ]
      },
      {
        id: 'fac_2',
        name: '중앙 제련소 마당',
        triggerX: 11.2,
        triggerY: 11.0,
        triggerRadius: 3.8,
        monsters: [
          { type: 'golem', x: 8.2, y: 7.5 },
          { type: 'gargoyle', x: 11.2, y: 6.5 },
          { type: 'imp', x: 14.0, y: 7.5 }
        ]
      },
      {
        id: 'fac_3',
        name: '북쪽 파이프라인 통로',
        triggerX: 11.2,
        triggerY: 5.5,
        triggerRadius: 3.6,
        monsters: [
          { type: 'imp', x: 10.5, y: 2.5 },
          { type: 'gargoyle', x: 16.5, y: 2.8 }
        ]
      },
      {
        id: 'fac_4',
        name: '동쪽 용광로 보스 구역',
        triggerX: 18.5,
        triggerY: 5.5,
        triggerRadius: 4.2,
        isBossZone: true,
        monsters: [
          { type: 'golem', x: 17.5, y: 9.5 },
          { type: 'gargoyle', x: 20.0, y: 8.5 },
          { type: 'boss', x: 19.0, y: 10.5 }
        ]
      }
    ],
    waypoints: [
      { x: 11.5, y: 17.2, lookAt: { x: 11.5, y: 13.5 } },
      { x: 11.2, y: 11.0, lookAt: { x: 11.2, y: 7.0 } },
      { x: 11.2, y: 5.5, lookAt: { x: 11.2, y: 2.5 } },
      { x: 11.2, y: 2.5 },
      { x: 18.2, y: 2.5 },
      { x: 18.5, y: 5.5, lookAt: { x: 19.0, y: 10.0 } },
      { x: 18.5, y: 8.2 }
    ],
    theme: {
      bgHex: 0x160e0b,
      fogHex: 0x241610,
      fogDensity: 0.074,
      hemiSky: 0xffa66b,
      hemiGround: 0x261a14,
      hemiInt: 1.1,
      dirColor: 0xffb36b,
      dirInt: 0.65,
      skyStops: ['#0d0808', '#21120e', '#472116', '#78341b', '#26140f'],
      skylineStyle: 'factory',
      moonColor: '#ffd4a3',
      moonGlow: 'rgba(255, 115, 45, 0.42)',
      weather: 'embers',
      floorTex: './assets/textures/factory_floor.jpg',
      floorRepeat: 12,
      floorTint: 0xb8aca3,
      floorShininess: 22,
      wallTextures: {
        1: './assets/textures/factory_wall.jpg',
        2: './assets/textures/factory_wall.jpg',
        3: './assets/textures/citadel_gate.jpg',
        4: './assets/textures/factory_wall.jpg',
        5: './assets/textures/citadel_gate.jpg'
      },
      wallHeights: { 1: 6.2, 2: 3.8, 3: 7.8, 4: 2.1, 5: 6.0 },
      wallJitter: { 1: 2.2, 2: 0.8, 3: 1.2, 4: 0, 5: 0 },
      neonTrimColor: 0xff8a1f,
      treeStyle: 'pine',
      lamps: [
        { x: 8.5, z: 18.5, color: 'amber' },
        { x: 14.5, z: 14.5, color: 'amber' },
        { x: 9.2, z: 8.2, color: 'amber' },
        { x: 12.2, z: 8.2, color: 'amber' },
        { x: 15.5, z: 3.5, color: 'amber' },
        { x: 18.5, z: 9.2, color: 'amber' }
      ]
    }
  }
];

export function getStageById(id) {
  return STAGES.find((s) => s.id === id) || STAGES[0];
}
