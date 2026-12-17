import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three/webgpu";
import type { CharacterId } from "../types";

export interface CharacterModelProps {
  character: CharacterId;
  walkCycle?: number;
  sawing?: boolean;
  stunned?: boolean;
  hasCrown?: boolean;
  scale?: number;
}

/**
 * Spinning golden stars orbiting above a dazed/stunned character's head.
 */
function StunStars({ height = 2.05 }: { height?: number }) {
  const orbitRef = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (orbitRef.current) {
      orbitRef.current.rotation.y += delta * 4.2;
    }
  });

  return (
    <group ref={orbitRef} position={[0, height, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.48, 0.025, 8, 24]} />
        <meshStandardMaterial
          color="#fde047"
          emissive="#facc15"
          emissiveIntensity={0.8}
        />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const angle = (i * Math.PI) / 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(angle) * 0.48, Math.sin(angle * 2) * 0.08, Math.sin(angle) * 0.48]}
            rotation={[0, angle, Math.PI / 4]}
          >
            <octahedronGeometry args={[0.12, 0]} />
            <meshStandardMaterial
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={1.1}
            />
          </mesh>
        );
      })}
    </group>
  );
}

/**
 * Reusable shiny 3D golden royal crown (used for Olive, King, and Queen Violet).
 */
function RoyalCrown({
  position = [0, 1.82, 0],
  rotation = [0, 0, 0],
  scale = 1,
  bandColor = "#facc15",
  gemColor = "#22c55e",
  spiky = false,
}: {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  bandColor?: string;
  gemColor?: string;
  spiky?: boolean;
}) {
  const spikeCount = spiky ? 6 : 5;
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh castShadow>
        <cylinderGeometry args={[0.25, 0.22, 0.16, 12]} />
        <meshStandardMaterial color={bandColor} metalness={0.75} roughness={0.22} />
      </mesh>
      {Array.from({ length: spikeCount }).map((_, i) => {
        const a = (i / spikeCount) * Math.PI * 2;
        const h = spiky ? 0.34 : 0.2;
        return (
          <group key={i} position={[Math.sin(a) * 0.21, 0.08 + h * 0.45, Math.cos(a) * 0.21]}>
            <mesh castShadow>
              <coneGeometry args={[spiky ? 0.065 : 0.075, h, 4]} />
              <meshStandardMaterial color={bandColor} metalness={0.78} roughness={0.2} />
            </mesh>
            <mesh position={[0, h * 0.5, 0]}>
              <sphereGeometry args={[0.042, 8, 8]} />
              <meshStandardMaterial
                color={gemColor}
                emissive={gemColor}
                emissiveIntensity={0.75}
              />
            </mesh>
          </group>
        );
      })}
      <mesh position={[0, 0.04, 0.23]}>
        <octahedronGeometry args={[0.065, 0]} />
        <meshStandardMaterial
          color={gemColor}
          emissive={gemColor}
          emissiveIntensity={0.95}
        />
      </mesh>
    </group>
  );
}

/**
 * Animated gleaming silver toothed saw for Snowflake when cutting prison bars.
 */
function SilverSaw() {
  const sawRef = useRef<THREE.Group>(null);
  const sparkRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (sawRef.current) {
      sawRef.current.position.z = 0.52 + Math.sin(t * 28) * 0.2;
      sawRef.current.rotation.x = Math.sin(t * 28) * 0.08;
    }
    if (sparkRef.current) {
      const pulse = 0.7 + Math.abs(Math.sin(t * 36)) * 0.9;
      sparkRef.current.scale.setScalar(pulse);
    }
  });

  return (
    <group ref={sawRef} position={[0.44, 0.72, 0.52]}>
      {/* Wooden D-handle */}
      <mesh position={[0, 0, -0.18]} castShadow>
        <boxGeometry args={[0.09, 0.24, 0.22]} />
        <meshStandardMaterial color="#92400e" roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.07, -0.26]}>
        <boxGeometry args={[0.09, 0.06, 0.1]} />
        <meshStandardMaterial color="#78350f" roughness={0.75} />
      </mesh>
      {/* Gleaming silver steel blade */}
      <mesh position={[0, 0.02, 0.34]} castShadow>
        <boxGeometry args={[0.032, 0.16, 0.88]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.88} roughness={0.16} />
      </mesh>
      {/* Jagged saw teeth along bottom edge */}
      {[-0.02, 0.1, 0.22, 0.34, 0.46, 0.58, 0.7].map((zOff, idx) => (
        <mesh key={idx} position={[0, -0.09, zOff]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.048, 0.09, 3]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} />
        </mesh>
      ))}
      {/* Hot cutting spark glow at blade tip */}
      <mesh ref={sparkRef} position={[0, -0.04, 0.76]}>
        <dodecahedronGeometry args={[0.1, 0]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#f97316"
          emissiveIntensity={2.2}
          transparent
          opacity={0.9}
        />
      </mesh>
    </group>
  );
}

/**
 * Helper for standard cute eyes facing +Z.
 */
