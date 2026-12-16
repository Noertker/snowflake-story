import type {
  AllyNPC,
  ControlInput,
  CookieBomb,
  ExplosionFx,
  FakeParachute,
  GuardNPC,
  HudSnapshot,
  LevelId,
  ObstacleBox,
  SeaObstacle,
  SecurityCamera,
  SimState,
  SkyRing,
} from "../types";
import { gameAudio } from "./audio";

/**
 * HEADING CONVENTION (consistent across all 5 levels & Three.js rotation.y):
 *   fwdX = Math.sin(headingRad)
 *   fwdZ = Math.cos(headingRad)
 *
 *   headingRad = 0        -> faces +Z (toward camera)
 *   headingRad = Math.PI  -> faces -Z (forward into screen)
 *   headingRad = +PI / 2  -> faces +X (right)
 *   headingRad = -PI / 2  -> faces -X (left)
 *
 * playerHeadingRad is NEVER clamped — full 360° unrestricted rotation everywhere!
 */

interface TransientState {
  nextId: number;
  talkCooldown: number;
  turboCooldown: number;
  turboTimer: number;
  prevInteract: boolean;
  kingChatterTimer: number;
}

const transientMap = new WeakMap<SimState, TransientState>();

function getTransient(s: SimState): TransientState {
  let tr = transientMap.get(s);
  if (!tr) {
    tr = {
      nextId: 1,
      talkCooldown: 0,
      turboCooldown: 0,
      turboTimer: 0,
      prevInteract: false,
      kingChatterTimer: 2.0,
    };
    transientMap.set(s, tr);
  }
  return tr;
}

function nextEntityId(s: SimState): number {
  const tr = getTransient(s);
  return tr.nextId++;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function dist2D(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

/** Shortest-path angle interpolation — never clamps headingRad! */
function lerpAngle(current: number, target: number, alpha: number): number {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current));
  return current + diff * clamp(alpha, 0, 1);
}

function setBanner(
  s: SimState,
  text: string,
  tone: SimState["bannerTone"] = "info",
  duration = 3.4
): void {
  s.bannerText = text;
  s.bannerTone = tone;
  s.bannerTimer = duration;
}

function spawnExplosion(
  s: SimState,
  x: number,
  y: number,
  z: number,
  radius: number,
  color: string,
  kind: ExplosionFx["kind"],
  maxAge = 0.55
): void {
  s.explosions.push({
    id: nextEntityId(s),
    x,
    y,
    z,
    age: 0,
    maxAge,
    radius,
    color,
    kind,
  });
}

/**
 * Generous 2-pass circle-vs-AABB collision push-out so Snowflake and NPCs
 * smoothly slide along corners and NEVER get stuck on walls, pillars, or bars.
 */
function resolveCircleObstacles(
  x: number,
  z: number,
  radius: number,
  obstacles: ObstacleBox[],
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): { x: number; z: number } {
  let px = x;
  let pz = z;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (obs.broken) continue;

      const minBx = obs.x - obs.hx;
      const maxBx = obs.x + obs.hx;
      const minBz = obs.z - obs.hz;
      const maxBz = obs.z + obs.hz;

      const cx = clamp(px, minBx, maxBx);
      const cz = clamp(pz, minBz, maxBz);
      const dx = px - cx;
      const dz = pz - cz;
      const dSq = dx * dx + dz * dz;

      if (dSq < radius * radius) {
        if (dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const push = radius - d + 0.002;
          px += (dx / d) * push;
          pz += (dz / d) * push;
        } else {
          // Center inside AABB: push cleanly out along shallowest axis
          const penLeft = Math.abs(px - minBx);
          const penRight = Math.abs(maxBx - px);
          const penFront = Math.abs(pz - minBz);
          const penBack = Math.abs(maxBz - pz);
          const minPen = Math.min(penLeft, penRight, penFront, penBack);
          if (minPen === penLeft) px = minBx - radius - 0.01;
          else if (minPen === penRight) px = maxBx + radius + 0.01;
          else if (minPen === penFront) pz = minBz - radius - 0.01;
          else pz = maxBz + radius + 0.01;
        }
      }
    }

    px = clamp(px, minX + radius, maxX - radius);
    pz = clamp(pz, minZ + radius, maxZ - radius);
  }

  return { x: px, z: pz };
}

function pointInsideObstacleXZ(x: number, z: number, obs: ObstacleBox, pad = 0.2): boolean {
  if (obs.broken) return false;
  return (
    x >= obs.x - obs.hx - pad &&
    x <= obs.x + obs.hx + pad &&
    z >= obs.z - obs.hz - pad &&
    z <= obs.z + obs.hz + pad
  );
}

function hurtPlayer(
  s: SimState,
  amount: number,
  knockX: number,
  knockZ: number,
  message: string
): void {
  if (s.invulnTimer > 0 || s.phase !== "playing") return;
  s.hp = Math.max(0, s.hp - amount);
  s.invulnTimer = 1.45;
  s.playerVx += knockX;
  s.playerVz += knockZ;
  gameAudio.playHurt();
  spawnExplosion(s, s.playerX, s.playerY + 1.0, s.playerZ, 1.8, "#f87171", "spark", 0.4);
  setBanner(s, message, "warn", 2.8);

  if (s.hp <= 0) {
    s.phase = "defeated";
    setBanner(s, "Oof! Catch your breath — jump right back in from your checkpoint!", "warn", 6.0);
  }
}

// ============================================================================
// LEVEL FACTORIES
// ============================================================================

function baseState(levelId: LevelId): SimState {
  return {
    levelId,
    timeSec: 0,
    phase: "playing",
    playerX: 0,
    playerY: 0,
    playerZ: 0,
    playerVx: 0,
    playerVy: 0,
    playerVz: 0,
    playerHeadingRad: Math.PI, // Facing -Z (forward into screen)
    playerSpeed: 0,
    walkCycle: 0,
    hp: 5,
    maxHp: 5,
    invulnTimer: 0,
    cookieBombs: 0,
    infiniteCookies: false,
    bombCooldown: 0,
    sawingActive: false,
    sawProgress: 0,
    interactPrompt: "",
    bannerText: "",
    bannerTone: "info",
    bannerTimer: 0,
    score: 0,
    stepIndex: 0,
    objectiveText: "",
    subObjectiveText: "",
    crownGrabbed: false,
    oliveFreed: false,
    parentsFreed: false,
    camerasDestroyed: 0,
    camerasTotal: 0,
    shipDistToKingdom: 0,
    voyageConvinced: false,
    voyageConvinceProgress: 0,
    voyagePulling: false,
    voyageX: 0,
    voyageY: 6,
    voyageZ: 0,
    altitudeM: 0,
    startAltitudeM: 120,
    ringsCollected: 0,
    ringsTotal: 0,
    jetX: 0,
    jetY: 126,
    jetZ: 0,
    parachuteFlare: false,
    queenHp: 0,
    queenMaxHp: 0,
    towersDestroyed: 0,
    towersTotal: 0,
    obstacles: [],
    cameras: [],
    guards: [],
    allies: [],
    bombs: [],
    explosions: [],
    fakeParachutes: [],
    skyRings: [],
    seaObstacles: [],
    goalX: 0,
    goalY: 1.5,
    goalZ: 0,
    goalLabel: "",
  };
}

function buildLevel1(): SimState {
  const s = baseState(1);
  s.playerX = 0;
  s.playerY = 0;
  s.playerZ = 16;
  s.playerHeadingRad = Math.PI;
  s.hp = 5;
  s.maxHp = 5;

  s.objectiveText = "Break Olive out of jail!";
  s.subObjectiveText = "Sneak past the guards to Olive's cell and hold [E] to Push & Pull!";
  s.goalX = -12;
  s.goalY = 1.6;
  s.goalZ = -2.0;
  s.goalLabel = "Olive's Cell";
  setBanner(s, "Snowflake: Let's break Olive out of jail!", "info", 3.8);

  s.obstacles = [
    // Olive's cell centered around (-12, 0, -4)
    { id: "olive_back", x: -12, y: 1.8, z: -6.8, hx: 3.4, hy: 1.8, hz: 0.45, kind: "wall" },
    { id: "olive_left", x: -15.2, y: 1.8, z: -4.4, hx: 0.45, hy: 1.8, hz: 2.6, kind: "wall" },
    { id: "olive_right", x: -8.8, y: 1.8, z: -4.4, hx: 0.45, hy: 1.8, hz: 2.6, kind: "wall" },
    {
      id: "olive_bars",
      x: -12,
      y: 1.6,
      z: -1.8,
      hx: 3.0,
      hy: 1.6,
      hz: 0.35,
      kind: "bars",
      broken: false,
      sawProgress: 0,
      label: "Olive's Cell Bars",
    },
    // Palace pillars & sneak crates
    { id: "p1", x: -6, y: 2.2, z: 7, hx: 1.0, hy: 2.2, hz: 1.0, kind: "pillar" },
    { id: "p2", x: 6, y: 2.2, z: 7, hx: 1.0, hy: 2.2, hz: 1.0, kind: "pillar" },
    { id: "p3", x: 6, y: 2.2, z: -5, hx: 1.0, hy: 2.2, hz: 1.0, kind: "pillar" },
    { id: "p4", x: -2, y: 2.2, z: -14, hx: 1.0, hy: 2.2, hz: 1.0, kind: "pillar" },
    { id: "c1", x: -13, y: 0.85, z: 8, hx: 1.3, hy: 0.85, hz: 1.3, kind: "crate" },
    { id: "c2", x: 13, y: 0.85, z: 2, hx: 1.3, hy: 0.85, hz: 1.3, kind: "crate" },
    // Royal Throne behind Crown Pedestal (10, 0, -18)
    {
      id: "throne",
      x: 10,
      y: 2.0,
      z: -22.2,
      hx: 2.6,
      hy: 2.0,
      hz: 1.2,
      kind: "throne",
      label: "Royal Throne",
    },
  ];

  s.allies = [
    {
      id: "sparks",
      character: "sparks",
      name: "Sparks",
      x: -2.2,
      y: 0,
      z: 17.6,
      headingRad: Math.PI,
      rescued: true,
      role: "follow",
      bobPhase: 0.2,
    },
    {
      id: "creampuff",
      character: "creampuff",
      name: "Cream Puff",
      x: 2.2,
      y: 0,
      z: 17.6,
      headingRad: Math.PI,
      rescued: true,
      role: "follow",
      bobPhase: 1.4,
    },
    {
      id: "marshy",
      character: "marshy",
      name: "Marshy",
      x: 0,
      y: 0,
      z: 19.2,
      headingRad: Math.PI,
      rescued: true,
      role: "follow",
      bobPhase: 2.5,
      speechText: "I'll go make cookies!",
      speechTimer: 4.0,
    },
    {
      id: "olive",
      character: "olive",
      name: "Olive",
      x: -12,
      y: 0,
      z: -4.2,
      headingRad: 0,
      rescued: false,
      role: "prisoner",
      bobPhase: 0.8,
      speechText: "I'll push and you pull!",
      speechTimer: 5.0,
    },
  ];

  s.guards = [
    {
      id: "guard_1",
      character: "guard",
      name: "Palace Guard",
      x: -3,
      y: 0,
      z: 2,
      headingRad: Math.PI,
      waypoints: [
        { x: -3, z: 2 },
        { x: -5, z: -8 },
        { x: 2, z: -8 },
        { x: 2, z: 2 },
      ],
      waypointIdx: 1,
      speed: 3.4,
      stunTimer: 0,
      distractedTimer: 0,
      hp: 2,
      maxHp: 2,
      attackCooldown: 0,
    },
    {
      id: "guard_2",
      character: "guard",
      name: "Palace Guard",
      x: 5,
      y: 0,
      z: -11,
      headingRad: Math.PI / 2,
      waypoints: [
        { x: 5, z: -11 },
        { x: 15, z: -11 },
        { x: 15, z: -16 },
        { x: 5, z: -16 },
      ],
      waypointIdx: 1,
      speed: 3.6,
      stunTimer: 0,
      distractedTimer: 0,
      hp: 2,
      maxHp: 2,
      attackCooldown: 0,
    },
    {
      id: "king_1",
      character: "king",
      name: "King",
      x: 11,
      y: 0,
      z: -14,
      headingRad: 0,
      waypoints: [
        { x: 4, z: -19 },
        { x: 16, z: -19 },
        { x: 15, z: -13 },
        { x: 4, z: -13 },
      ],
      waypointIdx: 0,
      speed: 2.1,
      stunTimer: 0,
      distractedTimer: 0,
      hp: 99,
      maxHp: 99,
      attackCooldown: 0,
      speechText: "Can I have a snack?",
      speechTimer: 4.0,
    },
  ];

  return s;
}

