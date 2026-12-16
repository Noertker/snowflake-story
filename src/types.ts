export type LevelId = 1 | 2 | 3 | 4 | 5;
export type GraphicsQuality = "low" | "high";
export type GameScreen = "menu" | "cutscene" | "playing" | "level_clear" | "victory";

export type CharacterId =
  | "snowflake"
  | "sparks"
  | "speed"
  | "marshy"
  | "olive"
  | "creampuff"
  | "rosie"
  | "smoreo"
  | "voyage"
  | "queen"
  | "king"
  | "archy"
  | "guard"
  | "narrator";

export interface DialogueLine {
  speaker: CharacterId;
  name: string;
  text: string;
  mood?: "normal" | "excited" | "angry" | "sneaky" | "hungry" | "heroic";
}

export interface CutsceneScript {
  id: string;
  actBadge: string;
  title: string;
  backdropColor: string;
  lines: DialogueLine[];
}

export interface LevelMeta {
  id: LevelId;
  actLabel: string;
  title: string;
  subtitle: string;
  objectiveSummary: string;
  introCutsceneId: string;
  outroCutsceneId?: string;
  accentColor: string;
}

export interface ControlInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  action: boolean; // SPACE: Cookie Bomb / Turbo Boost / Parachute Flare
  interact: boolean; // E: Push-Pull / Saw Bars / Talk to Voyage / Grab Crown
  sprint: boolean; // SHIFT: Sprint / Dash
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ObstacleBox {
  id: string;
  x: number;
  y: number;
  z: number;
  hx: number; // half width X
  hy: number; // half height Y
  hz: number; // half depth Z
  kind: "wall" | "pillar" | "bars" | "crate" | "rock" | "tower" | "throne" | "island";
  broken?: boolean;
  sawProgress?: number; // 0..1 for cuttable prison bars
  label?: string;
}

export interface SecurityCamera {
  id: string;
  x: number;
  y: number;
  z: number;
  baseYaw: number;
  sweepAmp: number;
  sweepSpeed: number;
  currentYaw: number;
  range: number;
  halfAngleRad: number;
  destroyed: boolean;
  alertLevel: number; // 0..1
}

export interface GuardNPC {
  id: string;
  character: "guard" | "archy" | "queen" | "king";
  name: string;
  x: number;
  y: number;
  z: number;
  headingRad: number;
  waypoints: { x: number; z: number }[];
  waypointIdx: number;
  speed: number;
  stunTimer: number; // >0 = dazed by Cookie Bomb!
  distractedTimer: number; // >0 = distracted by Sparks/Olive/Cream Puff!
  hp: number;
  maxHp: number;
  attackCooldown: number;
  speechText?: string;
  speechTimer?: number;
}

export interface AllyNPC {
  id: string;
  character: CharacterId;
  name: string;
  x: number;
  y: number;
  z: number;
  headingRad: number;
  rescued: boolean;
  role: "follow" | "prisoner" | "distract" | "ship_crew" | "voyage";
  bobPhase: number;
  speechText?: string;
  speechTimer?: number;
}

export interface CookieBomb {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  fromEnemy?: boolean; // Queen Violet's purple magic orb!
}

export interface ExplosionFx {
  id: number;
  x: number;
  y: number;
  z: number;
  age: number;
  maxAge: number;
  radius: number;
  color: string;
  kind: "cookie" | "spark" | "magic" | "splash" | "heart";
}

export interface FakeParachute {
  id: number;
  x: number;
  y: number;
  z: number;
  driftX: number;
  driftZ: number;
  fallSpeed: number;
  swayPhase: number;
  color: string;
}

export interface SkyRing {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  collected: boolean;
  kind: "wind_ring" | "searchlight";
}

export interface SeaObstacle {
  id: number;
  x: number;
  z: number;
  radius: number;
  kind: "rock" | "whirlpool" | "cookie_crate" | "truth_ring";
  collected?: boolean;
}

export interface SimState {
  levelId: LevelId;
  timeSec: number;
  phase: "playing" | "level_clear" | "defeated";
  // Player transform (full 360° headingRad!)
  playerX: number;
  playerY: number;
  playerZ: number;
  playerVx: number;
  playerVy: number;
  playerVz: number;
  playerHeadingRad: number;
  playerSpeed: number;
  walkCycle: number;
  // Player combat/interaction
  hp: number;
  maxHp: number;
  invulnTimer: number;
  cookieBombs: number;
  infiniteCookies: boolean;
  bombCooldown: number;
  sawingActive: boolean;
  sawProgress: number; // 0..1 active interaction bar
  interactPrompt: string;
  bannerText: string;
  bannerTone: "info" | "success" | "warn" | "funny";
  bannerTimer: number;
  score: number;
  // Mission progress flags
  stepIndex: number;
  objectiveText: string;
  subObjectiveText: string;
  crownGrabbed: boolean;
  oliveFreed: boolean;
  parentsFreed: boolean;
  camerasDestroyed: number;
  camerasTotal: number;
  // Level 3 (Ocean & Voyage)
  shipDistToKingdom: number;
  voyageConvinced: boolean;
  voyageConvinceProgress: number; // 0..3 truth shouts!
  voyagePulling: boolean;
  voyageX: number;
  voyageY: number;
  voyageZ: number;
  // Level 4 (1 AM Parachute Drop)
  altitudeM: number;
  startAltitudeM: number;
  ringsCollected: number;
  ringsTotal: number;
  jetX: number;
  jetY: number;
  jetZ: number;
  parachuteFlare: boolean;
  // Level 5 (Queen Violet Boss)
  queenHp: number;
  queenMaxHp: number;
  towersDestroyed: number;
  towersTotal: number;
  // Dynamic world entities
  obstacles: ObstacleBox[];
  cameras: SecurityCamera[];
  guards: GuardNPC[];
  allies: AllyNPC[];
  bombs: CookieBomb[];
  explosions: ExplosionFx[];
  fakeParachutes: FakeParachute[];
  skyRings: SkyRing[];
  seaObstacles: SeaObstacle[];
  // Goal beacon position
  goalX: number;
  goalY: number;
  goalZ: number;
  goalLabel: string;
}

export interface HudSnapshot {
  levelId: LevelId;
  phase: SimState["phase"];
  hp: number;
  maxHp: number;
  cookieBombs: number;
  infiniteCookies: boolean;
  score: number;
  objectiveText: string;
  subObjectiveText: string;
  interactPrompt: string;
  sawProgress: number;
  sawingActive: boolean;
  bannerText: string;
  bannerTone: SimState["bannerTone"];
  bannerTimer: number;
  camerasDestroyed: number;
  camerasTotal: number;
  voyageConvinced: boolean;
  voyageConvinceProgress: number;
  shipDistToKingdom: number;
  altitudeM: number;
  ringsCollected: number;
  ringsTotal: number;
  queenHp: number;
  queenMaxHp: number;
  towersDestroyed: number;
  towersTotal: number;
}