function CuteEyes({
  y = 1.32,
  z = 0.31,
  spacing = 0.15,
  irisColor = "#111827",
  emissive = "#000000",
  emissiveIntensity = 0,
  eyeScale = 1,
}: {
  y?: number;
  z?: number;
  spacing?: number;
  irisColor?: string;
  emissive?: string;
  emissiveIntensity?: number;
  eyeScale?: number;
}) {
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * spacing, y, z]} scale={eyeScale}>
          {/* White sclera */}
          <mesh>
            <sphereGeometry args={[0.082, 10, 10]} />
            <meshStandardMaterial color="#ffffff" roughness={0.2} />
          </mesh>
          {/* Colored iris */}
          <mesh position={[0, 0, 0.035]}>
            <sphereGeometry args={[0.062, 10, 10]} />
            <meshStandardMaterial
              color={irisColor}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
              roughness={0.15}
            />
          </mesh>
          {/* Dark pupil */}
          <mesh position={[0, 0, 0.064]}>
            <sphereGeometry args={[0.036, 8, 8]} />
            <meshStandardMaterial color="#09090b" roughness={0.1} />
          </mesh>
          {/* Bright sparkle catchlight */}
          <mesh position={[side * 0.022, 0.028, 0.082]}>
            <sphereGeometry args={[0.018, 6, 6]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Snowflake — Grey Husky with crisp white belly/face-mask/snout, pointy pink-inside ears,
 * icy-blue eyes, sky-blue bandana, fluffy curled husky tail, animated legs & optional Silver Saw!
 */
function HuskySnowflake({
  walkCycle,
  sawing,
}: {
  walkCycle: number;
  sawing: boolean;
}) {
  const legL = useRef<THREE.Mesh>(null);
  const legR = useRef<THREE.Mesh>(null);
  const armL = useRef<THREE.Mesh>(null);
  const armR = useRef<THREE.Mesh>(null);
  const tailRef = useRef<THREE.Group>(null);
  const cycleRef = useRef(walkCycle);
  cycleRef.current = walkCycle;

  useFrame((state) => {
    const swing = Math.sin(cycleRef.current) * 0.55;
    if (legL.current) legL.current.rotation.x = swing;
    if (legR.current) legR.current.rotation.x = -swing;
    if (armL.current) armL.current.rotation.x = -swing * 0.8;
    if (armR.current) armR.current.rotation.x = sawing ? -0.9 : swing * 0.8;
    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 5 + cycleRef.current) * 0.24;
    }
  });

  return (
    <group>
      {/* Grey Husky Torso */}
      <mesh position={[0, 0.68, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.31, 0.34, 8, 14]} />
        <meshStandardMaterial color="#7b8794" roughness={0.72} />
      </mesh>
      {/* Crisp White Husky Belly & Chest */}
      <mesh position={[0, 0.64, 0.14]} scale={[0.82, 0.92, 0.72]} castShadow>
        <sphereGeometry args={[0.3, 12, 12]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.75} />
      </mesh>
      {/* Sky-blue Bandana around neck */}
      <mesh position={[0, 0.98, 0.02]} rotation={[0.14, 0, 0]} castShadow>
        <torusGeometry args={[0.25, 0.075, 8, 16]} />
        <meshStandardMaterial color="#38bdf8" roughness={0.45} />
      </mesh>
      {/* Bandana front triangle */}
      <mesh position={[0, 0.86, 0.29]} rotation={[0.25, 0, Math.PI]} castShadow>
        <coneGeometry args={[0.18, 0.24, 3]} />
        <meshStandardMaterial color="#0ea5e9" roughness={0.45} />
      </mesh>
      {/* Bandana knot tails at back */}
      <mesh position={[-0.08, 0.92, -0.29]} rotation={[-0.5, 0.2, 0.35]}>
        <boxGeometry args={[0.07, 0.22, 0.04]} />
        <meshStandardMaterial color="#38bdf8" roughness={0.45} />
      </mesh>
      <mesh position={[0.08, 0.9, -0.28]} rotation={[-0.55, -0.2, -0.35]}>
        <boxGeometry args={[0.07, 0.2, 0.04]} />
        <meshStandardMaterial color="#0284c7" roughness={0.45} />
      </mesh>

      {/* Grey Husky Head */}
      <group position={[0, 1.32, 0.04]}>
        <mesh castShadow>
          <sphereGeometry args={[0.36, 16, 14]} />
          <meshStandardMaterial color="#7b8794" roughness={0.7} />
        </mesh>
        {/* White Husky Face Mask & Cheeks */}
        <mesh position={[0, -0.06, 0.15]} scale={[0.92, 0.82, 0.76]}>
          <sphereGeometry args={[0.31, 14, 12]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.72} />
        </mesh>
        {/* Crisp White Husky Snout */}
        <mesh position={[0, -0.09, 0.34]} scale={[1, 0.8, 1.15]} castShadow>
          <sphereGeometry args={[0.15, 12, 10]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.68} />
        </mesh>
        {/* Shiny Black Nose */}
        <mesh position={[0, -0.03, 0.49]}>
          <sphereGeometry args={[0.06, 10, 8]} />
          <meshStandardMaterial color="#111827" roughness={0.2} />
        </mesh>
        {/* Cute Husky Eyebrow Dots */}
        <mesh position={[-0.12, 0.16, 0.31]}>
          <sphereGeometry args={[0.045, 8, 8]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
        <mesh position={[0.12, 0.16, 0.31]}>
          <sphereGeometry args={[0.045, 8, 8]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
        {/* Bright Icy-Blue Eyes */}
        <CuteEyes y={0.03} z={0.29} spacing={0.14} irisColor="#38bdf8" emissive="#0284c7" emissiveIntensity={0.25} />
        {/* Upright Pointy Husky Ears with Pink Insides */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.21, 0.34, -0.02]} rotation={[0.08, 0, -side * 0.2]}>
            <mesh castShadow>
              <coneGeometry args={[0.13, 0.34, 4]} />
              <meshStandardMaterial color="#64748b" roughness={0.72} />
            </mesh>
            <mesh position={[0, -0.02, 0.055]} scale={[0.62, 0.72, 0.45]}>
              <coneGeometry args={[0.12, 0.3, 4]} />
              <meshStandardMaterial color="#fbcfe8" roughness={0.65} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Fluffy Curled-Up Grey + White Husky Tail */}
      <group ref={tailRef} position={[0, 0.58, -0.28]}>
        <mesh position={[0, 0.12, -0.14]} rotation={[-0.65, 0, 0]} castShadow>
          <capsuleGeometry args={[0.11, 0.28, 6, 10]} />
          <meshStandardMaterial color="#7b8794" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.34, -0.16]} rotation={[0.45, 0, 0]} castShadow>
          <sphereGeometry args={[0.15, 10, 10]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.8} />
        </mesh>
      </group>

      {/* Animated Legs & Arms with White Paws */}
      <mesh ref={legL} position={[-0.16, 0.24, 0]} castShadow>
        <capsuleGeometry args={[0.095, 0.26, 6, 10]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.72} />
      </mesh>
      <mesh ref={legR} position={[0.16, 0.24, 0]} castShadow>
        <capsuleGeometry args={[0.095, 0.26, 6, 10]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.72} />
      </mesh>
      <mesh ref={armL} position={[-0.36, 0.72, 0.05]} rotation={[0, 0, 0.22]} castShadow>
        <capsuleGeometry args={[0.08, 0.26, 6, 10]} />
        <meshStandardMaterial color="#7b8794" roughness={0.72} />
      </mesh>
      <mesh ref={armR} position={[0.36, 0.72, 0.05]} rotation={[0, 0, -0.22]} castShadow>
        <capsuleGeometry args={[0.08, 0.26, 6, 10]} />
        <meshStandardMaterial color="#7b8794" roughness={0.72} />
      </mesh>

      {sawing && <SilverSaw />}
    </group>
  );
}

/**
 * Sparks & Speed — Bright electric yellow Pikachu with long black-tipped ears,
 * red electric cheeks, zig-zag lightning-bolt tail (plus bright-blue speed scarf for Speed!).
 */
function PikachuModel({
  walkCycle,
  hasBlueScarf,
}: {
  walkCycle: number;
  hasBlueScarf: boolean;
}) {
  const footL = useRef<THREE.Mesh>(null);
  const footR = useRef<THREE.Mesh>(null);
  const tailRef = useRef<THREE.Group>(null);
  const cycleRef = useRef(walkCycle);
  cycleRef.current = walkCycle;

  useFrame((state) => {
    const s = Math.sin(cycleRef.current) * 0.5;
    if (footL.current) footL.current.rotation.x = s;
    if (footR.current) footR.current.rotation.x = -s;
    if (tailRef.current) {
      tailRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 6 + cycleRef.current) * 0.22;
    }
  });

  const bodyColor = hasBlueScarf ? "#fde047" : "#facc15";

  return (
    <group>
      {/* Plump Electric Yellow Body */}
      <mesh position={[0, 0.58, 0]} scale={[1.02, 1.08, 0.94]} castShadow receiveShadow>
        <sphereGeometry args={[0.36, 16, 14]} />
        <meshStandardMaterial color={bodyColor} roughness={0.55} />
      </mesh>
      {/* Two Classic Brown Back Stripes */}
      <mesh position={[0, 0.66, -0.31]} rotation={[0.1, 0, 0]}>
        <boxGeometry args={[0.38, 0.08, 0.06]} />
        <meshStandardMaterial color="#78350f" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.48, -0.32]} rotation={[-0.1, 0, 0]}>
        <boxGeometry args={[0.34, 0.08, 0.06]} />
        <meshStandardMaterial color="#78350f" roughness={0.7} />
      </mesh>

      {/* Speed's Cool Bright-Blue Speed Scarf */}
      {hasBlueScarf && (
        <group>
          <mesh position={[0, 0.9, 0.02]} rotation={[0.1, 0, 0]} castShadow>
            <torusGeometry args={[0.26, 0.075, 8, 16]} />
            <meshStandardMaterial color="#2563eb" roughness={0.4} />
          </mesh>
          <mesh position={[-0.1, 0.86, -0.38]} rotation={[0.45, 0.15, 0.12]} castShadow>
            <boxGeometry args={[0.12, 0.05, 0.44]} />
            <meshStandardMaterial color="#2563eb" roughness={0.4} />
          </mesh>
          <mesh position={[0.1, 0.81, -0.34]} rotation={[0.35, -0.15, -0.1]} castShadow>
            <boxGeometry args={[0.1, 0.05, 0.36]} />
            <meshStandardMaterial color="#1d4ed8" roughness={0.4} />
          </mesh>
        </group>
      )}

      {/* Rounded Pikachu Head */}
      <group position={[0, 1.16, 0.03]}>
        <mesh castShadow>
          <sphereGeometry args={[0.33, 16, 14]} />
          <meshStandardMaterial color={bodyColor} roughness={0.55} />
        </mesh>
        {/* Bright Red Circular Electric Cheeks */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.22, -0.07, 0.24]}>
            <sphereGeometry args={[0.085, 10, 10]} />
            <meshStandardMaterial
              color="#ef4444"
              emissive="#dc2626"
              emissiveIntensity={0.35}
              roughness={0.35}
            />
          </mesh>
        ))}
        {/* Cute Dark Eyes */}
        <CuteEyes y={0.04} z={0.26} spacing={0.14} irisColor="#18181b" eyeScale={0.95} />
        {/* Tiny Nose */}
        <mesh position={[0, -0.03, 0.33]}>
          <sphereGeometry args={[0.032, 8, 8]} />
          <meshStandardMaterial color="#18181b" />
        </mesh>
        {/* Long Pointy Yellow Ears with Crisp Black Tips */}
        {[-1, 1].map((side) => (
          <group
            key={side}
            position={[side * 0.2, 0.32, -0.02]}
            rotation={[0.05, 0, -side * (hasBlueScarf ? 0.46 : 0.34)]}
          >
            <mesh position={[0, 0.16, 0]} castShadow>
              <cylinderGeometry args={[0.052, 0.082, 0.34, 10]} />
              <meshStandardMaterial color={bodyColor} roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.41, 0]} castShadow>
              <coneGeometry args={[0.056, 0.2, 10]} />
              <meshStandardMaterial color="#18181b" roughness={0.5} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Jagged Lightning-Bolt Zig-Zag Tail */}
      <group ref={tailRef} position={[0, 0.5, -0.32]}>
        {/* Brown tail base */}
        <mesh position={[0, 0.06, -0.1]} rotation={[-0.6, 0, 0]} castShadow>
          <boxGeometry args={[0.06, 0.22, 0.08]} />
          <meshStandardMaterial color="#78350f" roughness={0.65} />
        </mesh>
        {/* Zig 1 */}
        <mesh position={[0, 0.22, -0.22]} rotation={[0.45, 0, 0]} castShadow>
          <boxGeometry args={[0.055, 0.26, 0.11]} />
          <meshStandardMaterial color={bodyColor} emissive="#eab308" emissiveIntensity={0.2} />
        </mesh>
        {/* Zag 2 */}
        <mesh position={[0, 0.42, -0.32]} rotation={[-0.5, 0, 0]} castShadow>
          <boxGeometry args={[0.055, 0.3, 0.15]} />
          <meshStandardMaterial color={bodyColor} emissive="#eab308" emissiveIntensity={0.25} />
        </mesh>
        {/* Big Lightning Paddle Tip */}
        <mesh position={[0, 0.68, -0.45]} rotation={[0.25, 0, 0]} castShadow>
          <boxGeometry args={[0.06, 0.38, 0.24]} />
          <meshStandardMaterial color={bodyColor} emissive="#facc15" emissiveIntensity={0.3} />
        </mesh>
      </group>

      {/* Little Arms & Feet */}
      <mesh position={[-0.31, 0.65, 0.14]} rotation={[0.3, 0, 0.45]} castShadow>
        <capsuleGeometry args={[0.065, 0.16, 6, 8]} />
        <meshStandardMaterial color={bodyColor} />
      </mesh>
      <mesh position={[0.31, 0.65, 0.14]} rotation={[0.3, 0, -0.45]} castShadow>
        <capsuleGeometry args={[0.065, 0.16, 6, 8]} />
        <meshStandardMaterial color={bodyColor} />
      </mesh>
      <mesh ref={footL} position={[-0.16, 0.16, 0.06]} castShadow>
        <capsuleGeometry args={[0.08, 0.16, 6, 8]} />
        <meshStandardMaterial color={bodyColor} />
      </mesh>
      <mesh ref={footR} position={[0.16, 0.16, 0.06]} castShadow>
        <capsuleGeometry args={[0.08, 0.16, 6, 8]} />
        <meshStandardMaterial color={bodyColor} />
      </mesh>
    </group>
  );
}