function buildLevel2(): SimState {
  const s = baseState(2);
  s.playerX = 0;
  s.playerY = 0;
  s.playerZ = 16;
  s.playerHeadingRad = Math.PI;
  s.hp = 5;
  s.maxHp = 5;
  s.cookieBombs = 25;
  s.infiniteCookies = true;
  s.camerasDestroyed = 0;
  s.camerasTotal = 3;

  s.objectiveText = "Saw open your prison cell bars!";
  s.subObjectiveText = "Walk up to the bars and hold [E] to cut them open!";
  s.goalX = 0;
  s.goalY = 1.6;
  s.goalZ = 11.0;
  s.goalLabel = "Saw the Bars!";
  setBanner(s, "Snowflake: Stand back, I'm going to cut the bars!", "info", 4.0);

  s.obstacles = [
    // Starting prison cell around (0, 0, 16)
    { id: "start_back", x: 0, y: 1.8, z: 21.5, hx: 6.4, hy: 1.8, hz: 0.5, kind: "wall" },
    { id: "start_left", x: -6.2, y: 1.8, z: 16.2, hx: 0.5, hy: 1.8, hz: 5.5, kind: "wall" },
    { id: "start_right", x: 6.2, y: 1.8, z: 16.2, hx: 0.5, hy: 1.8, hz: 5.5, kind: "wall" },
    {
      id: "cell_bars",
      x: 0,
      y: 1.6,
      z: 11.0,
      hx: 5.7,
      hy: 1.6,
      hz: 0.35,
      kind: "bars",
      broken: false,
      sawProgress: 0,
      label: "Prison Cell Bars",
    },

    // Rosie Meow & Smore'o's High-Security Cell (bars at z = -14, opens straight toward the Escape Ship Dock!)
    { id: "parents_left", x: -5.0, y: 1.8, z: -16.8, hx: 0.45, hy: 1.8, hz: 2.9, kind: "wall" },
    { id: "parents_right", x: 5.0, y: 1.8, z: -16.8, hx: 0.45, hy: 1.8, hz: 2.9, kind: "wall" },
    { id: "parents_arch_l", x: -4.2, y: 2.2, z: -19.8, hx: 1.1, hy: 2.2, hz: 0.7, kind: "pillar" },
    { id: "parents_arch_r", x: 4.2, y: 2.2, z: -19.8, hx: 1.1, hy: 2.2, hz: 0.7, kind: "pillar" },
    {
      id: "parents_bars",
      x: 0,
      y: 1.6,
      z: -14.0,
      hx: 4.5,
      hy: 1.6,
      hz: 0.35,
      kind: "bars",
      broken: false,
      sawProgress: 0,
      label: "Mom & Dad's Cell",
    },

    // Prison corridor crates & pillars
    { id: "crate_w", x: -11, y: 1.0, z: 3, hx: 1.5, hy: 1.0, hz: 1.5, kind: "crate" },
    { id: "crate_e", x: 11, y: 1.0, z: 3, hx: 1.5, hy: 1.0, hz: 1.5, kind: "crate" },
    { id: "pil_w", x: -13, y: 2.2, z: -6, hx: 1.1, hy: 2.2, hz: 1.1, kind: "pillar" },
    { id: "pil_e", x: 13, y: 2.2, z: -6, hx: 1.1, hy: 2.2, hz: 1.1, kind: "pillar" },
    { id: "crate_nw", x: -14, y: 1.0, z: -21, hx: 1.5, hy: 1.0, hz: 1.5, kind: "crate" },
    { id: "crate_ne", x: 14, y: 1.0, z: -21, hx: 1.5, hy: 1.0, hz: 1.5, kind: "crate" },
  ];

  s.cameras = [
    {
      id: "cam_1",
      x: -10,
      y: 3.5,
      z: 1,
      baseYaw: 0.55,
      sweepAmp: 0.78,
      sweepSpeed: 1.05,
      currentYaw: 0.55,
      range: 11.5,
      halfAngleRad: 0.4,
      destroyed: false,
      alertLevel: 0,
    },
    {
      id: "cam_2",
      x: 10,
      y: 3.5,
      z: -5,
      baseYaw: -0.55,
      sweepAmp: 0.78,
      sweepSpeed: 1.2,
      currentYaw: -0.55,
      range: 11.5,
      halfAngleRad: 0.4,
      destroyed: false,
      alertLevel: 0,
    },
    {
      id: "cam_3",
      x: 0,
      y: 3.5,
      z: -11.5,
      baseYaw: 0.0,
      sweepAmp: 0.9,
      sweepSpeed: 1.25,
      currentYaw: 0.0,
      range: 12.0,
      halfAngleRad: 0.42,
      destroyed: false,
      alertLevel: 0,
    },
  ];

  s.allies = [
    {
      id: "marshy",
      character: "marshy",
      name: "Marshy",
      x: -2.4,
      y: 0,
      z: 17.6,
      headingRad: Math.PI,
      rescued: true,
      role: "follow",
      bobPhase: 0.1,
      speechText: "I got the Cookie Bombs!",
      speechTimer: 4.5,
    },
    {
      id: "sparks",
      character: "sparks",
      name: "Sparks",
      x: 2.4,
      y: 0,
      z: 17.6,
      headingRad: Math.PI,
      rescued: true,
      role: "follow",
      bobPhase: 1.1,
    },
    {
      id: "olive",
      character: "olive",
      name: "Olive",
      x: -3.5,
      y: 0,
      z: 14.8,
      headingRad: Math.PI,
      rescued: true,
      role: "follow",
      bobPhase: 2.0,
    },
    {
      id: "creampuff",
      character: "creampuff",
      name: "Cream Puff",
      x: 3.5,
      y: 0,
      z: 14.8,
      headingRad: Math.PI,
      rescued: true,
      role: "follow",
      bobPhase: 3.1,
    },
    {
      id: "speed",
      character: "speed",
      name: "Speed",
      x: 0,
      y: 0,
      z: 8.2,
      headingRad: 0,
      rescued: true,
      role: "distract",
      bobPhase: 0.6,
      speechText: "Ready, set, GO! Cut the bars!",
      speechTimer: 5.0,
    },
    {
      id: "rosie",
      character: "rosie",
      name: "Rosie Meow",
      x: -1.7,
      y: 0,
      z: -17.2,
      headingRad: 0,
      rescued: false,
      role: "prisoner",
      bobPhase: 1.7,
    },
    {
      id: "smoreo",
      character: "smoreo",
      name: "Smore'o",
      x: 1.7,
      y: 0,
      z: -17.2,
      headingRad: 0,
      rescued: false,
      role: "prisoner",
      bobPhase: 2.6,
    },
  ];

  s.guards = [
    {
      id: "archy",
      character: "archy",
      name: "Archy",
      x: 0,
      y: 0,
      z: -3,
      headingRad: 0,
      waypoints: [
        { x: -6, z: -2 },
        { x: 6, z: -2 },
        { x: 6, z: -9 },
        { x: -6, z: -9 },
      ],
      waypointIdx: 1,
      speed: 4.0,
      stunTimer: 0,
      distractedTimer: 0,
      hp: 3,
      maxHp: 3,
      attackCooldown: 0,
      speechText: "Stop them!",
      speechTimer: 3.0,
    },
    {
      id: "guard_w",
      character: "guard",
      name: "Prison Guard",
      x: -15,
      y: 0,
      z: 0,
      headingRad: 0,
      waypoints: [
        { x: -16, z: 5 },
        { x: -9, z: 5 },
        { x: -9, z: -6 },
        { x: -16, z: -6 },
      ],
      waypointIdx: 1,
      speed: 3.4,
      stunTimer: 0,
      distractedTimer: 0,
      hp: 2,
      maxHp: 2,
      attackCooldown: 0,
    },
    {
      id: "guard_e",
      character: "guard",
      name: "Prison Guard",
      x: 15,
      y: 0,
      z: 0,
      headingRad: 0,
      waypoints: [
        { x: 16, z: 5 },
        { x: 9, z: 5 },
        { x: 9, z: -6 },
        { x: 16, z: -6 },
      ],
      waypointIdx: 1,
      speed: 3.4,
      stunTimer: 0,
      distractedTimer: 0,
      hp: 2,
      maxHp: 2,
      attackCooldown: 0,
    },
    {
      id: "queen_dock",
      character: "queen",
      name: "Queen Violet",
      x: -3,
      y: 0,
      z: -25.5,
      headingRad: 0,
      waypoints: [
        { x: -7, z: -25.5 },
        { x: 7, z: -25.5 },
      ],
      waypointIdx: 1,
      speed: 3.9,
      stunTimer: 0,
      distractedTimer: 0,
      hp: 4,
      maxHp: 4,
      attackCooldown: 0,
    },
    {
      id: "king_dock",
      character: "king",
      name: "King",
      x: 10,
      y: 0,
      z: -26,
      headingRad: 0,
      waypoints: [
        { x: 8, z: -26 },
        { x: 15, z: -24 },
      ],
      waypointIdx: 1,
      speed: 1.8,
      stunTimer: 0,
      distractedTimer: 0,
      hp: 99,
      maxHp: 99,
      attackCooldown: 0,
      speechText: "Hi Smore'o!",
      speechTimer: 4.5,
    },
  ];

  return s;
}

