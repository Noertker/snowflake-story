import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three/webgpu";
import type {
  GraphicsQuality,
  LevelId,
  ObstacleBox,
  SeaObstacle,
  SecurityCamera,
  SimState,
} from "../types";

export interface LevelWorldsProps {
  simStateRef: React.RefObject<SimState>;
  levelId: LevelId;
  graphicsQuality: GraphicsQuality;
  /** Incremented at ~15Hz by GameScene so boolean visual states (broken, destroyed, collected, crown) re-render crisply */
  visualTick: number;
}

const MAX_BOMB_POOL = 24;
const MAX_EXPLOSION_POOL = 24;

// Shared geometries for the 50 Fake Parachutes so rendering all 50 is super fast even on Chromebooks
const FAKE_CANOPY_GEO = new THREE.SphereGeometry(1.45, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
const FAKE_STRING_GEO = new THREE.CylinderGeometry(0.02, 0.02, 2.35, 4);
const FAKE_DECOY_GEO = new THREE.CapsuleGeometry(0.24, 0.42, 4, 8);

/**
 * Floating spinning Golden Crown + Royal Velvet Pedestal.
 */
function CrownPedestal({
  position,
  showCrown,
}: {
  position: [number, number, number];
  showCrown: boolean;
}) {
  const crownRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (crownRef.current) {
      crownRef.current.rotation.y = t * 1.8;
      crownRef.current.position.y = 1.55 + Math.sin(t * 3.0) * 0.16;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = t * 1.4;
      const s = 1 + Math.sin(t * 4) * 0.08;
      ringRef.current.scale.set(s, s, 1);
    }
  });

  return (
    <group position={position}>
      {/* Marble stepped base */}
      <mesh position={[0, 0.14, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.35, 1.5, 0.28, 16]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.35} />
      </mesh>
      {/* Purple velvet pedestal column */}
      <mesh position={[0, 0.68, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.78, 0.92, 0.88, 16]} />
        <meshStandardMaterial color="#6b21a8" roughness={0.55} />
      </mesh>
      {/* Gold pillow cushion top */}
      <mesh position={[0, 1.15, 0]} castShadow>
        <cylinderGeometry args={[0.82, 0.78, 0.14, 16]} />
        <meshStandardMaterial color="#eab308" metalness={0.65} roughness={0.25} />
      </mesh>
      {/* Glowing target ring on floor */}
      {showCrown && (
        <mesh ref={ringRef} position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.55, 1.9, 28]} />
          <meshBasicMaterial color="#fde047" transparent opacity={0.75} side={THREE.DoubleSide} />
        </mesh>
      )}
      {/* Floating spinning 3D Golden Crown */}
      {showCrown && (
        <group ref={crownRef} position={[0, 1.55, 0]} scale={1.55}>
          <mesh castShadow>
            <cylinderGeometry args={[0.32, 0.27, 0.2, 14]} />
            <meshStandardMaterial
              color="#facc15"
              emissive="#ca8a04"
              emissiveIntensity={0.45}
              metalness={0.85}
              roughness={0.18}
            />
          </mesh>
          {[0, 1, 2, 3, 4].map((i) => {
            const a = (i / 5) * Math.PI * 2;
            return (
              <group key={i} position={[Math.sin(a) * 0.26, 0.2, Math.cos(a) * 0.26]}>
                <mesh castShadow>
                  <coneGeometry args={[0.09, 0.26, 4]} />
                  <meshStandardMaterial
                    color="#facc15"
                    emissive="#ca8a04"
                    emissiveIntensity={0.45}
                    metalness={0.85}
                    roughness={0.18}
                  />
                </mesh>
                <mesh position={[0, 0.14, 0]}>
                  <sphereGeometry args={[0.055, 8, 8]} />
                  <meshStandardMaterial
                    color={i % 2 === 0 ? "#22c55e" : "#38bdf8"}
                    emissive={i % 2 === 0 ? "#16a34a" : "#0284c7"}
                    emissiveIntensity={1.1}
                  />
                </mesh>
              </group>
            );
          })}
        </group>
      )}
    </group>
  );
}

/**
 * Flickering royal wall/courtyard torch.
 */
function RoyalTorch({
  position,
  highQuality,
}: {
  position: [number, number, number];
  highQuality: boolean;
}) {
  const flameRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (flameRef.current) {
      const t = state.clock.elapsedTime + position[0] * 0.7 + position[2] * 0.5;
      flameRef.current.scale.set(
        0.92 + Math.sin(t * 14) * 0.12,
        1.0 + Math.cos(t * 17) * 0.18,
        0.92 + Math.sin(t * 12) * 0.12
      );
    }
  });

  return (
    <group position={position}>
      <mesh position={[0, 0.9, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.2, 1.8, 8]} />
        <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.9, 0]}>
        <cylinderGeometry args={[0.28, 0.16, 0.26, 8]} />
        <meshStandardMaterial color="#78350f" roughness={0.6} />
      </mesh>
      <mesh ref={flameRef} position={[0, 2.25, 0]}>
        <coneGeometry args={[0.22, 0.56, 7]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#f97316"
          emissiveIntensity={2.0}
        />
      </mesh>
      {highQuality && (
        <pointLight position={[0, 2.45, 0]} color="#fb923c" intensity={4.5} distance={12} decay={2} />
      )}
    </group>
  );
}

/**
 * Renders an ObstacleBox according to its kind ("wall", "pillar", "bars", "crate", "throne", "tower", "rock", "island").
 */
