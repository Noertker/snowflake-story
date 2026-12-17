import {
  Component,
  memo,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Canvas, Effects } from "@threegpu/fiber";
import * as THREE from "three/webgpu";
import type {
  ControlInput,
  GraphicsQuality,
  HudSnapshot,
  LevelId,
  SimState,
} from "../types";
import { extractHudSnapshot, stepSimulation } from "../sim/gameEngine";
import { CharacterModel } from "./Characters3D";
import { EscapeShipMesh, LevelWorlds3D } from "./LevelWorlds3D";

export interface GameSceneProps {
  simStateRef: React.RefObject<SimState>;
  inputRef: React.RefObject<ControlInput>;
  graphicsQuality: GraphicsQuality;
  paused: boolean;
  levelVersion: number;
  onHudSync: (snapshot: HudSnapshot) => void;
}

/**
 * Bright Icy-Blue Parachute Canopy worn by Snowflake (and colorful mini chutes for allies) in Level 4.
 */
function ParachuteCanopy({
  color = "#38bdf8",
  stripeColor = "#f8fafc",
  flared = false,
  scale = 1,
}: {
  color?: string;
  stripeColor?: string;
  flared?: boolean;
  scale?: number;
}) {
  const canopyRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!canopyRef.current) return;
    const t = state.clock.elapsedTime;
    const targetScaleX = flared ? 1.24 : 1.0;
    const targetScaleY = flared ? 0.85 : 1.0;
    canopyRef.current.scale.x += (targetScaleX - canopyRef.current.scale.x) * 0.14;
    canopyRef.current.scale.z += (targetScaleX - canopyRef.current.scale.z) * 0.14;
    canopyRef.current.scale.y += (targetScaleY - canopyRef.current.scale.y) * 0.14;
    canopyRef.current.rotation.z = Math.sin(t * 2.4) * 0.06;
  });

  return (
    <group ref={canopyRef} position={[0, 1.55, 0]} scale={scale}>
      {/* Main domed parachute canopy */}
      <mesh position={[0, 1.85, 0]} castShadow>
        <sphereGeometry args={[1.95, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.28}
          side={THREE.DoubleSide}
          roughness={0.45}
        />
      </mesh>
      {/* Crisp accent rim band */}
      <mesh position={[0, 1.65, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.9, 0.085, 8, 24]} />
        <meshStandardMaterial
          color={stripeColor}
          emissive={flared ? "#fde047" : "#000000"}
          emissiveIntensity={flared ? 0.6 : 0}
        />
      </mesh>
      {/* 4 taut harness suspension lines */}
      {[
        [-0.78, -0.52, -0.34, 0.22],
        [0.78, -0.52, 0.34, 0.22],
        [-0.78, 0.52, -0.34, -0.22],
        [0.78, 0.52, 0.34, -0.22],
      ].map(([lx, lz, rz, rx], idx) => (
        <mesh key={idx} position={[lx, 0.85, lz]} rotation={[rx, 0, rz]}>
          <cylinderGeometry args={[0.025, 0.025, 2.25, 5]} />
          <meshBasicMaterial color="#e2e8f0" />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Sky background color & lighting rig tailored per level and GraphicsQuality.
 */
function LevelAtmosphere({
  levelId,
  graphicsQuality,
}: {
  levelId: LevelId;
  graphicsQuality: GraphicsQuality;
}) {
  const highQ = graphicsQuality === "high";

  const bgColors: Record<LevelId, string> = {
    1: "#1e1b4b",
    2: "#0f172a",
    3: "#38bdf8",
    4: "#070b24",
    5: "#120c2c",
  };

  const hemiTop: Record<LevelId, string> = {
    1: "#fef3c7",
    2: "#cbd5e1",
    3: "#e0f2fe",
    4: "#93c5fd",
    5: "#c4b5fd",
  };

  const hemiBottom: Record<LevelId, string> = {
    1: "#4c1d95",
    2: "#1e293b",
    3: "#0369a1",
    4: "#1e1b4b",
    5: "#312e81",
  };

  const dirColor: Record<LevelId, string> = {
    1: "#fffbeb",
    2: "#e2e8f0",
    3: "#fef9c3",
    4: "#dbeafe",
    5: "#e9d5ff",
  };

  const dirIntensity: Record<LevelId, number> = {
    1: 1.55,
    2: 1.35,
    3: 1.9,
    4: 1.35,
    5: 1.4,
  };

  return (
    <>
      <color attach="background" args={[bgColors[levelId]]} />
      {levelId === 3 && (
        <fog attach="fog" args={["#7dd3fc", highQ ? 95 : 75, highQ ? 290 : 230]} />
      )}
      {levelId === 4 && (
        <fog attach="fog" args={["#070b24", 65, 220]} />
      )}
      <hemisphereLight args={[hemiTop[levelId], hemiBottom[levelId], levelId === 4 ? 0.95 : 0.85]} />
      <directionalLight
        position={levelId === 3 ? [28, 42, 24] : [18, 32, 22]}
        intensity={dirIntensity[levelId]}
        color={dirColor[levelId]}
        castShadow={highQ}
        shadow-mapSize-width={highQ ? 1024 : 512}
        shadow-mapSize-height={highQ ? 1024 : 512}
        shadow-camera-left={-36}
        shadow-camera-right={36}
        shadow-camera-top={36}
        shadow-camera-bottom={-36}
        shadow-camera-near={2}
        shadow-camera-far={120}
      />
      {/* Gentle cool fill light so dark characters (S'moreo, Archy) stay crisp & adorable */}
      <directionalLight position={[-16, 18, -14]} intensity={0.45} color="#bae6fd" />
    </>
  );
}

/**
 * Inner R3F scene controller running simulation, rock-steady fixed-angle camera,
 * 60fps imperative actor transforms, and ~15 Hz HUD snapshot sync.
 */
function SceneController({
  simStateRef,
  inputRef,
  graphicsQuality,
  paused,
  levelVersion,
  onHudSync,
}: GameSceneProps) {
  const { camera } = useThree();

  // Lightweight React visual sync tick (~15 Hz) for boolean states (stunned, sawing, destroyed, broken, collected)
  const [visualTick, setVisualTick] = useState(0);

  const playerGroupRef = useRef<THREE.Group>(null);
  const shipRollRef = useRef<THREE.Group>(null);
  const allyRefs = useRef<Record<string, THREE.Group | null>>({});
  const guardRefs = useRef<Record<string, THREE.Group | null>>({});
  const queenShieldRef = useRef<THREE.Mesh>(null);

  // Smoothed camera anchor (tracks ONLY x, y, z — NEVER headingRad! Guarantees 0° yaw swing & 0° pitch bob!)
  const camAnchorRef = useRef(new THREE.Vector3(0, 0, 16));
  const hudAccumRef = useRef(0);
  const lastPhaseRef = useRef<SimState["phase"]>("playing");
  const lastLevelVersionRef = useRef(-1);

  // Immediately snap camera anchor & sync HUD whenever level changes or resets
  useEffect(() => {
    const sim = simStateRef.current;
    camAnchorRef.current.set(sim.playerX, sim.playerY, sim.playerZ);
    applyFixedCamera(camera, sim.levelId, camAnchorRef.current);
    lastLevelVersionRef.current = levelVersion;
    lastPhaseRef.current = sim.phase;
    hudAccumRef.current = 0;
    onHudSync(extractHudSnapshot(sim));
    setVisualTick((v) => v + 1);
  }, [levelVersion, simStateRef, camera, onHudSync]);

  useFrame((state, delta) => {
    const sim = simStateRef.current;
    const dt = Math.min(delta, 0.05);

    if (!paused) {
      stepSimulation(sim, inputRef.current, dt);
    }

    // 1. ROCK-STEADY FIXED-ANGLE CAMERA (ZERO yaw swing, ZERO pitch bob!)
    const snapNow = lastLevelVersionRef.current !== levelVersion;
    const smooth = snapNow ? 1 : 1 - Math.exp(-8.5 * Math.max(dt, 0.001));
    camAnchorRef.current.x += (sim.playerX - camAnchorRef.current.x) * smooth;
    camAnchorRef.current.y += (sim.playerY - camAnchorRef.current.y) * smooth;
    camAnchorRef.current.z += (sim.playerZ - camAnchorRef.current.z) * smooth;
    applyFixedCamera(camera, sim.levelId, camAnchorRef.current);

    // 2. Imperative 60 FPS Player transform
    if (playerGroupRef.current) {
      playerGroupRef.current.position.set(sim.playerX, sim.playerY, sim.playerZ);
      playerGroupRef.current.rotation.y = sim.playerHeadingRad;
      // Gentle blink feedback during invulnerability frames
      if (sim.invulnTimer > 0) {
        playerGroupRef.current.visible = Math.floor(sim.invulnTimer * 14) % 2 === 0;
      } else {
        playerGroupRef.current.visible = true;
      }
    }
    if (shipRollRef.current && sim.levelId === 3) {
      const t = state.clock.elapsedTime;
      shipRollRef.current.position.y = Math.sin(t * 2.6) * 0.14;
      shipRollRef.current.rotation.z = Math.sin(t * 2.0) * 0.045;
      shipRollRef.current.rotation.x = Math.cos(t * 1.7) * 0.03;
    }

    // 3. Imperative 60 FPS Ally transforms
    for (let i = 0; i < sim.allies.length; i++) {
      const ally = sim.allies[i];
      const grp = allyRefs.current[ally.id];
      if (!grp) continue;
      const bobY =
        ally.role === "voyage" || sim.levelId === 3 || sim.levelId === 4
          ? 0
          : Math.abs(Math.sin(ally.bobPhase)) * 0.14;
      grp.position.set(ally.x, ally.y + bobY, ally.z);
      grp.rotation.y = ally.headingRad;
    }

    // 4. Imperative 60 FPS Guard / Boss transforms
    for (let i = 0; i < sim.guards.length; i++) {
      const guard = sim.guards[i];
      const grp = guardRefs.current[guard.id];
      if (!grp) continue;
      grp.position.set(guard.x, guard.y, guard.z);
      grp.rotation.y = guard.headingRad;
    }

    if (queenShieldRef.current) {
      queenShieldRef.current.rotation.y = state.clock.elapsedTime * 1.6;
    }

    // 5. Sync HUD & lightweight React visual state at ~15 Hz (or immediately on phase change)
    hudAccumRef.current += delta;
    const phaseChanged = sim.phase !== lastPhaseRef.current;
    if (hudAccumRef.current >= 1 / 15 || phaseChanged) {
      hudAccumRef.current = 0;
      lastPhaseRef.current = sim.phase;
      onHudSync(extractHudSnapshot(sim));
      setVisualTick((v) => (v + 1) % 1000000);
    }
  });

  const sim = simStateRef.current;
  const levelId = sim.levelId;
  const allyChuteColors = ["#facc15", "#f59e0b", "#fb923c", "#2563eb"];

  return (
    <>
      <LevelAtmosphere levelId={levelId} graphicsQuality={graphicsQuality} />

      {/* Active Level 3D World, Obstacles, Cookie Bombs, Explosions & Goal Beacon */}
      <LevelWorlds3D
        simStateRef={simStateRef}
        levelId={levelId}
        graphicsQuality={graphicsQuality}
        visualTick={visualTick}
      />

      {/* PLAYER: Snowflake (On Foot / Escape Ship Captain / Midnight Skydiver) */}
      <group
        ref={playerGroupRef}
        position={[sim.playerX, sim.playerY, sim.playerZ]}
        rotation={[0, sim.playerHeadingRad, 0]}
      >
        {levelId === 3 ? (
          <group ref={shipRollRef}>
            <EscapeShipMesh isMoving />
            {/* Snowflake standing heroically at the Escape Ship helm! */}
            <group position={[0, 1.24, 1.85]}>
              <CharacterModel character="snowflake" walkCycle={0} scale={0.95} />
            </group>
          </group>
        ) : (
          <>
            <CharacterModel
              character="snowflake"
              walkCycle={sim.walkCycle}
              sawing={sim.sawingActive}
              scale={1.04}
            />
            {levelId === 4 && (
              <ParachuteCanopy
                color="#38bdf8"
                stripeColor="#f8fafc"
                flared={sim.parachuteFlare}
              />
            )}
          </>
        )}
      </group>

      {/* ALLIES (Sparks, Speed, Marshy, Olive, Cream Puff, Rosie Meow, S'moreo, Voyage!) */}
      {sim.allies.map((ally, idx) => (
        <group
          key={`${levelVersion}-${ally.id}`}
          ref={(el) => {
            allyRefs.current[ally.id] = el;
          }}
          position={[ally.x, ally.y, ally.z]}
          rotation={[0, ally.headingRad, 0]}
        >
          <CharacterModel
            character={ally.character}
            walkCycle={ally.bobPhase}
            hasCrown={ally.character === "olive" && sim.crownGrabbed}
            scale={ally.character === "voyage" ? 2.45 : levelId === 3 ? 0.9 : 0.96}
          />
          {levelId === 4 && (
            <ParachuteCanopy
              color={allyChuteColors[idx % allyChuteColors.length]}
              stripeColor="#ffffff"
              scale={0.78}
            />
          )}
        </group>
      ))}

      {/* GUARDS & VILLAINS (Palace Guards, Archy, King, Queen Violet!) */}
      {sim.guards.map((guard) => {
        const isQueenWithShield =
          levelId === 5 &&
          guard.id === "queen_boss" &&
          sim.towersDestroyed < sim.towersTotal;

        return (
          <group
            key={`${levelVersion}-${guard.id}`}
            ref={(el) => {
              guardRefs.current[guard.id] = el;
            }}
            position={[guard.x, guard.y, guard.z]}
            rotation={[0, guard.headingRad, 0]}
          >
            <CharacterModel
              character={guard.character}
              walkCycle={guard.stunTimer > 0 ? 0 : sim.timeSec * 5.2}
              stunned={guard.stunTimer > 0 || (levelId === 5 && guard.id === "queen_boss" && sim.queenHp <= 0)}
              scale={guard.character === "queen" ? 1.08 : 1.0}
            />
            {/* Queen Violet's Protective Purple Tower Shield in Level 5 */}
            {isQueenWithShield && (
              <mesh ref={queenShieldRef} position={[0, 1.35, 0]}>
                <sphereGeometry args={[1.65, 16, 12]} />
                <meshStandardMaterial
                  color="#c084fc"
                  emissive="#9333ea"
                  emissiveIntensity={0.85}
                  transparent
                  opacity={0.28}
                  wireframe
                />
              </mesh>
            )}
          </group>
        );
      })}
    </>
  );
}

/**
 * Computes the ROCK-STEADY FIXED-ANGLE camera position & lookAt target purely from
 * the smoothed anchor `(x, y, z)` — ZERO yaw swing when turning 360°, ZERO pitch bob!
 */
function applyFixedCamera(
  camera: THREE.Camera,
  levelId: LevelId,
  anchor: THREE.Vector3
): void {
  if (levelId === 3) {
    // Ocean Ship: Smooth fixed sailing chase angle
    camera.position.set(anchor.x, 16, anchor.z + 20);
    camera.lookAt(anchor.x, 1.0, anchor.z - 8);
  } else if (levelId === 4) {
    // 1 AM Parachute Drop: Smooth fixed aerial angle showing 50 fake parachutes, rings & Courtyard below
    camera.position.set(anchor.x, anchor.y + 14, anchor.z + 18);
    camera.lookAt(anchor.x, anchor.y - 6, anchor.z - 2);
  } else {
    // Levels 1, 2, 5: Smooth fixed overhead 3/4 adventure angle
    camera.position.set(anchor.x, anchor.y + 14.5, anchor.z + 13.5);
    camera.lookAt(anchor.x, 0.8, anchor.z);
  }
}

const CANVAS_CAMERA = {
  fov: 46,
  near: 0.3,
  far: 480,
  position: [0, 14.5, 29.5] as [number, number, number],
};
const CANVAS_DPR: [number, number] = [1, 1.85];
const CANVAS_STYLE = { width: "100%", height: "100%", display: "block" } as const;
const HIGH_BLOOM = { strength: 0.22, radius: 0.4, threshold: 1.25 } as const;

class WebGPUErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: "#0f172a",
            color: "#f8fafc",
            padding: 24,
            textAlign: "center",
          }}
        >
          <h2>WebGPU Renderer Unavailable</h2>
          <p>{this.state.error.message}</p>
          <p>
            Snowflake and the Prisoners uses <strong>@threegpu/fiber</strong> WebGPU rendering.
            Please open in Chrome, Edge, or Safari with WebGPU enabled.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

function AdaptiveResolution({ graphicsQuality }: { graphicsQuality: GraphicsQuality }) {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const setDpr = useThree((s) => s.setDpr);

  useEffect(() => {
    const deviceMax =
      typeof window !== "undefined" ? Math.max(1, window.devicePixelRatio || 1) : 1;
    setDpr(graphicsQuality === "high" ? Math.min(1.85, deviceMax) : 1);
  }, [graphicsQuality, setDpr]);

  useEffect(() => {
    const syncSize = () => {
      const parent = gl.domElement?.parentElement;
      const rect = parent?.getBoundingClientRect();
      const w = Math.round(
        rect && rect.width > 320
          ? rect.width
          : size.width > 320
            ? size.width
            : window.innerWidth,
      );
      const h = Math.round(
        rect && rect.height > 200
          ? rect.height
          : size.height > 200
            ? size.height
            : window.innerHeight,
      );
      if (w > 0 && h > 0) {
        gl.setSize(w, h);
        if ("aspect" in camera && typeof camera.aspect === "number") {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
        }
      }
    };
    syncSize();
    const raf = window.requestAnimationFrame(syncSize);
    return () => window.cancelAnimationFrame(raf);
  }, [gl, camera, size.width, size.height]);

  return null;
}

let latestSceneProps: GameSceneProps | null = null;
const scenePropListeners = new Set<() => void>();
function notifySceneProps() {
  for (const fn of scenePropListeners) fn();
}
function subscribeSceneProps(fn: () => void) {
  scenePropListeners.add(fn);
  return () => {
    scenePropListeners.delete(fn);
  };
}
function getScenePropsSnapshot(): GameSceneProps {
  return latestSceneProps!;
}

function SceneBridge() {
  const props = useSyncExternalStore(subscribeSceneProps, getScenePropsSnapshot);
  return (
    <>
      <AdaptiveResolution graphicsQuality={props.graphicsQuality} />
      <SceneController
        simStateRef={props.simStateRef}
        inputRef={props.inputRef}
        graphicsQuality={props.graphicsQuality}
        paused={props.paused}
        levelVersion={props.levelVersion}
        onHudSync={props.onHudSync}
      />
      {props.graphicsQuality === "high" && <Effects bloom={HIGH_BLOOM} />}
    </>
  );
}

const StaticWebGPUCanvas = memo(function StaticWebGPUCanvas() {
  return (
    <Canvas
      camera={CANVAS_CAMERA}
      dpr={CANVAS_DPR}
      style={CANVAS_STYLE}
      onCreated={(state: {
        gl: { setSize: (w: number, h: number) => void };
        camera: { aspect?: number; updateProjectionMatrix?: () => void };
        size: { width: number; height: number };
      }) => {
        const w = state.size.width > 320 ? state.size.width : window.innerWidth;
        const h = state.size.height > 200 ? state.size.height : window.innerHeight;
        state.gl.setSize(w, h);
        if (typeof state.camera.aspect === "number") {
          state.camera.aspect = w / h;
          state.camera.updateProjectionMatrix?.();
        }
      }}
    >
      <SceneBridge />
    </Canvas>
  );
});

/**
 * WebGPU @threegpu/fiber Canvas hosting "Snowflake and the Prisoners" 3D gameplay.
 */
export function GameScene(props: GameSceneProps) {
  latestSceneProps = props;
  useEffect(() => {
    notifySceneProps();
  });

  return (
    <WebGPUErrorBoundary>
      <StaticWebGPUCanvas />
    </WebGPUErrorBoundary>
  );
}