function buildLevel3(): SimState {
  const s = baseState(3);
  s.playerX = 0;
  s.playerY = 0;
  s.playerZ = 20;
  s.playerHeadingRad = Math.PI; // Facing -Z toward Olive's Kingdom
  s.hp = 5;
  s.maxHp = 5;
  s.shipDistToKingdom = 260;
  s.voyageConvinced = false;
  s.voyageConvinceProgress = 0;
  s.voyagePulling = false;
  s.voyageX = 0;
  s.voyageY = 6.5;
  s.voyageZ = 9;

  s.objectiveText = "Convince Voyage the Giant Bird! (0/3)";
  s.subObjectiveText = "Steer 360°, sail through golden Truth Rings or press [E] near Voyage!";
  s.goalX = -10;
  s.goalY = 2.5;
  s.goalZ = -35;
  s.goalLabel = "Truth Ring 1";
  setBanner(s, "Voyage: Go back to jail or I'll pull you!", "warn", 4.2);

  s.allies = [
    { id: "sparks", character: "sparks", name: "Sparks", x: -1.4, y: 1.2, z: 21, headingRad: Math.PI, rescued: true, role: "ship_crew", bobPhase: 0.2 },
    { id: "marshy", character: "marshy", name: "Marshy", x: 1.4, y: 1.2, z: 21, headingRad: Math.PI, rescued: true, role: "ship_crew", bobPhase: 1.0 },
    { id: "olive", character: "olive", name: "Olive", x: -1.6, y: 1.2, z: 22.8, headingRad: Math.PI, rescued: true, role: "ship_crew", bobPhase: 1.8 },
    { id: "creampuff", character: "creampuff", name: "Cream Puff", x: 1.6, y: 1.2, z: 22.8, headingRad: Math.PI, rescued: true, role: "ship_crew", bobPhase: 2.5 },
    { id: "rosie", character: "rosie", name: "Rosie Meow", x: -0.9, y: 1.2, z: 24.0, headingRad: Math.PI, rescued: true, role: "ship_crew", bobPhase: 3.2 },
    { id: "smoreo", character: "smoreo", name: "Smore'o", x: 0.9, y: 1.2, z: 24.0, headingRad: Math.PI, rescued: true, role: "ship_crew", bobPhase: 4.0 },
    { id: "speed", character: "speed", name: "Speed", x: 0, y: 1.2, z: 18.8, headingRad: Math.PI, rescued: true, role: "ship_crew", bobPhase: 4.8 },
    {
      id: "voyage",
      character: "voyage",
      name: "Voyage",
      x: 0,
      y: 6.5,
      z: 9,
      headingRad: 0,
      rescued: false,
      role: "voyage",
      bobPhase: 0,
      speechText: "Go back to jail or I'll pull you!",
      speechTimer: 4.5,
    },
  ];

  // Olive's Kingdom island landmark obstacle far north
  s.obstacles = [
    {
      id: "olive_kingdom_island",
      x: 0,
      y: 3.0,
      z: -248,
      hx: 26,
      hy: 3.0,
      hz: 12,
      kind: "island",
      label: "Olive's Kingdom",
    },
  ];

  const seaObs: SeaObstacle[] = [
    // 3 glowing Golden Truth Rings
    { id: 1, x: -10, z: -35, radius: 6.2, kind: "truth_ring", collected: false },
    { id: 2, x: 12, z: -95, radius: 6.2, kind: "truth_ring", collected: false },
    { id: 3, x: -8, z: -155, radius: 6.2, kind: "truth_ring", collected: false },
    // Rocks (thoughtfully spaced with wide channels)
    { id: 10, x: 12, z: -12, radius: 3.6, kind: "rock" },
    { id: 11, x: -18, z: -22, radius: 4.0, kind: "rock" },
    { id: 12, x: 16, z: -48, radius: 3.8, kind: "rock" },
    { id: 13, x: -4, z: -64, radius: 3.5, kind: "rock" },
    { id: 14, x: -22, z: -78, radius: 4.2, kind: "rock" },
    { id: 15, x: 24, z: -86, radius: 3.8, kind: "rock" },
    { id: 16, x: -12, z: -115, radius: 3.7, kind: "rock" },
    { id: 17, x: 14, z: -130, radius: 4.0, kind: "rock" },
    { id: 18, x: -24, z: -145, radius: 4.2, kind: "rock" },
    { id: 19, x: 18, z: -168, radius: 3.8, kind: "rock" },
    { id: 20, x: -16, z: -185, radius: 3.8, kind: "rock" },
    { id: 21, x: 8, z: -198, radius: 3.5, kind: "rock" },
    // Playful Whirlpools
    { id: 30, x: 4, z: -42, radius: 5.0, kind: "whirlpool" },
    { id: 31, x: -14, z: -92, radius: 5.0, kind: "whirlpool" },
    { id: 32, x: 6, z: -142, radius: 5.0, kind: "whirlpool" },
    { id: 33, x: -6, z: -192, radius: 5.0, kind: "whirlpool" },
    // Bonus Cookie Crates (heal +1 HP & +100 score!)
    { id: 40, x: 6, z: -22, radius: 3.6, kind: "cookie_crate", collected: false },
    { id: 41, x: -6, z: -78, radius: 3.6, kind: "cookie_crate", collected: false },
    { id: 42, x: 4, z: -124, radius: 3.6, kind: "cookie_crate", collected: false },
    { id: 43, x: 0, z: -176, radius: 3.6, kind: "cookie_crate", collected: false },
  ];
  s.seaObstacles = seaObs;

  return s;
}

function buildLevel4(): SimState {
  const s = baseState(4);
  s.playerX = 0;
  s.playerY = 120;
  s.playerZ = 0;
  s.playerHeadingRad = Math.PI;
  s.hp = 5;
  s.maxHp = 5;
  s.altitudeM = 120;
  s.startAltitudeM = 120;
  s.ringsCollected = 0;
  s.ringsTotal = 8;
  s.jetX = -8;
  s.jetY = 126;
  s.jetZ = -6;
  s.parachuteFlare = false;

  s.objectiveText = "Skydive into the Palace Courtyard!";
  s.subObjectiveText = "Glide 360° with 50 Fake Parachutes, grab Wind Rings, hold [SPACE] to flare!";
  s.goalX = 0;
  s.goalY = 104;
  s.goalZ = -6;
  s.goalLabel = "Wind Ring 1";
  setBanner(s, "Olive: Opening 50 FAKE PARACHUTES from the trap door — JUMP!", "info", 4.2);

  // Spawn 50 colorful Fake Parachutes pouring out of Olive's Jet!
  const chuteColors = [
    "#f472b6",
    "#38bdf8",
    "#facc15",
    "#4ade80",
    "#c084fc",
    "#fb923c",
    "#f8fafc",
    "#f87171",
  ];
  const fakes: FakeParachute[] = [];
  for (let i = 0; i < 50; i++) {
    const angle = (i / 50) * Math.PI * 2 * 3 + (i % 7) * 0.4;
    const radial = 4.5 + ((i * 19) % 21);
    fakes.push({
      id: i + 1,
      x: Math.cos(angle) * radial,
      y: 102 + ((i * 7) % 24),
      z: Math.sin(angle) * radial,
      driftX: Math.cos(angle * 1.3) * 0.55,
      driftZ: Math.sin(angle * 1.3) * 0.55,
      fallSpeed: 2.8 + ((i * 13) % 19) * 0.1,
      swayPhase: i * 0.55,
      color: chuteColors[i % chuteColors.length],
    });
  }
  s.fakeParachutes = fakes;

  // 8 Golden Wind Rings + 4 Sweeping Palace Searchlights
  const rings: SkyRing[] = [
    { id: 1, x: 0, y: 104, z: -6, radius: 4.8, collected: false, kind: "wind_ring" },
    { id: 2, x: 8, y: 92, z: -4, radius: 4.8, collected: false, kind: "wind_ring" },
    { id: 3, x: 6, y: 80, z: 7, radius: 4.8, collected: false, kind: "wind_ring" },
    { id: 4, x: -6, y: 68, z: 8, radius: 4.8, collected: false, kind: "wind_ring" },
    { id: 5, x: -9, y: 56, z: -3, radius: 4.8, collected: false, kind: "wind_ring" },
    { id: 6, x: -2, y: 44, z: -9, radius: 4.8, collected: false, kind: "wind_ring" },
    { id: 7, x: 6, y: 32, z: -4, radius: 4.8, collected: false, kind: "wind_ring" },
    { id: 8, x: 0, y: 18, z: 0, radius: 5.2, collected: false, kind: "wind_ring" },
    // 4 Sweeping Red Searchlights
    { id: 101, x: -8, y: 86, z: 2, radius: 3.6, collected: false, kind: "searchlight" },
    { id: 102, x: 9, y: 62, z: -5, radius: 3.6, collected: false, kind: "searchlight" },
    { id: 103, x: -7, y: 38, z: 5, radius: 3.6, collected: false, kind: "searchlight" },
    { id: 104, x: 7, y: 24, z: -2, radius: 3.6, collected: false, kind: "searchlight" },
  ];
  s.skyRings = rings;

  // Allies skydiving nearby!
  s.allies = [
    { id: "sparks", character: "sparks", name: "Sparks", x: -4.5, y: 121, z: -2, headingRad: Math.PI, rescued: true, role: "follow", bobPhase: 0.3 },
    { id: "marshy", character: "marshy", name: "Marshy", x: 4.5, y: 121, z: -2, headingRad: Math.PI, rescued: true, role: "follow", bobPhase: 1.2 },
    { id: "creampuff", character: "creampuff", name: "Cream Puff", x: -3.5, y: 122, z: 4, headingRad: Math.PI, rescued: true, role: "follow", bobPhase: 2.1 },
    { id: "speed", character: "speed", name: "Speed", x: 3.5, y: 122, z: 4, headingRad: Math.PI, rescued: true, role: "follow", bobPhase: 3.0 },
  ];

  return s;
}

function buildLevel5(): SimState {
  const s = baseState(5);
  s.playerX = 0;
  s.playerY = 0;
  s.playerZ = 17;
  s.playerHeadingRad = Math.PI;
  s.hp = 6;
  s.maxHp = 6;
  s.cookieBombs = 99;
  s.infiniteCookies = true;
  s.queenHp = 5;
  s.queenMaxHp = 5;
  s.towersDestroyed = 0;
  s.towersTotal = 3;

  s.objectiveText = "Blast Queen Violet's 3 Purple Security Towers! (0/3)";
  s.subObjectiveText = "Throw infinite Cookie Bombs [SPACE] & dodge Queen Violet's purple orbs!";
  s.goalX = -14;
  s.goalY = 3.0;
  s.goalZ = -4;
  s.goalLabel = "Security Tower";
  setBanner(s, "Marshy: INFINITE COOKIE BOMBS! Blast those 3 Purple Security Towers!", "info", 4.2);

  s.obstacles = [
    // 3 Purple Security Towers (1 Cookie Bomb hit breaks each!)
    {
      id: "tower_1",
      x: -14,
      y: 2.8,
      z: -4,
      hx: 1.8,
      hy: 2.8,
      hz: 1.8,
      kind: "tower",
      broken: false,
      label: "West Security Tower",
    },
    {
      id: "tower_2",
      x: 14,
      y: 2.8,
      z: -4,
      hx: 1.8,
      hy: 2.8,
      hz: 1.8,
      kind: "tower",
      broken: false,
      label: "East Security Tower",
    },
    {
      id: "tower_3",
      x: 0,
      y: 2.8,
      z: -16,
      hx: 1.8,
      hy: 2.8,
      hz: 1.8,
      kind: "tower",
      broken: false,
      label: "Royal Security Tower",
    },
    // Cover Pillars in Courtyard
    { id: "cp1", x: -8, y: 2.0, z: 6, hx: 1.1, hy: 2.0, hz: 1.1, kind: "pillar" },
    { id: "cp2", x: 8, y: 2.0, z: 6, hx: 1.1, hy: 2.0, hz: 1.1, kind: "pillar" },
    { id: "cp3", x: -8, y: 2.0, z: -10, hx: 1.1, hy: 2.0, hz: 1.1, kind: "pillar" },
    { id: "cp4", x: 8, y: 2.0, z: -10, hx: 1.1, hy: 2.0, hz: 1.1, kind: "pillar" },
  ];

  s.allies = [
    {
      id: "marshy",
      character: "marshy",
      name: "Marshy",
      x: -2.6,
      y: 0,
      z: 18.6,
      headingRad: Math.PI,
      rescued: true,
      role: "follow",
      bobPhase: 0.2,
      speechText: "Infinite Cookie Bombs!",
      speechTimer: 4.0,
    },
    {
      id: "olive",
      character: "olive",
      name: "Olive",
      x: 2.6,
      y: 0,
      z: 18.6,
      headingRad: Math.PI,
      rescued: true,
      role: "follow",
      bobPhase: 1.1,
    },
    {
      id: "sparks",
      character: "sparks",
      name: "Sparks",
      x: -16,
      y: 0,
      z: 10,
      headingRad: Math.PI,
      rescued: true,
      role: "distract",
      bobPhase: 2.0,
    },
    {
      id: "speed",
      character: "speed",
      name: "Speed",
      x: 16,
      y: 0,
      z: 10,
      headingRad: Math.PI,
      rescued: true,
      role: "distract",
      bobPhase: 2.8,
    },
    {
      id: "creampuff",
      character: "creampuff",
      name: "Cream Puff",
      x: -16,
      y: 0,
      z: -14,
      headingRad: 0,
      rescued: true,
      role: "distract",
      bobPhase: 3.6,
    },
  ];

  s.guards = [
    {
      id: "queen_boss",
      character: "queen",
      name: "Queen Violet",
      x: 0,
      y: 0,
      z: -6,
      headingRad: 0,
      waypoints: [
        { x: -9, z: -6 },
        { x: 0, z: -10 },
        { x: 9, z: -6 },
        { x: 0, z: -2 },
      ],
      waypointIdx: 0,
      speed: 4.4,
      stunTimer: 0,
      distractedTimer: 0,
      hp: 5,
      maxHp: 5,
      attackCooldown: 1.8,
      speechText: "My 3 Security Towers protect me!",
      speechTimer: 4.5,
    },
    {
      id: "guard_fl",
      character: "guard",
      name: "Palace Guard",
      x: -17,
      y: 0,
      z: 4,
      headingRad: 0,
      waypoints: [
        { x: -18, z: 8 },
        { x: -18, z: -10 },
      ],
      waypointIdx: 1,
      speed: 3.3,
      stunTimer: 0,
      distractedTimer: 0,
      hp: 2,
      maxHp: 2,
      attackCooldown: 0,
    },
    {
      id: "guard_fr",
      character: "guard",
      name: "Palace Guard",
      x: 17,
      y: 0,
      z: 4,
      headingRad: 0,
      waypoints: [
        { x: 18, z: 8 },
        { x: 18, z: -10 },
      ],
      waypointIdx: 1,
      speed: 3.3,
      stunTimer: 0,
      distractedTimer: 0,
      hp: 2,
      maxHp: 2,
      attackCooldown: 0,
    },
    {
      id: "king_5",
      character: "king",
      name: "King",
      x: 11,
      y: 0,
      z: -18,
      headingRad: 0,
      waypoints: [
        { x: -12, z: -19 },
        { x: 12, z: -19 },
        { x: 14, z: -13 },
      ],
      waypointIdx: 0,
      speed: 2.2,
      stunTimer: 0,
      distractedTimer: 0,
      hp: 99,
      maxHp: 99,
      attackCooldown: 0,
      speechText: "Ooh, chocolate chip cookies?!",
      speechTimer: 4.5,
    },
  ];

  return s;
}