function ObstacleMesh({
  obs,
  levelId,
}: {
  obs: ObstacleBox;
  levelId: LevelId;
}) {
  const sparkRef = useRef<THREE.Group>(null);
  const towerRingRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (sparkRef.current) {
      sparkRef.current.rotation.z = t * 14;
      const s = 0.8 + Math.abs(Math.sin(t * 24)) * 0.6;
      sparkRef.current.scale.setScalar(s);
    }
    if (towerRingRef.current) {
      towerRingRef.current.rotation.z = t * 2.8;
      towerRingRef.current.position.y = obs.hy + 0.5 + Math.sin(t * 3.5) * 0.22;
    }
  });

  const w = obs.hx * 2;
  const h = obs.hy * 2;
  const d = obs.hz * 2;

  if (obs.kind === "bars") {
    if (obs.broken) {
      // Shattered/bent-open bars at the edges so players clearly see the cell is broken open!
      return (
        <group position={[obs.x, 0, obs.z]}>
          <mesh position={[-obs.hx + 0.25, 0.85, 0.2]} rotation={[0.25, 0, 0.32]} castShadow>
            <cylinderGeometry args={[0.075, 0.075, 1.7, 8]} />
            <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[obs.hx - 0.25, 0.85, -0.2]} rotation={[-0.2, 0, -0.35]} castShadow>
            <cylinderGeometry args={[0.075, 0.075, 1.7, 8]} />
            <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.3} />
          </mesh>
        </group>
      );
    }

    const barCount = Math.max(4, Math.floor(w / 0.72));
    const sawingNow = (obs.sawProgress ?? 0) > 0.01;
    return (
      <group position={[obs.x, 0, obs.z]}>
        {/* Top & bottom iron crossbars */}
        <mesh position={[0, h - 0.14, 0]} castShadow>
          <boxGeometry args={[w, 0.24, 0.28]} />
          <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.14, 0]} castShadow>
          <boxGeometry args={[w, 0.24, 0.28]} />
          <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.28} />
        </mesh>
        {/* Vertical jail bars */}
        {Array.from({ length: barCount }).map((_, i) => {
          const frac = barCount === 1 ? 0 : i / (barCount - 1) - 0.5;
          const bx = frac * (w - 0.4);
          return (
            <mesh key={i} position={[bx, h * 0.5, 0]} castShadow>
              <cylinderGeometry args={[0.075, 0.075, h, 8]} />
              <meshStandardMaterial
                color={sawingNow && Math.abs(bx) < 0.8 ? "#fb923c" : "#64748b"}
                emissive={sawingNow && Math.abs(bx) < 0.8 ? "#ea580c" : "#000000"}
                emissiveIntensity={sawingNow ? 0.9 : 0}
                metalness={0.82}
                roughness={0.24}
              />
            </mesh>
          );
        })}
        {/* Glowing Saw Sparks while cutting! */}
        {sawingNow && (
          <group ref={sparkRef} position={[0, 1.15, 0.25]}>
            <mesh>
              <octahedronGeometry args={[0.32, 0]} />
              <meshBasicMaterial color="#fef08a" />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 4]}>
              <boxGeometry args={[0.85, 0.09, 0.09]} />
              <meshBasicMaterial color="#f97316" />
            </mesh>
            <mesh rotation={[0, 0, -Math.PI / 4]}>
              <boxGeometry args={[0.85, 0.09, 0.09]} />
              <meshBasicMaterial color="#facc15" />
            </mesh>
          </group>
        )}
      </group>
    );
  }

  if (obs.kind === "wall") {
    const wallColor = levelId === 2 ? "#475569" : "#64748b";
    const trimColor = levelId === 2 ? "#1e293b" : "#94a3b8";
    return (
      <group position={[obs.x, obs.y, obs.z]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color={wallColor} roughness={0.82} />
        </mesh>
        {/* Top cornice trim */}
        <mesh position={[0, obs.hy + 0.08, 0]} castShadow>
          <boxGeometry args={[w + 0.18, 0.2, d + 0.18]} />
          <meshStandardMaterial color={trimColor} roughness={0.65} />
        </mesh>
      </group>
    );
  }

  if (obs.kind === "pillar") {
    return (
      <group position={[obs.x, 0, obs.z]}>
        {/* Base */}
        <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
          <boxGeometry args={[w * 1.12, 0.44, d * 1.12]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.5} />
        </mesh>
        {/* Marble / Stone Column */}
        <mesh position={[0, obs.hy, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[obs.hx * 0.82, obs.hx * 0.9, h, 12]} />
          <meshStandardMaterial
            color={levelId === 2 ? "#64748b" : "#e2e8f0"}
            roughness={0.42}
          />
        </mesh>
        {/* Gold Capital Trim */}
        <mesh position={[0, h - 0.18, 0]} castShadow>
          <boxGeometry args={[w * 1.12, 0.36, d * 1.12]} />
          <meshStandardMaterial
            color={levelId === 2 ? "#475569" : "#eab308"}
            metalness={levelId === 2 ? 0.4 : 0.65}
            roughness={0.3}
          />
        </mesh>
      </group>
    );
  }

  if (obs.kind === "crate") {
    return (
      <group position={[obs.x, obs.y, obs.z]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial color="#b45309" roughness={0.85} />
        </mesh>
        <mesh>
          <boxGeometry args={[w + 0.08, h * 0.22, d + 0.08]} />
          <meshStandardMaterial color="#451a03" roughness={0.7} />
        </mesh>
      </group>
    );
  }

  if (obs.kind === "throne") {
    return (
      <group position={[obs.x, 0, obs.z]}>
        {/* Raised golden dais */}
        <mesh position={[0, 0.25, 0.4]} receiveShadow castShadow>
          <boxGeometry args={[w + 1.4, 0.5, d + 1.4]} />
          <meshStandardMaterial color="#581c87" roughness={0.55} />
        </mesh>
        {/* High ornate throne back */}
        <mesh position={[0, 2.5, -0.45]} castShadow>
          <boxGeometry args={[w * 0.85, 4.2, 0.55]} />
          <meshStandardMaterial color="#eab308" metalness={0.68} roughness={0.28} />
        </mesh>
        {/* Purple velvet cushion back */}
        <mesh position={[0, 2.35, -0.14]}>
          <boxGeometry args={[w * 0.66, 3.2, 0.22]} />
          <meshStandardMaterial color="#7e22ce" roughness={0.6} />
        </mesh>
        {/* Seat & Armrests */}
        <mesh position={[0, 1.05, 0.2]} castShadow>
          <boxGeometry args={[w * 0.82, 0.55, 1.4]} />
          <meshStandardMaterial color="#7e22ce" roughness={0.55} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * (w * 0.42), 1.45, 0.2]} castShadow>
            <boxGeometry args={[0.35, 0.9, 1.5]} />
            <meshStandardMaterial color="#facc15" metalness={0.68} roughness={0.25} />
          </mesh>
        ))}
      </group>
    );
  }

  if (obs.kind === "tower") {
    if (obs.broken) {
      // Collapsed smoking rubble stump!
      return (
        <group position={[obs.x, 0, obs.z]}>
          <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[obs.hx * 0.95, obs.hx * 1.15, 0.9, 8]} />
            <meshStandardMaterial color="#334155" roughness={0.9} />
          </mesh>
          <mesh position={[0.6, 0.35, 0.5]} rotation={[0.4, 0.6, 0.2]}>
            <dodecahedronGeometry args={[0.55, 0]} />
            <meshStandardMaterial color="#1e293b" roughness={0.9} />
          </mesh>
          <mesh position={[-0.7, 0.3, -0.4]} rotation={[-0.3, 0.4, 0.5]}>
            <dodecahedronGeometry args={[0.48, 0]} />
            <meshStandardMaterial color="#475569" roughness={0.9} />
          </mesh>
        </group>
      );
    }

    // Intact Glowing Purple Security Tower!
    return (
      <group position={[obs.x, 0, obs.z]}>
        {/* Dark obsidian octagonal spire */}
        <mesh position={[0, obs.hy, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[obs.hx * 0.55, obs.hx * 0.95, h, 8]} />
          <meshStandardMaterial color="#1e1b4b" roughness={0.45} metalness={0.35} />
        </mesh>
        {/* Glowing purple vertical trim strips */}
        {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((a, idx) => (
          <mesh
            key={idx}
            position={[Math.sin(a) * obs.hx * 0.72, obs.hy, Math.cos(a) * obs.hx * 0.72]}
          >
            <boxGeometry args={[0.2, h * 0.82, 0.2]} />
            <meshStandardMaterial
              color="#c084fc"
              emissive="#a855f7"
              emissiveIntensity={1.6}
            />
          </mesh>
        ))}
        {/* Floating Purple Crystal Core on top */}
        <mesh position={[0, h + 1.0, 0]} castShadow>
          <octahedronGeometry args={[0.92, 0]} />
          <meshStandardMaterial
            color="#e879f9"
            emissive="#a855f7"
            emissiveIntensity={2.1}
            roughness={0.18}
          />
        </mesh>
        {/* Spinning purple energy ring */}
        <mesh ref={towerRingRef} position={[0, obs.hy + 0.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[obs.hx * 1.15, 0.14, 8, 24]} />
          <meshStandardMaterial
            color="#f0abfc"
            emissive="#9333ea"
            emissiveIntensity={1.8}
          />
        </mesh>
        {/* Tall crackling skyward purple beam */}
        <mesh position={[0, h + 9.0, 0]}>
          <cylinderGeometry args={[0.22, 0.45, 16, 8, 1, true]} />
          <meshBasicMaterial color="#c084fc" transparent opacity={0.38} depthWrite={false} />
        </mesh>
      </group>
    );
  }

  // Fallback for rock/island (Olive's Island is custom-rendered in Level3World)
  if (obs.kind === "island") return null;

  return (
    <mesh position={[obs.x, obs.y, obs.z]} castShadow receiveShadow>
      <dodecahedronGeometry args={[obs.hx, 0]} />
      <meshStandardMaterial color="#64748b" roughness={0.9} />
    </mesh>
  );
}

/**
 * Level 1: Royal Palace Jailbreak Environment
 */
