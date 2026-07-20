import { Suspense, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { OrthographicCamera, Instances, Instance, RoundedBox, Html, ContactShadows } from "@react-three/drei";
import * as THREE from "three";

export type StageKey =
  | "bonded" | "inspection" | "cutting" | "sewing"
  | "washing" | "finishing" | "packing" | "ctpat";

type Health = "ok" | "warn" | "crit";

type StageDef = {
  key: StageKey; label: string; health: Health; x: number; w: number; d: number; h: number;
};

const STAGES: StageDef[] = [
  { key: "bonded",     label: "Bonded",     health: "ok",   x: -42, w: 8,  d: 8, h: 5.5 },
  { key: "inspection", label: "Inspection", health: "ok",   x: -30, w: 7,  d: 7, h: 4.5 },
  { key: "cutting",    label: "Cutting",    health: "warn", x: -18, w: 8,  d: 7, h: 4.8 },
  { key: "sewing",     label: "Sewing",     health: "warn", x:  -4, w: 11, d: 8, h: 5.5 },
  { key: "washing",    label: "Washing",    health: "ok",   x:  11, w: 9,  d: 7, h: 5.0 },
  { key: "finishing",  label: "Finishing",  health: "ok",   x:  23, w: 8,  d: 7, h: 4.8 },
  { key: "packing",    label: "Packing",    health: "ok",   x:  34, w: 8,  d: 7, h: 4.5 },
  { key: "ctpat",      label: "C-TPAT",     health: "crit", x:  45, w: 8,  d: 7, h: 4.5 },
];

const HEALTH_COLOR: Record<Health, string> = {
  ok:   "#22c55e",
  warn: "#f59e0b",
  crit: "#ef4444",
};

/* ---------- Materials (memoized to share across instances) ---------- */

function useFactoryMaterials() {
  return useMemo(() => ({
    floor:   new THREE.MeshStandardMaterial({ color: "#14161b", roughness: 0.95, metalness: 0.05 }),
    wall:    new THREE.MeshStandardMaterial({ color: "#2b2f38", roughness: 0.6,  metalness: 0.2 }),
    roof:    new THREE.MeshStandardMaterial({ color: "#3a3f4a", roughness: 0.7,  metalness: 0.15 }),
    metal:   new THREE.MeshStandardMaterial({ color: "#8a8f99", roughness: 0.35, metalness: 0.85 }),
    copper:  new THREE.MeshStandardMaterial({ color: "#c47a3d", roughness: 0.4,  metalness: 0.6, emissive: "#c47a3d", emissiveIntensity: 0.12 }),
    cyan:    new THREE.MeshStandardMaterial({ color: "#38bdf8", roughness: 0.35, metalness: 0.4, emissive: "#38bdf8", emissiveIntensity: 0.35 }),
    warm:    new THREE.MeshStandardMaterial({ color: "#ffb277", emissive: "#ffb277", emissiveIntensity: 0.5, roughness: 0.5, metalness: 0.1 }),
    glass:   new THREE.MeshStandardMaterial({ color: "#0f1a24", roughness: 0.15, metalness: 0.4, emissive: "#082032", emissiveIntensity: 0.25 }),
    belt:    new THREE.MeshStandardMaterial({ color: "#1a1d22", roughness: 0.9,  metalness: 0.1 }),
    beltHi:  new THREE.MeshStandardMaterial({ color: "#c47a3d", emissive: "#c47a3d", emissiveIntensity: 0.6, roughness: 0.5 }),
    fabric:  new THREE.MeshStandardMaterial({ color: "#e6d5b8", roughness: 0.85, metalness: 0.0 }),
    steam:   new THREE.MeshStandardMaterial({ color: "#a4c9d9", transparent: true, opacity: 0.35, roughness: 1 }),
    carton:  new THREE.MeshStandardMaterial({ color: "#a17046", roughness: 0.9,  metalness: 0.0 }),
  }), []);
}

/* ---------- Shared primitives ---------- */

function Building({ stage, active, hovered, onSelect, onHover, materials }: {
  stage: StageDef; active: boolean; hovered: boolean;
  onSelect: () => void; onHover: (h: boolean) => void;
  materials: ReturnType<typeof useFactoryMaterials>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!groupRef.current) return;
    const target = active ? 0.4 : hovered ? 0.15 : 0;
    groupRef.current.position.y = THREE.MathUtils.damp(groupRef.current.position.y, target, 6, dt);
  });

  const accent = active ? "#e0894d" : stage.health === "crit" ? "#ef4444" : "#3a3f4a";
  const strokeMat = useMemo(() => new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.9 }), [accent]);

  const cx = 0, cz = 0;
  const w = stage.w, d = stage.d, h = stage.h;

  return (
    <group
      ref={groupRef}
      position={[stage.x, 0, 0]}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); onHover(true); document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { onHover(false); document.body.style.cursor = ""; }}
      onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onSelect(); }}
    >
      {/* Slab foundation */}
      <mesh position={[cx, 0.05, cz]} receiveShadow>
        <boxGeometry args={[w + 1.2, 0.1, d + 1.2]} />
        <primitive object={materials.floor} attach="material" />
      </mesh>

      {/* Main shell */}
      <RoundedBox args={[w, h, d]} radius={0.15} smoothness={3} position={[cx, h / 2 + 0.1, cz]} castShadow receiveShadow>
        <primitive object={materials.wall} attach="material" />
      </RoundedBox>

      {/* Roof cap */}
      <mesh position={[cx, h + 0.25, cz]} castShadow>
        <boxGeometry args={[w + 0.3, 0.3, d + 0.3]} />
        <primitive object={materials.roof} attach="material" />
      </mesh>

      {/* Ridge skylights */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[cx, h + 0.42, cz + s * d * 0.22]}>
          <boxGeometry args={[w * 0.72, 0.08, 0.5]} />
          <primitive object={materials.cyan} attach="material" />
        </mesh>
      ))}

      {/* Louver window band (front face) */}
      {Array.from({ length: Math.max(3, Math.floor(w / 1.2)) }).map((_, i, arr) => {
        const step = w / (arr.length + 1);
        return (
          <mesh key={i} position={[cx - w / 2 + step * (i + 1), h * 0.55, cz + d / 2 + 0.01]}>
            <boxGeometry args={[0.25, h * 0.4, 0.02]} />
            <primitive object={materials.glass} attach="material" />
          </mesh>
        );
      })}

      {/* Accent outline (active / crit) */}
      {(active || stage.health === "crit") && (
        <lineSegments position={[cx, h / 2 + 0.1, cz]}>
          <edgesGeometry args={[new THREE.BoxGeometry(w + 0.05, h + 0.05, d + 0.05)]} />
          <primitive object={strokeMat} attach="material" />
        </lineSegments>
      )}

      {/* Stage-specific interior/exterior detail */}
      <StageContent stage={stage} materials={materials} />

      {/* Health dot below building */}
      <mesh position={[cx, 0.16, cz + d / 2 + 0.9]}>
        <sphereGeometry args={[0.18, 12, 12]} />
        <meshStandardMaterial color={HEALTH_COLOR[stage.health]} emissive={HEALTH_COLOR[stage.health]} emissiveIntensity={0.6} />
      </mesh>

      {/* Label */}
      <Html position={[cx, -0.3, cz + d / 2 + 1.6]} center distanceFactor={22} zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
        <div
          style={{
            fontFamily: "var(--font-mono, ui-monospace)",
            fontSize: 11,
            fontWeight: active ? 700 : 500,
            color: active ? "var(--color-primary, #e0894d)" : "var(--color-muted-foreground, #9ca3af)",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            whiteSpace: "nowrap",
            textShadow: "0 1px 4px rgba(0,0,0,0.7)",
          }}
        >
          {stage.label}
        </div>
      </Html>
    </group>
  );
}