export function createLevelState(levelId: LevelId): SimState {
  switch (levelId) {
    case 1:
      return buildLevel1();
    case 2:
      return buildLevel2();
    case 3:
      return buildLevel3();
    case 4:
      return buildLevel4();
    case 5:
      return buildLevel5();
  }
}

// ============================================================================
// CHECKPOINT RESPAWN (IN-PLACE MUTATION)
// ============================================================================

export function resetPlayerAfterDefeat(s: SimState): void {
  const tr = getTransient(s);
  s.phase = "playing";
  s.hp = s.maxHp;
  s.invulnTimer = 2.6;
  s.playerVx = 0;
  s.playerVy = 0;
  s.playerVz = 0;
  s.playerSpeed = 0;
  s.bombCooldown = 0;
  s.bombs.length = 0;
  tr.talkCooldown = 0;
  tr.turboCooldown = 0;
  tr.turboTimer = 0;

  if (s.levelId === 1) {
    if (s.oliveFreed) {
      s.playerX = -10;
      s.playerZ = 4;
    } else {
      s.playerX = 0;
      s.playerZ = 16;
    }
    s.playerY = 0;
    s.playerHeadingRad = Math.PI;
    for (const g of s.guards) {
      if (g.character === "guard" && dist2D(g.x, g.z, s.playerX, s.playerZ) < 6) {
        g.stunTimer = 2.5;
      }
    }
  } else if (s.levelId === 2) {
    const cellBars = s.obstacles.find((o) => o.id === "cell_bars");
    if (s.parentsFreed) {
      s.playerX = 0;
      s.playerZ = -10;
    } else if (cellBars?.broken) {
      s.playerX = 0;
      s.playerZ = 8;
    } else {
      s.playerX = 0;
      s.playerZ = 16;
    }
    s.playerY = 0;
    s.playerHeadingRad = Math.PI;
    for (const cam of s.cameras) {
      cam.alertLevel = 0;
    }
    for (const g of s.guards) {
      if (g.character !== "king" && dist2D(g.x, g.z, s.playerX, s.playerZ) < 7) {
        g.stunTimer = 2.5;
      }
    }
  } else if (s.levelId === 3) {
    s.playerX = 0;
    s.playerZ = Math.min(20, s.playerZ + 6);
    s.playerHeadingRad = Math.PI;
  } else if (s.levelId === 4) {
    s.playerX = 0;
    s.playerZ = 0;
    s.playerY = Math.max(s.playerY, 26);
    s.altitudeM = Math.round(s.playerY);
  } else if (s.levelId === 5) {
    s.playerX = 0;
    s.playerY = 0;
    s.playerZ = 17;
    s.playerHeadingRad = Math.PI;
    const queen = s.guards.find((g) => g.id === "queen_boss");
    if (queen && s.queenHp > 0) {
      queen.x = 0;
      queen.z = -8;
      queen.attackCooldown = 2.0;
    }
  }

  setBanner(s, "Back in action from your checkpoint! You've got this!", "info", 3.2);
}

// ============================================================================
// SHARED COMBAT, MOVEMENT, ALLY & GUARD HELPERS
// ============================================================================

function stepOnFootMovement(
  s: SimState,
  input: ControlInput,
  dt: number,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
): void {
  const ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const iz = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const mag = Math.hypot(ix, iz);

  const baseSpeed = 8.0;
  const maxSpeed = input.sprint ? baseSpeed * 1.45 : baseSpeed;

  let targetVx = 0;
  let targetVz = 0;
  if (mag > 0.01) {
    const nx = ix / mag;
    const nz = iz / mag;
    targetVx = nx * maxSpeed;
    targetVz = nz * maxSpeed;

    // Full 360° unrestricted heading: sin(h) = +X, cos(h) = +Z
    const targetHeading = Math.atan2(nx, nz);
    s.playerHeadingRad = lerpAngle(s.playerHeadingRad, targetHeading, Math.min(1, dt * 15));
  }

  const accel = mag > 0.01 ? 14 : 11;
  const blend = 1 - Math.exp(-accel * dt);
  s.playerVx += (targetVx - s.playerVx) * blend;
  s.playerVz += (targetVz - s.playerVz) * blend;

  const nextX = s.playerX + s.playerVx * dt;
  const nextZ = s.playerZ + s.playerVz * dt;
  const resolved = resolveCircleObstacles(
    nextX,
    nextZ,
    0.72,
    s.obstacles,
    bounds.minX,
    bounds.maxX,
    bounds.minZ,
    bounds.maxZ
  );

  s.playerX = resolved.x;
  s.playerZ = resolved.z;
  s.playerY = 0;
  s.playerSpeed = Math.hypot(s.playerVx, s.playerVz);
  if (s.playerSpeed > 0.35) {
    s.walkCycle += dt * (4.5 + s.playerSpeed * 0.75);
  }
}

function throwCookieBomb(s: SimState): void {
  if (s.bombCooldown > 0) return;
  if (!s.infiniteCookies && s.cookieBombs <= 0) return;

  const fwdX = Math.sin(s.playerHeadingRad);
  const fwdZ = Math.cos(s.playerHeadingRad);

  // Gentle 20° aim-assist toward nearest enemy, camera, or tower within 16m
  let dirX = fwdX;
  let dirZ = fwdZ;
  let bestDist = 16.5;

  const considerTarget = (tx: number, tz: number) => {
    const dx = tx - s.playerX;
    const dz = tz - s.playerZ;
    const d = Math.hypot(dx, dz);
    if (d < 0.8 || d > bestDist) return;
    const nx = dx / d;
    const nz = dz / d;
    const dot = nx * fwdX + nz * fwdZ;
    if (dot > 0.92) {
      bestDist = d;
      dirX = nx;
      dirZ = nz;
    }
  };

  for (const cam of s.cameras) {
    if (!cam.destroyed) considerTarget(cam.x, cam.z);
  }
  for (const obs of s.obstacles) {
    if (obs.kind === "tower" && !obs.broken) considerTarget(obs.x, obs.z);
  }
  for (const g of s.guards) {
    if (g.character !== "king" && g.hp > 0 && g.stunTimer < 1.5) {
      considerTarget(g.x, g.z);
    }
  }

  const throwSpeed = 18.5;
  const bomb: CookieBomb = {
    id: nextEntityId(s),
    x: s.playerX + dirX * 0.9,
    y: s.playerY + 1.15,
    z: s.playerZ + dirZ * 0.9,
    vx: dirX * throwSpeed,
    vy: 5.2,
    vz: dirZ * throwSpeed,
    age: 0,
    fromEnemy: false,
  };
  s.bombs.push(bomb);
  s.bombCooldown = 0.34;
  if (!s.infiniteCookies) {
    s.cookieBombs = Math.max(0, s.cookieBombs - 1);
  }
  gameAudio.playCookieThrow();
}

function detonateCookieBomb(s: SimState, bx: number, by: number, bz: number): void {
  const blastRadius = 3.9;
  const cameraBlastRadius = 4.6;

  gameAudio.playCookieBoom();
  spawnExplosion(s, bx, Math.max(0.5, by), bz, blastRadius, "#f59e0b", "cookie", 0.58);

  // 1. Check 24/7 High-Security Cameras (Level 2)
  for (const cam of s.cameras) {
    if (cam.destroyed) continue;
    if (dist2D(bx, bz, cam.x, cam.z) <= cameraBlastRadius) {
      cam.destroyed = true;
      cam.alertLevel = 0;
      s.camerasDestroyed += 1;
      s.score += 200;
      spawnExplosion(s, cam.x, cam.y, cam.z, 3.2, "#ef4444", "spark", 0.65);
      setBanner(
        s,
        `BOOM! 24/7 Security Camera destroyed! (${s.camerasDestroyed}/${s.camerasTotal})`,
        "success",
        3.0
      );
    }
  }

  // 2. Check Level 5 Purple Security Towers
  for (const obs of s.obstacles) {
    if (obs.kind !== "tower" || obs.broken) continue;
    if (dist2D(bx, bz, obs.x, obs.z) <= blastRadius + obs.hx) {
      obs.broken = true;
      s.towersDestroyed += 1;
      s.score += 300;
      spawnExplosion(s, obs.x, obs.y, obs.z, 4.5, "#a855f7", "magic", 0.75);
      if (s.towersDestroyed >= s.towersTotal) {
        setBanner(
          s,
          "All 3 Security Towers smashed! Queen Violet's shield is DOWN — Cookie Bomb her!",
          "success",
          4.5
        );
      } else {
        setBanner(
          s,
          `Security Tower smashed! (${s.towersDestroyed}/${s.towersTotal})`,
          "success",
          3.0
        );
      }
    }
  }

  // 3. Check Guards, Archy, and Queen Violet
  for (const g of s.guards) {
    if (g.character === "king") {
      if (dist2D(bx, bz, g.x, g.z) <= blastRadius + 1.0) {
        g.speechText = "Ooh, cookie crumbs! Yum!";
        g.speechTimer = 3.2;
      }
      continue;
    }

    const d = dist2D(bx, bz, g.x, g.z);
    if (d > blastRadius + 0.9) continue;

    if (s.levelId === 5 && g.id === "queen_boss") {
      if (s.towersDestroyed < s.towersTotal) {
        // Shielded until all 3 towers are down!
        spawnExplosion(s, g.x, 1.5, g.z, 2.4, "#c084fc", "magic", 0.45);
        g.speechText = "My Security Towers block your cookies!";
        g.speechTimer = 3.0;
        setBanner(
          s,
          `Destroy all ${s.towersTotal} Purple Security Towers first to drop Queen Violet's shield!`,
          "warn",
          3.2
        );
      } else if (g.hp > 0 && g.stunTimer <= 0.35) {
        g.hp = Math.max(0, g.hp - 1);
        s.queenHp = g.hp;
        g.stunTimer = 1.15;
        s.score += 250;
        spawnExplosion(s, g.x, 1.5, g.z, 3.2, "#c084fc", "magic", 0.6);

        const taunts = [
          "NOOOO! Foiled by cookie bombs!",
          "Almost... STOP throwing cookies!",
          "My royal robes are covered in frosting!",
          "Hey! Chocolate chips in my hair!",
          "Gah!! How are those cookies so crunchy?!",
        ];
        g.speechText = taunts[clamp(g.hp, 0, taunts.length - 1)];
        g.speechTimer = 3.5;

        if (g.hp <= 0) {
          g.stunTimer = 999;
          s.stepIndex = 2;
          s.bombs.length = 0; // Clear all enemy magic orbs
          for (const other of s.guards) {
            if (other.character === "guard") other.stunTimer = 999;
          }
          s.goalX = 0;
          s.goalY = 1.6;
          s.goalZ = -4;
          s.goalLabel = "Olive's Crown!";
          s.objectiveText = "Claim Olive's Golden Crown!";
          s.subObjectiveText = "Run to the glowing Golden Crown in the courtyard!";
          spawnExplosion(s, 0, 1.5, -4, 4.0, "#facc15", "heart", 0.9);
          setBanner(
            s,
            "Queen Violet is defeated! Run grab Olive's Golden Crown!",
            "success",
            5.0
          );
        } else {
          setBanner(
            s,
            `Direct Cookie Hit on Queen Violet! (${s.queenHp}/${s.queenMaxHp} HP left)`,
            "success",
            2.6
          );
        }
      }
    } else {
      // Stun Guards, Archy, and Level 2 Dock Queen Violet!
      g.stunTimer = g.character === "queen" ? 4.5 : 5.5;
      s.score += 75;
      // Push them back away from the blast
      const pushDist = Math.max(0.1, d);
      g.x += ((g.x - bx) / pushDist) * 1.8;
      g.z += ((g.z - bz) / pushDist) * 1.8;
      g.speechText =
        g.character === "queen"
          ? "Ack! Cookie crumbs!!"
          : g.character === "archy"
            ? "Whoa! Cookie-bombed!"
            : "Dizzy from cookies!";
      g.speechTimer = 3.0;
    }
  }
}