/**
 * Cream Puff — Warm creamy-orange Fox with pointed muzzle, white chest & cheeks,
 * dark-tipped pointy fox ears, and big fluffy white-tipped fox tail.
 */
function FoxCreamPuff({ walkCycle }: { walkCycle: number }) {
  const legL = useRef<THREE.Mesh>(null);
  const legR = useRef<THREE.Mesh>(null);
  const tailRef = useRef<THREE.Group>(null);
  const cycleRef = useRef(walkCycle);
  cycleRef.current = walkCycle;

  useFrame((state) => {
    const s = Math.sin(cycleRef.current) * 0.5;
    if (legL.current) legL.current.rotation.x = s;
    if (legR.current) legR.current.rotation.x = -s;
    if (tailRef.current) {
      tailRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 4.5 + cycleRef.current) * 0.28;
    }
  });

  return (
    <group>
      {/* Creamy-Orange Fox Body */}
      <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.28, 0.32, 8, 12]} />
        <meshStandardMaterial color="#fb923c" roughness={0.68} />
      </mesh>
      {/* Fluffy White Chest Bib */}
      <mesh position={[0, 0.65, 0.16]} scale={[0.85, 0.9, 0.7]}>
        <sphereGeometry args={[0.24, 12, 12]} />
        <meshStandardMaterial color="#fff7ed" roughness={0.78} />
      </mesh>

      {/* Pointed Fox Head */}
      <group position={[0, 1.2, 0.04]}>
        <mesh scale={[1.05, 0.94, 1]} castShadow>
          <sphereGeometry args={[0.32, 14, 12]} />
          <meshStandardMaterial color="#fb923c" roughness={0.68} />
        </mesh>
        {/* White Cheek Fluffs */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.22, -0.08, 0.14]} scale={[1.1, 0.75, 0.8]}>
            <sphereGeometry args={[0.14, 10, 8]} />
            <meshStandardMaterial color="#fff7ed" roughness={0.78} />
          </mesh>
        ))}
        {/* Pointed Fox Muzzle */}
        <mesh position={[0, -0.07, 0.34]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <coneGeometry args={[0.13, 0.32, 10]} />
          <meshStandardMaterial color="#fff7ed" roughness={0.7} />
        </mesh>
        {/* Black Nose Tip */}
        <mesh position={[0, -0.06, 0.51]}>
          <sphereGeometry args={[0.048, 8, 8]} />
          <meshStandardMaterial color="#1c1917" roughness={0.2} />
        </mesh>
        <CuteEyes y={0.04} z={0.26} spacing={0.14} irisColor="#92400e" />
        {/* Large Pointy Fox Ears with Dark Tips */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.21, 0.31, -0.02]} rotation={[0.08, 0, -side * 0.24]}>
            <mesh castShadow>
              <coneGeometry args={[0.12, 0.32, 4]} />
              <meshStandardMaterial color="#fb923c" roughness={0.68} />
            </mesh>
            <mesh position={[0, 0.13, 0]}>
              <coneGeometry args={[0.065, 0.14, 4]} />
              <meshStandardMaterial color="#292524" roughness={0.6} />
            </mesh>
            <mesh position={[0, -0.02, 0.05]} scale={[0.55, 0.65, 0.4]}>
              <coneGeometry args={[0.11, 0.26, 4]} />
              <meshStandardMaterial color="#fff7ed" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Big Fluffy White-Tipped Fox Tail */}
      <group ref={tailRef} position={[0, 0.48, -0.26]}>
        <mesh position={[0, 0.1, -0.24]} rotation={[1.15, 0, 0]} castShadow>
          <capsuleGeometry args={[0.17, 0.38, 8, 12]} />
          <meshStandardMaterial color="#fb923c" roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.22, -0.52]} castShadow>
          <sphereGeometry args={[0.19, 10, 10]} />
          <meshStandardMaterial color="#fff7ed" roughness={0.8} />
        </mesh>
      </group>

      {/* Dark-Socked Paws */}
      <mesh ref={legL} position={[-0.14, 0.22, 0]} castShadow>
        <capsuleGeometry args={[0.075, 0.24, 6, 8]} />
        <meshStandardMaterial color="#44403c" roughness={0.75} />
      </mesh>
      <mesh ref={legR} position={[0.14, 0.22, 0]} castShadow>
        <capsuleGeometry args={[0.075, 0.24, 6, 8]} />
        <meshStandardMaterial color="#44403c" roughness={0.75} />
      </mesh>
      <mesh position={[-0.31, 0.68, 0.05]} rotation={[0, 0, 0.26]}>
        <capsuleGeometry args={[0.065, 0.22, 6, 8]} />
        <meshStandardMaterial color="#fb923c" />
      </mesh>
      <mesh position={[0.31, 0.68, 0.05]} rotation={[0, 0, -0.26]}>
        <capsuleGeometry args={[0.065, 0.22, 6, 8]} />
        <meshStandardMaterial color="#fb923c" />
      </mesh>
    </group>
  );
}

/**
 * Olive (Golden Leopard) & Rosie Meow (Silvery-White Snow Leopard) —
 * Distinct spotted felines with rounded cat ears, long spotted tails, collars,
 * and shiny Golden Crown for Olive when `hasCrown` is true!
 */