/* ---------- Per-stage industrial content ---------- */

function StageContent({ stage, materials }: { stage: StageDef; materials: ReturnType<typeof useFactoryMaterials> }) {
  switch (stage.key) {
    case "bonded":     return <BondedContent m={materials} />;
    case "inspection": return <InspectionContent m={materials} />;
    case "cutting":    return <CuttingContent m={materials} />;
    case "sewing":     return <SewingContent m={materials} />;
    case "washing":    return <WashingContent m={materials} />;
    case "finishing":  return <FinishingContent m={materials} />;
    case "packing":    return <PackingContent m={materials} />;
    case "ctpat":      return <CtpatContent m={materials} />;
  }
}

type M = ReturnType<typeof useFactoryMaterials>;

function BondedContent({ m }: { m: M }) {
  // Fabric roll racks on roof top? Instead: shipping container beside building
  const truck = useRef<THREE.Group>(null);
  useFrame((state) => {
    const t = (state.clock.getElapsedTime() % 14) / 14;
    if (truck.current) {
      truck.current.position.x = -5 + t * 10;
      truck.current.visible = t < 0.9;
    }
  });
  return (
    <group>
      {/* Loading dock container */}
      <mesh position={[0, 1.5, 5.2]} castShadow>
        <boxGeometry args={[5, 2.4, 1.6]} />
        <meshStandardMaterial color="#b0743e" roughness={0.85} metalness={0.1} />
      </mesh>
      {/* Corrugation lines */}
      {Array.from({ length: 10 }).map((_, i) => (
        <mesh key={i} position={[-2.3 + i * 0.5, 1.5, 6.02]}>
          <boxGeometry args={[0.02, 2.3, 0.02]} />
          <primitive object={m.roof} attach="material" />
        </mesh>
      ))}
      {/* Forklift shuttle */}
      <group ref={truck} position={[-3, 0.3, 6.5]}>
        <mesh castShadow>
          <boxGeometry args={[1.2, 0.6, 0.9]} />
          <primitive object={m.copper} attach="material" />
        </mesh>
        <mesh position={[0.7, 0.4, 0]}>
          <boxGeometry args={[0.1, 0.8, 0.9]} />
          <primitive object={m.copper} attach="material" />
        </mesh>
        <mesh position={[0.95, 0.05, 0]}>
          <boxGeometry args={[0.6, 0.1, 0.9]} />
          <primitive object={m.metal} attach="material" />
        </mesh>
      </group>
    </group>
  );
}

