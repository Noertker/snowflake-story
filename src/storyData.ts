import type { CharacterId, CutsceneScript, LevelMeta } from "./types";

export interface CharacterVisualSpec {
  id: CharacterId;
  displayName: string;
  role: string;
  primaryColor: string;
  accentColor: string;
  emoji: string;
  species:
    | "husky"
    | "pikachu"
    | "fox"
    | "leopard"
    | "corgi"
    | "owl"
    | "puppy"
    | "snow_leopard"
    | "cougar"
    | "wolf"
    | "coyote"
    | "guard"
    | "narrator";
}

export const CHARACTER_SPECS: Record<CharacterId, CharacterVisualSpec> = {
  snowflake: {
    id: "snowflake",
    displayName: "Snowflake",
    role: "Grey Husky · Hero & Saw Master",
    primaryColor: "#94a3b8",
    accentColor: "#38bdf8",
    emoji: "🐺",
    species: "husky",
  },
  sparks: {
    id: "sparks",
    displayName: "Sparks",
    role: "Electric Mouse · Fearless Sibling",
    primaryColor: "#facc15",
    accentColor: "#ef4444",
    emoji: "⚡",
    species: "pikachu",
  },
  speed: {
    id: "speed",
    displayName: "Speed",
    role: "Electric Mouse · Secret-Keeper Sister",
    primaryColor: "#fde047",
    accentColor: "#2563eb",
    emoji: "⚡",
    species: "pikachu",
  },
  marshy: {
    id: "marshy",
    displayName: "Marshy",
    role: "Corgi · Cookie Bomb Chef",
    primaryColor: "#f59e0b",
    accentColor: "#fffbeb",
    emoji: "🐶",
    species: "corgi",
  },
  olive: {
    id: "olive",
    displayName: "Olive",
    role: "Leopard · Rightful Ruler & Jet Pilot",
    primaryColor: "#eab308",
    accentColor: "#65a30d",
    emoji: "🐆",
    species: "leopard",
  },
  creampuff: {
    id: "creampuff",
    displayName: "Cream Puff",
    role: "Fox · Nap Lover & Guard Distractor",
    primaryColor: "#fb923c",
    accentColor: "#fff7ed",
    emoji: "🦊",
    species: "fox",
  },
  rosie: {
    id: "rosie",
    displayName: "Rosie Meow",
    role: "Snow Leopard · Snowflake's Mom",
    primaryColor: "#e2e8f0",
    accentColor: "#f472b6",
    emoji: "🐆",
    species: "snow_leopard",
  },
  smoreo: {
    id: "smoreo",
    displayName: "S'moreo",
    role: "Black Wolf · Snowflake's Dad",
    primaryColor: "#1e293b",
    accentColor: "#f59e0b",
    emoji: "🐺",
    species: "wolf",
  },
  voyage: {
    id: "voyage",
    displayName: "Voyage",
    role: "Wise Owl · Sky Ally",
    primaryColor: "#92400e",
    accentColor: "#fef3c7",
    emoji: "🦉",
    species: "owl",
  },
  queen: {
    id: "queen",
    displayName: "Queen Violet",
    role: "Cougar · Evil Usurper Queen",
    primaryColor: "#b45309",
    accentColor: "#9333ea",
    emoji: "🦁",
    species: "cougar",
  },
  king: {
    id: "king",
    displayName: "King",
    role: "Coyote · Always Hungry Royal",
    primaryColor: "#a8a29e",
    accentColor: "#eab308",
    emoji: "🐺",
    species: "coyote",
  },
  archy: {
    id: "archy",
    displayName: "Archy",
    role: "Black Puppy · Guard Captain",
    primaryColor: "#18181b",
    accentColor: "#ef4444",
    emoji: "🐕",
    species: "puppy",
  },
  guard: {
    id: "guard",
    displayName: "Palace Guard",
    role: "Royal Security",
    primaryColor: "#64748b",
    accentColor: "#ef4444",
    emoji: "🛡️",
    species: "guard",
  },
  narrator: {
    id: "narrator",
    displayName: "Storybook",
    role: "Narrator",
    primaryColor: "#334155",
    accentColor: "#fbbf24",
    emoji: "📖",
    species: "narrator",
  },
};