function stepBombs(s: SimState, dt: number): void {
  for (let i = s.bombs.length - 1; i >= 0; i--) {
    const b = s.bombs[i];
    b.age += dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;

    if (b.fromEnemy) {
      // Queen Violet's purple magic orb floats horizontally!
      let hit = b.age > 3.2;

      // Hit player?
      if (!hit && dist2D(b.x, b.z, s.playerX, s.playerZ) < 1.25) {
        const len = Math.max(0.1, Math.hypot(b.vx, b.vz));
        hurtPlayer(
          s,
          1,
          (b.vx / len) * 6,
          (b.vz / len) * 6,
          "ZAP! Watch out for Queen Violet's purple magic orbs!"
        );
        hit = true;
      }

      // Hit cover pillar or tower?
      if (!hit) {
        for (const obs of s.obstacles) {
          if (pointInsideObstacleXZ(b.x, b.z, obs, 0.35)) {
            hit = true;
            break;
          }
        }
      }

      if (hit) {
        spawnExplosion(s, b.x, Math.max(0.8, b.y), b.z, 2.0, "#a855f7", "magic", 0.42);
        s.bombs.splice(i, 1);
      }
      continue;
    }

    // Player Cookie Bomb — parabolic arc!
    b.vy -= 15.0 * dt;
    let explode = b.y <= 0.25 || b.age > 2.2;

    if (!explode) {
      // Direct hit on enemy?
      for (const g of s.guards) {
        if (g.character === "king") continue;
        if (dist2D(b.x, b.z, g.x, g.z) < 1.5) {
          explode = true;
          break;
        }
      }
    }

    if (!explode) {
      // Direct proximity to active camera?
      for (const cam of s.cameras) {
        if (!cam.destroyed && dist2D(b.x, b.z, cam.x, cam.z) < 2.3) {
          explode = true;
          break;
        }
      }
    }

    if (!explode) {
      // Hit unbroken obstacle?
      for (const obs of s.obstacles) {
        if (pointInsideObstacleXZ(b.x, b.z, obs, 0.35)) {
          explode = true;
          break;
        }
      }
    }

    if (explode) {
      detonateCookieBomb(s, b.x, b.y, b.z);
      s.bombs.splice(i, 1);
    }
  }
}

function stepExplosions(s: SimState, dt: number): void {
  for (let i = s.explosions.length - 1; i >= 0; i--) {
    const ex = s.explosions[i];
    ex.age += dt;
    if (ex.age >= ex.maxAge) {
      s.explosions.splice(i, 1);
    }
  }
}

function stepAlliesOnFoot(
  s: SimState,
  dt: number,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
): void {
  let followSlot = 0;
  let distractSlot = 0;

  for (const ally of s.allies) {
    ally.bobPhase += dt * 5.0;
    if (ally.speechTimer && ally.speechTimer > 0) {
      ally.speechTimer = Math.max(0, ally.speechTimer - dt);
      if (ally.speechTimer <= 0) ally.speechText = undefined;
    }

    if (ally.role === "prisoner") {
      // Face toward Snowflake when nearby
      const dx = s.playerX - ally.x;
      const dz = s.playerZ - ally.z;
      if (Math.hypot(dx, dz) < 10) {
        ally.headingRad = lerpAngle(ally.headingRad, Math.atan2(dx, dz), dt * 6);
      }
      continue;
    }

    if (ally.role === "follow") {
      followSlot += 1;
      // Trail smoothly in a fan behind Snowflake
      const backAngle = s.playerHeadingRad + Math.PI + (followSlot % 2 === 0 ? 1 : -1) * 0.45 * Math.ceil(followSlot / 2);
      const trailDist = 2.0 + Math.floor((followSlot - 1) / 2) * 1.4;
      const targetX = s.playerX + Math.sin(backAngle) * trailDist;
      const targetZ = s.playerZ + Math.cos(backAngle) * trailDist;

      const dx = targetX - ally.x;
      const dz = targetZ - ally.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.45) {
        const moveSpeed = Math.min(9.5, 3.2 + dist * 1.6);
        const nx = dx / dist;
        const nz = dz / dist;
        const nextPos = resolveCircleObstacles(
          ally.x + nx * moveSpeed * dt,
          ally.z + nz * moveSpeed * dt,
          0.55,
          s.obstacles,
          bounds.minX,
          bounds.maxX,
          bounds.minZ,
          bounds.maxZ
        );
        ally.x = nextPos.x;
        ally.z = nextPos.z;
        ally.headingRad = lerpAngle(ally.headingRad, Math.atan2(nx, nz), dt * 10);
      }
      continue;
    }

    if (ally.role === "distract") {
      distractSlot += 1;
      // Orbit around side guards to playfully distract them!
      const sideGuards = s.guards.filter((g) => g.character === "guard");
      const targetGuard = sideGuards.length > 0 ? sideGuards[(distractSlot - 1) % sideGuards.length] : null;
      if (targetGuard) {
        const orbitAngle = s.timeSec * 2.2 + distractSlot * 1.9;
        const tx = targetGuard.x + Math.cos(orbitAngle) * 3.8;
        const tz = targetGuard.z + Math.sin(orbitAngle) * 3.8;
        const dx = tx - ally.x;
        const dz = tz - ally.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.3) {
          const spd = Math.min(8.2, 3.5 + dist * 1.4);
          const nextPos = resolveCircleObstacles(
            ally.x + (dx / dist) * spd * dt,
            ally.z + (dz / dist) * spd * dt,
            0.55,
            s.obstacles,
            bounds.minX,
            bounds.maxX,
            bounds.minZ,
            bounds.maxZ
          );
          ally.x = nextPos.x;
          ally.z = nextPos.z;
          ally.headingRad = lerpAngle(ally.headingRad, Math.atan2(dx, dz), dt * 9);
        }
        if (dist2D(ally.x, ally.z, targetGuard.x, targetGuard.z) < 5.0 && targetGuard.stunTimer <= 0) {
          targetGuard.distractedTimer = Math.max(targetGuard.distractedTimer, 1.2);
        }
      }
    }
  }
}

function stepGuardsOnFoot(
  s: SimState,
  dt: number,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
): void {
  const tr = getTransient(s);
  tr.kingChatterTimer -= dt;

  const kingLines =
    s.levelId === 5
      ? ["Ooh, chocolate chip cookies?!", "Can I have a snack?", "Those smell amazing!"]
      : s.levelId === 2
        ? ["Hi Smore'o!", "Is there a snack bar on that ship?", "When is lunch?"]
        : ["Can I have a snack?", "When is lunch?", "Ooh, pretzels?"];

  for (const g of s.guards) {
    if (g.speechTimer && g.speechTimer > 0) {
      g.speechTimer = Math.max(0, g.speechTimer - dt);
      if (g.speechTimer <= 0) g.speechText = undefined;
    }

    if (g.stunTimer > 0) {
      g.stunTimer = Math.max(0, g.stunTimer - dt);
      // Spin dizzily while cookie-bombed!
      g.headingRad += dt * 7.5;
      continue;
    }

    if (g.distractedTimer > 0) {
      g.distractedTimer = Math.max(0, g.distractedTimer - dt);
    }

    // Harmless hungry King chatter
    if (g.character === "king" && tr.kingChatterTimer <= 0) {
      g.speechText = kingLines[Math.floor(s.timeSec) % kingLines.length];
      g.speechTimer = 3.5;
      tr.kingChatterTimer = 5.5;
    }

    // Target selection: chase player if close & not distracted & not harmless King & not Level 5 Queen
    let targetX = g.x;
    let targetZ = g.z;
    let moveSpeed = g.speed;
    const dPlayer = dist2D(g.x, g.z, s.playerX, s.playerZ);

    const canChase =
      g.character !== "king" &&
      g.id !== "queen_boss" &&
      g.distractedTimer <= 0 &&
      dPlayer < (g.character === "archy" ? 8.5 : 6.2) &&
      // Don't chase player while player is safely inside starting cell in Level 2
      !(s.levelId === 2 && s.stepIndex === 0);

    if (canChase) {
      targetX = s.playerX;
      targetZ = s.playerZ;
      moveSpeed = g.speed * 1.12;
      if (g.character === "queen" && !g.speechText) {
        g.speechText = "Thought you could get away that easily, Rosie!";
        g.speechTimer = 3.5;
      }
    } else if (g.waypoints.length > 0) {
      const wp = g.waypoints[g.waypointIdx % g.waypoints.length];
      targetX = wp.x;
      targetZ = wp.z;
      if (dist2D(g.x, g.z, wp.x, wp.z) < 0.85) {
        g.waypointIdx = (g.waypointIdx + 1) % g.waypoints.length;
      }
      if (g.distractedTimer > 0) {
        moveSpeed *= 0.45;
      }
    }

    const dx = targetX - g.x;
    const dz = targetZ - g.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.1) {
      const nx = dx / d;
      const nz = dz / d;
      const nextPos = resolveCircleObstacles(
        g.x + nx * moveSpeed * dt,
        g.z + nz * moveSpeed * dt,
        0.7,
        s.obstacles,
        bounds.minX,
        bounds.maxX,
        bounds.minZ,
        bounds.maxZ
      );
      g.x = nextPos.x;
      g.z = nextPos.z;
      g.headingRad = lerpAngle(g.headingRad, Math.atan2(nx, nz), dt * 8);
    }

    // Level 5 Boss: Queen Violet fires glowing purple magic orbs!
    if (s.levelId === 5 && g.id === "queen_boss" && g.hp > 0) {
      // Face toward Snowflake while attacking
      const toPx = s.playerX - g.x;
      const toPz = s.playerZ - g.z;
      const distP = Math.max(0.1, Math.hypot(toPx, toPz));
      g.headingRad = lerpAngle(g.headingRad, Math.atan2(toPx, toPz), dt * 6);

      g.attackCooldown -= dt;
      if (g.attackCooldown <= 0) {
        const orbSpeed = s.towersDestroyed >= s.towersTotal ? 12.2 : 10.8;
        s.bombs.push({
          id: nextEntityId(s),
          x: g.x + (toPx / distP) * 1.1,
          y: 1.4,
          z: g.z + (toPz / distP) * 1.1,
          vx: (toPx / distP) * orbSpeed,
          vy: 0,
          vz: (toPz / distP) * orbSpeed,
          age: 0,
          fromEnemy: true,
        });
        spawnExplosion(s, g.x, 1.5, g.z, 1.5, "#a855f7", "magic", 0.3);
        g.attackCooldown = s.towersDestroyed >= s.towersTotal ? 1.85 : 2.35;
      }
    }

    // Contact bump damage (never from harmless King!)
    if (g.character !== "king" && g.distractedTimer <= 0) {
      const contactDist = dist2D(g.x, g.z, s.playerX, s.playerZ);
      if (contactDist < 1.45) {
        const len = Math.max(0.1, contactDist);
        const knockX = ((s.playerX - g.x) / len) * 7.5;
        const knockZ = ((s.playerZ - g.z) / len) * 7.5;
        hurtPlayer(
          s,
          1,
          knockX,
          knockZ,
          g.character === "queen"
            ? "Watch out for Queen Violet! Blast her back with Cookie Bombs!"
            : g.character === "archy"
              ? "Archy bumped you! Throw a Cookie Bomb [SPACE] to stun him!"
              : "Bumped by a Palace Guard! Hold [SHIFT] to sprint past!"
        );
      }
    }
  }
}

// ============================================================================
// PER-LEVEL STEP LOGIC
// ============================================================================