function InspectionContent({ m }: { m: M }) {
  const scan = useRef<THREE.Mesh>(null);
  useFrame((s) => {
    if (scan.current) {
      const t = (Math.sin(s.clock.elapsedTime * 1.2) + 1) / 2;
      scan.current.position.z = -1.5 + t * 3;
    }
  });
  return (
    <group position={[0, 0, 0]}>
      {[-1.6, 0, 1.6].map((x) => (
        <group key={x} position={[x, 0.6, 0]}>
          <mesh castShadow>
            <boxGeometry args={[1.2, 1.2, 3]} />
            <primitive object={m.metal} attach="material" />
          </mesh>
          <mesh position={[0, 0.65, 0]}>
            <boxGeometry args={[1.3, 0.1, 3.2]} />
            <primitive object={m.cyan} attach="material" />
          </mesh>
        </group>
      ))}
      <mesh ref={scan} position={[0, 1.3, 0]}>
        <boxGeometry args={[5, 0.05, 0.15]} />
        <primitive object={m.cyan} attach="material" />
      </mesh>
    </group>
  );
}

function CuttingContent({ m }: { m: M }) {
  const gantry = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (gantry.current) {
      gantry.current.position.x = Math.sin(s.clock.elapsedTime * 0.6) * 2.5;
    }
  });
  return (
    <group position={[0, 0, 0]}>
      {/* Long spreading table */}
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[6.5, 0.15, 2.4]} />
        <primitive object={m.metal} attach="material" />
      </mesh>
      {/* Fabric spread */}
      <mesh position={[0, 0.66, 0]}>
        <boxGeometry args={[6.3, 0.05, 2.2]} />
        <primitive object={m.fabric} attach="material" />
      </mesh>
      {/* Gantry rails */}
      <mesh position={[0, 1.6, 1.3]}>
        <boxGeometry args={[6.5, 0.06, 0.06]} />
        <primitive object={m.metal} attach="material" />
      </mesh>
      <mesh position={[0, 1.6, -1.3]}>
        <boxGeometry args={[6.5, 0.06, 0.06]} />
        <primitive object={m.metal} attach="material" />
      </mesh>
      {/* Gantry head */}
      <group ref={gantry}>
        <mesh position={[0, 1.4, 0]} castShadow>
          <boxGeometry args={[0.8, 0.5, 2.7]} />
          <primitive object={m.copper} attach="material" />
        </mesh>
        <mesh position={[0, 0.85, 0]}>
          <boxGeometry args={[0.3, 0.5, 0.3]} />
          <primitive object={m.cyan} attach="material" />
        </mesh>
      </group>
    </group>
  );
}

