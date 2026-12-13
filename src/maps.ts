export const maps = { skyfall: "Skyfall", harbor: "Neon Harbor" } as const;
export type MapId = keyof typeof maps;
export const mapId = (value: unknown): MapId =>
  value === "harbor" ? "harbor" : "skyfall";
export const W = 5360,
  H = 1420;

// The two banks mirror one another. Fourth coordinate is the solid depth
// of a container stack or steel girder, shared by physics and rendering.
const west = [
  [0, 790, 520, 100],
  [0, 890, 255, 430],
  [110, 405, 265, 38],
  [580, 560, 320, 68],
  [475, 150, 405, 40],
  [60, -135, 290, 72],
  [715, 1020, 495, 300],
  [950, 820, 260, 48],
  [1050, 315, 460, 96],
  [1200, 35, 195, 38],
  [950, -300, 375, 42],
  [1475, 625, 320, 42],
  [1440, 1160, 300, 160],
  [1680, 890, 480, 86],
  [2030, 976, 130, 344],
  [1760, 325, 210, 38],
  [1650, -110, 415, 76],
  [2060, 555, 290, 58],
  [2210, 110, 305, 40],
  [2240, -440, 350, 40],
  [2340, 1090, 230, 46],
];
const ledges = [
  [0, 1320, W, 100],
  ...west,
  ...west.map(([x, y, w, h]) => [W - x - w, y, w, h]),
  [2440, 770, 480, 85],
  [2540, 395, 280, 55],
  [2460, -160, 440, 66],
  [2580, 1225, 200, 95],
];
const mirror = ([x, ...rest]: number[]) => [W - x, ...rest];
const banks = (...points: number[][]) =>
  points.flatMap((point) => [point, mirror(point)]);
const spawn = banks([195, 766], [1370, 291], [1920, 866]);
export const gates = [
  [
    [448, 790],
    [W - 1130, 315],
  ],
  [
    [W - 448, 790],
    [1130, 315],
  ],
];
const pads = banks([295, 790, 10], [1450, 315, 15], [1820, 890, 24]).map(
  (p) => [p],
);
const zones = [
  ...pads,
  [
    [2680, 770, 120],
    [2680, 395, 70],
  ],
  banks([715, 560, 80], [1100, 820, 55]),
  banks([900, 1020, 90], [450, 1320, 100]),
  banks([1510, 1160, 35], [2440, 1090, 55]),
  banks([680, 150, 80], [220, 405, 65]),
  banks([1620, 625, 65], [2210, 555, 65]),
  banks([1800, -110, 85], [1140, -300, 80]),
  [[2680, -160, 120], ...banks([2350, 110, 65])],
  banks([222, -135, 60], [2400, -440, 90]),
  banks([1300, 35, 45], [1870, 325, 50]),
  [[2680, 1225, 50], ...banks([2260, 1320, 45])],
];
export const harbor = { ledges, spawn, zones, vents: [] as number[][] };