function LeopardModel({
  walkCycle,
  isSnowLeopard,
  hasCrown,
}: {
  walkCycle: number;
  isSnowLeopard: boolean;
  hasCrown: boolean;
}) {
  const legL = useRef<THREE.Mesh>(null);
  const legR = useRef<THREE.Mesh>(null);
  const tailRef = useRef<THREE.Group>(null);
  const cycleRef = useRef(walkCycle);
  cycleRef.current = walkCycle;

  useFrame((state) => {
    const s = Math.sin(cycleRef.current) * 0.5;
    if (legL.current) legL.current.rotation.x = s;
    if (legR.current) legR.current.rotation.x = -s;
    if (tailRef.current) {
      tailRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 3.8 + cycleRef.current) * 0.26;
    }
  });

  const coat = isSnowLeopard ? "#e2e8f0" : "#eab308";
  const spotColor = isSnowLeopard ? "#64748b" : "#292524";
  const bellyColor = isSnowLeopard ? "#f8fafc" : "#fef08a";
  const noseColor = isSnowLeopard ? "#f472b6" : "#78350f";
  const collarColor = isSnowLeopard ? "#f472b6" : "#65a30d";
  const eyeColor = isSnowLeopard ? "#6366f1" : "#16a34a";

  const bodySpots: [number, number, number][] = [
    [-0.25, 0.82, 0.1],
    [0.26, 0.78, 0.08],
    [-0.24, 0.58, -0.14],
    [0.24, 0.6, -0.14],
    [0, 0.74, -0.28],
    [-0.14, 0.52, -0.25],
    [0.14, 0.86, -0.22],
  ];

  return (
    <group>
      {/* Sleek Feline Body */}
      <mesh position={[0, 0.68, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.29, 0.38, 8, 14]} />
        <meshStandardMaterial color={coat} roughness={0.62} />
      </mesh>
      {/* Soft Belly */}
      <mesh position={[0, 0.65, 0.14]} scale={[0.78, 0.9, 0.68]}>
        <sphereGeometry args={[0.28, 12, 10]} />
        <meshStandardMaterial color={bellyColor} roughness={0.7} />
      </mesh>
      {/* Leopard Spots on Body */}
      {bodySpots.map(([sx, sy, sz], i) => (
        <mesh key={i} position={[sx, sy, sz]}>
          <sphereGeometry args={[0.068, 8, 8]} />
          <meshStandardMaterial color={spotColor} roughness={0.8} />
        </mesh>
      ))}
      {/* Collar */}
      <mesh position={[0, 1.0, 0.01]} rotation={[0.1, 0, 0]}>
        <torusGeometry args={[0.23, 0.055, 8, 16]} />
        <meshStandardMaterial color={collarColor} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.92, 0.25]}>
        <sphereGeometry args={[0.058, 8, 8]} />
        <meshStandardMaterial color="#facc15" metalness={0.75} roughness={0.22} />
      </mesh>

      {/* Feline Head */}
      <group position={[0, 1.32, 0.04]}>
        <mesh castShadow>
          <sphereGeometry args={[0.33, 16, 14]} />
          <meshStandardMaterial color={coat} roughness={0.62} />
        </mesh>
        {/* Forehead & Cheek Spots */}
        <mesh position={[-0.14, 0.18, 0.22]}>
          <sphereGeometry args={[0.048, 8, 8]} />
          <meshStandardMaterial color={spotColor} />
        </mesh>
        <mesh position={[0.14, 0.18, 0.22]}>
          <sphereGeometry args={[0.048, 8, 8]} />
          <meshStandardMaterial color={spotColor} />
        </mesh>
        <mesh position={[0, 0.24, 0.16]}>
          <sphereGeometry args={[0.052, 8, 8]} />
          <meshStandardMaterial color={spotColor} />
        </mesh>
        {/* Soft Feline Muzzle */}
        <mesh position={[0, -0.09, 0.28]} scale={[1.15, 0.78, 0.9]}>
          <sphereGeometry args={[0.13, 10, 10]} />
          <meshStandardMaterial color={bellyColor} />
        </mesh>
        <mesh position={[0, -0.05, 0.39]}>
          <sphereGeometry args={[0.048, 8, 8]} />
          <meshStandardMaterial color={noseColor} roughness={0.3} />
        </mesh>
        <CuteEyes y={0.04} z={0.27} spacing={0.135} irisColor={eyeColor} />
        {/* Rounded Feline Ears */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.22, 0.28, 0]}>
            <mesh scale={[1, 1, 0.65]} castShadow>
              <sphereGeometry args={[0.12, 10, 10]} />
              <meshStandardMaterial color={coat} roughness={0.65} />
            </mesh>
            <mesh position={[0, 0, 0.045]} scale={[0.6, 0.6, 0.4]}>
              <sphereGeometry args={[0.1, 8, 8]} />
              <meshStandardMaterial color={isSnowLeopard ? "#fbcfe8" : "#fef08a"} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Olive's Golden Crown */}
      {hasCrown && (
        <RoyalCrown position={[0, 1.72, 0.04]} bandColor="#facc15" gemColor="#22c55e" />
      )}

      {/* Long Spotted Tail (extra-long & fluffy for Rosie Meow!) */}
      <group ref={tailRef} position={[0, 0.5, -0.26]}>
        <mesh
          position={[0, 0.08, isSnowLeopard ? -0.34 : -0.26]}
          rotation={[1.35, 0, 0]}
          castShadow
        >
          <capsuleGeometry args={[isSnowLeopard ? 0.125 : 0.075, isSnowLeopard ? 0.65 : 0.48, 6, 10]} />
          <meshStandardMaterial color={coat} roughness={0.68} />
        </mesh>
        {[-0.2, -0.38, -0.54].map((tz, i) => (
          <mesh key={i} position={[0, 0.14, tz]}>
            <sphereGeometry args={[isSnowLeopard ? 0.08 : 0.055, 8, 8]} />
            <meshStandardMaterial color={spotColor} />
          </mesh>
        ))}
      </group>

      {/* Legs & Arms */}
      <mesh ref={legL} position={[-0.14, 0.24, 0]} castShadow>
        <capsuleGeometry args={[0.085, 0.26, 6, 8]} />
        <meshStandardMaterial color={coat} />
      </mesh>
      <mesh ref={legR} position={[0.14, 0.24, 0]} castShadow>
        <capsuleGeometry args={[0.085, 0.26, 6, 8]} />
        <meshStandardMaterial color={coat} />
      </mesh>
      <mesh position={[-0.33, 0.72, 0.04]} rotation={[0, 0, 0.24]}>
        <capsuleGeometry args={[0.072, 0.24, 6, 8]} />
        <meshStandardMaterial color={coat} />
      </mesh>
      <mesh position={[0.33, 0.72, 0.04]} rotation={[0, 0, -0.24]}>
        <capsuleGeometry args={[0.072, 0.24, 6, 8]} />
        <meshStandardMaterial color={coat} />
      </mesh>
    </group>
  );
}

/**
 * Marshy — Adorable chunky low-slung golden-tan & white Corgi, big rounded upright ears,
 * short white paws, stubby fluffy nub tail, puffed white Chef Hat, and a chocolate-chip cookie!
 */