function Level1Environment({
  simStateRef,
  graphicsQuality,
}: {
  simStateRef: React.RefObject<SimState>;
  graphicsQuality: GraphicsQuality;
}) {
  const highQ = graphicsQuality === "high";
  const crownGrabbed = simStateRef.current.crownGrabbed;

  // Checkerboard marble tile positions (lightweight grid)
  const tiles = useMemo(() => {
    const arr: Array<{ x: number; z: number; dark: boolean }> = [];
    for (let gx = -5; gx <= 5; gx++) {
      for (let gz = -6; gz <= 5; gz++) {
        arr.push({ x: gx * 4, z: gz * 4, dark: (gx + gz) % 2 === 0 });
      }
    }
    return arr;
  }, []);

  return (
    <group>
      {/* Base marble palace floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -2]} receiveShadow>
        <planeGeometry args={[52, 56]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.45} />
      </mesh>
      {/* Checkerboard palace floor squares */}
      {tiles.map((t, idx) => (
        <mesh
          key={idx}
          position={[t.x, 0.005, t.z]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[3.92, 3.92]} />
          <meshStandardMaterial
            color={t.dark ? "#cbd5e1" : "#f8fafc"}
            roughness={0.38}
          />
        </mesh>
      ))}
      {/* Grand Purple Royal Carpet Runner with Gold Trim */}
      <mesh position={[0, 0.02, -2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[5.4, 44]} />
        <meshStandardMaterial color="#7e22ce" roughness={0.7} />
      </mesh>
      <mesh position={[-2.9, 0.025, -2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.35, 44]} />
        <meshStandardMaterial color="#facc15" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh position={[2.9, 0.025, -2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.35, 44]} />
        <meshStandardMaterial color="#facc15" metalness={0.5} roughness={0.35} />
      </mesh>
      {/* Cross carpet leading to Throne Room & Olive's Cell */}
      <mesh position={[10, 0.022, -18]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[10, 10]} />
        <meshStandardMaterial color="#6b21a8" roughness={0.68} />
      </mesh>

      {/* Dungeon stone floor inside Olive's cell */}
      <mesh position={[-12, 0.025, -4.3]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[6.4, 5.2]} />
        <meshStandardMaterial color="#334155" roughness={0.9} />
      </mesh>

      {/* Outer Palace Perimeter Walls */}
      <mesh position={[0, 3.2, -25.2]} receiveShadow castShadow>
        <boxGeometry args={[42, 6.4, 1.4]} />
        <meshStandardMaterial color="#475569" roughness={0.75} />
      </mesh>
      <mesh position={[-20.5, 3.2, -2]} receiveShadow castShadow>
        <boxGeometry args={[1.4, 6.4, 48]} />
        <meshStandardMaterial color="#475569" roughness={0.75} />
      </mesh>
      <mesh position={[20.5, 3.2, -2]} receiveShadow castShadow>
        <boxGeometry args={[1.4, 6.4, 48]} />
        <meshStandardMaterial color="#475569" roughness={0.75} />
      </mesh>
      {/* Royal purple wall banners along back wall */}
      {[-14, -6, 2, 10, 16].map((bx, i) => (
        <mesh key={i} position={[bx, 3.8, -24.4]}>
          <boxGeometry args={[1.8, 3.4, 0.12]} />
          <meshStandardMaterial color="#7e22ce" roughness={0.6} />
        </mesh>
      ))}

      {/* Crown Pedestal at (10, 0, -18) */}
      <CrownPedestal position={[10, 0, -18]} showCrown={!crownGrabbed} />

      {/* Flickering Torches */}
      <RoyalTorch position={[-18.8, 0, 12]} highQuality={highQ} />
      <RoyalTorch position={[18.8, 0, 12]} highQuality={highQ} />
      <RoyalTorch position={[-18.8, 0, -14]} highQuality={highQ} />
      <RoyalTorch position={[18.8, 0, -14]} highQuality={highQ} />
      <RoyalTorch position={[4.5, 0, -23.5]} highQuality={false} />
      <RoyalTorch position={[15.5, 0, -23.5]} highQuality={false} />
    </group>
  );
}

/**
 * 24/7 High-Security Camera with sweeping translucent red spotlight/vision cone
 * (and smoking/sparking broken state when destroyed!).
 */
function SecurityCamera3D({
  cam,
  simStateRef,
}: {
  cam: SecurityCamera;
  simStateRef: React.RefObject<SimState>;
}) {
  const headRef = useRef<THREE.Group>(null);
  const coneMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const smokeRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const live = simStateRef.current.cameras.find((c) => c.id === cam.id);
    if (!live) return;
    if (headRef.current) {
      if (live.destroyed) {
        headRef.current.rotation.y = live.currentYaw;
        headRef.current.rotation.x = 0.72;
      } else {
        headRef.current.rotation.y = live.currentYaw;
        headRef.current.rotation.x = 0;
      }
    }
    if (coneMatRef.current && !live.destroyed) {
      coneMatRef.current.opacity = 0.22 + live.alertLevel * 0.36;
    }
    if (smokeRef.current && live.destroyed) {
      const t = state.clock.elapsedTime;
      smokeRef.current.position.y = 0.25 + ((t * 1.4 + cam.x) % 1.4);
      smokeRef.current.rotation.y = t * 2.5;
    }
  });

  const coneRadius = Math.tan(cam.halfAngleRad) * cam.range;

  return (
    <group position={[cam.x, cam.y, cam.z]}>
      {/* Steel wall/ceiling mount post */}
      <mesh position={[0, -cam.y * 0.5, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.2, cam.y, 8]} />
        <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.15, 0]}>
        <sphereGeometry args={[0.24, 10, 10]} />
        <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
      </mesh>

      {/* Rotating Camera Head facing +Z */}
      <group ref={headRef}>
        <mesh position={[0, 0, 0.24]} castShadow>
          <boxGeometry args={[0.56, 0.4, 0.88]} />
          <meshStandardMaterial
            color={cam.destroyed ? "#1f2937" : "#e2e8f0"}
            metalness={0.5}
            roughness={0.35}
          />
        </mesh>
        {/* Lens barrel */}
        <mesh position={[0, -0.02, 0.72]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.16, 0.19, 0.2, 12]} />
          <meshStandardMaterial color="#0f172a" metalness={0.8} roughness={0.2} />
        </mesh>
        {/* Glowing Red 24/7 REC Lens */}
        {!cam.destroyed && (
          <mesh position={[0, -0.02, 0.83]}>
            <sphereGeometry args={[0.1, 8, 8]} />
            <meshBasicMaterial color="#ef4444" />
          </mesh>
        )}

        {/* Translucent Red Sweeping Vision Cone projecting along +Z down onto the prison floor */}
        {!cam.destroyed && (
          <group position={[0, -cam.y + 0.14, 0]}>
            {/* Floor wedge sweep */}
            <mesh
              position={[0, 0, cam.range * 0.5]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <coneGeometry args={[coneRadius, cam.range, 16, 1, true]} />
              <meshBasicMaterial
                ref={coneMatRef}
                color="#ef4444"
                transparent
                opacity={0.24}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
            {/* Volumetric spotlight beam from camera lens */}
            <mesh
              position={[0, cam.y * 0.48, cam.range * 0.5]}
              rotation={[Math.PI / 2 - 0.25, 0, 0]}
            >
              <coneGeometry args={[coneRadius * 0.7, cam.range * 0.95, 14, 1, true]} />
              <meshBasicMaterial
                color="#f87171"
                transparent
                opacity={0.11}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
          </group>
        )}
      </group>

      {/* Destroyed camera smoke & electric sparks */}
      {cam.destroyed && (
        <group ref={smokeRef} position={[0, 0.3, 0]}>
          <mesh>
            <dodecahedronGeometry args={[0.35, 0]} />
            <meshStandardMaterial color="#64748b" transparent opacity={0.65} />
          </mesh>
          <mesh position={[0.24, 0.12, 0.18]}>
            <octahedronGeometry args={[0.14, 0]} />
            <meshBasicMaterial color="#facc15" />
          </mesh>
        </group>
      )}
    </group>
  );
}

/**
 * Reusable detailed Wooden Escape Ship (moored at Level 2 dock & sailed in Level 3!).
 * Faces +Z locally so `rotation.y = headingRad` points bow forward!
 */
export function EscapeShipMesh({
  isMoving = false,
}: {
  isMoving?: boolean;
}) {
  const sailRef = useRef<THREE.Mesh>(null);
  const wakeRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (sailRef.current) {
      sailRef.current.scale.z = 1 + Math.sin(t * 4) * 0.08;
    }
    if (wakeRef.current && isMoving) {
      wakeRef.current.scale.x = 1 + Math.sin(t * 8) * 0.1;
    }
  });

  return (
    <group>
      {/* Main Wooden Hull */}
      <mesh position={[0, 0.58, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.4, 1.15, 7.6]} />
        <meshStandardMaterial color="#78350f" roughness={0.82} />
      </mesh>
      {/* Tapered Bow pointing +Z */}
      <mesh position={[0, 0.65, 4.9]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <boxGeometry args={[3.1, 1.15, 3.1]} />
        <meshStandardMaterial color="#92400e" roughness={0.82} />
      </mesh>
      {/* Golden Bowsprit */}
      <mesh position={[0, 1.25, 6.8]} rotation={[Math.PI / 2 - 0.25, 0, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.16, 2.4, 8]} />
        <meshStandardMaterial color="#b45309" roughness={0.75} />
      </mesh>
      {/* Wooden Planks Deck */}
      <mesh position={[0, 1.18, 0.3]} receiveShadow>
        <boxGeometry args={[4.05, 0.12, 7.3]} />
        <meshStandardMaterial color="#d97706" roughness={0.85} />
      </mesh>
      {/* Side Railings */}
      {[-2.1, 2.1].map((rx, idx) => (
        <mesh key={idx} position={[rx, 1.48, 0]} castShadow>
          <boxGeometry args={[0.2, 0.52, 7.6]} />
          <meshStandardMaterial color="#451a03" roughness={0.8} />
        </mesh>
      ))}
      {/* Stern Rail */}
      <mesh position={[0, 1.52, -3.75]} castShadow>
        <boxGeometry args={[4.4, 0.6, 0.22]} />
        <meshStandardMaterial color="#451a03" roughness={0.8} />
      </mesh>
      {/* Tall Mast */}
      <mesh position={[0, 4.3, 0.5]} castShadow>
        <cylinderGeometry args={[0.14, 0.22, 6.4, 10]} />
        <meshStandardMaterial color="#78350f" roughness={0.78} />
      </mesh>
      {/* Cross Yardarm */}
      <mesh position={[0, 5.4, 0.6]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.09, 0.09, 5.2, 8]} />
        <meshStandardMaterial color="#78350f" roughness={0.78} />
      </mesh>
      {/* Billowing White & Sky-Blue Sail */}
      <mesh ref={sailRef} position={[0, 4.15, 0.92]} castShadow>
        <boxGeometry args={[4.6, 3.0, 0.26]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.65} />
      </mesh>
      {/* Snowflake Emblem Stripe on Sail */}
      <mesh position={[0, 4.15, 1.08]}>
        <boxGeometry args={[4.5, 0.65, 0.05]} />
        <meshStandardMaterial color="#38bdf8" roughness={0.45} />
      </mesh>
      {/* Flag on top of mast */}
      <mesh position={[0, 7.35, -0.35]}>
        <boxGeometry args={[0.08, 0.6, 1.25]} />
        <meshStandardMaterial color="#facc15" emissive="#ca8a04" emissiveIntensity={0.25} />
      </mesh>
      {/* White Foam Wake behind stern (-Z) */}
      {isMoving && (
        <mesh ref={wakeRef} position={[0, 0.08, -6.2]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[3.4, 6.2, 12]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.55} />
        </mesh>
      )}
    </group>
  );
}