function SewingContent({ m }: { m: M }) {
  // Two rows of sewing machines; needle bobbing via instanced offset
  const rows = 2;
  const cols = 10;
  const needleRefs = useRef<THREE.Group[]>([]);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    needleRefs.current.forEach((g, i) => {
      if (g) g.position.y = 0.9 + Math.abs(Math.sin(t * 10 + i * 0.7)) * 0.12;
    });
  });
  return (
    <group>
      {Array.from({ length: rows }).map((_, r) =>
        Array.from({ length: cols }).map((_, c) => {
          const x = -4.5 + c * 1.0;
          const z = -1.6 + r * 3.2;
          const idx = r * cols + c;
          return (
            <group key={`${r}-${c}`} position={[x, 0.6, z]}>
              {/* Table */}
              <mesh castShadow>
                <boxGeometry args={[0.85, 0.1, 0.7]} />
                <primitive object={m.wall} attach="material" />
              </mesh>
              {/* Head */}
              <mesh position={[0, 0.25, -0.05]} castShadow>
                <boxGeometry args={[0.7, 0.35, 0.28]} />
                <primitive object={m.metal} attach="material" />
              </mesh>
              {/* Needle */}
              <group ref={(el) => { if (el) needleRefs.current[idx] = el; }} position={[0.15, 0.9, -0.05]}>
                <mesh>
                  <cylinderGeometry args={[0.02, 0.02, 0.35, 6]} />
                  <primitive object={m.metal} attach="material" />
                </mesh>
              </group>
              {/* Operator (silhouette) */}
              <mesh position={[0, 0.3, 0.55]}>
                <sphereGeometry args={[0.15, 10, 10]} />
                <meshStandardMaterial color="#3f4855" />
              </mesh>
              <mesh position={[0, 0, 0.55]}>
                <boxGeometry args={[0.35, 0.5, 0.25]} />
                <meshStandardMaterial color="#2a323d" />
              </mesh>
            </group>
          );
        })
      )}
      {/* Central aisle marker */}
      <mesh position={[0, 0.61, 0]}>
        <boxGeometry args={[10, 0.02, 0.5]} />
        <meshStandardMaterial color="#e0894d" emissive="#e0894d" emissiveIntensity={0.25} />
      </mesh>
    </group>
  );
}