function CorgiMarshy({ walkCycle }: { walkCycle: number }) {
  const pawFL = useRef<THREE.Mesh>(null);
  const pawFR = useRef<THREE.Mesh>(null);
  const pawBL = useRef<THREE.Mesh>(null);
  const pawBR = useRef<THREE.Mesh>(null);
  const nubRef = useRef<THREE.Mesh>(null);
  const cycleRef = useRef(walkCycle);
  cycleRef.current = walkCycle;

  useFrame((state) => {
    const s = Math.sin(cycleRef.current * 1.35) * 0.5;
    if (pawFL.current) pawFL.current.rotation.x = s;
    if (pawBR.current) pawBR.current.rotation.x = s;
    if (pawFR.current) pawFR.current.rotation.x = -s;
    if (pawBL.current) pawBL.current.rotation.x = -s;
    if (nubRef.current) {
      nubRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 10) * 0.3;
    }
  });

  return (
    <group>
      {/* Chunky Low-Slung Golden-Tan Corgi Loaf Body */}
      <mesh position={[0, 0.46, -0.04]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.31, 0.48, 8, 14]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.68} />
      </mesh>
      {/* Thick Fluffy White Chest & Belly */}
      <mesh position={[0, 0.41, 0.16]} scale={[0.92, 0.85, 0.95]}>
        <sphereGeometry args={[0.29, 12, 12]} />
        <meshStandardMaterial color="#fffbeb" roughness={0.78} />
      </mesh>
      {/* White Corgi Collar Ruff */}
      <mesh position={[0, 0.58, 0.2]} rotation={[0.45, 0, 0]}>
        <torusGeometry args={[0.25, 0.085, 8, 14]} />
        <meshStandardMaterial color="#fffbeb" roughness={0.8} />
      </mesh>

      {/* Cute Corgi Head */}
      <group position={[0, 0.94, 0.22]}>
        <mesh castShadow>
          <sphereGeometry args={[0.31, 14, 12]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.68} />
        </mesh>
        {/* White Blaze & Muzzle */}
        <mesh position={[0, 0.05, 0.25]} scale={[0.35, 1, 0.5]}>
          <sphereGeometry args={[0.16, 10, 8]} />
          <meshStandardMaterial color="#fffbeb" />
        </mesh>
        <mesh position={[0, -0.09, 0.28]} scale={[1.15, 0.82, 1.05]}>
          <sphereGeometry args={[0.15, 10, 10]} />
          <meshStandardMaterial color="#fffbeb" />
        </mesh>
        {/* Cute Black Nose & Pink Tongue */}
        <mesh position={[0, -0.03, 0.42]}>
          <sphereGeometry args={[0.05, 8, 8]} />
          <meshStandardMaterial color="#1c1917" />
        </mesh>
        <mesh position={[0, -0.15, 0.39]} rotation={[0.4, 0, 0]}>
          <boxGeometry args={[0.08, 0.09, 0.04]} />
          <meshStandardMaterial color="#fb7185" />
        </mesh>
        <CuteEyes y={0.04} z={0.25} spacing={0.135} irisColor="#292524" />

        {/* Big Rounded Upright Corgi Ears */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.24, 0.27, -0.02]} rotation={[0.05, 0, -side * 0.36]}>
            <mesh scale={[0.85, 1.35, 0.45]} castShadow>
              <sphereGeometry args={[0.16, 10, 10]} />
              <meshStandardMaterial color="#f59e0b" roughness={0.68} />
            </mesh>
            <mesh position={[0, -0.02, 0.045]} scale={[0.55, 0.95, 0.3]}>
              <sphereGeometry args={[0.14, 8, 8]} />
              <meshStandardMaterial color="#fbcfe8" />
            </mesh>
          </group>
        ))}

        {/* Cute White Puffed Chef Hat (Toque) */}
        <group position={[0, 0.34, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.21, 0.19, 0.18, 12]} />
            <meshStandardMaterial color="#ffffff" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.17, 0]} castShadow>
            <sphereGeometry args={[0.19, 12, 10]} />
            <meshStandardMaterial color="#ffffff" roughness={0.65} />
          </mesh>
          <mesh position={[-0.13, 0.13, 0.04]}>
            <sphereGeometry args={[0.13, 10, 8]} />
            <meshStandardMaterial color="#ffffff" roughness={0.65} />
          </mesh>
          <mesh position={[0.13, 0.13, 0.04]}>
            <sphereGeometry args={[0.13, 10, 8]} />
            <meshStandardMaterial color="#ffffff" roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.13, -0.11]}>
            <sphereGeometry args={[0.13, 10, 8]} />
            <meshStandardMaterial color="#ffffff" roughness={0.65} />
          </mesh>
        </group>
      </group>

      {/* Stubby Fluffy Corgi Nub Tail */}
      <mesh ref={nubRef} position={[0, 0.56, -0.56]} castShadow>
        <sphereGeometry args={[0.12, 10, 10]} />
        <meshStandardMaterial color="#fffbeb" roughness={0.8} />
      </mesh>

      {/* Short White Corgi Paws */}
      <mesh ref={pawFL} position={[-0.2, 0.14, 0.24]} castShadow>
        <capsuleGeometry args={[0.08, 0.12, 6, 8]} />
        <meshStandardMaterial color="#fffbeb" />
      </mesh>
      <mesh ref={pawFR} position={[0.2, 0.14, 0.24]} castShadow>
        <capsuleGeometry args={[0.08, 0.12, 6, 8]} />
        <meshStandardMaterial color="#fffbeb" />
      </mesh>
      <mesh ref={pawBL} position={[-0.2, 0.14, -0.28]} castShadow>
        <capsuleGeometry args={[0.08, 0.12, 6, 8]} />
        <meshStandardMaterial color="#fffbeb" />
      </mesh>
      <mesh ref={pawBR} position={[0.2, 0.14, -0.28]} castShadow>
        <capsuleGeometry args={[0.08, 0.12, 6, 8]} />
        <meshStandardMaterial color="#fffbeb" />
      </mesh>

      {/* Chocolate-Chip Cookie tucked right at Marshy's side */}
      <group position={[0.38, 0.54, 0.24]} rotation={[0.2, 0.3, Math.PI / 2]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.18, 0.18, 0.065, 14]} />
          <meshStandardMaterial color="#d97706" roughness={0.82} />
        </mesh>
        {[
          [0.07, 0.04, 0.04],
          [-0.08, 0.04, 0.06],
          [0.02, 0.04, -0.09],
          [-0.06, 0.04, -0.05],
          [0.09, 0.04, -0.05],
        ].map(([cx, cy, cz], idx) => (
          <mesh key={idx} position={[cx, cy, cz]}>
            <sphereGeometry args={[0.032, 6, 6]} />
            <meshStandardMaterial color="#3b1d0a" roughness={0.5} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/**
 * Voyage — Large majestic brown-and-cream feathered Wise Owl with big round glowing golden eyes,
 * curved golden beak, feathered ear tufts, spotted cream belly, and broad animated flapping wings!
 */
function OwlVoyage() {
  const wingL = useRef<THREE.Group>(null);
  const wingR = useRef<THREE.Group>(null);

  useFrame((state) => {
    const flap = Math.sin(state.clock.elapsedTime * 5.2) * 0.58;
    if (wingL.current) wingL.current.rotation.z = 0.18 + flap;
    if (wingR.current) wingR.current.rotation.z = -0.18 - flap;
  });

  return (
    <group>
      {/* Majestic Brown Feathered Owl Torso */}
      <mesh position={[0, 0.88, 0]} scale={[1.08, 1.28, 0.96]} castShadow receiveShadow>
        <sphereGeometry args={[0.52, 16, 14]} />
        <meshStandardMaterial color="#92400e" roughness={0.75} />
      </mesh>
      {/* Spotted Cream Belly */}
      <mesh position={[0, 0.82, 0.24]} scale={[0.88, 1.05, 0.68]}>
        <sphereGeometry args={[0.45, 14, 12]} />
        <meshStandardMaterial color="#fef3c7" roughness={0.78} />
      </mesh>
      {/* Belly Feather Flecks */}
      {[
        [-0.16, 0.94, 0.51],
        [0.16, 0.94, 0.51],
        [0, 0.78, 0.54],
        [-0.18, 0.64, 0.49],
        [0.18, 0.64, 0.49],
      ].map(([fx, fy, fz], idx) => (
        <mesh key={idx} position={[fx, fy, fz]} scale={[1.3, 0.55, 0.5]}>
          <sphereGeometry args={[0.055, 8, 8]} />
          <meshStandardMaterial color="#92400e" />
        </mesh>
      ))}

      {/* Broad Wise Owl Head */}
      <group position={[0, 1.66, 0.08]}>
        <mesh scale={[1.08, 0.96, 0.98]} castShadow>
          <sphereGeometry args={[0.42, 16, 14]} />
          <meshStandardMaterial color="#78350f" roughness={0.72} />
        </mesh>
        {/* Cream Facial Discs */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.17, 0.02, 0.31]} scale={[1, 1, 0.42]}>
            <sphereGeometry args={[0.2, 12, 10]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.75} />
          </mesh>
        ))}
        {/* Big Round Glowing Golden Eyes */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.17, 0.04, 0.37]}>
            <mesh>
              <sphereGeometry args={[0.135, 12, 12]} />
              <meshStandardMaterial
                color="#fbbf24"
                emissive="#f59e0b"
                emissiveIntensity={0.85}
                roughness={0.2}
              />
            </mesh>
            <mesh position={[0, 0, 0.082]}>
              <sphereGeometry args={[0.072, 10, 10]} />
              <meshStandardMaterial color="#09090b" />
            </mesh>
            <mesh position={[side * 0.035, 0.04, 0.125]}>
              <sphereGeometry args={[0.028, 6, 6]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>
        ))}
        {/* Curved Golden Beak */}
        <mesh position={[0, -0.07, 0.44]} rotation={[1.9, 0, 0]} castShadow>
          <coneGeometry args={[0.1, 0.24, 6]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.35} />
        </mesh>
        {/* Dramatic Feathered Ear Tufts */}
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * 0.32, 0.34, 0.02]}
            rotation={[0.1, 0, -side * 0.42]}
            castShadow
          >
            <coneGeometry args={[0.11, 0.34, 5]} />
            <meshStandardMaterial color="#78350f" roughness={0.75} />
          </mesh>
        ))}
      </group>

      {/* Broad Animated Flapping Owl Wings */}
      <group ref={wingL} position={[-0.48, 1.15, -0.02]}>
        <mesh position={[-0.65, 0, 0]} castShadow>
          <boxGeometry args={[1.35, 0.12, 0.68]} />
          <meshStandardMaterial color="#78350f" roughness={0.78} />
        </mesh>
        <mesh position={[-1.35, 0.02, -0.06]} rotation={[0, 0.15, 0]} castShadow>
          <boxGeometry args={[0.68, 0.09, 0.5]} />
          <meshStandardMaterial color="#b45309" roughness={0.75} />
        </mesh>
        <mesh position={[-0.75, -0.04, 0.18]}>
          <boxGeometry args={[1.1, 0.06, 0.2]} />
          <meshStandardMaterial color="#fef3c7" roughness={0.75} />
        </mesh>
      </group>
      <group ref={wingR} position={[0.48, 1.15, -0.02]}>
        <mesh position={[0.65, 0, 0]} castShadow>
          <boxGeometry args={[1.35, 0.12, 0.68]} />
          <meshStandardMaterial color="#78350f" roughness={0.78} />
        </mesh>
        <mesh position={[1.35, 0.02, -0.06]} rotation={[0, -0.15, 0]} castShadow>
          <boxGeometry args={[0.68, 0.09, 0.5]} />
          <meshStandardMaterial color="#b45309" roughness={0.75} />
        </mesh>
        <mesh position={[0.75, -0.04, 0.18]}>
          <boxGeometry args={[1.1, 0.06, 0.2]} />
          <meshStandardMaterial color="#fef3c7" roughness={0.75} />
        </mesh>
      </group>

      {/* Fanned Tail Feathers */}
      <mesh position={[0, 0.52, -0.58]} rotation={[-0.45, 0, 0]} castShadow>
        <boxGeometry args={[0.62, 0.08, 0.56]} />
        <meshStandardMaterial color="#78350f" roughness={0.8} />
      </mesh>
      {/* Golden Talons */}
      {[-0.2, 0.2].map((tx, idx) => (
        <mesh key={idx} position={[tx, 0.22, 0.08]} castShadow>
          <coneGeometry args={[0.09, 0.24, 5]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Archy — Cute dark charcoal/black Puppy with floppy hanging puppy ears,
 * white snout patch, wagging tail, and bright red guard helmet & badge!
 */
function PuppyArchy({ walkCycle }: { walkCycle: number }) {
  const legL = useRef<THREE.Mesh>(null);
  const legR = useRef<THREE.Mesh>(null);
  const tailRef = useRef<THREE.Mesh>(null);
  const cycleRef = useRef(walkCycle);
  cycleRef.current = walkCycle;

  useFrame((state) => {
    const s = Math.sin(cycleRef.current) * 0.5;
    if (legL.current) legL.current.rotation.x = s;
    if (legR.current) legR.current.rotation.x = -s;
    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 9) * 0.35;
    }
  });

  return (
    <group>
      {/* Dark Charcoal/Black Puppy Body */}
      <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.29, 0.3, 8, 12]} />
        <meshStandardMaterial color="#1c1917" roughness={0.72} />
      </mesh>
      {/* Red Guard Collar + Gold Star Badge */}
      <mesh position={[0, 0.9, 0.01]} rotation={[0.1, 0, 0]}>
        <torusGeometry args={[0.24, 0.06, 8, 14]} />
        <meshStandardMaterial color="#dc2626" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.78, 0.28]}>
        <octahedronGeometry args={[0.09, 0]} />
        <meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.2} />
      </mesh>

      {/* Puppy Head */}
      <group position={[0, 1.22, 0.04]}>
        <mesh castShadow>
          <sphereGeometry args={[0.33, 14, 12]} />
          <meshStandardMaterial color="#1c1917" roughness={0.72} />
        </mesh>
        {/* Little White Snout Patch */}
        <mesh position={[0, -0.08, 0.29]} scale={[1.1, 0.85, 1.05]}>
          <sphereGeometry args={[0.15, 10, 10]} />
          <meshStandardMaterial color="#f5f5f4" roughness={0.7} />
        </mesh>
        <mesh position={[0, -0.02, 0.43]}>
          <sphereGeometry args={[0.052, 8, 8]} />
          <meshStandardMaterial color="#09090b" roughness={0.2} />
        </mesh>
        <CuteEyes y={0.05} z={0.27} spacing={0.135} irisColor="#92400e" />

        {/* Adorable Floppy Hanging Puppy Ears */}
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * 0.33, -0.04, 0.02]}
            rotation={[0.12, 0, side * 0.25]}
            castShadow
          >
            <capsuleGeometry args={[0.095, 0.28, 6, 8]} />
            <meshStandardMaterial color="#292524" roughness={0.75} />
          </mesh>
        ))}

        {/* Bright Red Guard Helmet with Gold Badge */}
        <group position={[0, 0.16, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.34, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial color="#dc2626" metalness={0.35} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.02, 0.14]} rotation={[0.18, 0, 0]}>
            <boxGeometry args={[0.42, 0.05, 0.3]} />
            <meshStandardMaterial color="#b91c1c" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.16, 0.33]}>
            <octahedronGeometry args={[0.075, 0]} />
            <meshStandardMaterial color="#facc15" metalness={0.85} roughness={0.18} />
          </mesh>
        </group>
      </group>

      {/* Wagging Tail */}
      <mesh ref={tailRef} position={[0, 0.56, -0.32]} rotation={[-0.7, 0, 0]} castShadow>
        <capsuleGeometry args={[0.065, 0.26, 6, 8]} />
        <meshStandardMaterial color="#1c1917" />
      </mesh>
      {/* Legs */}
      <mesh ref={legL} position={[-0.14, 0.22, 0]} castShadow>
        <capsuleGeometry args={[0.08, 0.24, 6, 8]} />
        <meshStandardMaterial color="#292524" />
      </mesh>
      <mesh ref={legR} position={[0.14, 0.22, 0]} castShadow>
        <capsuleGeometry args={[0.08, 0.24, 6, 8]} />
        <meshStandardMaterial color="#292524" />
      </mesh>
    </group>
  );
}

