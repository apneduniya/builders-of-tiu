import type { Phase } from "./sky-phase";

// One palette per time of day. Far things take on the sky's colour (aerial perspective); near things (ghat, boats)
// keep their own. At dusk and night the far bank and bridge become silhouettes and their lights come on.
export type Pal = {
  sky: string[];
  water: string[];
  cloud: [string, string, string]; // lit top, body, shaded underside
  streak: string;
  bankFar: string;
  bank: string;
  tower: string; // far modern towers
  house: string[];
  houseSide: string;
  window: string;
  temple: string;
  templeTip: string;
  tree: string;
  steel: string;
  steelD: string;
  refl: string;
  orb: string; // sun or moon
  halo: string;
  glint: [string, string];
  path: string; // the sun's or moon's path on the water
  stone: string[];
  stoneTop: string;
  stoneEdge: string;
  foam: string;
  hull: string;
  hullD: string;
  sail: string[];
  bird: string | null;
  lights: number; // share of windows lit
  lamp: string | null; // bridge, window and boat lights
  lampRefl: string;
  stars: number;
  moon: boolean;
  orbX: number; // fraction of width
  orbY: number; // fraction of the horizon height
};

export const PALETTES: Record<Phase, Pal> = {
  day: {
    sky: ["#7cc8f0", "#8cd0f3", "#9dd8f6", "#b0e0f8", "#c4e9fa", "#d8f1fc"],
    water: ["#7cc5ea", "#6bb9e3", "#5daedc", "#50a3d4", "#4699cc"],
    cloud: ["#ffffff", "#f2fafe", "#cfe7f5"],
    streak: "#e9f6fd",
    bankFar: "#a9d2e4",
    bank: "#8fc1d7",
    tower: "#b5d7e6",
    house: ["#e4edf1", "#d3e3eb", "#ecf1f2", "#dbe2e3"],
    houseSide: "#b9d1dd",
    window: "#a6c5d6",
    temple: "#efe1cf",
    templeTip: "#d9886d",
    tree: "#6ea9c4",
    steel: "#7aa1c0",
    steelD: "#6890b1",
    refl: "#5fa1c9",
    orb: "#fffbea",
    halo: "#eef9fd",
    glint: ["#a6dcf5", "#d3effb"],
    path: "#e6f6fd",
    stone: ["#e2d6bd", "#d6c8ab", "#cbbb9b", "#c0ae8c"],
    stoneTop: "#f2eadb",
    stoneEdge: "#b5a383",
    foam: "#e3f5fc",
    hull: "#5b3b2b",
    hullD: "#43291d",
    sail: ["#f6f1e4", "#f3d9b0", "#e9e2d2"],
    bird: "#3f6684",
    lights: 0,
    lamp: null,
    lampRefl: "#ffffff",
    stars: 0,
    moon: false,
    orbX: 0.8,
    orbY: 0.3,
  },
  dawn: {
    sky: ["#93acd8", "#b4b3d8", "#d8bcd0", "#efc6bf", "#f8d4b4", "#fde3bf"],
    water: ["#e9cdbb", "#cbb7c4", "#aaa8c7", "#919dc1", "#7f90b9"],
    cloud: ["#fff3e6", "#f6dcd3", "#d6aebc"],
    streak: "#f7ddd4",
    bankFar: "#b9adc9",
    bank: "#a097bb",
    tower: "#c1b7cf",
    house: ["#d9cbd9", "#cfc1d3", "#e1d3dc", "#c8bccf"],
    houseSide: "#ab9fbe",
    window: "#ffe2b0",
    temple: "#e8d2cf",
    templeTip: "#c97a74",
    tree: "#8e88ad",
    steel: "#8e88aa",
    steelD: "#7b759c",
    refl: "#9690b6",
    orb: "#fff4d8",
    halo: "#fde2bf",
    glint: ["#f6dcc6", "#fff1df"],
    path: "#fff0d8",
    stone: ["#e7d3bd", "#dbc6ae", "#cfb89f", "#c3aa90"],
    stoneTop: "#f4e4d2",
    stoneEdge: "#b69c84",
    foam: "#f7e6dc",
    hull: "#4e3430",
    hullD: "#3a2522",
    sail: ["#f8eadf", "#f2d2b5", "#eadbd2"],
    bird: "#5e5778",
    lights: 0.12,
    lamp: "#ffd889",
    lampRefl: "#ffe7bd",
    stars: 0.04,
    moon: false,
    orbX: 0.84,
    orbY: 0.86,
  },
  dusk: {
    sky: [
      "#232d5e",
      "#2a3365",
      "#33396c",
      "#3f3f73",
      "#4f4578",
      "#634c7b",
      "#7d527b",
      "#a05d7a",
      "#d27870",
      "#f3a76a",
    ],
    water: ["#d7957a", "#9c6c80", "#674f76", "#433f68", "#34355b"],
    cloud: ["#ffc48d", "#e98f78", "#8f5a7c"],
    streak: "#c87884",
    bankFar: "#6a5278",
    bank: "#4b3b63",
    tower: "#5a4a72",
    house: ["#54446b", "#4c3e63", "#5b4a70", "#473a5e"],
    houseSide: "#3d3256",
    window: "#ffd27a",
    temple: "#5e4c70",
    templeTip: "#7a4f6a",
    tree: "#3f3459",
    steel: "#3a3157",
    steelD: "#2e2749",
    refl: "#2e2a4f",
    orb: "#ffe6a8",
    halo: "#f8c07c",
    glint: ["#e99f7d", "#ffd0a0"],
    path: "#ffcf92",
    stone: ["#b8968a", "#a9877f", "#9a7974", "#8c6c69"],
    stoneTop: "#c9a796",
    stoneEdge: "#7a5d60",
    foam: "#e6a98e",
    hull: "#2f2230",
    hullD: "#221822",
    sail: ["#e9b9a0", "#d79b8e", "#e3c3b2"],
    bird: "#2d2645",
    lights: 0.38,
    lamp: "#ffd27a",
    lampRefl: "#f3b56b",
    stars: 0.25,
    moon: false,
    orbX: 0.84,
    orbY: 0.9,
  },
  night: {
    sky: ["#0a1130", "#0e173d", "#121e4a", "#182656", "#1f2f63", "#28396f"],
    water: ["#1e2d5c", "#18264f", "#131f44", "#0f1a3a", "#0b1531"],
    cloud: ["#4a5a90", "#2f3d70", "#1d2853"],
    streak: "#26336a",
    bankFar: "#1f2a55",
    bank: "#18214a",
    tower: "#1c2752",
    house: ["#1d2750", "#1a2349", "#202a55", "#182046"],
    houseSide: "#141c40",
    window: "#ffd27a",
    temple: "#222c58",
    templeTip: "#2b3462",
    tree: "#141d43",
    steel: "#111a3e",
    steelD: "#0c1434",
    refl: "#0d1636",
    orb: "#f6f2dc",
    halo: "#2c3d7a",
    glint: ["#33498a", "#5f77b8"],
    path: "#c9d2ef",
    stone: ["#5d5c74", "#525169", "#47465e", "#3d3c53"],
    stoneTop: "#6f6e88",
    stoneEdge: "#33324a",
    foam: "#3b4a7e",
    hull: "#241b26",
    hullD: "#18121a",
    sail: ["#8f97bd", "#7d84aa", "#9aa0c2"],
    bird: null,
    lights: 0.55,
    lamp: "#ffcf6e",
    lampRefl: "#e0a94e",
    stars: 1,
    moon: true,
    orbX: 0.8,
    orbY: 0.28,
  },
};