function stepLevel1(s: SimState, input: ControlInput, dt: number): void {
  const bounds = { minX: -22, maxX: 22, minZ: -26, maxZ: 22 };
  stepOnFootMovement(s, input, dt, bounds);
  stepAlliesOnFoot(s, dt, bounds);
  stepGuardsOnFoot(s, dt, bounds);

  // Step 0: Push & Pull Olive's Cell Bars!
  const oliveBars = s.obstacles.find((o) => o.id === "olive_bars");
  if (s.stepIndex === 0 && oliveBars && !oliveBars.broken) {
    const distToBars = dist2D(s.playerX, s.playerZ, oliveBars.x, oliveBars.z + 0.5);
    if (distToBars < 3.8) {
      s.interactPrompt = "Hold [E] — Push & Pull Olive's Cell Open!";
      if (input.interact) {
        s.sawingActive = true;
        oliveBars.sawProgress = Math.min(1, (oliveBars.sawProgress ?? 0) + dt / 1.2);
        s.sawProgress = oliveBars.sawProgress;
        gameAudio.playSawTick();

        if (oliveBars.sawProgress >= 1) {
          oliveBars.broken = true;
          s.oliveFreed = true;
          s.stepIndex = 1;
          s.sawingActive = false;
          s.sawProgress = 0;
          s.score += 250;

          const olive = s.allies.find((a) => a.id === "olive");
          if (olive) {
            olive.rescued = true;
            olive.role = "follow";
            olive.speechText = "Olive is free! Let's grab my crown!";
            olive.speechTimer = 4.5;
          }

          gameAudio.playBarBreak();
          spawnExplosion(s, oliveBars.x, 1.5, oliveBars.z, 3.0, "#facc15", "spark", 0.65);
          setBanner(s, "Olive is free! Let's grab my crown!", "success", 4.0);

          s.goalX = 10;
          s.goalY = 1.6;
          s.goalZ = -18;
          s.goalLabel = "Olive's Crown";
          s.objectiveText = "Grab Olive's Golden Crown!";
          s.subObjectiveText = "Race to the Throne Room pedestal and grab the Crown!";
        }
      } else {
        oliveBars.sawProgress = Math.max(0, (oliveBars.sawProgress ?? 0) - dt * 0.25);
        s.sawProgress = oliveBars.sawProgress;
      }
    } else {
      oliveBars.sawProgress = Math.max(0, (oliveBars.sawProgress ?? 0) - dt * 0.2);
      s.sawProgress = 0;
    }
  }

  // Step 1: Grab Olive's Golden Crown at (10, 0, -18)
  if (s.stepIndex === 1 && !s.crownGrabbed) {
    const distCrown = dist2D(s.playerX, s.playerZ, 10, -18);
    if (distCrown < 3.4) {
      s.interactPrompt = "Press [E] to Grab Olive's Crown!";
    }
    if (distCrown < 2.0 || (distCrown < 3.4 && input.interact)) {
      s.crownGrabbed = true;
      s.score += 500;
      gameAudio.playCrownPickup();
      gameAudio.playVictory();
      spawnExplosion(s, 10, 1.6, -18, 3.6, "#facc15", "heart", 0.9);
      setBanner(s, "Olive: My crown! Wait — here comes Queen Violet!", "success", 5.0);
      s.phase = "level_clear";
    }
  }
}

function stepLevel2(s: SimState, input: ControlInput, dt: number): void {
  const bounds = { minX: -24, maxX: 24, minZ: -36, maxZ: 24 };
  stepOnFootMovement(s, input, dt, bounds);

  // Throw Cookie Bombs [SPACE]
  if (input.action) {
    throwCookieBomb(s);
  }
  stepBombs(s, dt);
  stepAlliesOnFoot(s, dt, bounds);
  stepGuardsOnFoot(s, dt, bounds);

  // Step 24/7 High-Security Cameras
  for (const cam of s.cameras) {
    if (cam.destroyed) continue;
    cam.currentYaw = cam.baseYaw + Math.sin(s.timeSec * cam.sweepSpeed + cam.x) * cam.sweepAmp;

    // Only detect player once out of starting cell
    let spotted = false;
    if (s.stepIndex >= 1) {
      const dx = s.playerX - cam.x;
      const dz = s.playerZ - cam.z;
      const dist = Math.hypot(dx, dz);
      if (dist < cam.range) {
        const angleToPlayer = Math.atan2(dx, dz);
        const angleDiff = Math.abs(
          Math.atan2(Math.sin(angleToPlayer - cam.currentYaw), Math.cos(angleToPlayer - cam.currentYaw))
        );
        if (angleDiff < cam.halfAngleRad) {
          spotted = true;
        }
      }
    }

    if (spotted) {
      cam.alertLevel = Math.min(1, cam.alertLevel + dt / 1.2);
      if (cam.alertLevel >= 1) {
        cam.alertLevel = 0;
        const len = Math.max(0.1, dist2D(s.playerX, s.playerZ, cam.x, cam.z));
        hurtPlayer(
          s,
          1,
          ((s.playerX - cam.x) / len) * 5,
          ((s.playerZ - cam.z) / len) * 5,
          "BZZT! 24/7 Camera spotted you! Blow it up with Cookie Bombs [SPACE]!"
        );
        const archy = s.guards.find((g) => g.id === "archy");
        if (archy && archy.stunTimer <= 0) {
          archy.speechText = "Alert! Stop them!";
          archy.speechTimer = 3.0;
        }
      }
    } else {
      cam.alertLevel = Math.max(0, cam.alertLevel - dt * 0.9);
    }
  }

  // Step 0: Saw your own starting prison bars!
  const cellBars = s.obstacles.find((o) => o.id === "cell_bars");
  if (s.stepIndex === 0 && cellBars && !cellBars.broken) {
    const distCell = dist2D(s.playerX, s.playerZ, cellBars.x, cellBars.z + 0.5);
    if (distCell < 4.2) {
      s.interactPrompt = "Hold [E] — Saw the Prison Bars!";
      if (input.interact) {
        s.sawingActive = true;
        cellBars.sawProgress = Math.min(1, (cellBars.sawProgress ?? 0) + dt / 1.4);
        s.sawProgress = cellBars.sawProgress;
        gameAudio.playSawTick();

        if (cellBars.sawProgress >= 1) {
          cellBars.broken = true;
          s.stepIndex = 1;
          s.sawingActive = false;
          s.sawProgress = 0;
          s.score += 150;
          gameAudio.playBarBreak();
          spawnExplosion(s, cellBars.x, 1.5, cellBars.z, 3.2, "#38bdf8", "spark", 0.65);

          // Sparks, Olive & Cream Puff rush out to distract guards while Marshy sticks with you!
          for (const ally of s.allies) {
            if (ally.id === "sparks" || ally.id === "olive" || ally.id === "creampuff") {
              ally.role = "distract";
              ally.speechText = "We'll distract the guards!";
              ally.speechTimer = 3.8;
            }
          }
          setBanner(
            s,
            "Bars cut! Throw Cookie Bombs [SPACE] to smash all 3 High-Security Cameras!",
            "success",
            4.2
          );
        }
      } else {
        cellBars.sawProgress = Math.max(0, (cellBars.sawProgress ?? 0) - dt * 0.25);
        s.sawProgress = cellBars.sawProgress;
      }
    } else {
      s.sawProgress = 0;
    }
  }

  // Step 1: Destroy all 3 High-Security Cameras!
  if (s.stepIndex === 1) {
    s.objectiveText = `Bomb all 3 High-Security Cameras! (${s.camerasDestroyed}/${s.camerasTotal})`;
    s.subObjectiveText = "Press [SPACE] to throw Cookie Bombs at Cameras & stun Archy!";

    // Point goal beacon to nearest intact camera
    let nearestCam: SecurityCamera | null = null;
    let bestD = Infinity;
    for (const cam of s.cameras) {
      if (cam.destroyed) continue;
      const d = dist2D(s.playerX, s.playerZ, cam.x, cam.z);
      if (d < bestD) {
        bestD = d;
        nearestCam = cam;
      }
    }
    if (nearestCam) {
      s.goalX = nearestCam.x;
      s.goalY = nearestCam.y;
      s.goalZ = nearestCam.z;
      s.goalLabel = "24/7 Camera";
    } else {
      s.stepIndex = 2;
      s.goalX = 0;
      s.goalY = 1.6;
      s.goalZ = -14.0;
      s.goalLabel = "Mom & Dad's Cell";
      s.objectiveText = "Rescue Rosie Meow & Smore'o!";
      s.subObjectiveText = "Go to Mom & Dad's cell and hold [E] to Saw the bars!";
      setBanner(s, "All 24/7 Cameras smashed! Now saw open Mom & Dad's cell!", "success", 4.0);
    }
  }

  // Step 2: Saw open Rosie Meow & Smore'o's cell at (0, 0, -14)
  const parentsBars = s.obstacles.find((o) => o.id === "parents_bars");
  if (parentsBars && !parentsBars.broken) {
    const distParents = dist2D(s.playerX, s.playerZ, parentsBars.x, parentsBars.z + 0.5);
    if (distParents < 4.2) {
      if (s.stepIndex < 2) {
        s.interactPrompt = `Smash all 3 Cameras first! (${s.camerasDestroyed}/${s.camerasTotal})`;
      } else {
        s.interactPrompt = "Hold [E] — Saw open Mom & Dad's Cell!";
        if (input.interact) {
          s.sawingActive = true;
          parentsBars.sawProgress = Math.min(1, (parentsBars.sawProgress ?? 0) + dt / 1.4);
          s.sawProgress = parentsBars.sawProgress;
          gameAudio.playSawTick();

          if (parentsBars.sawProgress >= 1) {
            parentsBars.broken = true;
            s.parentsFreed = true;
            s.stepIndex = 3;
            s.sawingActive = false;
            s.sawProgress = 0;
            s.score += 300;
            gameAudio.playBarBreak();
            spawnExplosion(s, parentsBars.x, 1.5, parentsBars.z, 3.5, "#f472b6", "heart", 0.75);

            for (const ally of s.allies) {
              if (ally.id === "rosie" || ally.id === "smoreo") {
                ally.rescued = true;
                ally.role = "follow";
                ally.speechText = ally.id === "rosie" ? "Snowflake! Let's get to the ship!" : "I haven't lost yet!";
                ally.speechTimer = 4.5;
              }
            }

            s.goalX = 0;
            s.goalY = 1.8;
            s.goalZ = -30;
            s.goalLabel = "Escape Ship!";
            s.objectiveText = "Sprint to the Escape Ship Dock!";
            s.subObjectiveText = "Blast past Queen Violet with Cookie Bombs and board the Ship!";
            setBanner(s, "Mom! Dad! Sprint to the Escape Ship Dock!", "success", 4.2);
          }
        } else {
          parentsBars.sawProgress = Math.max(0, (parentsBars.sawProgress ?? 0) - dt * 0.25);
          s.sawProgress = parentsBars.sawProgress;
        }
      }
    } else if (s.stepIndex === 2) {
      s.sawProgress = 0;
    }
  }

  // Step 3: Board the Escape Ship at z < -27!
  if (s.stepIndex === 3) {
    if (s.playerZ < -27.0) {
      s.score += 500;
      gameAudio.playVictory();
      spawnExplosion(s, s.playerX, 1.5, s.playerZ, 4.0, "#38bdf8", "splash", 0.8);
      setBanner(s, "Marshy: FULL SPEED AHEAD!!", "success", 5.0);
      s.phase = "level_clear";
    }
  }
}

function advanceVoyageConvince(s: SimState, sourceLabel: string): void {
  if (s.voyageConvinced) return;
  s.voyageConvinceProgress = Math.min(3, s.voyageConvinceProgress + 1);
  s.score += 200;
  gameAudio.playTalkShout();
  spawnExplosion(s, s.voyageX, s.voyageY, s.voyageZ, 3.8, "#facc15", "heart", 0.75);

  const voyageAlly = s.allies.find((a) => a.id === "voyage");

  if (s.voyageConvinceProgress === 1) {
    setBanner(
      s,
      `Truth ${sourceLabel} (1/3)! "Queen Violet tricked you — she stole the kingdom!"`,
      "info",
      3.5
    );
    if (voyageAlly) {
      voyageAlly.speechText = "Wait... really?!";
      voyageAlly.speechTimer = 3.0;
    }
  } else if (s.voyageConvinceProgress === 2) {
    setBanner(
      s,
      `Truth ${sourceLabel} (2/3)! "She locked up our parents Rosie & Smore'o!"`,
      "info",
      3.5
    );
    if (voyageAlly) {
      voyageAlly.speechText = "Oh no — your parents?!";
      voyageAlly.speechTimer = 3.0;
    }
  } else {
    s.voyageConvinced = true;
    s.voyagePulling = true;
    s.stepIndex = 1;
    gameAudio.playVoyageTurbo();
    if (voyageAlly) {
      voyageAlly.rescued = true;
      voyageAlly.speechText = "Sorry about your parents! Pulling you to Olive's Kingdom!";
      voyageAlly.speechTimer = 5.5;
    }
    setBanner(
      s,
      "Voyage: Sorry about your parents! Pulling you to Olive's Kingdom!",
      "success",
      5.0
    );
    s.objectiveText = "Voyage Turbo-Pull to Olive's Kingdom!";
    s.subObjectiveText = "Hold on tight — Voyage is pulling your ship to the feast!";
    s.goalX = 0;
    s.goalY = 4.0;
    s.goalZ = -232;
    s.goalLabel = "Olive's Kingdom!";
  }
}