/**
 * S'moreo — Tall noble sleek Black Wolf with sharp upright ears, silver-tan chest tuft,
 * fierce glowing amber-gold eyes, and a bushy dark wolf tail.
 */
function WolfSmoreo({ walkCycle }: { walkCycle: number }) {
  const legL = useRef<THREE.Mesh>(null);
  const legR = useRef<THREE.Mesh>(null);
  const tailRef = useRef<THREE.Group>(null);
  const cycleRef = useRef(walkCycle);
  cycleRef.current = walkCycle;

  useFrame((state) => {
    const s = Math.sin(cycleRef.current) * 0.5;
    if (legL.current) legL.current.rotation.x = s;
    if (legR.current) legR.current.rotation.x = -s;
    if (tailRef.current) {
      tailRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 3.5 + cycleRef.current) * 0.2;
    }
  });

  return (
    <group scale={[1.08, 1.14, 1.08]}>
      {/* Tall Sleek Black Wolf Body */}
      <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.32, 0.44, 8, 14]} />
        <meshStandardMaterial color="#18181b" roughness={0.68} />
      </mesh>
      {/* Warm Silver-Tan Chest Tuft */}
      <mesh position={[0, 0.84, 0.2]} scale={[0.88, 0.95, 0.65]}>
        <sphereGeometry args={[0.24, 12, 10]} />
        <meshStandardMaterial color="#d6d3d1" roughness={0.78} />
      </mesh>

      {/* Noble Wolf Head */}
      <group position={[0, 1.44, 0.05]}>
        <mesh castShadow>
          <sphereGeometry args={[0.34, 14, 12]} />
          <meshStandardMaterial color="#18181b" roughness={0.65} />
        </mesh>
        {/* Narrow Wolf Muzzle */}
        <mesh position={[0, -0.07, 0.34]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <coneGeometry args={[0.14, 0.34, 10]} />
          <meshStandardMaterial color="#27272a" roughness={0.68} />
        </mesh>
        <mesh position={[0, -0.05, 0.51]}>
          <sphereGeometry args={[0.052, 8, 8]} />
          <meshStandardMaterial color="#09090b" roughness={0.2} />
        </mesh>
        {/* Fierce Glowing Amber-Gold Eyes */}
        <CuteEyes
          y={0.05}
          z={0.28}
          spacing={0.14}
          irisColor="#f59e0b"
          emissive="#d97706"
          emissiveIntensity={0.95}
        />
        {/* Sharp Upright Wolf Ears */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.2, 0.35, -0.02]} rotation={[0.05, 0, -side * 0.16]}>
            <mesh castShadow>
              <coneGeometry args={[0.115, 0.36, 4]} />
              <meshStandardMaterial color="#18181b" roughness={0.68} />
            </mesh>
            <mesh position={[0, -0.02, 0.05]} scale={[0.5, 0.68, 0.4]}>
              <coneGeometry args={[0.1, 0.28, 4]} />
              <meshStandardMaterial color="#a8a29e" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Bushy Dark Wolf Tail */}
      <group ref={tailRef} position={[0, 0.55, -0.28]}>
        <mesh position={[0, 0.05, -0.24]} rotation={[1.25, 0, 0]} castShadow>
          <capsuleGeometry args={[0.14, 0.44, 8, 10]} />
          <meshStandardMaterial color="#27272a" roughness={0.78} />
        </mesh>
      </group>

      {/* Legs & Arms */}
      <mesh ref={legL} position={[-0.16, 0.26, 0]} castShadow>
        <capsuleGeometry args={[0.09, 0.3, 6, 8]} />
        <meshStandardMaterial color="#18181b" />
      </mesh>
      <mesh ref={legR} position={[0.16, 0.26, 0]} castShadow>
        <capsuleGeometry args={[0.09, 0.3, 6, 8]} />
        <meshStandardMaterial color="#18181b" />
      </mesh>
      <mesh position={[-0.36, 0.8, 0.04]} rotation={[0, 0, 0.22]}>
        <capsuleGeometry args={[0.08, 0.28, 6, 8]} />
        <meshStandardMaterial color="#18181b" />
      </mesh>
      <mesh position={[0.36, 0.8, 0.04]} rotation={[0, 0, -0.22]}>
        <capsuleGeometry args={[0.08, 0.28, 6, 8]} />
        <meshStandardMaterial color="#18181b" />
      </mesh>
    </group>
  );
}