/**
 * Level 2: High-Security Prison Corridor, 24/7 Cameras & Prison Dock Escape Ship!
 */
function Level2Environment({
  simStateRef,
}: {
  simStateRef: React.RefObject<SimState>;
}) {
  const shipDockRef = useRef<THREE.Group>(null);
  const waterRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (shipDockRef.current) {
      shipDockRef.current.position.y = Math.sin(t * 2.1) * 0.14;
      shipDockRef.current.rotation.z = Math.sin(t * 1.5) * 0.03;
    }
    if (waterRef.current) {
      waterRef.current.position.y = -0.3 + Math.sin(t * 1.6) * 0.06;
    }
  });

  const cameras = simStateRef.current.cameras;

  return (
    <group>
      {/* High-security dark stone prison floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]} receiveShadow>
        <planeGeometry args={[44, 50]} />
        <meshStandardMaterial color="#334155" roughness={0.85} />
      </mesh>
      {/* Center security corridor runner & caution stripes */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, -2]} receiveShadow>
        <planeGeometry args={[8.5, 48]} />
        <meshStandardMaterial color="#1e293b" roughness={0.75} />
      </mesh>
      {[-4.4, 4.4].map((sx, idx) => (
        <mesh key={idx} rotation={[-Math.PI / 2, 0, 0]} position={[sx, 0.02, -2]}>
          <planeGeometry args={[0.32, 46]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.5} />
        </mesh>
      ))}

      {/* Side Prison Walls */}
      <mesh position={[-20.5, 3.0, -1]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 6.0, 48]} />
        <meshStandardMaterial color="#1e293b" roughness={0.85} />
      </mesh>
      <mesh position={[20.5, 3.0, -1]} castShadow receiveShadow>
        <boxGeometry args={[1.6, 6.0, 48]} />
        <meshStandardMaterial color="#1e293b" roughness={0.85} />
      </mesh>

      {/* Blue Ocean Harbor surrounding the Prison Dock at z <= -26 */}
      <mesh ref={waterRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.3, -72]}>
        <planeGeometry args={[160, 96]} />
        <meshStandardMaterial
          color="#0284c7"
          emissive="#0369a1"
          emissiveIntensity={0.25}
          roughness={0.22}
          metalness={0.2}
        />
      </mesh>
      {/* Wooden Pier Dock leading straight to the Escape Ship at z = -30 */}
      <mesh position={[0, 0.14, -28.5]} castShadow receiveShadow>
        <boxGeometry args={[8.5, 0.45, 7.5]} />
        <meshStandardMaterial color="#92400e" roughness={0.85} />
      </mesh>
      {[-3.8, 3.8].map((px, i) => (
        <mesh key={i} position={[px, 0.65, -31.8]} castShadow>
          <cylinderGeometry args={[0.25, 0.28, 1.8, 8]} />
          <meshStandardMaterial color="#451a03" roughness={0.85} />
        </mesh>
      ))}

      {/* Wooden Escape Ship moored at the Prison Dock (z = -35.5) */}
      <group ref={shipDockRef} position={[0, 0, -35.5]} rotation={[0, Math.PI / 2, 0]}>
        <EscapeShipMesh isMoving={false} />
      </group>

      {/* 24/7 High-Security Cameras */}
      {cameras.map((cam) => (
        <SecurityCamera3D key={cam.id} cam={cam} simStateRef={simStateRef} />
      ))}
    </group>
  );
}

/**
 * Single Ocean Obstacle (Rock, Swirling Whirlpool, Cookie Crate, Golden Truth Ring).
 */
function SeaObstacleMesh({ sea }: { sea: SeaObstacle }) {
  const spinRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!spinRef.current) return;
    const t = state.clock.elapsedTime;
    if (sea.kind === "whirlpool") {
      spinRef.current.rotation.y = -t * 3.4;
    } else if (sea.kind === "truth_ring") {
      spinRef.current.rotation.y = t * 1.4;
      spinRef.current.position.y = 3.2 + Math.sin(t * 3.0 + sea.id) * 0.35;
    } else if (sea.kind === "cookie_crate") {
      spinRef.current.position.y = 0.6 + Math.sin(t * 2.8 + sea.id) * 0.22;
      spinRef.current.rotation.y = t * 1.1;
    }
  });

  if (sea.collected) return null;

  if (sea.kind === "rock") {
    return (
      <group position={[sea.x, 0, sea.z]}>
        {/* Foam collar around sea rock */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
          <ringGeometry args={[sea.radius * 0.72, sea.radius * 1.08, 18]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.68} side={THREE.DoubleSide} />
        </mesh>
        {/* Rugged dark sea boulder */}
        <mesh position={[0, sea.radius * 0.42, 0]} castShadow receiveShadow>
          <dodecahedronGeometry args={[sea.radius * 0.85, 0]} />
          <meshStandardMaterial color="#475569" roughness={0.92} />
        </mesh>
        <mesh position={[sea.radius * 0.35, sea.radius * 0.22, -sea.radius * 0.25]} castShadow>
          <dodecahedronGeometry args={[sea.radius * 0.48, 0]} />
          <meshStandardMaterial color="#64748b" roughness={0.9} />
        </mesh>
      </group>
    );
  }

  if (sea.kind === "whirlpool") {
    return (
      <group ref={spinRef} position={[sea.x, 0.1, sea.z]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[sea.radius * 0.18, sea.radius * 0.96, 24]} />
          <meshBasicMaterial color="#0369a1" transparent opacity={0.78} side={THREE.DoubleSide} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
          <ringGeometry args={[sea.radius * 0.48, sea.radius * 0.65, 20, 1, 0, Math.PI * 1.4]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, Math.PI]} position={[0, 0.05, 0]}>
          <ringGeometry args={[sea.radius * 0.72, sea.radius * 0.86, 20, 1, 0, Math.PI * 1.2]} />
          <meshBasicMaterial color="#bae6fd" transparent opacity={0.75} side={THREE.DoubleSide} />
        </mesh>
      </group>
    );
  }

  if (sea.kind === "cookie_crate") {
    return (
      <group ref={spinRef} position={[sea.x, 0.6, sea.z]}>
        <mesh castShadow>
          <boxGeometry args={[2.1, 1.5, 2.1]} />
          <meshStandardMaterial color="#b45309" roughness={0.78} />
        </mesh>
        {/* Giant cookie emblem on top */}
        <mesh position={[0, 0.85, 0]}>
          <cylinderGeometry args={[0.75, 0.75, 0.18, 14]} />
          <meshStandardMaterial
            color="#f59e0b"
            emissive="#d97706"
            emissiveIntensity={0.4}
          />
        </mesh>
      </group>
    );
  }

  // Golden Truth Ring!
  return (
    <group ref={spinRef} position={[sea.x, 3.2, sea.z]}>
      <mesh>
        <torusGeometry args={[sea.radius * 0.78, 0.34, 12, 32]} />
        <meshStandardMaterial
          color="#facc15"
          emissive="#f59e0b"
          emissiveIntensity={1.5}
          metalness={0.65}
          roughness={0.2}
        />
      </mesh>
      <mesh>
        <torusGeometry args={[sea.radius * 0.56, 0.12, 8, 24]} />
        <meshBasicMaterial color="#fef08a" transparent opacity={0.7} />
      </mesh>
    </group>
  );
}

/**
 * Level 3: Vast Shimmering Turquoise Ocean, Animated Wave Ripples,
 * Voyage's Glowing Golden Wind-Rope & Olive's Sunny Green Island Kingdom!
 */