export const CUTSCENES: Record<string, CutsceneScript> = {
  act1_intro: {
    id: "act1_intro",
    actBadge: "ACT 1 · SCENES 1 & 2",
    title: "The Palace & Olive's Cell",
    backdropColor: "linear-gradient(135deg, #2e1065 0%, #4c1d95 50%, #1e1b4b 100%)",
    lines: [
      { speaker: "narrator", name: "Storybook", text: "We start with our friends in the palace..." },
      { speaker: "queen", name: "Queen Violet", text: "You need to check on that prisoner.", mood: "angry" },
      { speaker: "snowflake", name: "Snowflake", text: "Ok." },
      { speaker: "king", name: "King", text: "Can I have a snack?", mood: "hungry" },
      { speaker: "queen", name: "Queen Violet", text: "No, you just had breakfast!", mood: "angry" },
      { speaker: "sparks", name: "Sparks", text: "Can we go now?" },
      { speaker: "queen", name: "Queen Violet", text: "Yes, yes." },
      { speaker: "creampuff", name: "Cream Puff", text: "Hi guys!", mood: "excited" },
      { speaker: "snowflake", name: "Snowflake", text: "Let's break Olive out of jail!", mood: "sneaky" },
      { speaker: "sparks", name: "Sparks", text: "Ya!" },
      { speaker: "olive", name: "Olive", text: "I'll push and you pull!", mood: "heroic" },
      { speaker: "marshy", name: "Marshy", text: "I'll go make cookies!", mood: "excited" },
    ],
  },
  act1_twist: {
    id: "act1_twist",
    actBadge: "ACT 1 · SCENES 3 & 4",
    title: "Queen Violet's Secret!",
    backdropColor: "linear-gradient(135deg, #450a0a 0%, #581c87 55%, #0f172a 100%)",
    lines: [
      { speaker: "olive", name: "Olive", text: "My crown!", mood: "excited" },
      { speaker: "queen", name: "Queen Violet", text: "I will take you and all your friends to jail!", mood: "angry" },
      { speaker: "king", name: "King", text: "When is lunch?", mood: "hungry" },
      { speaker: "queen", name: "Queen Violet", text: "Not now honey!", mood: "angry" },
      { speaker: "sparks", name: "Sparks", text: "Let me go, mother!" },
      { speaker: "queen", name: "Queen Violet", text: "I am NOT your mother! Your mother died in a battle.", mood: "angry" },
      { speaker: "snowflake", name: "Snowflake", text: "You just kept us as slaves to do your dirty work!" },
      { speaker: "queen", name: "Queen Violet", text: "As a matter of fact, I did. Speed, take them to jail!", mood: "angry" },
      { speaker: "narrator", name: "Storybook", text: "Our friends are in danger — what can they do now?" },
      { speaker: "sparks", name: "Sparks", text: "Sister, did you know?" },
      { speaker: "speed", name: "Speed", text: "Yes I did... Our parents didn't die!", mood: "sneaky" },
      { speaker: "snowflake", name: "Snowflake", text: "They didn't?!" },
      { speaker: "speed", name: "Speed", text: "No! They're in this same prison under a high security camera operating 24-7 with a bunch of guards." },
      { speaker: "snowflake", name: "Snowflake", text: "No problamo! I'll blow up the camera, wrestle the guards, and use a saw to cut the bars — easy!", mood: "heroic" },
      { speaker: "snowflake", name: "Snowflake", text: "Marshy will bring us COOKIE BOMBS and we blow up the camera!", mood: "excited" },
      { speaker: "sparks", name: "Sparks", text: "Speed, round up the guards! Cream Puff, Olive, and me will distract them while Snowflake & Marshy get our parents!" },
      { speaker: "speed", name: "Speed", text: "Snowflake, Marshy, Olive, Sparks, Cream Puff — are you ready?" },
      { speaker: "snowflake", name: "Snowflake", text: "Yep aroona!", mood: "excited" },
      { speaker: "marshy", name: "Marshy", text: "I got the cookie bombs! Ready, set, GO!", mood: "heroic" },
    ],
  },
  act2_ship: {
    id: "act2_ship",
    actBadge: "ACT 2 · SCENES 1 & 2",
    title: "Full Speed Ahead & Voyage the Bird!",
    backdropColor: "linear-gradient(135deg, #0c4a6e 0%, #0284c7 55%, #0f172a 100%)",
    lines: [
      { speaker: "queen", name: "Queen Violet", text: "Thought you could get away that easily, Rosie? Ha!", mood: "angry" },
      { speaker: "rosie", name: "Rosie Meow", text: "You haven't won yet, Violet!", mood: "heroic" },
      { speaker: "king", name: "King", text: "Hi S'moreo, sorry you have to lose!", mood: "hungry" },
      { speaker: "smoreo", name: "S'moreo", text: "I haven't lost yet!", mood: "heroic" },
      { speaker: "snowflake", name: "Snowflake", text: "Mom, Dad, get on the ship!" },
      { speaker: "queen", name: "Queen Violet", text: "NOOOO!", mood: "angry" },
      { speaker: "marshy", name: "Marshy", text: "FULL SPEED AHEAD!", mood: "excited" },
      { speaker: "rosie", name: "Rosie Meow", text: "Glad we got away from them — thanks guys!" },
      { speaker: "snowflake", name: "Snowflake", text: "Look, a giant bird!", mood: "excited" },
      { speaker: "voyage", name: "Voyage", text: "Hello! Go back to jail or I'll pull you back!", mood: "angry" },
      { speaker: "snowflake", name: "Snowflake", text: "You're under control by the Queen, right?! We have to tell Voyage the truth!", mood: "heroic" },
    ],
  },
  act2_feast_jet: {
    id: "act2_feast_jet",
    actBadge: "ACT 2 · SCENES 2 & 3",
    title: "Olive's Kingdom Feast & 1:00 AM Jet Drop!",
    backdropColor: "linear-gradient(135deg, #0f172a 0%, #1e3a8a 50%, #312e81 100%)",
    lines: [
      { speaker: "voyage", name: "Voyage", text: "Sorry about your parents — I'm glad I can help save them! Pulling you to Olive's Kingdom!", mood: "excited" },
      { speaker: "snowflake", name: "Snowflake", text: "WAHOO! Can we have a feast?!", mood: "excited" },
      { speaker: "sparks", name: "Sparks", text: "Yeah, I'm starving!" },
      { speaker: "rosie", name: "Rosie Meow", text: "This food is delish, thank you Olive!" },
      { speaker: "snowflake", name: "Snowflake", text: "Tomorrow let's invade the kingdom once and for all!", mood: "heroic" },
      { speaker: "creampuff", name: "Cream Puff", text: "First I need to take a nap.", mood: "hungry" },
      { speaker: "olive", name: "Olive", text: "No goofing around! Let's make a plan!" },
      { speaker: "marshy", name: "Marshy", text: "We'll fly to the kingdom on Olive's Jet at 1:00 AM — then the fun part comes: WE ATTACK!", mood: "excited" },
      { speaker: "snowflake", name: "Snowflake", text: "Olive, drop us out the side door along with 50 FAKE PARACHUTES from the huge trap door! Mom & Dad stay in the jet!", mood: "heroic" },
      { speaker: "olive", name: "Olive", text: "Trap door ready! Opening 50 fake parachutes — JUMP!", mood: "excited" },
    ],
  },
  act3_finale: {
    id: "act3_finale",
    actBadge: "GRAND FINALE",
    title: "Take Back the Kingdom!",
    backdropColor: "linear-gradient(135deg, #3b0764 0%, #7e22ce 50%, #1e1b4b 100%)",
    lines: [
      { speaker: "snowflake", name: "Snowflake", text: "We landed right in the palace courtyard! The 50 fake parachutes totally tricked the guards!", mood: "excited" },
      { speaker: "marshy", name: "Marshy", text: "I brought INFINITE COOKIE BOMBS for this!", mood: "heroic" },
      { speaker: "queen", name: "Queen Violet", text: "WHAT?! How did you get past my 50 parachute-watch guards?!", mood: "angry" },
      { speaker: "king", name: "King", text: "Ooh, are those chocolate chip cookies?!", mood: "hungry" },
      { speaker: "olive", name: "Olive", text: "Blast her Security Towers, defeat Queen Violet, and take back my Crown!", mood: "heroic" },
    ],
  },
  victory_outro: {
    id: "victory_outro",
    actBadge: "THE END · VICTORY!",
    title: "The Kingdom is Free!",
    backdropColor: "linear-gradient(135deg, #065f46 0%, #0284c7 50%, #eab308 100%)",
    lines: [
      { speaker: "queen", name: "Queen Violet", text: "NOOOOO! Foiled by cookie bombs!!", mood: "angry" },
      { speaker: "olive", name: "Olive", text: "My crown is back! Thank you, Snowflake and everyone!", mood: "excited" },
      { speaker: "rosie", name: "Rosie Meow", text: "We're so proud of you, Snowflake, Sparks, and Speed!", mood: "heroic" },
      { speaker: "smoreo", name: "S'moreo", text: "Best rescue team in history!" },
      { speaker: "king", name: "King", text: "So... NOW can we have a snack?", mood: "hungry" },
      { speaker: "marshy", name: "Marshy", text: "Fresh cookies for EVERYONE — non-explosive ones this time!", mood: "excited" },
      { speaker: "creampuff", name: "Cream Puff", text: "Yay! And THEN a nap!", mood: "normal" },
      { speaker: "snowflake", name: "Snowflake", text: "Yep aroona! Adventure complete!", mood: "heroic" },
    ],
  },
};