/**
 * Queen Violet — Tall sleek tawny-amber Cougar with dramatic flowing royal purple velvet cape
 * and tall spiky purple-and-gold Evil Crown!
 */
function CougarQueenViolet({ walkCycle }: { walkCycle: number }) {
  const legL = useRef<THREE.Mesh>(null);
  const legR = useRef<THREE.Mesh>(null);
  const capeRef = useRef<THREE.Mesh>(null);
  const cycleRef = useRef(walkCycle);
  cycleRef.current = walkCycle;

  useFrame((state) => {
    const s = Math.sin(cycleRef.current) * 0.45;
    if (legL.current) legL.current.rotation.x = s;
    if (legR.current) legR.current.rotation.x = -s;
    if (capeRef.current) {
      capeRef.current.rotation.x = 0.22 + Math.sin(state.clock.elapsedTime * 3.2) * 0.08;
    }
  });

  return (
    <group scale={[1.15, 1.24, 1.15]}>
      {/* Sleek Tawny-Amber Cougar Body */}
      <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.3, 0.48, 8, 14]} />
        <meshStandardMaterial color="#b45309" roughness={0.58} />
      </mesh>
      {/* Purple Royal Bodice Trim */}
      <mesh position={[0, 0.82, 0.14]} scale={[0.84, 0.9, 0.7]}>
        <sphereGeometry args={[0.26, 12, 10]} />
        <meshStandardMaterial color="#581c87" roughness={0.45} />
      </mesh>

      {/* Dramatic Flowing Royal Purple Velvet Cape */}
      <mesh ref={capeRef} position={[0, 0.72, -0.34]} rotation={[0.22, 0, 0]} castShadow>
        <coneGeometry args={[0.56, 1.25, 6, 1, true, Math.PI * 0.15, Math.PI * 0.7]} />
        <meshStandardMaterial
          color="#7e22ce"
          emissive="#3b0764"
          emissiveIntensity={0.35}
          side={THREE.DoubleSide}
          roughness={0.55}
        />
      </mesh>
      {/* Royal Gold Cape Clasp & High Collar */}
      <mesh position={[0, 1.14, -0.08]} rotation={[0.3, 0, 0]} castShadow>
        <torusGeometry args={[0.28, 0.065, 8, 16]} />
        <meshStandardMaterial color="#9333ea" roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.08, 0.24]}>
        <octahedronGeometry args={[0.08, 0]} />
        <meshStandardMaterial color="#e879f9" emissive="#c026d3" emissiveIntensity={1.1} />
      </mesh>

      {/* Cougar Head */}
      <group position={[0, 1.48, 0.04]}>
        <mesh castShadow>
          <sphereGeometry args={[0.33, 14, 12]} />
          <meshStandardMaterial color="#b45309" roughness={0.58} />
        </mesh>
        {/* Cream Cougar Muzzle */}
        <mesh position={[0, -0.09, 0.27]} scale={[1.1, 0.76, 0.95]}>
          <sphereGeometry args={[0.14, 10, 10]} />
          <meshStandardMaterial color="#fde68a" />
        </mesh>
        <mesh position={[0, -0.05, 0.4]}>
          <sphereGeometry args={[0.048, 8, 8]} />
          <meshStandardMaterial color="#451a03" />
        </mesh>
        {/* Fierce Glowing Golden Eyes */}
        <CuteEyes
          y={0.05}
          z={0.27}
          spacing={0.14}
          irisColor="#facc15"
          emissive="#eab308"
          emissiveIntensity={0.8}
        />
        {/* Angry Angled Eyebrows */}
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * 0.14, 0.14, 0.31]}
            rotation={[0, 0, side * 0.35]}
          >
            <boxGeometry args={[0.14, 0.035, 0.04]} />
            <meshStandardMaterial color="#451a03" />
          </mesh>
        ))}
        {/* Feline Cougar Ears */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.22, 0.28, -0.02]} scale={[1, 1.05, 0.65]} castShadow>
            <sphereGeometry args={[0.115, 10, 8]} />
            <meshStandardMaterial color="#92400e" />
          </mesh>
        ))}
      </group>

      {/* Tall Spiky Purple-and-Gold Evil Crown */}
      <RoyalCrown
        position={[0, 1.88, 0.04]}
        scale={1.15}
        bandColor="#eab308"
        gemColor="#e879f9"
        spiky
      />

      {/* Long Cougar Tail */}
      <mesh position={[0, 0.44, -0.45]} rotation={[1.25, 0, 0]} castShadow>
        <capsuleGeometry args={[0.068, 0.52, 6, 8]} />
        <meshStandardMaterial color="#b45309" />
      </mesh>
      {/* Legs */}
      <mesh ref={legL} position={[-0.15, 0.26, 0]} castShadow>
        <capsuleGeometry args={[0.085, 0.3, 6, 8]} />
        <meshStandardMaterial color="#b45309" />
      </mesh>
      <mesh ref={legR} position={[0.15, 0.26, 0]} castShadow>
        <capsuleGeometry args={[0.085, 0.3, 6, 8]} />
        <meshStandardMaterial color="#b45309" />
      </mesh>
    </group>
  );
}

/**
 * King — Sandy-grey/tan scruffy Coyote with tall pointy ears, narrow snout,
 * tilted golden King Crown, red royal cloak, and holding a golden Pretzel snack!
 */
function CoyoteKing({ walkCycle }: { walkCycle: number }) {
  const legL = useRef<THREE.Mesh>(null);
  const legR = useRef<THREE.Mesh>(null);
  const cycleRef = useRef(walkCycle);
  cycleRef.current = walkCycle;

  useFrame(() => {
    const s = Math.sin(cycleRef.current) * 0.45;
    if (legL.current) legL.current.rotation.x = s;
    if (legR.current) legR.current.rotation.x = -s;
  });

  return (
    <group scale={[1.05, 1.08, 1.05]}>
      {/* Sandy-Grey/Tan Coyote Body */}
      <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.31, 0.38, 8, 12]} />
        <meshStandardMaterial color="#a8a29e" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.68, 0.14]} scale={[0.85, 0.9, 0.7]}>
        <sphereGeometry args={[0.27, 10, 10]} />
        <meshStandardMaterial color="#e7e5e4" roughness={0.8} />
      </mesh>

      {/* Red Royal Cloak with White Ermine Trim */}
      <mesh position={[0, 0.66, -0.28]} rotation={[0.2, 0, 0]} castShadow>
        <coneGeometry args={[0.48, 1.05, 6, 1, true, Math.PI * 0.18, Math.PI * 0.64]} />
        <meshStandardMaterial color="#dc2626" side={THREE.DoubleSide} roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.02, 0]} rotation={[0.15, 0, 0]}>
        <torusGeometry args={[0.26, 0.075, 8, 16]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.85} />
      </mesh>

      {/* Scruffy Coyote Head */}
      <group position={[0, 1.36, 0.04]}>
        <mesh castShadow>
          <sphereGeometry args={[0.32, 14, 12]} />
          <meshStandardMaterial color="#a8a29e" roughness={0.78} />
        </mesh>
        {/* Narrow Coyote Snout */}
        <mesh position={[0, -0.07, 0.34]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <coneGeometry args={[0.125, 0.34, 10]} />
          <meshStandardMaterial color="#d6d3d1" roughness={0.75} />
        </mesh>
        <mesh position={[0, -0.06, 0.51]}>
          <sphereGeometry args={[0.046, 8, 8]} />
          <meshStandardMaterial color="#292524" />
        </mesh>
        <CuteEyes y={0.05} z={0.26} spacing={0.135} irisColor="#ca8a04" />
        {/* Tall Pointy Coyote Ears */}
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * 0.2, 0.35, -0.02]}
            rotation={[0.06, 0, -side * 0.22]}
            castShadow
          >
            <coneGeometry args={[0.11, 0.38, 4]} />
            <meshStandardMaterial color="#78716c" roughness={0.78} />
          </mesh>
        ))}
      </group>

      {/* Slightly Tilted Golden King Crown */}
      <RoyalCrown
        position={[0.06, 1.74, 0.04]}
        rotation={[0.08, 0, -0.22]}
        bandColor="#facc15"
        gemColor="#ef4444"
      />

      {/* Golden Pretzel Snack Held in Right Paw */}
      <group position={[0.42, 0.78, 0.34]} rotation={[0.2, -0.3, 0.15]}>
        <mesh castShadow>
          <torusGeometry args={[0.14, 0.042, 8, 16]} />
          <meshStandardMaterial color="#d97706" roughness={0.55} />
        </mesh>
        <mesh position={[-0.04, 0.03, 0.01]} rotation={[0, 0, 0.65]}>
          <capsuleGeometry args={[0.034, 0.2, 4, 8]} />
          <meshStandardMaterial color="#b45309" roughness={0.55} />
        </mesh>
        <mesh position={[0.04, 0.03, 0.01]} rotation={[0, 0, -0.65]}>
          <capsuleGeometry args={[0.034, 0.2, 4, 8]} />
          <meshStandardMaterial color="#b45309" roughness={0.55} />
        </mesh>
      </group>

      {/* Bushy Tail & Legs */}
      <mesh position={[0, 0.48, -0.38]} rotation={[1.2, 0, 0]} castShadow>
        <capsuleGeometry args={[0.11, 0.36, 6, 8]} />
        <meshStandardMaterial color="#78716c" />
      </mesh>
      <mesh ref={legL} position={[-0.15, 0.24, 0]} castShadow>
        <capsuleGeometry args={[0.085, 0.26, 6, 8]} />
        <meshStandardMaterial color="#a8a29e" />
      </mesh>
      <mesh ref={legR} position={[0.15, 0.24, 0]} castShadow>
        <capsuleGeometry args={[0.085, 0.26, 6, 8]} />
        <meshStandardMaterial color="#a8a29e" />
      </mesh>
    </group>
  );
}