function WashingContent({ m }: { m: M }) {
  const drums = useRef<THREE.Group[]>([]);
  const steamRefs = useRef<THREE.Mesh[]>([]);
  useFrame((s, dt) => {
    drums.current.forEach((g) => { if (g) g.rotation.z += dt * 2.2; });
    steamRefs.current.forEach((mesh, i) => {
      if (!mesh) return;
      mesh.position.y += dt * 0.6;
      (mesh.material as THREE.MeshStandardMaterial).opacity = Math.max(0, 0.35 - (mesh.position.y - 4) * 0.25);
      if (mesh.position.y > 6.5) {
        mesh.position.y = 4;
        (mesh.material as THREE.MeshStandardMaterial).opacity = 0.35;
      }
      mesh.position.x = -2 + i * 2 + Math.sin(s.clock.elapsedTime + i) * 0.15;
    });
  });
  return (
    <group>
      {[-2.5, 0, 2.5].map((x, i) => (
        <group key={x} position={[x, 1.4, 0]}>
          <mesh castShadow>
            <boxGeometry args={[1.8, 2.6, 2.4]} />
            <primitive object={m.wall} attach="material" />
          </mesh>
          {/* Drum front */}
          <group ref={(el) => { if (el) drums.current[i] = el; }} position={[0, 0, 1.22]}>
            <mesh>
              <torusGeometry args={[0.7, 0.08, 12, 24]} />
              <primitive object={m.metal} attach="material" />
            </mesh>
            <mesh>
              <circleGeometry args={[0.65, 24]} />
              <primitive object={m.glass} attach="material" />
            </mesh>
          </group>
        </group>
      ))}
      {/* Steam plumes */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(el) => { if (el) steamRefs.current[i] = el; }} position={[-2 + i * 2, 4, 0]}>
          <sphereGeometry args={[0.6, 12, 12]} />
          <meshStandardMaterial color="#a4c9d9" transparent opacity={0.35} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function FinishingContent({ m }: { m: M }) {
  const iron = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (iron.current) iron.current.position.x = Math.sin(s.clock.elapsedTime * 1.5) * 1.2;
  });
  return (
    <group>
      {[-2.2, 0, 2.2].map((x) => (
        <group key={x} position={[x, 0.6, 0]}>
          <mesh castShadow>
            <boxGeometry args={[1.5, 0.2, 2.4]} />
            <primitive object={m.metal} attach="material" />
          </mesh>
          <mesh position={[0, 0.15, 0]}>
            <boxGeometry args={[1.3, 0.06, 2.2]} />
            <primitive object={m.fabric} attach="material" />
          </mesh>
        </group>
      ))}
      <group ref={iron} position={[0, 0.85, 0]}>
        <mesh>
          <boxGeometry args={[0.5, 0.2, 0.35]} />
          <primitive object={m.copper} attach="material" />
        </mesh>
      </group>
      {/* Hanging garments */}
      <mesh position={[0, 3.5, -2.5]}>
        <boxGeometry args={[6, 0.08, 0.08]} />
        <primitive object={m.metal} attach="material" />
      </mesh>
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={i} position={[-2.8 + i * 0.8, 2.7, -2.5]}>
          <boxGeometry args={[0.5, 1.4, 0.05]} />
          <meshStandardMaterial color={i % 2 ? "#4a5a6b" : "#6b5a4a"} roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function PackingContent({ m }: { m: M }) {
  const cartons = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!cartons.current) return;
    cartons.current.children.forEach((c) => {
      c.position.x += dt * 1.2;
      if (c.position.x > 3.5) c.position.x = -3.5;
    });
  });
  return (
    <group>
      {/* Conveyor */}
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[7, 0.15, 1.2]} />
        <primitive object={m.belt} attach="material" />
      </mesh>
      <mesh position={[0, 0.63, 0]}>
        <boxGeometry args={[7, 0.02, 1]} />
        <primitive object={m.beltHi} attach="material" />
      </mesh>
      {/* Barcode arch */}
      <mesh position={[1.5, 1.6, 0]}>
        <boxGeometry args={[0.15, 2, 1.4]} />
        <primitive object={m.metal} attach="material" />
      </mesh>
      <mesh position={[1.5, 2.5, 0]}>
        <boxGeometry args={[0.3, 0.15, 1.4]} />
        <primitive object={m.cyan} attach="material" />
      </mesh>
      {/* Cartons */}
      <group ref={cartons}>
        {Array.from({ length: 5 }).map((_, i) => (
          <mesh key={i} position={[-3 + i * 1.4, 0.85, 0]} castShadow>
            <boxGeometry args={[0.6, 0.45, 0.6]} />
            <primitive object={m.carton} attach="material" />
          </mesh>
        ))}
      </group>
      {/* Pallet stack */}
      <mesh position={[-3.3, 0.4, -2.2]} castShadow>
        <boxGeometry args={[1.4, 0.8, 1.2]} />
        <primitive object={m.carton} attach="material" />
      </mesh>
      <mesh position={[-3.3, 1.1, -2.2]} castShadow>
        <boxGeometry args={[1.4, 0.6, 1.2]} />
        <primitive object={m.carton} attach="material" />
      </mesh>
    </group>
  );
}