function Level3Environment({
  simStateRef,
}: {
  simStateRef: React.RefObject<SimState>;
}) {
  const oceanRef = useRef<THREE.Mesh>(null);
  const ropeRef = useRef<THREE.Mesh>(null);
  const spellAuraRef = useRef<THREE.Mesh>(null);

  // Decorative ocean wave crests
  const waveCrests = useMemo(() => {
    const arr: Array<{ x: number; z: number; s: number }> = [];
    for (let i = 0; i < 42; i++) {
      arr.push({
        x: ((i * 37) % 110) - 55,
        z: 35 - i * 7.2,
        s: 2.2 + (i % 4) * 0.8,
      });
    }
    return arr;
  }, []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const sim = simStateRef.current;

    if (oceanRef.current) {
      oceanRef.current.position.y = Math.sin(t * 1.4) * 0.12;
    }

    // Update glowing golden wind-rope connecting Voyage to the Ship's bow!
    if (ropeRef.current) {
      if (sim.voyagePulling) {
        ropeRef.current.visible = true;
        const bowX = sim.playerX + Math.sin(sim.playerHeadingRad) * 4.2;
        const bowY = 1.65;
        const bowZ = sim.playerZ + Math.cos(sim.playerHeadingRad) * 4.2;
        const vx = sim.voyageX;
        const vy = sim.voyageY + 0.6;
        const vz = sim.voyageZ;

        const mx = (bowX + vx) * 0.5;
        const my = (bowY + vy) * 0.5;
        const mz = (bowZ + vz) * 0.5;
        const dx = vx - bowX;
        const dy = vy - bowY;
        const dz = vz - bowZ;
        const len = Math.max(0.2, Math.hypot(dx, dy, dz));

        ropeRef.current.position.set(mx, my, mz);
        ropeRef.current.scale.set(1, len, 1);
        const dir = new THREE.Vector3(dx / len, dy / len, dz / len);
        ropeRef.current.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      } else {
        ropeRef.current.visible = false;
      }
    }

    // Purple Queen-spell ring around Voyage until convinced
    if (spellAuraRef.current) {
      spellAuraRef.current.visible = !sim.voyageConvinced;
      spellAuraRef.current.position.set(sim.voyageX, sim.voyageY + 1.4, sim.voyageZ);
      spellAuraRef.current.rotation.y = t * 2.5;
      spellAuraRef.current.rotation.x = Math.PI / 2 + Math.sin(t * 2) * 0.2;
    }
  });

  const seaObstacles = simStateRef.current.seaObstacles;

  return (
    <group>
      {/* Vast shimmering turquoise 3D Ocean */}
      <mesh ref={oceanRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -120]} receiveShadow>
        <planeGeometry args={[280, 380]} />
        <meshStandardMaterial
          color="#0ea5e9"
          emissive="#0284c7"
          emissiveIntensity={0.22}
          roughness={0.22}
          metalness={0.18}
        />
      </mesh>
      {/* Shimmering turquoise-white wave ripple strips */}
      {waveCrests.map((w, idx) => (
        <mesh key={idx} rotation={[-Math.PI / 2, 0, 0]} position={[w.x, 0.06, w.z]}>
          <planeGeometry args={[w.s * 2.8, 0.35]} />
          <meshBasicMaterial color="#bae6fd" transparent opacity={0.45} />
        </mesh>
      ))}

      {/* Sea Obstacles (Rocks, Whirlpools, Cookie Crates, Truth Rings) */}
      {seaObstacles.map((sea) => (
        <SeaObstacleMesh key={sea.id} sea={sea} />
      ))}

      {/* Glowing Golden Wind-Rope connecting Voyage to Ship Bow when pulling! */}
      <mesh ref={ropeRef} visible={false}>
        <cylinderGeometry args={[0.2, 0.2, 1, 10]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#facc15"
          emissiveIntensity={2.0}
          transparent
          opacity={0.9}
        />
      </mesh>

      {/* Purple Queen-spell aura around Voyage until truth breaks the spell */}
      <mesh ref={spellAuraRef}>
        <torusGeometry args={[3.1, 0.18, 8, 24]} />
        <meshStandardMaterial
          color="#e879f9"
          emissive="#9333ea"
          emissiveIntensity={1.6}
          transparent
          opacity={0.72}
        />
      </mesh>

      {/* Olive's Sunny Green Island Kingdom ahead at z = -248! */}
      <group position={[0, 0, -248]}>
        {/* Golden sandy beach */}
        <mesh position={[0, 0.3, 0]} receiveShadow>
          <cylinderGeometry args={[32, 36, 1.0, 24]} />
          <meshStandardMaterial color="#fde68a" roughness={0.85} />
        </mesh>
        {/* Lush sunny emerald hills */}
        <mesh position={[0, 1.9, -2]} receiveShadow castShadow>
          <cylinderGeometry args={[24, 29, 3.0, 20]} />
          <meshStandardMaterial color="#22c55e" roughness={0.78} />
        </mesh>
        <mesh position={[-12, 3.4, -5]} castShadow>
          <sphereGeometry args={[7.5, 14, 10]} />
          <meshStandardMaterial color="#16a34a" roughness={0.8} />
        </mesh>
        <mesh position={[12, 3.4, -5]} castShadow>
          <sphereGeometry args={[7.5, 14, 10]} />
          <meshStandardMaterial color="#16a34a" roughness={0.8} />
        </mesh>

        {/* Welcoming Wooden Kingdom Pier */}
        <mesh position={[0, 0.65, 22]} castShadow receiveShadow>
          <boxGeometry args={[8.5, 0.6, 14]} />
          <meshStandardMaterial color="#92400e" roughness={0.82} />
        </mesh>

        {/* Fairytale White & Gold Castle of Olive's Kingdom! */}
        <group position={[0, 3.4, -4]}>
          {/* Central Keep */}
          <mesh position={[0, 4.5, 0]} castShadow receiveShadow>
            <boxGeometry args={[14, 9, 10]} />
            <meshStandardMaterial color="#fefce8" roughness={0.5} />
          </mesh>
          {/* Castle Gate Arch */}
          <mesh position={[0, 2.2, 5.1]}>
            <boxGeometry args={[4.2, 4.4, 0.5]} />
            <meshStandardMaterial color="#92400e" roughness={0.7} />
          </mesh>
          {/* 4 Castle Towers with Emerald/Gold Spires */}
          {[
            [-7.8, -4.5],
            [7.8, -4.5],
            [-7.8, 4.5],
            [7.8, 4.5],
          ].map(([tx, tz], idx) => (
            <group key={idx} position={[tx, 0, tz]}>
              <mesh position={[0, 6.2, 0]} castShadow>
                <cylinderGeometry args={[2.3, 2.6, 12.4, 12]} />
                <meshStandardMaterial color="#f8fafc" roughness={0.48} />
              </mesh>
              <mesh position={[0, 14.5, 0]} castShadow>
                <coneGeometry args={[2.9, 5.0, 12]} />
                <meshStandardMaterial color="#65a30d" roughness={0.45} />
              </mesh>
              <mesh position={[0, 17.6, 0]}>
                <boxGeometry args={[0.16, 1.4, 2.4]} />
                <meshStandardMaterial color="#facc15" emissive="#ca8a04" emissiveIntensity={0.35} />
              </mesh>
            </group>
          ))}
          {/* Central Tallest Royal Spire */}
          <mesh position={[0, 12.2, 0]} castShadow>
            <cylinderGeometry args={[2.8, 3.2, 7, 12]} />
            <meshStandardMaterial color="#fef9c3" roughness={0.42} />
          </mesh>
          <mesh position={[0, 18.2, 0]} castShadow>
            <coneGeometry args={[3.5, 6.2, 12]} />
            <meshStandardMaterial color="#eab308" metalness={0.55} roughness={0.28} />
          </mesh>
        </group>

        {/* Sunny Palm/Kingdom Trees */}
        {[-18, -14, 14, 18].map((tx, idx) => (
          <group key={idx} position={[tx, 2.8, 9 - Math.abs(tx) * 0.25]}>
            <mesh position={[0, 2.2, 0]} castShadow>
              <cylinderGeometry args={[0.38, 0.55, 4.4, 8]} />
              <meshStandardMaterial color="#78350f" roughness={0.85} />
            </mesh>
            <mesh position={[0, 4.8, 0]} castShadow>
              <sphereGeometry args={[2.1, 10, 8]} />
              <meshStandardMaterial color="#22c55e" roughness={0.72} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Bright Fluffy Daylight Clouds */}
      {[
        [-38, 28, -50],
        [42, 32, -95],
        [-32, 30, -155],
        [36, 34, -205],
      ].map(([cx, cy, cz], idx) => (
        <group key={idx} position={[cx, cy, cz]}>
          <mesh>
            <sphereGeometry args={[5.5, 10, 8]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.85} />
          </mesh>
          <mesh position={[4.5, -0.8, 0]}>
            <sphereGeometry args={[4.2, 10, 8]} />
            <meshBasicMaterial color="#f8fafc" transparent opacity={0.85} />
          </mesh>
          <mesh position={[-4.5, -0.8, 0]}>
            <sphereGeometry args={[4.2, 10, 8]} />
            <meshBasicMaterial color="#f8fafc" transparent opacity={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Level 4: 1:00 AM Starry Midnight Sky, Olive's Jet Overhead with Open Belly Trap Door,
 * ALL 50 Colorful Floating Fake Parachutes, Golden Wind Rings, Sweeping Palace Searchlights,
 * and Queen Violet's Palace Courtyard Landing Pad far below (y = 0)!
 */
function Level4Environment({
  simStateRef,
  graphicsQuality,
}: {
  simStateRef: React.RefObject<SimState>;
  graphicsQuality: GraphicsQuality;
}) {
  const jetRef = useRef<THREE.Group>(null);
  const fakeRefs = useRef<Array<THREE.Group | null>>([]);
  const searchlightRefs = useRef<Array<THREE.Mesh | null>>([]);
  const padPulseRef = useRef<THREE.Mesh>(null);

  // Starry midnight sky points
  const stars = useMemo(() => {
    const count = graphicsQuality === "high" ? 180 : 90;
    const arr: Array<[number, number, number, number]> = [];
    for (let i = 0; i < count; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const r = 52 + ((i * 17) % 38);
      const y = 18 + ((i * 29) % 135);
      arr.push([Math.cos(a) * r, y, Math.sin(a) * r, 0.22 + (i % 3) * 0.12]);
    }
    return arr;
  }, [graphicsQuality]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const sim = simStateRef.current;

    // Update Olive's Royal Jet overhead!
    if (jetRef.current) {
      jetRef.current.position.set(sim.jetX, sim.jetY, sim.jetZ);
      jetRef.current.rotation.z = Math.sin(t * 1.4) * 0.06;
    }

    // Update ALL 50 Colorful Fake Parachutes smoothly at 60 FPS!
    const fakes = sim.fakeParachutes;
    for (let i = 0; i < fakes.length; i++) {
      const grp = fakeRefs.current[i];
      if (!grp) continue;
      const fp = fakes[i];
      grp.position.set(fp.x, fp.y, fp.z);
      grp.rotation.z = Math.sin(t * 2.1 + fp.swayPhase) * 0.16;
      grp.rotation.x = Math.cos(t * 1.8 + fp.swayPhase) * 0.1;
    }

    // Update Sweeping Red Palace Searchlight cones shining UP from Palace Courtyard (y = 0)
    let slIdx = 0;
    for (let i = 0; i < sim.skyRings.length; i++) {
      const ring = sim.skyRings[i];
      if (ring.kind !== "searchlight") continue;
      const mesh = searchlightRefs.current[slIdx];
      slIdx++;
      if (!mesh) continue;

      const baseX = slIdx % 2 === 0 ? 12 : -12;
      const baseZ = slIdx <= 2 ? 12 : -12;
      const topX = ring.x;
      const topY = ring.y + 12;
      const topZ = ring.z;

      const mx = (baseX + topX) * 0.5;
      const my = topY * 0.5;
      const mz = (baseZ + topZ) * 0.5;
      const dx = topX - baseX;
      const dy = topY;
      const dz = topZ - baseZ;
      const len = Math.max(1, Math.hypot(dx, dy, dz));

      mesh.position.set(mx, my, mz);
      mesh.scale.set(1, len, 1);
      const dir = new THREE.Vector3(dx / len, dy / len, dz / len);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    }

    if (padPulseRef.current) {
      const s = 1 + Math.sin(t * 4) * 0.06;
      padPulseRef.current.scale.set(s, s, 1);
    }
  });

  const fakes = simStateRef.current.fakeParachutes;
  const rings = simStateRef.current.skyRings;
  const searchlights = rings.filter((r) => r.kind === "searchlight");
  const windRings = rings.filter((r) => r.kind === "wind_ring");

  return (
    <group>
      {/* Starry 1:00 AM Midnight Sky Stars */}
      {stars.map(([sx, sy, sz, sr], idx) => (
        <mesh key={idx} position={[sx, sy, sz]}>
          <sphereGeometry args={[sr, 6, 6]} />
          <meshBasicMaterial color={idx % 5 === 0 ? "#fde047" : "#f8fafc"} />
        </mesh>
      ))}

      {/* Glowing Crescent Moon high in the 1 AM Sky */}
      <group position={[-34, 142, -52]}>
        <mesh>
          <sphereGeometry args={[7.5, 16, 16]} />
          <meshBasicMaterial color="#fef9c3" />
        </mesh>
        <mesh position={[3.2, 1.2, 2.5]}>
          <sphereGeometry args={[6.8, 16, 16]} />
          <meshBasicMaterial color="#070b24" />
        </mesh>
      </group>

      {/* OLIVE'S SLEEK ROYAL JET cruising overhead with OPEN BELLY TRAP DOOR! */}
      <group ref={jetRef} position={[simStateRef.current.jetX, simStateRef.current.jetY, simStateRef.current.jetZ]}>
        {/* Sleek metallic fuselage aligned along +X flight direction */}
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <capsuleGeometry args={[1.65, 10.5, 8, 16]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.72} roughness={0.22} />
        </mesh>
        {/* Olive-gold royal racing stripe along fuselage */}
        <mesh position={[0, 0.15, 0]}>
          <boxGeometry args={[11.2, 0.42, 3.36]} />
          <meshStandardMaterial color="#65a30d" roughness={0.35} />
        </mesh>
        {/* Cockpit Canopy */}
        <mesh position={[4.2, 0.9, 0]} scale={[1.8, 0.75, 0.9]}>
          <sphereGeometry args={[1.2, 12, 10]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.6} roughness={0.15} />
        </mesh>
        {/* Swept Main Wings */}
        <mesh position={[0.4, -0.1, 0]} castShadow>
          <boxGeometry args={[3.6, 0.28, 14.5]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.68} roughness={0.25} />
        </mesh>
        {/* Wingtip Nav Lights (Red & Green) */}
        <mesh position={[0.2, 0, -7.25]}>
          <sphereGeometry args={[0.32, 8, 8]} />
          <meshBasicMaterial color="#ef4444" />
        </mesh>
        <mesh position={[0.2, 0, 7.25]}>
          <sphereGeometry args={[0.32, 8, 8]} />
          <meshBasicMaterial color="#22c55e" />
        </mesh>
        {/* Twin Tail Fins */}
        <mesh position={[-5.2, 1.5, -0.9]} rotation={[0.22, 0, 0.25]}>
          <boxGeometry args={[2.1, 2.8, 0.24]} />
          <meshStandardMaterial color="#eab308" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[-5.2, 1.5, 0.9]} rotation={[-0.22, 0, 0.25]}>
          <boxGeometry args={[2.1, 2.8, 0.24]} />
          <meshStandardMaterial color="#eab308" metalness={0.5} roughness={0.3} />
        </mesh>
        {/* Glowing Blue Jet Afterburners */}
        {[-0.85, 0.85].map((ez, idx) => (
          <mesh key={idx} position={[-6.8, -0.1, ez]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[0.62, 2.6, 10]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.85} />
          </mesh>
        ))}
        {/* OPEN BELLY TRAP DOOR + Warm Cabin Glow spilling out! */}
        <mesh position={[-0.8, -1.62, 0]}>
          <boxGeometry args={[3.8, 0.25, 2.1]} />
          <meshBasicMaterial color="#fef08a" />
        </mesh>
        {/* Left & Right Hinged Trap Door Flaps swung wide open! */}
        <mesh position={[-0.8, -2.25, -1.35]} rotation={[0.55, 0, 0]}>
          <boxGeometry args={[3.8, 0.16, 1.15]} />
          <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[-0.8, -2.25, 1.35]} rotation={[-0.55, 0, 0]}>
          <boxGeometry args={[3.8, 0.16, 1.15]} />
          <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.35} />
        </mesh>
      </group>

      {/* ALL 50 COLORFUL FLOATING FAKE PARACHUTES! */}
      {fakes.map((fp, idx) => (
        <group
          key={fp.id}
          ref={(el) => {
            fakeRefs.current[idx] = el;
          }}
          position={[fp.x, fp.y, fp.z]}
        >
          {/* Colorful Domed Canopy */}
          <mesh position={[0, 2.0, 0]} geometry={FAKE_CANOPY_GEO}>
            <meshStandardMaterial
              color={fp.color}
              emissive={fp.color}
              emissiveIntensity={0.25}
              side={THREE.DoubleSide}
              roughness={0.5}
            />
          </mesh>
          {/* Suspension Strings */}
          <mesh position={[-0.55, 1.12, 0]} rotation={[0, 0, -0.22]} geometry={FAKE_STRING_GEO}>
            <meshBasicMaterial color="#e2e8f0" />
          </mesh>
          <mesh position={[0.55, 1.12, 0]} rotation={[0, 0, 0.22]} geometry={FAKE_STRING_GEO}>
            <meshBasicMaterial color="#e2e8f0" />
          </mesh>
          {/* Cute Dangling Decoy Silhouette */}
          <mesh position={[0, -0.05, 0]} geometry={FAKE_DECOY_GEO}>
            <meshStandardMaterial color="#1e293b" roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* 8 Golden Wind Rings */}
      {windRings.map((ring) =>
        ring.collected ? null : (
          <group key={ring.id} position={[ring.x, ring.y, ring.z]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[ring.radius, 0.34, 12, 32]} />
              <meshStandardMaterial
                color="#facc15"
                emissive="#f59e0b"
                emissiveIntensity={1.6}
                metalness={0.6}
                roughness={0.2}
              />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <ringGeometry args={[ring.radius * 0.72, ring.radius * 0.92, 24]} />
              <meshBasicMaterial color="#fef08a" transparent opacity={0.25} side={THREE.DoubleSide} />
            </mesh>
          </group>
        )
      )}

      {/* 4 Sweeping Red Palace Searchlight Cones shining UP from y = 0! */}
      {searchlights.map((sl, idx) => (
        <mesh
          key={sl.id}
          ref={(el) => {
            searchlightRefs.current[idx] = el;
          }}
        >
          <cylinderGeometry args={[sl.radius, 0.75, 1, 14, 1, true]} />
          <meshBasicMaterial
            color="#ef4444"
            transparent
            opacity={0.24}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Queen Violet's Palace Courtyard far below at y = 0 with Glowing Landing Pad! */}
      <group position={[0, 0, 0]}>
        {/* Dark moonlit ground surrounding the palace */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.2, 0]} receiveShadow>
          <planeGeometry args={[180, 180]} />
          <meshStandardMaterial color="#0f172a" roughness={0.9} />
        </mesh>
        {/* Palace Courtyard stone floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[48, 48]} />
          <meshStandardMaterial color="#334155" roughness={0.75} />
        </mesh>
        {/* Bright Glowing Courtyard Landing Pad */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
          <circleGeometry args={[16, 32]} />
          <meshStandardMaterial
            color="#0284c7"
            emissive="#38bdf8"
            emissiveIntensity={0.65}
            roughness={0.4}
          />
        </mesh>
        <mesh ref={padPulseRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.14, 0]}>
          <ringGeometry args={[12.5, 15.8, 32]} />
          <meshBasicMaterial color="#fde047" transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.15, 0]}>
          <ringGeometry args={[5.5, 7.2, 28]} />
          <meshBasicMaterial color="#f8fafc" transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>

        {/* Palace Walls & 4 Purple Corner Spires framing the Courtyard */}
        {[
          [-24, -24],
          [24, -24],
          [-24, 24],
          [24, 24],
        ].map(([tx, tz], idx) => (
          <group key={idx} position={[tx, 0, tz]}>
            <mesh position={[0, 7, 0]}>
              <cylinderGeometry args={[3.0, 3.6, 14, 10]} />
              <meshStandardMaterial color="#1e1b4b" roughness={0.6} />
            </mesh>
            <mesh position={[0, 16.5, 0]}>
              <coneGeometry args={[3.8, 6.0, 10]} />
              <meshStandardMaterial
                color="#7e22ce"
                emissive="#581c87"
                emissiveIntensity={0.5}
              />
            </mesh>
          </group>
        ))}
        {/* Palace Walls connecting spires */}
        <mesh position={[0, 4.0, -24]}>
          <boxGeometry args={[48, 8, 2.2]} />
          <meshStandardMaterial color="#312e81" roughness={0.75} />
        </mesh>
        <mesh position={[-24, 4.0, 0]}>
          <boxGeometry args={[2.2, 8, 48]} />
          <meshStandardMaterial color="#312e81" roughness={0.75} />
        </mesh>
        <mesh position={[24, 4.0, 0]}>
          <boxGeometry args={[2.2, 8, 48]} />
          <meshStandardMaterial color="#312e81" roughness={0.75} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Level 5: Grand Moonlit & Torchlit Royal Palace Courtyard Boss Arena!
 */
function Level5Environment({
  simStateRef,
  graphicsQuality,
}: {
  simStateRef: React.RefObject<SimState>;
  graphicsQuality: GraphicsQuality;
}) {
  const highQ = graphicsQuality === "high";
  const sim = simStateRef.current;
  const showCrownPedestal = sim.stepIndex >= 2 && !sim.crownGrabbed;

  const tiles = useMemo(() => {
    const arr: Array<{ x: number; z: number; dark: boolean }> = [];
    for (let gx = -6; gx <= 6; gx++) {
      for (let gz = -6; gz <= 6; gz++) {
        arr.push({ x: gx * 4, z: gz * 4, dark: (gx + gz) % 2 === 0 });
      }
    }
    return arr;
  }, []);

  return (
    <group>
      {/* Grand Moonlit Royal Courtyard Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[56, 56]} />
        <meshStandardMaterial color="#1e293b" roughness={0.55} />
      </mesh>
      {tiles.map((t, idx) => (
        <mesh
          key={idx}
          position={[t.x, 0.005, t.z]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[3.9, 3.9]} />
          <meshStandardMaterial
            color={t.dark ? "#334155" : "#475569"}
            roughness={0.52}
          />
        </mesh>
      ))}
      {/* Center Royal Purple Arena Carpet */}
      <mesh position={[0, 0.02, -4]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[7.5, 32]} />
        <meshStandardMaterial color="#581c87" roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.025, -4]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[7.2, 7.8, 32]} />
        <meshStandardMaterial color="#facc15" metalness={0.6} roughness={0.28} />
      </mesh>

      {/* Grand Moonlit Palace Facade behind arena */}
      <mesh position={[0, 4.5, -25.5]} castShadow receiveShadow>
        <boxGeometry args={[52, 9, 2.0]} />
        <meshStandardMaterial color="#1e1b4b" roughness={0.72} />
      </mesh>
      <mesh position={[-25.5, 3.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.0, 7, 52]} />
        <meshStandardMaterial color="#1e1b4b" roughness={0.72} />
      </mesh>
      <mesh position={[25.5, 3.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.0, 7, 52]} />
        <meshStandardMaterial color="#1e1b4b" roughness={0.72} />
      </mesh>
      {/* Glowing Crescent Moon & Palace Spires */}
      <mesh position={[22, 30, -45]}>
        <sphereGeometry args={[4.5, 16, 16]} />
        <meshBasicMaterial color="#fef9c3" />
      </mesh>
      {[-22, 0, 22].map((sx, idx) => (
        <group key={idx} position={[sx, 9, -25.5]}>
          <mesh position={[0, 3.2, 0]} castShadow>
            <coneGeometry args={[3.2, 6.4, 8]} />
            <meshStandardMaterial color="#7e22ce" emissive="#4c1d95" emissiveIntensity={0.4} />
          </mesh>
        </group>
      ))}

      {/* Crown Pedestal rises cleanly at (0, 0, -4) once Queen Violet is defeated! */}
      {showCrownPedestal && (
        <CrownPedestal position={[0, 0, -4]} showCrown={!sim.crownGrabbed} />
      )}

      {/* Perimeter Torches */}
      <RoyalTorch position={[-22, 0, 18]} highQuality={highQ} />
      <RoyalTorch position={[22, 0, 18]} highQuality={highQ} />
      <RoyalTorch position={[-22, 0, -18]} highQuality={highQ} />
      <RoyalTorch position={[22, 0, -18]} highQuality={highQ} />
      <RoyalTorch position={[-10, 0, -23.5]} highQuality={false} />
      <RoyalTorch position={[10, 0, -23.5]} highQuality={false} />
    </group>
  );
}

/**
 * Pooled 60 FPS renderer for active Cookie Bombs & Queen Violet's Purple Orbs!
 */
function CookieBombPool({
  simStateRef,
}: {
  simStateRef: React.RefObject<SimState>;
}) {
  const cookieRefs = useRef<Array<THREE.Group | null>>([]);
  const orbRefs = useRef<Array<THREE.Group | null>>([]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const bombs = simStateRef.current.bombs;

    for (let i = 0; i < MAX_BOMB_POOL; i++) {
      const cGrp = cookieRefs.current[i];
      const oGrp = orbRefs.current[i];
      const bomb = bombs[i];

      if (!bomb) {
        if (cGrp) cGrp.visible = false;
        if (oGrp) oGrp.visible = false;
        continue;
      }

      if (bomb.fromEnemy) {
        if (cGrp) cGrp.visible = false;
        if (oGrp) {
          oGrp.visible = true;
          oGrp.position.set(bomb.x, bomb.y, bomb.z);
          oGrp.rotation.y = t * 6;
          oGrp.rotation.x = t * 4;
        }
      } else {
        if (oGrp) oGrp.visible = false;
        if (cGrp) {
          cGrp.visible = true;
          cGrp.position.set(bomb.x, bomb.y, bomb.z);
          cGrp.rotation.y = t * 10 + bomb.id;
          cGrp.rotation.x = t * 7;
        }
      }
    }
  });

  return (
    <group>
      {Array.from({ length: MAX_BOMB_POOL }).map((_, i) => (
        <group key={i}>
          {/* Chunky 3D Chocolate-Chip Cookie Bomb */}
          <group
            ref={(el) => {
              cookieRefs.current[i] = el;
            }}
            visible={false}
          >
            <mesh castShadow>
              <cylinderGeometry args={[0.42, 0.42, 0.16, 14]} />
              <meshStandardMaterial color="#d97706" roughness={0.78} />
            </mesh>
            {[
              [0.16, 0.09, 0.08],
              [-0.18, 0.09, 0.12],
              [0.04, 0.09, -0.2],
              [-0.14, 0.09, -0.12],
              [0.2, 0.09, -0.14],
              [0, 0.09, 0.18],
            ].map(([cx, cy, cz], cIdx) => (
              <mesh key={cIdx} position={[cx, cy, cz]}>
                <sphereGeometry args={[0.072, 6, 6]} />
                <meshStandardMaterial color="#3b1d0a" roughness={0.45} />
              </mesh>
            ))}
            {/* Sizzling bright fuse spark on top */}
            <mesh position={[0, 0.2, 0]}>
              <octahedronGeometry args={[0.14, 0]} />
              <meshBasicMaterial color="#fef08a" />
            </mesh>
          </group>

          {/* Queen Violet's Crackling Purple Energy Orb */}
          <group
            ref={(el) => {
              orbRefs.current[i] = el;
            }}
            visible={false}
          >
            <mesh>
              <sphereGeometry args={[0.45, 12, 12]} />
              <meshStandardMaterial
                color="#e879f9"
                emissive="#a855f7"
                emissiveIntensity={2.2}
              />
            </mesh>
            <mesh rotation={[Math.PI / 3, 0, 0]}>
              <torusGeometry args={[0.64, 0.08, 6, 16]} />
              <meshBasicMaterial color="#f0abfc" />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

/**
 * Pooled 60 FPS renderer for juicy Explosion FX (cookie crumbs, sparks, magic, splash, heart)!
 */
function ExplosionPool({
  simStateRef,
}: {
  simStateRef: React.RefObject<SimState>;
}) {
  const groupRefs = useRef<Array<THREE.Group | null>>([]);
  const coreMatRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const ringMatRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);

  useFrame(() => {
    const explosions = simStateRef.current.explosions;

    for (let i = 0; i < MAX_EXPLOSION_POOL; i++) {
      const grp = groupRefs.current[i];
      if (!grp) continue;
      const exp = explosions[i];
      if (!exp) {
        grp.visible = false;
        continue;
      }

      const progress = Math.min(1, exp.age / Math.max(0.05, exp.maxAge));
      const scale = Math.max(0.1, exp.radius * (0.35 + progress * 0.9));
      const alpha = Math.max(0, 1 - progress);

      grp.visible = true;
      grp.position.set(exp.x, exp.y, exp.z);
      grp.scale.setScalar(scale);
      grp.rotation.y = progress * 5.0;

      const cMat = coreMatRefs.current[i];
      if (cMat) {
        cMat.color.set(exp.color);
        cMat.opacity = alpha * 0.75;
      }
      const rMat = ringMatRefs.current[i];
      if (rMat) {
        rMat.color.set(exp.kind === "cookie" ? "#fde047" : exp.color);
        rMat.opacity = alpha * 0.9;
      }
    }
  });

  const crumbDirs: Array<[number, number, number]> = [
    [0.7, 0.4, 0.2],
    [-0.7, 0.5, -0.2],
    [0.2, 0.6, -0.7],
    [-0.3, 0.4, 0.7],
    [0.5, -0.2, 0.5],
    [-0.5, -0.1, -0.5],
  ];

  return (
    <group>
      {Array.from({ length: MAX_EXPLOSION_POOL }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            groupRefs.current[i] = el;
          }}
          visible={false}
        >
          {/* Expanding core flash */}
          <mesh>
            <sphereGeometry args={[0.68, 12, 10]} />
            <meshBasicMaterial
              ref={(el) => {
                coreMatRefs.current[i] = el;
              }}
              color="#f59e0b"
              transparent
              opacity={0.7}
              depthWrite={false}
            />
          </mesh>
          {/* Expanding shockwave ring */}
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.72, 1.05, 20]} />
            <meshBasicMaterial
              ref={(el) => {
                ringMatRefs.current[i] = el;
              }}
              color="#fde047"
              transparent
              opacity={0.85}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          {/* Flying cookie crumbs & spark shards */}
          {crumbDirs.map(([dx, dy, dz], cIdx) => (
            <mesh key={cIdx} position={[dx, dy, dz]}>
              <dodecahedronGeometry args={[0.16, 0]} />
              <meshBasicMaterial color={cIdx % 2 === 0 ? "#fde047" : "#92400e"} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/**
 * Floating pulsing 3D Goal Beacon Arrow above (goalX, goalY, goalZ)
 * so the player ALWAYS knows immediately where to head next!
 */
function GoalBeaconArrow({
  simStateRef,
}: {
  simStateRef: React.RefObject<SimState>;
}) {
  const beaconRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const sim = simStateRef.current;
    const t = state.clock.elapsedTime;
    if (beaconRef.current) {
      beaconRef.current.visible = sim.phase === "playing";
      beaconRef.current.position.set(
        sim.goalX,
        sim.goalY + 2.3 + Math.sin(t * 4.2) * 0.42,
        sim.goalZ
      );
      beaconRef.current.rotation.y = t * 2.2;
    }
    if (ringRef.current) {
      ringRef.current.visible = sim.phase === "playing";
      const s = 1 + Math.sin(t * 5) * 0.16;
      ringRef.current.position.set(sim.goalX, Math.max(0.12, sim.goalY - 1.3), sim.goalZ);
      ringRef.current.scale.set(s, s, 1);
    }
  });

  return (
    <group>
      <group ref={beaconRef}>
        {/* Downward pointing golden beacon arrow */}
        <mesh position={[0, -0.35, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.56, 0.92, 6]} />
          <meshStandardMaterial
            color="#fde047"
            emissive="#f59e0b"
            emissiveIntensity={1.6}
          />
        </mesh>
        <mesh position={[0, 0.42, 0]}>
          <cylinderGeometry args={[0.22, 0.22, 0.72, 8]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#0284c7"
            emissiveIntensity={1.4}
          />
        </mesh>
      </group>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.95, 1.35, 24]} />
        <meshBasicMaterial color="#fde047" transparent opacity={0.68} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/**
 * Master LevelWorlds3D renderer for Levels 1–5 + shared obstacles, Cookie Bombs, Explosions & Goal Beacon.
 */
export function LevelWorlds3D({
  simStateRef,
  levelId,
  graphicsQuality,
  visualTick,
}: LevelWorldsProps) {
  // Reference visualTick so TypeScript knows it intentionally triggers obstacle/state re-reads
  void visualTick;
  const obstacles = simStateRef.current.obstacles;

  return (
    <group>
      {levelId === 1 && (
        <Level1Environment simStateRef={simStateRef} graphicsQuality={graphicsQuality} />
      )}
      {levelId === 2 && <Level2Environment simStateRef={simStateRef} />}
      {levelId === 3 && <Level3Environment simStateRef={simStateRef} />}
      {levelId === 4 && (
        <Level4Environment simStateRef={simStateRef} graphicsQuality={graphicsQuality} />
      )}
      {levelId === 5 && (
        <Level5Environment simStateRef={simStateRef} graphicsQuality={graphicsQuality} />
      )}

      {/* Dynamic World Obstacles (walls, jail bars with saw sparks, pillars, crates, throne, security towers) */}
      {obstacles.map((obs) => (
        <ObstacleMesh key={obs.id} obs={obs} levelId={levelId} />
      ))}

      {/* Active Cookie Bombs & Purple Magic Orbs */}
      <CookieBombPool simStateRef={simStateRef} />

      {/* Expanding Juicy Explosion FX */}
      <ExplosionPool simStateRef={simStateRef} />

      {/* Pulsing Floating Goal Beacon Arrow */}
      <GoalBeaconArrow simStateRef={simStateRef} />
    </group>
  );
}