/**
 * Palace Guard — Armored slate-grey guard with visored helmet, bright red helmet plume, and spear.
 */
function PalaceGuardModel({ walkCycle }: { walkCycle: number }) {
  const legL = useRef<THREE.Mesh>(null);
  const legR = useRef<THREE.Mesh>(null);
  const cycleRef = useRef(walkCycle);
  cycleRef.current = walkCycle;

  useFrame(() => {
    const s = Math.sin(cycleRef.current) * 0.45;
    if (legL.current) legL.current.rotation.x = s;
    if (legR.current) legR.current.rotation.x = -s;
  });

  return (
    <group>
      {/* Slate-Grey Armored Torso */}
      <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.32, 0.28, 0.68, 10]} />
        <meshStandardMaterial color="#475569" metalness={0.55} roughness={0.38} />
      </mesh>
      {/* Breastplate & Belt */}
      <mesh position={[0, 0.8, 0.16]} scale={[0.95, 0.85, 0.6]}>
        <boxGeometry args={[0.5, 0.42, 0.3]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.72} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.31, 0.31, 0.09, 10]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} />
      </mesh>
      {/* Shoulder Pauldrons */}
      {[-0.36, 0.36].map((px, i) => (
        <mesh key={i} position={[px, 0.96, 0]} castShadow>
          <sphereGeometry args={[0.14, 10, 8]} />
          <meshStandardMaterial color="#64748b" metalness={0.65} roughness={0.3} />
        </mesh>
      ))}

      {/* Visored Knight Helmet + Bold Red Plume */}
      <group position={[0, 1.38, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.3, 14, 12]} />
          <meshStandardMaterial color="#64748b" metalness={0.7} roughness={0.28} />
        </mesh>
        {/* Dark Visor Slit */}
        <mesh position={[0, 0.01, 0.24]}>
          <boxGeometry args={[0.34, 0.1, 0.14]} />
          <meshStandardMaterial color="#0f172a" roughness={0.4} />
        </mesh>
        {/* Glowing Eye Dots Inside Visor */}
        <mesh position={[-0.08, 0.01, 0.31]}>
          <sphereGeometry args={[0.025, 6, 6]} />
          <meshBasicMaterial color="#fef08a" />
        </mesh>
        <mesh position={[0.08, 0.01, 0.31]}>
          <sphereGeometry args={[0.025, 6, 6]} />
          <meshBasicMaterial color="#fef08a" />
        </mesh>
        {/* Bright Red Helmet Plume Crest */}
        <mesh position={[0, 0.34, -0.02]} rotation={[-0.25, 0, 0]} castShadow>
          <boxGeometry args={[0.09, 0.26, 0.44]} />
          <meshStandardMaterial color="#ef4444" roughness={0.45} />
        </mesh>
      </group>

      {/* Upright Steel-Tipped Spear */}
      <group position={[0.44, 0.95, 0.18]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.036, 0.036, 1.95, 8]} />
          <meshStandardMaterial color="#78350f" roughness={0.75} />
        </mesh>
        <mesh position={[0, 1.12, 0]} castShadow>
          <coneGeometry args={[0.09, 0.34, 4]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.88} roughness={0.18} />
        </mesh>
        <mesh position={[0, 0.9, 0.04]}>
          <boxGeometry args={[0.04, 0.18, 0.18]} />
          <meshStandardMaterial color="#dc2626" />
        </mesh>
      </group>

      {/* Armored Legs */}
      <mesh ref={legL} position={[-0.15, 0.24, 0]} castShadow>
        <capsuleGeometry args={[0.09, 0.28, 6, 8]} />
        <meshStandardMaterial color="#475569" metalness={0.55} roughness={0.4} />
      </mesh>
      <mesh ref={legR} position={[0.15, 0.24, 0]} castShadow>
        <capsuleGeometry args={[0.09, 0.28, 6, 8]} />
        <meshStandardMaterial color="#475569" metalness={0.55} roughness={0.4} />
      </mesh>
    </group>
  );
}

/**
 * Fallback Storybook model for "narrator".
 */
function NarratorBook() {
  return (
    <group position={[0, 1.0, 0]}>
      <mesh castShadow>
        <boxGeometry args={[0.6, 0.42, 0.14]} />
        <meshStandardMaterial color="#334155" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0, 0.08]}>
        <boxGeometry args={[0.52, 0.36, 0.04]} />
        <meshStandardMaterial color="#fef3c7" emissive="#fbbf24" emissiveIntensity={0.35} />
      </mesh>
    </group>
  );
}

/**
 * Master 3D CharacterModel component.
 * Every character faces +Z locally so `rotation.y = headingRad` matches
 * `fwdX = Math.sin(headingRad), fwdZ = Math.cos(headingRad)`.
 */
export function CharacterModel({
  character,
  walkCycle = 0,
  sawing = false,
  stunned = false,
  hasCrown = false,
  scale = 1,
}: CharacterModelProps) {
  const wobbleRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!wobbleRef.current) return;
    if (stunned) {
      wobbleRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 7.5) * 0.18;
      wobbleRef.current.rotation.x = Math.cos(state.clock.elapsedTime * 6.0) * 0.1;
    } else {
      wobbleRef.current.rotation.z = 0;
      wobbleRef.current.rotation.x = 0;
    }
  });

  const starHeight =
    character === "queen"
      ? 2.45
      : character === "voyage"
        ? 2.35
        : character === "marshy"
          ? 1.75
          : 2.02;

  return (
    <group scale={scale}>
      <group ref={wobbleRef}>
        {character === "snowflake" && (
          <HuskySnowflake walkCycle={walkCycle} sawing={sawing} />
        )}
        {character === "sparks" && (
          <PikachuModel walkCycle={walkCycle} hasBlueScarf={false} />
        )}
        {character === "speed" && (
          <PikachuModel walkCycle={walkCycle} hasBlueScarf />
        )}
        {character === "creampuff" && <FoxCreamPuff walkCycle={walkCycle} />}
        {character === "olive" && (
          <LeopardModel
            walkCycle={walkCycle}
            isSnowLeopard={false}
            hasCrown={hasCrown}
          />
        )}
        {character === "rosie" && (
          <LeopardModel
            walkCycle={walkCycle}
            isSnowLeopard
            hasCrown={false}
          />
        )}
        {character === "marshy" && <CorgiMarshy walkCycle={walkCycle} />}
        {character === "voyage" && <OwlVoyage />}
        {character === "archy" && <PuppyArchy walkCycle={walkCycle} />}
        {character === "smoreo" && <WolfSmoreo walkCycle={walkCycle} />}
        {character === "queen" && <CougarQueenViolet walkCycle={walkCycle} />}
        {character === "king" && <CoyoteKing walkCycle={walkCycle} />}
        {character === "guard" && <PalaceGuardModel walkCycle={walkCycle} />}
        {character === "narrator" && <NarratorBook />}
      </group>
      {stunned && <StunStars height={starHeight} />}
    </group>
  );
}