function CtpatContent({ m }: { m: M }) {
  const truck = useRef<THREE.Group>(null);
  const beam = useRef<THREE.Mesh>(null);
  useFrame((s) => {
    const t = ((s.clock.elapsedTime * 0.15) % 1);
    if (truck.current) {
      truck.current.position.x = -3 + t * 8;
      truck.current.visible = t < 0.95;
    }
    if (beam.current) {
      const mat = beam.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.4 + Math.sin(s.clock.elapsedTime * 3) * 0.2;
    }
  });
  return (
    <group>
      {/* Gate posts */}
      {[-2, 2].map((x) => (
        <mesh key={x} position={[x, 1.5, 3]} castShadow>
          <boxGeometry args={[0.4, 3, 0.4]} />
          <primitive object={m.metal} attach="material" />
        </mesh>
      ))}
      {/* Scanner beam */}
      <mesh ref={beam} position={[0, 1.5, 3]}>
        <boxGeometry args={[3.8, 0.08, 0.08]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.6} />
      </mesh>
      {/* Container truck */}
      <group ref={truck} position={[-3, 0.6, 3]}>
        <mesh castShadow>
          <boxGeometry args={[2.6, 1.3, 1.4]} />
          <primitive object={m.wall} attach="material" />
        </mesh>
        <mesh position={[1.5, 0.15, 0]} castShadow>
          <boxGeometry args={[0.9, 0.9, 1.2]} />
          <primitive object={m.copper} attach="material" />
        </mesh>
        {/* Corrugation */}
        {Array.from({ length: 6 }).map((_, i) => (
          <mesh key={i} position={[-1.1 + i * 0.4, 0, 0.72]}>
            <boxGeometry args={[0.03, 1.2, 0.02]} />
            <primitive object={m.metal} attach="material" />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/* ---------- Ground, belt, particles ---------- */

function Ground({ m }: { m: M }) {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[160, 40]} />
        <primitive object={m.floor} attach="material" />
      </mesh>
      {/* Faint grid via thin lines */}
      {Array.from({ length: 21 }).map((_, i) => (
        <mesh key={`gx-${i}`} position={[-50 + i * 5, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.03, 30]} />
          <meshBasicMaterial color="#2a2f38" transparent opacity={0.35} />
        </mesh>
      ))}
      {Array.from({ length: 9 }).map((_, i) => (
        <mesh key={`gz-${i}`} position={[0, 0.02, -14 + i * 3.5]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[110, 0.03]} />
          <meshBasicMaterial color="#2a2f38" transparent opacity={0.35} />
        </mesh>
      ))}
    </>
  );
}

function Belt({ m }: { m: M }) {
  return (
    <group position={[0, 0.15, -6]}>
      <mesh receiveShadow>
        <boxGeometry args={[100, 0.12, 1.4]} />
        <primitive object={m.belt} attach="material" />
      </mesh>
      <mesh position={[0, 0.08, 0]}>
        <boxGeometry args={[100, 0.02, 1.2]} />
        <primitive object={m.beltHi} attach="material" />
      </mesh>
    </group>
  );
}

function BeltParticles() {
  const groupRef = useRef<THREE.Group>(null);
  const items = useMemo(
    () => Array.from({ length: 22 }, (_, i) => ({
      offset: i * (100 / 22),
      color: i % 3 === 0 ? "#38bdf8" : i % 3 === 1 ? "#e0894d" : "#e6d5b8",
      shape: i % 4,
    })),
    []
  );
  useFrame((_, dt) => {
    if (!groupRef.current) return;
    groupRef.current.children.forEach((c, i) => {
      c.position.x += dt * 3.2;
      if (c.position.x > 50) c.position.x = -50;
      c.rotation.y += dt * (1 + (i % 3) * 0.3);
    });
  });
  return (
    <group ref={groupRef} position={[0, 0.45, -6]}>
      {items.map((it, i) => (
        <mesh key={i} position={[-50 + it.offset, 0, 0]} castShadow>
          {it.shape === 0 ? <cylinderGeometry args={[0.22, 0.22, 0.5, 12]} />
            : it.shape === 1 ? <boxGeometry args={[0.42, 0.28, 0.42]} />
            : it.shape === 2 ? <boxGeometry args={[0.35, 0.35, 0.35]} />
            : <sphereGeometry args={[0.22, 12, 12]} />}
          <meshStandardMaterial color={it.color} emissive={it.color} emissiveIntensity={0.25} roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- Camera dolly (subtle drift) ---------- */

function IsoRig() {
  const camRef = useRef<THREE.OrthographicCamera>(null);
  useFrame((s) => {
    if (!camRef.current) return;
    // subtle horizontal drift for parallax feel
    const t = s.clock.elapsedTime;
    camRef.current.position.x = 60 + Math.sin(t * 0.15) * 1.5;
    camRef.current.lookAt(0, 3, 0);
  });
  return (
    <OrthographicCamera
      ref={camRef}
      makeDefault
      position={[60, 40, 60]}
      zoom={13}
      near={-200}
      far={400}
    />
  );
}

/* ---------- Scene ---------- */

function Scene({ activeStage, onSelect }: { activeStage: StageKey; onSelect: (k: StageKey) => void }) {
  const materials = useFactoryMaterials();
  const [hovered, setHovered] = useState<StageKey | null>(null);

  return (
    <>
      <IsoRig />

      {/* Lighting */}
      <ambientLight intensity={0.45} color="#b6c2d0" />
      <hemisphereLight args={["#c9d5e4", "#1a1d24", 0.55]} />
      <directionalLight
        position={[40, 60, 25]}
        intensity={1.6}
        color="#ffd8b2"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-70}
        shadow-camera-right={70}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
      />
      <directionalLight position={[-30, 25, -20]} intensity={0.4} color="#38bdf8" />

      <Ground m={materials} />
      <Belt m={materials} />
      <BeltParticles />

      {STAGES.map((s) => (
        <Building
          key={s.key}
          stage={s}
          active={s.key === activeStage}
          hovered={hovered === s.key}
          onSelect={() => onSelect(s.key)}
          onHover={(h) => setHovered(h ? s.key : null)}
          materials={materials}
        />
      ))}

      <ContactShadows position={[0, 0.03, 0]} opacity={0.55} scale={140} blur={2.4} far={20} />

      {/* Rim fog */}
      <fog attach="fog" args={["#0b0d12", 60, 180]} />
    </>
  );
}

/* ---------- Public component ---------- */

export function FactoryTwin3D({ activeStage, onSelect }: { activeStage: StageKey; onSelect: (k: StageKey) => void }) {
  return (
    <div className="relative w-full h-[280px] md:h-[380px]">
      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{ antialias: true, powerPreference: "high-performance", alpha: true }}
        style={{ background: "linear-gradient(180deg, rgba(20,22,28,0) 0%, rgba(20,22,28,0.35) 100%)" }}
      >
        <Suspense fallback={null}>
          <Scene activeStage={activeStage} onSelect={onSelect} />
        </Suspense>
      </Canvas>
      {/* Vignette overlay */}
      <div className="pointer-events-none absolute inset-0 [background:radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,0,0.35)_100%)]" />
    </div>
  );
}

export default FactoryTwin3D;