function stepLevel3(s: SimState, input: ControlInput, dt: number): void {
  const tr = getTransient(s);
  tr.talkCooldown = Math.max(0, tr.talkCooldown - dt);
  tr.turboCooldown = Math.max(0, tr.turboCooldown - dt);
  tr.turboTimer = Math.max(0, tr.turboTimer - dt);

  // Full 360° unrestricted boat steering!
  // With fwdX = sin(h), fwdZ = cos(h): increasing h rotates toward -X when facing -Z (left), decreasing rotates right!
  const turnInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const turnSpeed = s.voyagePulling ? 1.5 : 2.35;
  s.playerHeadingRad += turnInput * turnSpeed * dt;

  // Wave Turbo Boost [SPACE]
  if (input.action && tr.turboCooldown <= 0 && !s.voyagePulling) {
    tr.turboCooldown = 2.0;
    tr.turboTimer = 0.85;
    s.playerSpeed = Math.max(s.playerSpeed + 9.0, 22.0);
    gameAudio.playVoyageTurbo();
    const backX = s.playerX - Math.sin(s.playerHeadingRad) * 3.0;
    const backZ = s.playerZ - Math.cos(s.playerHeadingRad) * 3.0;
    spawnExplosion(s, backX, 0.6, backZ, 3.2, "#38bdf8", "splash", 0.5);
  }

  if (s.voyagePulling) {
    // Voyage TURBO-PULLS the ship straight toward Olive's Kingdom dock (0, -230)!
    const toDockX = 0 - s.playerX;
    const toDockZ = -235 - s.playerZ;
    const desiredHeading = Math.atan2(toDockX, toDockZ);
    s.playerHeadingRad = lerpAngle(s.playerHeadingRad, desiredHeading, dt * 3.2);
    s.playerSpeed += (38.0 - s.playerSpeed) * Math.min(1, dt * 4.5);

    const fwdX = Math.sin(s.playerHeadingRad);
    const fwdZ = Math.cos(s.playerHeadingRad);
    s.playerVx = fwdX * s.playerSpeed;
    s.playerVz = fwdZ * s.playerSpeed;
    s.playerX = clamp(s.playerX + s.playerVx * dt, -48, 48);
    s.playerZ = clamp(s.playerZ + s.playerVz * dt, -242, 34);

    // Voyage flies heroically right ahead of the bow!
    s.voyageX += (s.playerX - s.voyageX) * Math.min(1, dt * 7);
    s.voyageY = 5.5 + Math.sin(s.timeSec * 4.2) * 0.9;
    s.voyageZ += (s.playerZ - 11.5 - s.voyageZ) * Math.min(1, dt * 8);
  } else {
    // Standard ocean sailing
    const throttle = (input.up ? 1 : 0) - (input.down ? 1 : 0);
    const maxCruise = input.sprint || tr.turboTimer > 0 ? 24.5 : 17.5;
    const accel = throttle > 0 ? 15.0 : throttle < 0 ? 14.0 : 0;

    if (throttle > 0) {
      s.playerSpeed = Math.min(maxCruise, s.playerSpeed + accel * dt);
    } else if (throttle < 0) {
      s.playerSpeed = Math.max(-7.0, s.playerSpeed - accel * dt);
    } else {
      // Smooth water drag
      s.playerSpeed *= Math.exp(-1.5 * dt);
      if (Math.abs(s.playerSpeed) < 0.08) s.playerSpeed = 0;
    }

    const fwdX = Math.sin(s.playerHeadingRad);
    const fwdZ = Math.cos(s.playerHeadingRad);

    // Voyage tugs gently backward (+Z) while under Queen Violet's spell
    const voyageTugZ = tr.turboTimer > 0 ? 0 : 1.9;
    s.playerVx = fwdX * s.playerSpeed;
    s.playerVz = fwdZ * s.playerSpeed + voyageTugZ;

    s.playerX = clamp(s.playerX + s.playerVx * dt, -48, 48);
    s.playerZ = clamp(s.playerZ + s.playerVz * dt, -240, 32);

    // Voyage swoops playfully near the bow so players can press [E] cleanly!
    const targetVx = clamp(s.playerX + Math.sin(s.timeSec * 1.15) * 8.5, -42, 42);
    const targetVz = s.playerZ - 9.5 + Math.cos(s.timeSec * 0.9) * 2.5;
    s.voyageX += (targetVx - s.voyageX) * Math.min(1, dt * 3.5);
    s.voyageZ += (targetVz - s.voyageZ) * Math.min(1, dt * 4.0);
    s.voyageY = 6.2 + Math.sin(s.timeSec * 2.4) * 1.3;
  }

  s.walkCycle += dt * (2.5 + Math.abs(s.playerSpeed) * 0.3);
  s.shipDistToKingdom = Math.max(0, Math.round(s.playerZ - -240));

  // Sync ship crew allies & Voyage ally entry
  const fwdX = Math.sin(s.playerHeadingRad);
  const fwdZ = Math.cos(s.playerHeadingRad);
  const rightX = Math.cos(s.playerHeadingRad);
  const rightZ = -Math.sin(s.playerHeadingRad);

  const crewOffsets: Array<[number, number]> = [
    [-1.4, -0.8],
    [1.4, -0.8],
    [-1.5, -2.2],
    [1.5, -2.2],
    [-0.9, -3.4],
    [0.9, -3.4],
    [0, 1.3],
  ];
  let crewIdx = 0;
  for (const ally of s.allies) {
    ally.bobPhase += dt * 4.5;
    if (ally.speechTimer && ally.speechTimer > 0) {
      ally.speechTimer = Math.max(0, ally.speechTimer - dt);
      if (ally.speechTimer <= 0) ally.speechText = undefined;
    }

    if (ally.role === "voyage") {
      ally.x = s.voyageX;
      ally.y = s.voyageY;
      ally.z = s.voyageZ;
      ally.headingRad = s.voyagePulling
        ? Math.PI
        : Math.atan2(s.playerX - s.voyageX, s.playerZ - s.voyageZ);
      continue;
    }

    if (ally.role === "ship_crew") {
      const [ox, oz] = crewOffsets[crewIdx % crewOffsets.length];
      crewIdx++;
      ally.x = s.playerX + rightX * ox + fwdX * oz;
      ally.y = 1.2 + Math.sin(ally.bobPhase) * 0.12;
      ally.z = s.playerZ + rightZ * ox + fwdZ * oz;
      ally.headingRad = s.playerHeadingRad;
    }
  }

  // Interact [E] to shout the truth to Voyage when near!
  const distToVoyage = dist2D(s.playerX, s.playerZ, s.voyageX, s.voyageZ);
  if (!s.voyageConvinced && distToVoyage < 16.0) {
    s.interactPrompt = `Press [E] — Tell Voyage the Truth! (${s.voyageConvinceProgress}/3)`;
    const justPressedInteract = input.interact && !tr.prevInteract;
    if ((justPressedInteract || (input.interact && tr.talkCooldown <= 0)) && tr.talkCooldown <= 0) {
      tr.talkCooldown = 1.35;
      advanceVoyageConvince(s, "Shout");
    }
  }

  // Sea obstacles: Truth Rings, Cookie Crates, Rocks, Whirlpools
  for (const sea of s.seaObstacles) {
    const d = dist2D(s.playerX, s.playerZ, sea.x, sea.z);

    if (sea.kind === "truth_ring") {
      if (!sea.collected && d < sea.radius + 1.8) {
        sea.collected = true;
        gameAudio.playRingCollect();
        spawnExplosion(s, sea.x, 2.2, sea.z, 4.5, "#facc15", "spark", 0.65);
        advanceVoyageConvince(s, "Ring");
      }
      continue;
    }

    if (sea.kind === "cookie_crate") {
      if (!sea.collected && d < sea.radius + 1.4) {
        sea.collected = true;
        s.hp = Math.min(s.maxHp, s.hp + 1);
        s.score += 100;
        gameAudio.playRingCollect();
        spawnExplosion(s, sea.x, 1.2, sea.z, 2.8, "#f59e0b", "cookie", 0.5);
        setBanner(s, "Bonus Cookie Crate! +1 Heart!", "funny", 2.4);
      }
      continue;
    }

    if (s.voyagePulling) {
      // During Voyage's heroic turbo-pull, splash safely past rocks & whirlpools!
      if (d < sea.radius + 2.2) {
        spawnExplosion(s, sea.x, 1.0, sea.z, 3.0, "#38bdf8", "splash", 0.4);
      }
      continue;
    }

    if (sea.kind === "rock" && d < sea.radius + 1.8) {
      const nx = (s.playerX - sea.x) / Math.max(0.1, d);
      const nz = (s.playerZ - sea.z) / Math.max(0.1, d);
      s.playerX = sea.x + nx * (sea.radius + 2.0);
      s.playerZ = sea.z + nz * (sea.radius + 2.0);
      s.playerSpeed = Math.min(s.playerSpeed, 4.0);
      hurtPlayer(s, 1, nx * 4, nz * 4, "Bonk! Steer around the ocean rocks!");
    } else if (sea.kind === "whirlpool" && d < sea.radius + 1.4) {
      // Playful spin + gentle slowdown
      s.playerHeadingRad += dt * 1.9;
      s.playerSpeed *= Math.exp(-1.8 * dt);
    }
  }

  // Update objective & goal beacon when not yet convinced
  if (!s.voyageConvinced) {
    s.objectiveText = `Convince Voyage the Giant Bird! (${s.voyageConvinceProgress}/3)`;
    let nextRing: SeaObstacle | null = null;
    let bestRingD = Infinity;
    for (const sea of s.seaObstacles) {
      if (sea.kind === "truth_ring" && !sea.collected) {
        const d = dist2D(s.playerX, s.playerZ, sea.x, sea.z);
        if (d < bestRingD) {
          bestRingD = d;
          nextRing = sea;
        }
      }
    }
    if (nextRing) {
      s.goalX = nextRing.x;
      s.goalY = 2.6;
      s.goalZ = nextRing.z;
      s.goalLabel = "Truth Ring";
    } else {
      s.goalX = s.voyageX;
      s.goalY = s.voyageY;
      s.goalZ = s.voyageZ;
      s.goalLabel = "Press [E] near Voyage!";
    }
  }

  // Win when reaching Olive's Kingdom dock (z <= -225)!
  if (s.playerZ <= -225) {
    s.voyageConvinced = true;
    s.shipDistToKingdom = 0;
    s.score += 600;
    gameAudio.playVictory();
    spawnExplosion(s, s.playerX, 3.0, -230, 5.5, "#facc15", "heart", 1.0);
    setBanner(s, "Snowflake: WAHOO! Welcome to Olive's Kingdom — Time for a feast!", "success", 5.0);
    s.phase = "level_clear";
  }
}