export const LEVELS: LevelMeta[] = [
  {
    id: 1,
    actLabel: "LEVEL 1 · ACT 1",
    title: "Palace Jailbreak",
    subtitle: "Break Olive out of jail & grab Olive's Crown!",
    objectiveSummary: "Sneak past guards, Push & Pull [E] Olive's cell door open, then race to grab Olive's Crown!",
    introCutsceneId: "act1_intro",
    accentColor: "#a855f7",
  },
  {
    id: 2,
    actLabel: "LEVEL 2 · ACT 1–2",
    title: "Cookie Bomb Prison Escape",
    subtitle: "Saw the bars, bomb the 24/7 cameras & rescue Mom and Dad!",
    objectiveSummary: "Hold [E] to Saw your bars, throw Cookie Bombs [SPACE] at 24/7 Cameras & Archy, free Rosie Meow & Smore'o, and board the Ship!",
    introCutsceneId: "act1_twist",
    accentColor: "#f97316",
  },
  {
    id: 3,
    actLabel: "LEVEL 3 · ACT 2",
    title: "Ocean Escape & Voyage",
    subtitle: "Sail full speed ahead & break Queen Violet's spell on Voyage!",
    objectiveSummary: "Steer the ship 360° past rocks, hit [E] near Voyage (or sail through Truth Rings) 3 times so Voyage pulls you to Olive's Kingdom!",
    introCutsceneId: "act2_ship",
    accentColor: "#0ea5e9",
  },
  {
    id: 4,
    actLabel: "LEVEL 4 · ACT 2",
    title: "1 AM Jet & 50 Fake Parachutes",
    subtitle: "Jump from Olive's Jet through midnight searchlights!",
    objectiveSummary: "Steer your parachute 360° alongside 50 fake parachutes, fly through Wind Rings, dodge searchlights, and land on the Palace Courtyard!",
    introCutsceneId: "act2_feast_jet",
    accentColor: "#6366f1",
  },
  {
    id: 5,
    actLabel: "LEVEL 5 · FINALE",
    title: "Final Palace Takeover!",
    subtitle: "Cookie Bomb Queen Violet's towers & reclaim Olive's Crown!",
    objectiveSummary: "Blast all 3 Security Towers & Queen Violet with Marshy's Cookie Bombs [SPACE], dodge her purple blasts, and claim the Crown!",
    introCutsceneId: "act3_finale",
    outroCutsceneId: "victory_outro",
    accentColor: "#eab308",
  },
];