function stepLevel4(s: SimState, input: ControlInput, dt: number): void {
  // Olive's Jet cruises across the 1:00 AM midnight sky
  s.jetX += 4.2 * dt;
  s.jetZ -= 1.6 * dt;
  if (s.jetX > 65) {
    s.jetX = -65;
    s.jetZ = -8;
  }

  // 50 Fake Parachutes swaying gently downward!
  for (const p of s.fakeParachutes) {
    if (p.y > 0.9) {
      p.y = Math.max(0.9, p.y - p.fallSpeed * dt);
      p.x += (p.driftX + Math.sin(s.timeSec * 1.35 + p.swayPhase) * 1.45) * dt;
      p.z += (p.driftZ + Math.cos(s.timeSec * 1.15 + p.swayPhase) * 1.45) * dt;
      p.x = clamp(p.x, -34, 34);
      p.z = clamp(p.z, -34, 34);
    }
  }

  // Full 360° XZ parachute gliding!
  const ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const iz = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const mag = Math.hypot(ix, iz);

  const glideSpeed = input.sprint ? 16.5 : 13.0;
  let targetVx = 0;
  let targetVz = 0;
  if (mag > 0.01) {
    const nx = ix / mag;
    const nz = iz / mag;
    targetVx = nx * glideSpeed;
    targetVz = nz * glideSpeed;
    // Unrestricted 360° heading
    s.playerHeadingRad = lerpAngle(s.playerHeadingRad, Math.atan2(nx, nz), Math.min(1, dt * 11));
  }

  // Friendly tailwind assist below 18m so kids glide smoothly onto the Palace Courtyard Pad
  if (s.playerY < 18) {
    if (Math.abs(s.playerX) > 12.5) targetVx += -Math.sign(s.playerX) * 4.5;
    if (Math.abs(s.playerZ) > 12.5) targetVz += -Math.sign(s.playerZ) * 4.5;
  }

  const blend = 1 - Math.exp(-7.5 * dt);
  s.playerVx += (targetVx - s.playerVx) * blend;
  s.playerVz += (targetVz - s.playerVz) * blend;

  // Parachute Flare [SPACE] slows descent for precision ring-catching & landing!
  s.parachuteFlare = input.action;
  const descentRate = s.parachuteFlare ? 1.85 : 4.6;
  s.playerVy = -descentRate;

  s.playerX = clamp(s.playerX + s.playerVx * dt, -28, 28);
  s.playerZ = clamp(s.playerZ + s.playerVz * dt, -28, 28);
  s.playerY = Math.max(0, s.playerY + s.playerVy * dt);
  s.playerSpeed = Math.hypot(s.playerVx, s.playerVz);
  s.altitudeM = Math.max(0, Math.round(s.playerY));
  s.walkCycle += dt * 3.0;

  // Allies parachuting playfully alongside Snowflake
  const skyOffsets: Array<[number, number, number]> = [
    [-5.0, 1.5, -2.5],
    [5.0, 1.8, -2.5],
    [-4.2, 2.2, 4.0],
    [4.2, 2.0, 4.0],
  ];
  s.allies.forEach((ally, idx) => {
    ally.bobPhase += dt * 3.0;
    const [ox, oy, oz] = skyOffsets[idx % skyOffsets.length];
    const tx = clamp(s.playerX + ox + Math.sin(s.timeSec + idx) * 1.4, -30, 30);
    const tz = clamp(s.playerZ + oz + Math.cos(s.timeSec + idx) * 1.4, -30, 30);
    const ty = Math.max(0.5, s.playerY + oy);
    ally.x += (tx - ally.x) * Math.min(1, dt * 3.5);
    ally.y += (ty - ally.y) * Math.min(1, dt * 5.0);
    ally.z += (tz - ally.z) * Math.min(1, dt * 3.5);
    ally.headingRad = lerpAngle(ally.headingRad, s.playerHeadingRad, dt * 4);
  });

  // 8 Golden Wind Rings & 4 Sweeping Palace Searchlights
  let nextWindRing: SkyRing | null = null;
  let bestDeltaY = Infinity;

  for (const ring of s.skyRings) {
    if (ring.kind === "wind_ring") {
      if (!ring.collected) {
        const dy = Math.abs(s.playerY - ring.y);
        const dxz = dist2D(s.playerX, s.playerZ, ring.x, ring.z);
        if (dy < 4.0 && dxz < ring.radius + 1.0) {
          ring.collected = true;
          s.ringsCollected += 1;
          s.score += 150;
          gameAudio.playRingCollect();
          spawnExplosion(s, ring.x, ring.y, ring.z, 4.2, "#facc15", "spark", 0.55);
          setBanner(s, `Golden Wind Ring! (${s.ringsCollected}/${s.ringsTotal})`, "success", 2.2);
        } else if (ring.y <= s.playerY + 4 && s.playerY - ring.y < bestDeltaY) {
          bestDeltaY = s.playerY - ring.y;
          nextWindRing = ring;
        }
      }
    } else if (ring.kind === "searchlight") {
      // Sweep searchlight smoothly across the midnight sky
      const spd = 0.85 + (ring.id % 4) * 0.22;
      ring.x = Math.sin(s.timeSec * spd + ring.id) * 13.0;
      ring.z = Math.cos(s.timeSec * spd * 0.72 + ring.id) * 9.5;

      const dy = Math.abs(s.playerY - ring.y);
      const dxz = dist2D(s.playerX, s.playerZ, ring.x, ring.z);
      if (dy < 3.4 && dxz < ring.radius) {
        const nx = (s.playerX - ring.x) / Math.max(0.1, dxz);
        const nz = (s.playerZ - ring.z) / Math.max(0.1, dxz);
        hurtPlayer(s, 1, nx * 6, nz * 6, "Palace Searchlight! Glide around the red beams!");
      }
    }
  }

  if (s.playerY > 18 && nextWindRing) {
    s.goalX = nextWindRing.x;
    s.goalY = nextWindRing.y;
    s.goalZ = nextWindRing.z;
    s.goalLabel = "Wind Ring";
  } else {
    s.goalX = 0;
    s.goalY = 1.2;
    s.goalZ = 0;
    s.goalLabel = "Palace Courtyard Pad!";
  }

  s.objectiveText =
    s.playerY > 22
      ? `Skydive to Palace Courtyard! (${s.altitudeM}m · Rings ${s.ringsCollected}/${s.ringsTotal})`
      : "Land on the glowing Palace Courtyard Pad!";

  // Touchdown!
  if (s.playerY <= 2.0) {
    s.playerY = 0;
    s.altitudeM = 0;
    const onPad = Math.abs(s.playerX) <= 16.5 && Math.abs(s.playerZ) <= 16.5;
    s.score += onPad ? 450 : 300;
    gameAudio.playVictory();
    spawnExplosion(s, s.playerX, 1.5, s.playerZ, 4.5, "#38bdf8", "spark", 0.85);
    setBanner(
      s,
      onPad
        ? "Bullseye Landing! The 50 fake parachutes totally tricked the guards!"
        : "Touchdown! Sneaking right into the Palace Courtyard!",
      "success",
      5.0
    );
    s.phase = "level_clear";
  }
}

function stepLevel5(s: SimState, input: ControlInput, dt: number): void {
  const bounds = { minX: -24, maxX: 24, minZ: -24, maxZ: 24 };
  stepOnFootMovement(s, input, dt, bounds);

  if (input.action) {
    throwCookieBomb(s);
  }
  stepBombs(s, dt);
  stepAlliesOnFoot(s, dt, bounds);
  stepGuardsOnFoot(s, dt, bounds);

  // Step 0: Destroy all 3 Purple Security Towers
  if (s.stepIndex === 0) {
    let nearestTower: ObstacleBox | null = null;
    let bestD = Infinity;
    for (const obs of s.obstacles) {
      if (obs.kind === "tower" && !obs.broken) {
        const d = dist2D(s.playerX, s.playerZ, obs.x, obs.z);
        if (d < bestD) {
          bestD = d;
          nearestTower = obs;
        }
      }
    }

    if (nearestTower) {
      s.goalX = nearestTower.x;
      s.goalY = nearestTower.y + 1.2;
      s.goalZ = nearestTower.z;
      s.goalLabel = nearestTower.label ?? "Security Tower";
      s.objectiveText = `Blast Queen Violet's 3 Purple Security Towers! (${s.towersDestroyed}/${s.towersTotal})`;
    } else {
      s.stepIndex = 1;
      s.objectiveText = `Cookie Bomb Queen Violet! (${s.queenHp}/${s.queenMaxHp} HP)`;
      s.subObjectiveText = "Her shield is gone! Hit Queen Violet with 5 Cookie Bombs [SPACE]!";
    }
  }

  // Step 1: Hit Queen Violet with 5 Cookie Bombs!
  if (s.stepIndex === 1) {
    const queen = s.guards.find((g) => g.id === "queen_boss");
    if (queen && s.queenHp > 0) {
      s.goalX = queen.x;
      s.goalY = 2.6;
      s.goalZ = queen.z;
      s.goalLabel = "Queen Violet!";
      s.objectiveText = `Cookie Bomb Queen Violet! (${s.queenHp}/${s.queenMaxHp} HP)`;
    }
  }

  // Step 2: Claim Olive's Golden Crown at (0, 0, -4)!
  if (s.stepIndex === 2 && !s.crownGrabbed) {
    const distCrown = dist2D(s.playerX, s.playerZ, 0, -4);
    if (distCrown < 3.6) {
      s.interactPrompt = "Press [E] to Claim Olive's Golden Crown!";
    }
    if (distCrown < 2.2 || (distCrown < 3.6 && input.interact)) {
      s.crownGrabbed = true;
      s.score += 1000;
      gameAudio.playCrownPickup();
      gameAudio.playVictory();
      spawnExplosion(s, 0, 1.8, -4, 5.0, "#facc15", "heart", 1.0);
      spawnExplosion(s, -2.5, 2.2, -4, 3.6, "#38bdf8", "spark", 0.9);
      spawnExplosion(s, 2.5, 2.2, -4, 3.6, "#f472b6", "spark", 0.9);
      setBanner(s, "THE KINGDOM IS FREE! Olive's Crown is reclaimed!", "success", 6.0);
      s.phase = "level_clear";
    }
  }
}

// ============================================================================
// MAIN SIMULATION STEP (MUTATES SimState IN-PLACE!)
// ============================================================================

export function stepSimulation(s: SimState, input: ControlInput, rawDt: number): void {
  const dt = clamp(rawDt, 0, 0.05);
  const tr = getTransient(s);

  s.timeSec += dt;
  stepExplosions(s, dt);

  if (s.bannerTimer > 0 && s.phase === "playing") {
    s.bannerTimer = Math.max(0, s.bannerTimer - dt);
  }

  if (s.phase !== "playing") {
    s.interactPrompt = "";
    s.sawingActive = false;
    tr.prevInteract = input.interact;
    return;
  }

  s.invulnTimer = Math.max(0, s.invulnTimer - dt);
  s.bombCooldown = Math.max(0, s.bombCooldown - dt);
  s.interactPrompt = "";
  s.sawingActive = false;

  switch (s.levelId) {
    case 1:
      stepLevel1(s, input, dt);
      break;
    case 2:
      stepLevel2(s, input, dt);
      break;
    case 3:
      stepLevel3(s, input, dt);
      break;
    case 4:
      stepLevel4(s, input, dt);
      break;
    case 5:
      stepLevel5(s, input, dt);
      break;
  }

  tr.prevInteract = input.interact;
}

// ============================================================================
// HUD SNAPSHOT EXTRACTOR
// ============================================================================

export function extractHudSnapshot(s: SimState): HudSnapshot {
  return {
    levelId: s.levelId,
    phase: s.phase,
    hp: s.hp,
    maxHp: s.maxHp,
    cookieBombs: s.cookieBombs,
    infiniteCookies: s.infiniteCookies,
    score: s.score,
    objectiveText: s.objectiveText,
    subObjectiveText: s.subObjectiveText,
    interactPrompt: s.interactPrompt,
    sawProgress: s.sawProgress,
    sawingActive: s.sawingActive,
    bannerText: s.bannerText,
    bannerTone: s.bannerTone,
    bannerTimer: s.bannerTimer,
    camerasDestroyed: s.camerasDestroyed,
    camerasTotal: s.camerasTotal,
    voyageConvinced: s.voyageConvinced,
    voyageConvinceProgress: s.voyageConvinceProgress,
    shipDistToKingdom: s.shipDistToKingdom,
    altitudeM: s.altitudeM,
    ringsCollected: s.ringsCollected,
    ringsTotal: s.ringsTotal,
    queenHp: s.queenHp,
    queenMaxHp: s.queenMaxHp,
    towersDestroyed: s.towersDestroyed,
    towersTotal: s.towersTotal,
  };
}
