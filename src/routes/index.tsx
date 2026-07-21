import { createFileRoute } from "@tanstack/react-router";
import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from "motion/react";
import {
  Sun, Moon, Command, Activity, Zap, AlertTriangle, Sparkles, ArrowRight,
  Package, ScanLine, Scissors, Shirt, Droplets, WashingMachine, Boxes, Truck,
  ChevronRight, TrendingUp, TrendingDown, Users, Cpu, Wrench, Radio, MapPin,
  Play, Pause, Search, Bell, Circle,
} from "lucide-react";

const FactoryTwin3D = lazy(() => import("@/components/factory-twin-3d"));

export const Route = createFileRoute("/")({ component: CooCommandCenter });

/* ================================================================== */
/* Domain data                                                          */
/* ================================================================== */

type StageKey =
  | "bonded" | "inspection" | "cutting" | "sewing"
  | "washing" | "finishing" | "packing" | "ctpat";

type Health = "ok" | "warn" | "crit";

const STAGES: Array<{
  key: StageKey; label: string; short: string; icon: React.ComponentType<{ className?: string }>;
  health: Health; throughput: number; queue: number; wip: number;
  capacity: number; utilization: number; delay: string; aiNote: string;
}> = [
  { key: "bonded", label: "Bonded Warehouse", short: "Warehouse", icon: Package, health: "ok",
    throughput: 128, queue: 42, wip: 1840, capacity: 2200, utilization: 83,
    delay: "on track", aiNote: "Fabric for H&M #48210 exhausted in 19h." },
  { key: "inspection", label: "Fabric Inspection", short: "Inspection", icon: ScanLine, health: "ok",
    throughput: 96, queue: 18, wip: 612, capacity: 900, utilization: 68,
    delay: "on track", aiNote: "Shade variation trending on Lot L-7742." },
  { key: "cutting", label: "Cutting", short: "Cutting", icon: Scissors, health: "warn",
    throughput: 74, queue: 61, wip: 4380, capacity: 5200, utilization: 84,
    delay: "+12 min risk", aiNote: "Reduce marker length 2% → save 38,000 BDT today." },
  { key: "sewing", label: "Sewing", short: "Sewing", icon: Shirt, health: "warn",
    throughput: 312, queue: 128, wip: 18420, capacity: 22000, utilization: 88,
    delay: "line 14 lagging", aiNote: "Rebalance 22 operators to Line 7 → +6% recovery." },
  { key: "washing", label: "Washing", short: "Washing", icon: WashingMachine, health: "ok",
    throughput: 210, queue: 34, wip: 6210, capacity: 8000, utilization: 78,
    delay: "on track", aiNote: "Cut steam 4% on Recipe R-12 with no quality loss." },
  { key: "finishing", label: "Finishing", short: "Finishing", icon: Droplets, health: "ok",
    throughput: 260, queue: 27, wip: 3980, capacity: 5000, utilization: 79,
    delay: "on track", aiNote: "Predicted reject rate 1.8% on Order 48210." },
  { key: "packing", label: "Packing", short: "Packing", icon: Boxes, health: "ok",
    throughput: 180, queue: 12, wip: 2140, capacity: 3200, utilization: 67,
    delay: "on track", aiNote: "3 containers ready for seal by 18:40." },
  { key: "ctpat", label: "C-TPAT", short: "C-TPAT", icon: Truck, health: "crit",
    throughput: 42, queue: 4, wip: 210, capacity: 320, utilization: 66,
    delay: "seal audit", aiNote: "Container CN-4429 seal mismatch — hold recommended." },
];

const PRIORITIES = [
  { stage: "Cutting", site: "Industrial Park", prediction: "Line 14 idle in 26 min",
    action: "Move 18 operators from Line 22", recovery: "+5.0%", severity: "warn" as const },
  { stage: "Sewing",  site: "Ashulia",         prediction: "Bundle starvation on L-7 in 41 min",
    action: "Release 4 bundles from queue B-114", recovery: "+3.2%", severity: "warn" as const },
  { stage: "C-TPAT",  site: "Tongi",           prediction: "Seal mismatch on CN-4429",
    action: "Hold container, dispatch QC-3 audit", recovery: "risk avoided", severity: "crit" as const },
  { stage: "Washing", site: "Tangail",         prediction: "Steam pressure drop in 12 min",
    action: "Shift Recipe R-12 batches to Boiler #3", recovery: "+1.8%", severity: "warn" as const },
  { stage: "Warehouse", site: "Dhaka",         prediction: "H&M fabric out in 19h",
    action: "Fast-track LC for supplier NanFeng", recovery: "avoid 41h stall", severity: "crit" as const },
];

const FACTORIES = [
  { name: "Industrial Park", city: "Savar",   eff: 92, cap: 22000, wip: 18420, delay: -3,  ai: 94 },
  { name: "Ashulia",         city: "Dhaka",   eff: 88, cap: 18000, wip: 15220, delay: 4,   ai: 87 },
  { name: "Tongi",           city: "Gazipur", eff: 84, cap: 12000, wip: 10480, delay: 12,  ai: 79 },
  { name: "Tangail",         city: "Tangail", eff: 90, cap: 9500,  wip: 8110,  delay: -1,  ai: 91 },
  { name: "Dhaka HQ Line",   city: "Dhaka",   eff: 86, cap: 6200,  wip: 5210,  delay: 6,   ai: 83 },
];

const BUYERS = [
  { buyer: "H&M",       order: "48210", stage: 4, health: "warn" as const, qty: 42000, ship: "Jul 28" },
  { buyer: "Levi's",    order: "77104", stage: 3, health: "ok"   as const, qty: 28500, ship: "Jul 30" },
  { buyer: "Gap",       order: "22118", stage: 5, health: "ok"   as const, qty: 34200, ship: "Aug 02" },
  { buyer: "Zara",      order: "90441", stage: 2, health: "warn" as const, qty: 18400, ship: "Aug 05" },
  { buyer: "Uniqlo",    order: "11290", stage: 6, health: "ok"   as const, qty: 51200, ship: "Aug 08" },
  { buyer: "Marks & S", order: "63019", stage: 7, health: "crit" as const, qty: 22100, ship: "Aug 10" },
];

const TIMELINE = [
  { t: "17:42", kind: "ai",    text: "AI moved 18 operators → Line 7 (Ashulia)" },
  { t: "17:38", kind: "flow",  text: "Bundle B-4419 completed at Cutting (2,140 pcs)" },
  { t: "17:35", kind: "buyer", text: "H&M approved lab dip for Order 48210" },
  { t: "17:31", kind: "mach",  text: "Sewing Machine SM-217 restarted after 4-min fault" },
  { t: "17:24", kind: "ship",  text: "Container CN-4402 released — Chittagong bound" },
  { t: "17:19", kind: "qc",    text: "QC passed 1,240 pcs (Finishing, Line 12)" },
  { t: "17:11", kind: "ai",    text: "Predicted 41-min bundle starvation on L-7" },
  { t: "17:04", kind: "flow",  text: "Roll R-7712 cleared Fabric Inspection (98.4%)" },
];

const MACHINES = [
  { id: "SM-217", state: "run",  hrs: 412, name: "Sewing #217" },
  { id: "SM-084", state: "warn", hrs: 96,  name: "Sewing #084" },
  { id: "CT-011", state: "run",  hrs: 780, name: "Auto Cutter #011" },
  { id: "WM-006", state: "run",  hrs: 320, name: "Washer #006" },
  { id: "WM-009", state: "crit", hrs: 12,  name: "Washer #009" },
  { id: "IR-042", state: "run",  hrs: 214, name: "Ironer #042" },
  { id: "IR-050", state: "warn", hrs: 71,  name: "Ironer #050" },
  { id: "BS-003", state: "run",  hrs: 640, name: "Boiler #003" },
];

/* ================================================================== */
/* Root                                                                 */
/* ================================================================== */

function CooCommandCenter() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [activeStage, setActiveStage] = useState<StageKey>("sewing");
  const [live, setLive] = useState(true);
  const [clock, setClock] = useState<Date | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.classList.toggle("light", theme === "light");
  }, [theme]);

  useEffect(() => {
    setClock(new Date());
    if (!live) return;
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, [live]);

  const stage = STAGES.find((s) => s.key === activeStage)!;

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary/30">
      <AmbientBackdrop />
      <TopBar
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        live={live}
        onToggleLive={() => setLive((l) => !l)}
        clock={clock}
      />

      <main className="relative mx-auto max-w-[1600px] px-6 pb-24 pt-6 space-y-10">
        <HeroPipeline activeStage={activeStage} onSelect={setActiveStage} />

        <StageDetail stage={stage} />

        <LiveProductionMonitoring />

        <section className="grid grid-cols-12 gap-6">
          <PriorityCenter />
          <BottleneckEngine />
        </section>

        <ProductionRiver />

        <section className="grid grid-cols-12 gap-6">
          <FactoryMatrix />
          <WorkforceIntelligence />
        </section>

        <section className="grid grid-cols-12 gap-6">
          <MachineHealth />
          <BuyerOrderFlow />
          <OperationsTimeline />
        </section>

        <Footer />
      </main>

      <CooAiCopilot />
    </div>
  );
}

/* ================================================================== */
/* Ambient background                                                   */
/* ================================================================== */

function AmbientBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-grid mask-radial opacity-70" />
      <div
        className="absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full blur-3xl opacity-30"
        style={{ background: "radial-gradient(closest-side, var(--color-flow), transparent 70%)" }}
      />
      <div
        className="absolute bottom-0 right-0 h-[420px] w-[720px] rounded-full blur-3xl opacity-20"
        style={{ background: "radial-gradient(closest-side, var(--color-ai), transparent 70%)" }}
      />
    </div>
  );
}

/* ================================================================== */
/* Top bar                                                              */
/* ================================================================== */

function TopBar({ theme, onToggleTheme, live, onToggleLive, clock }: {
  theme: "dark" | "light"; onToggleTheme: () => void;
  live: boolean; onToggleLive: () => void; clock: Date | null;
}) {
  const t = clock ? clock.toLocaleTimeString("en-GB", { hour12: false }) : "--:--:--";
  const d = clock ? clock.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" }) : "—";
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 glass">
      <div className="mx-auto flex max-w-[1600px] items-center gap-4 px-6 py-3">
        <div className="flex items-center gap-3">
          <div className="relative grid h-9 w-9 place-items-center rounded-lg bg-primary/15 text-primary hairline">
            <Command className="h-4 w-4" />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-primary animate-pulse-soft" />
          </div>
          <div className="leading-tight">
            <div className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Ha-Meem OS</div>
            <div className="font-display text-sm font-semibold">COO Command Center</div>
          </div>
        </div>

        <nav className="ml-6 hidden md:flex items-center gap-1 text-xs text-muted-foreground">
          {["Flow", "Bottlenecks", "Workforce", "Machines", "Orders", "Timeline"].map((n, i) => (
            <a key={n} href={`#${n.toLowerCase()}`}
               className={`rounded-md px-3 py-1.5 transition hover:text-foreground hover:bg-surface-2 ${i === 0 ? "text-foreground bg-surface-2" : ""}`}>
              {n}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <div className="hidden md:flex items-center gap-2 rounded-md border border-border bg-surface/60 px-2.5 py-1.5 text-xs text-muted-foreground">
            <Search className="h-3.5 w-3.5" />
            <span>Search orders, lines, buyers…</span>
            <kbd className="ml-3 rounded bg-surface-3 px-1.5 py-0.5 font-mono text-[10px]">⌘K</kbd>
          </div>

          <button onClick={onToggleLive}
            className="flex items-center gap-2 rounded-md border border-border bg-surface/60 px-2.5 py-1.5 text-xs hover:bg-surface-2 transition">
            {live ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{live ? "Live" : "Paused"}</span>
            <span className={`h-1.5 w-1.5 rounded-full ${live ? "bg-ok animate-pulse-soft" : "bg-muted-foreground"}`} />
          </button>

          <div className="hidden lg:flex flex-col items-end px-2 font-mono text-[11px] leading-tight text-muted-foreground">
            <span className="text-foreground text-xs tabular-nums">{t}</span>
            <span>{d} · BDT</span>
          </div>

          <button className="grid h-8 w-8 place-items-center rounded-md border border-border bg-surface/60 hover:bg-surface-2 transition relative">
            <Bell className="h-3.5 w-3.5" />
            <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-crit" />
          </button>

          <button onClick={onToggleTheme}
            className="grid h-8 w-8 place-items-center rounded-md border border-border bg-surface/60 hover:bg-surface-2 transition"
            aria-label="Toggle theme">
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          <div className="ml-1 hidden sm:flex items-center gap-2 rounded-md border border-border bg-surface/60 pl-1 pr-2.5 py-1">
            <div className="grid h-6 w-6 place-items-center rounded bg-gradient-to-br from-primary to-accent text-[10px] font-semibold text-primary-foreground">
              RH
            </div>
            <div className="leading-tight">
              <div className="text-xs font-medium">Rafiq H.</div>
              <div className="text-[10px] text-muted-foreground">COO · Ops</div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

/* ================================================================== */
/* Hero — the Digital Twin pipeline                                     */
/* ================================================================== */

function HeroPipeline({ activeStage, onSelect }:
  { activeStage: StageKey; onSelect: (k: StageKey) => void }) {
  return (
    <section id="flow" className="relative overflow-hidden rounded-2xl border border-border bg-surface/70 hairline">
      <div className="absolute inset-0 bg-grid-fine opacity-40 mask-radial" />
      <div className="relative flex items-start justify-between gap-4 border-b border-border/60 px-6 py-5">
        <div>
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
            <Activity className="h-3 w-3" /> Living Factory · Digital Twin
          </div>
          <h1 className="mt-1 font-display text-2xl font-semibold leading-tight sm:text-3xl">
            Step inside Ha-Meem.<br />
            <span className="text-shimmer">Fabric to container, in one glance.</span>
          </h1>
        </div>
        <div className="hidden md:flex items-center gap-6 pt-1">
          <Stat label="Throughput" value="1,302" unit="/hr" trend={+2.4} />
          <Stat label="OEE" value="86.4" unit="%" trend={+0.6} />
          <Stat label="Delay risk" value="12" unit="min" trend={-4} inverse />
          <Stat label="AI actions" value="47" unit="today" trend={+8} />
        </div>
      </div>

      <div className="relative">
        <ClientOnly fallback={<div className="h-[280px] md:h-[380px] bg-surface-2/40 animate-pulse" />}>
          <Suspense fallback={<div className="h-[280px] md:h-[380px] bg-surface-2/40 animate-pulse" />}>
            <FactoryTwin3D activeStage={activeStage} onSelect={onSelect} />
          </Suspense>
        </ClientOnly>
        <StageChips activeStage={activeStage} onSelect={onSelect} />
      </div>
    </section>
  );
}

function Stat({ label, value, unit, trend, inverse }:
  { label: string; value: string; unit?: string; trend: number; inverse?: boolean }) {
  const good = inverse ? trend < 0 : trend > 0;
  return (
    <div className="leading-tight">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="flex items-baseline gap-1.5">
        <span className="font-display text-xl font-semibold tabular-nums">{value}</span>
        {unit && <span className="text-[11px] text-muted-foreground">{unit}</span>}
      </div>
      <div className={`mt-0.5 flex items-center gap-1 text-[10px] ${good ? "text-ok" : "text-crit"}`}>
        {good ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
        {trend > 0 ? "+" : ""}{trend}
      </div>
    </div>
  );
}

/* ============ Living Factory Panorama ============ */

const STAGE_HOTSPOTS: Record<StageKey, { x: number; y: number; label: string }> = {
  bonded:     { x: 100,  y: 205, label: "Bonded" },
  inspection: { x: 240,  y: 205, label: "Inspection" },
  cutting:    { x: 390,  y: 205, label: "Cutting" },
  sewing:     { x: 565,  y: 205, label: "Sewing" },
  washing:    { x: 745,  y: 205, label: "Washing" },
  finishing:  { x: 905,  y: 205, label: "Finishing" },
  packing:    { x: 1055, y: 205, label: "Packing" },
  ctpat:      { x: 1210, y: 205, label: "C-TPAT" },
};

function BuildingShell({ w, h, accent, crit }: { w: number; h: number; accent?: boolean; crit?: boolean }) {
  const stroke = crit ? "var(--color-crit)" : accent ? "var(--color-primary)" : "var(--color-border)";
  const side = 10;
  return (
    <g>
      {/* iso side face for depth */}
      <path d={`M ${w} 0 L ${w + side} ${side} L ${w + side} ${h} L ${w} ${h} Z`} fill="var(--color-surface)" opacity="0.7" stroke="var(--color-border)" strokeWidth="0.5" />
      {/* roof */}
      <path d={`M 0 10 L ${w*0.14} 0 L ${w} 0 L ${w - w*0.05} 10 Z`} fill="var(--color-surface-3)" stroke="var(--color-border)" strokeWidth="0.6" />
      {/* facade */}
      <rect x="0" y="10" width={w} height={h - 10} fill="var(--color-surface-2)" stroke={stroke} strokeWidth={accent || crit ? 1 : 0.8} opacity="0.95" />
      {/* louver windows */}
      <g opacity="0.45">
        {Array.from({ length: Math.max(3, Math.floor(w / 24)) }).map((_, i) => (
          <line key={i} x1={10 + i * 22} y1={16} x2={10 + i * 22} y2={h - 12} stroke="var(--color-border)" strokeWidth="0.6" />
        ))}
      </g>
      {/* baseboard */}
      <rect x="0" y={h - 6} width={w} height="4" fill="var(--color-surface)" opacity="0.75" />
      {/* contact shadow */}
      <ellipse cx={w/2} cy={h + 5} rx={w * 0.55} ry="3" fill="var(--color-background)" opacity="0.55" />
    </g>
  );
}

function LivingFactoryPanorama({ activeStage, onSelect }: { activeStage: StageKey; onSelect: (k: StageKey) => void }) {
  return (
    <div className="relative w-full">
      <svg viewBox="0 0 1300 260" className="block w-full h-[240px] md:h-[320px]" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="pSky" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--color-surface)" stopOpacity="0" />
            <stop offset="1" stopColor="var(--color-flow)" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id="pFloor" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--color-surface-2)" />
            <stop offset="1" stopColor="var(--color-surface)" />
          </linearGradient>
          <linearGradient id="pBelt" x1="0" x2="1">
            <stop offset="0" stopColor="var(--color-flow)" stopOpacity="0" />
            <stop offset="0.5" stopColor="var(--color-flow)" stopOpacity="0.9" />
            <stop offset="1" stopColor="var(--color-ai)" stopOpacity="0" />
          </linearGradient>
          <radialGradient id="pGlow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="var(--color-primary)" stopOpacity="0.55" />
            <stop offset="1" stopColor="var(--color-primary)" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect x="0" y="0" width="1300" height="260" fill="url(#pSky)" />
        <path d="M 0 170 L 1300 170 L 1300 260 L 0 260 Z" fill="url(#pFloor)" />
        {/* iso floor lines - tapered */}
        <g opacity="0.28">
          {Array.from({ length: 5 }).map((_, i) => {
            const y = 182 + i * 14;
            const inset = i * 22;
            return <line key={i} x1={inset} y1={y} x2={1300 - inset} y2={y} stroke="var(--color-border)" strokeWidth="0.5" />;
          })}
        </g>

        {/* main belt */}
        <path d="M 40 175 H 1260" stroke="var(--color-border)" strokeWidth="10" strokeLinecap="round" />
        <path d="M 40 175 H 1260" stroke="url(#pBelt)" strokeWidth="2.4" strokeLinecap="round" className="animate-flow" />

        {/* Bonded warehouse */}
        <g transform="translate(30, 60)">
          <BuildingShell w={140} h={110} />
          <rect x="10" y="55" width="46" height="30" rx="2" fill="var(--color-surface-3)" stroke="var(--color-border)" />
          <rect x="10" y="55" width="46" height="6" fill="var(--color-flow)" opacity="0.4" />
          <rect x="60" y="45" width="46" height="40" rx="2" fill="var(--color-surface-3)" stroke="var(--color-border)" />
          <rect x="60" y="45" width="46" height="6" fill="var(--color-ai)" opacity="0.4" />
          <ellipse cx="130" cy="72" rx="8" ry="4" fill="var(--color-flow)" opacity="0.6" />
        </g>
        {/* Forklift shuttle */}
        <g>
          <rect x="0" y="0" width="20" height="10" rx="1" fill="var(--color-primary)" opacity="0.9" />
          <rect x="16" y="-8" width="2" height="10" fill="var(--color-primary)" />
          <rect x="18" y="-8" width="10" height="2" fill="var(--color-primary)" />
          <circle cx="4" cy="11" r="2" fill="var(--color-foreground)" opacity="0.6" />
          <circle cx="16" cy="11" r="2" fill="var(--color-foreground)" opacity="0.6" />
          <animateTransform attributeName="transform" type="translate"
            values="70,155; 160,155; 160,155; 70,155" keyTimes="0;0.45;0.55;1" dur="14s" repeatCount="indefinite" />
        </g>

        {/* Inspection */}
        <g transform="translate(180, 80)">
          <BuildingShell w={110} h={90} />
          {[0,1].map(i => (
            <g key={i} transform={`translate(${8 + i*50}, 40)`}>
              <rect width="44" height="30" rx="3" fill="var(--color-surface-3)" stroke="var(--color-border)" />
              <circle cx="8" cy="15" r="4" fill="var(--color-ai)" opacity="0.75" />
              <path d="M 14 15 H 40" stroke="var(--color-flow)" strokeWidth="1.5" className="animate-flow-fast" />
            </g>
          ))}
        </g>

        {/* Cutting */}
        <g transform="translate(320, 75)">
          <BuildingShell w={140} h={95} />
          <rect x="10" y="45" width="120" height="22" rx="2" fill="var(--color-surface-3)" stroke="var(--color-border)" />
          <path d="M 10 56 H 130" stroke="var(--color-flow)" strokeWidth="1.5" className="animate-flow" />
          <rect x="58" y="30" width="30" height="15" rx="2" fill="var(--color-primary)" opacity="0.9" />
          <rect width="8" height="8" rx="1" fill="var(--color-flow)" opacity="0.85">
            <animate attributeName="x" values="10;130" dur="4s" repeatCount="indefinite" />
            <animate attributeName="y" values="72;72" dur="4s" repeatCount="indefinite" />
          </rect>
          <rect width="8" height="8" rx="1" fill="var(--color-flow)" opacity="0.85">
            <animate attributeName="x" values="10;130" dur="4s" begin="-1.6s" repeatCount="indefinite" />
            <animate attributeName="y" values="72;72" dur="4s" begin="-1.6s" repeatCount="indefinite" />
          </rect>
        </g>

        {/* Sewing hall (highlighted always as core) */}
        <g transform="translate(475, 60)">
          <BuildingShell w={180} h={110} accent />
          {Array.from({ length: 4 }).map((_, r) => (
            <g key={r} transform={`translate(10, ${26 + r*20})`}>
              {Array.from({ length: 8 }).map((_, c) => (
                <circle key={c} cx={c*20 + 6} cy="6" r="2.4"
                  fill={r === 2 && c > 3 ? "var(--color-warn)" : "var(--color-flow)"}
                  opacity={r === 2 && c > 3 ? "0.75" : "0.9"}
                  
                  style={{ animationDelay: `${(r*8+c)*0.11}s` }}
                />
              ))}
              <line x1="0" y1="12" x2="168" y2="12" stroke="var(--color-border)" strokeWidth="0.5" />
            </g>
          ))}
        </g>

        {/* Washing */}
        <g transform="translate(670, 70)">
          <BuildingShell w={155} h={100} />
          {[0,1,2].map(i => (
            <g key={i} transform={`translate(${12 + i*47}, 32)`}>
              <rect width="40" height="55" rx="6" fill="var(--color-surface-3)" stroke="var(--color-border)" />
              <circle cx="20" cy="24" r="13" fill="none" stroke="var(--color-ai)" strokeWidth="1.5" strokeDasharray="4 3" className="animate-flow" />
              <circle cx="20" cy="24" r="7" fill="var(--color-ai)" opacity="0.25" />
              <circle cx="20" cy="0" r="3" fill="var(--color-ai)" opacity="0.3">
                <animate attributeName="cy" values="0;-14;-26" dur={`${2.8+i*0.3}s`} repeatCount="indefinite" />
                <animate attributeName="opacity" values="0;0.4;0" dur={`${2.8+i*0.3}s`} repeatCount="indefinite" />
              </circle>
            </g>
          ))}
        </g>

        {/* Finishing */}
        <g transform="translate(840, 75)">
          <BuildingShell w={130} h={95} />
          {[0,1,2].map(i => (
            <g key={i} transform={`translate(${12 + i*40}, 40)`}>
              <path d="M 0 34 L 16 4 L 32 34 L 16 48 Z" fill="var(--color-surface-3)" stroke="var(--color-border)" />
              <circle cx="16" cy="26" r="3" fill="var(--color-flow)" opacity="0.85" />
            </g>
          ))}
        </g>

        {/* Packing */}
        <g transform="translate(985, 80)">
          <BuildingShell w={140} h={90} />
          {Array.from({ length: 8 }).map((_, i) => (
            <g key={i} transform={`translate(${10 + (i%4)*32}, ${34 + Math.floor(i/4)*22})`}>
              <rect width="28" height="20" rx="1.5" fill="var(--color-surface-3)" stroke="var(--color-border)" />
              <line x1="14" y1="0" x2="14" y2="20" stroke="var(--color-border)" strokeWidth="0.4" />
              <line x1="0" y1="10" x2="28" y2="10" stroke="var(--color-border)" strokeWidth="0.4" />
            </g>
          ))}
        </g>

        {/* C-TPAT */}
        <g transform="translate(1140, 80)">
          <BuildingShell w={140} h={90} crit />
          <rect x="10" y="34" width="60" height="26" rx="2" fill="var(--color-surface-3)" stroke="var(--color-border)" />
          <rect x="10" y="34" width="60" height="5" fill="var(--color-crit)" opacity="0.55" />
          <circle cx="66" cy="47" r="3" fill="var(--color-crit)" opacity="0.9" />
        </g>
        {/* Departing truck */}
        <g>
          <rect x="0" y="0" width="46" height="16" rx="2" fill="var(--color-surface-3)" stroke="var(--color-border)" />
          <rect x="40" y="-8" width="16" height="24" rx="2" fill="var(--color-primary)" opacity="0.85" />
          <circle cx="8" cy="18" r="3" fill="var(--color-foreground)" opacity="0.6" />
          <circle cx="20" cy="18" r="3" fill="var(--color-foreground)" opacity="0.6" />
          <circle cx="42" cy="18" r="3" fill="var(--color-foreground)" opacity="0.6" />
          <animateTransform attributeName="transform" type="translate" values="1220,152; 1290,152" dur="8s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="1;1;0" dur="8s" repeatCount="indefinite" />
        </g>

        {/* Belt particles: fabric → bundle → garment → carton */}
        {[0, 0.14, 0.29, 0.43, 0.58, 0.72, 0.86].map((_, i) => (
          <circle key={i} r="2.6" fill={i % 2 ? "var(--color-ai)" : "var(--color-flow)"}>
            <animate attributeName="cx" from="40" to="1260" dur={`${11 + (i%3)}s`} begin={`${-i*1.4}s`} repeatCount="indefinite" />
            <animate attributeName="cy" values="175;173;175" dur={`${11+(i%3)}s`} begin={`${-i*1.4}s`} repeatCount="indefinite" />
            <animate attributeName="opacity" values="0;1;1;1;0" dur={`${11+(i%3)}s`} begin={`${-i*1.4}s`} repeatCount="indefinite" />
          </circle>
        ))}

        {/* Hotspots — static markers, no glow */}
        {STAGES.map((s) => {
          const h = STAGE_HOTSPOTS[s.key];
          const active = s.key === activeStage;
          const color = s.health === "ok" ? "var(--color-ok)" : s.health === "warn" ? "var(--color-warn)" : "var(--color-crit)";
          return (
            <g key={s.key} style={{ cursor: "pointer" }} onClick={() => onSelect(s.key)}>
              <circle cx={h.x} cy={h.y} r={active ? 4.5 : 3.5} fill={color} stroke="var(--color-background)" strokeWidth="1.5" />
              <text x={h.x} y={h.y + 20} textAnchor="middle"
                fill={active ? "var(--color-primary)" : "var(--color-muted-foreground)"}
                fontSize="10" fontFamily="var(--font-mono)"
                fontWeight={active ? 600 : 400}>{h.label}</text>
              {active && (
                <rect x={h.x - 22} y={h.y + 26} width="44" height="1.5" rx="0.75" fill="var(--color-primary)" />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function StageChips({ activeStage, onSelect }: { activeStage: StageKey; onSelect: (k: StageKey) => void }) {
  return (
    <div className="grid grid-cols-4 md:grid-cols-8 gap-2 px-6 pb-6 pt-2">
      {STAGES.map((s, i) => {
        const active = s.key === activeStage;
        const color = s.health === "ok" ? "bg-ok" : s.health === "warn" ? "bg-warn" : "bg-crit";
        return (
          <button key={s.key} onClick={() => onSelect(s.key)}
            className={`group relative rounded-xl border p-2.5 text-left transition ${active ? "border-primary/70 bg-primary/10 glow-flow" : "border-border bg-surface hover:bg-surface-2"}`}>
            <div className="flex items-center gap-2">
              <span className={`h-1.5 w-1.5 rounded-full ${color} animate-pulse-soft`} />
              <span className="font-mono text-[10px] text-muted-foreground">{String(i+1).padStart(2,"0")}</span>
            </div>
            <div className={`mt-1 text-xs font-medium ${active ? "text-foreground" : "text-foreground/85"}`}>{s.short}</div>
            <div className="mt-0.5 font-mono text-[10px] text-muted-foreground tabular-nums">{s.throughput}/hr · {s.utilization}%</div>
            <div className="mt-1.5 h-0.5 w-full overflow-hidden rounded-full bg-surface-3">
              <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${s.utilization}%` }} />
            </div>
          </button>
        );
      })}
    </div>
  );
}

/* ================================================================== */
/* Stage detail — morphs when you click a node                           */
/* ================================================================== */

function StageDetail({ stage }: { stage: (typeof STAGES)[number] }) {
  const Icon = stage.icon;
  const healthTone =
    stage.health === "ok" ? "text-ok bg-ok/10 border-ok/30"
      : stage.health === "warn" ? "text-warn bg-warn/10 border-warn/30"
        : "text-crit bg-crit/10 border-crit/30";

  return (
    <AnimatePresence mode="wait">
      <motion.section
        key={stage.key}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="grid grid-cols-12 gap-6"
      >
        <div className="col-span-12 lg:col-span-7 relative overflow-hidden rounded-2xl border border-border bg-surface p-6">
          <div className="absolute inset-0 bg-grid-fine opacity-30 mask-radial" />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-muted-foreground">
                <Icon className="h-3.5 w-3.5" /> Stage {stage.key === "bonded" ? "01" : ""} · Digital Twin
              </div>
              <h2 className="mt-1 font-display text-2xl font-semibold">{stage.label}</h2>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                {describeStage(stage.key)}
              </p>
            </div>
            <div className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-medium ${healthTone}`}>
              {stage.health === "ok" ? "Healthy" : stage.health === "warn" ? "At risk" : "Critical"}
            </div>
          </div>

          {/* Twin illustration */}
          <div className="relative mt-6 h-72 md:h-80 rounded-xl border border-border/70 bg-surface-2/40 overflow-hidden">
            <IsoTwin stageKey={stage.key} />
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label="Throughput" value={`${stage.throughput}/hr`} />
            <Metric label="Queue" value={`${stage.queue}`} />
            <Metric label="WIP" value={stage.wip.toLocaleString()} />
            <Metric label="Capacity" value={stage.capacity.toLocaleString()} />
          </div>
        </div>

        <div className="col-span-12 lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="mb-2 flex items-center gap-2 text-[11px] uppercase tracking-widest text-muted-foreground">
              <Sparkles className="h-3 w-3 text-ai" /> AI Prediction
            </div>
            <p className="font-display text-lg leading-snug">{stage.aiNote}</p>
            <div className="mt-4 flex items-center gap-2">
              <button className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:brightness-110 transition">
                Apply recommendation <ArrowRight className="h-3 w-3" />
              </button>
              <button className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-surface-2 transition">
                See reasoning
              </button>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <MiniStat label="Confidence" value="94%" />
              <MiniStat label="Impact" value="+5.0%" tone="ok" />
              <MiniStat label="Delay avoided" value="26m" tone="ok" />
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-[11px] uppercase tracking-widest text-muted-foreground">Utilisation · last 12h</div>
              <div className="font-mono text-xs text-muted-foreground tabular-nums">{stage.utilization}%</div>
            </div>
            <UtilizationSpark seed={stage.key} />
          </div>
        </div>
      </motion.section>
    </AnimatePresence>
  );
}

function describeStage(k: StageKey) {
  switch (k) {
    case "bonded": return "Imported fabric, trims and chemicals. Customs, shortages and supplier signals.";
    case "inspection": return "Roll inspection, GSM, width, shade variance, AI defect detection.";
    case "cutting": return "Spreading, CAD markers, auto-cutter, bundles and marker efficiency.";
    case "sewing": return "Live sewing lines, operator balance, SAM, WIP and predicted line finish.";
    case "washing": return "Laundry recipes, water, steam and chemical flow — with AI optimisation.";
    case "finishing": return "Ironing, thread trimming, measurement, repair and quality control.";
    case "packing": return "Poly, carton and pallet build. Container readiness by buyer.";
    case "ctpat": return "Container seal verification, documentation and export compliance.";
  }
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface-2/40 p-3">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1 font-display text-lg font-semibold tabular-nums">{value}</div>
    </div>
  );
}
function MiniStat({ label, value, tone }: { label: string; value: string; tone?: "ok" | "crit" }) {
  const c = tone === "ok" ? "text-ok" : tone === "crit" ? "text-crit" : "text-foreground";
  return (
    <div className="rounded-md border border-border bg-surface-2/40 p-2">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${c}`}>{value}</div>
    </div>
  );
}

function UtilizationSpark({ seed }: { seed: string }) {
  const bars = useMemo(() => {
    let x = 0; for (const c of seed) x = (x * 31 + c.charCodeAt(0)) >>> 0;
    return Array.from({ length: 36 }, (_, i) => {
      x = (x * 1664525 + 1013904223) >>> 0;
      return 30 + ((x >>> 8) % 65) + Math.sin(i / 3) * 8;
    });
  }, [seed]);
  return (
    <div className="flex h-24 items-end gap-1">
      {bars.map((h, i) => (
        <div key={i}
             className="flex-1 rounded-t bg-gradient-to-t from-primary/40 to-primary origin-bottom"
             style={{ height: `${Math.min(100, Math.max(10, h))}%`, animation: `bar-grow 600ms ${i * 15}ms both ease-out` }} />
      ))}
    </div>
  );
}

/* ============ Isometric twin per stage (SVG) ============ */

/* ---------- Isometric primitives (shared across dioramas) ---------- */
/* Isometric axes: x → (1, 0.5), y → (-1, 0.5), z (height) → (0, -1) */
const ISO = { ax: 1, ay: 0.5, bx: -1, by: 0.5 };
function iso(x: number, y: number, z = 0) {
  return { x: x * ISO.ax + y * ISO.bx, y: x * ISO.ay + y * ISO.by - z };
}
function P(pts: Array<[number, number, number?]>) {
  return pts.map(([x, y, z]) => { const p = iso(x, y, z ?? 0); return `${p.x},${p.y}`; }).join(" ");
}
/** Isometric rectangular box (footprint w×d, height h) placed with front-left corner at (x,y). */
function IsoBox({
  x, y, w, d, h, top = "var(--color-surface-3)", left = "var(--color-surface-2)", right = "var(--color-surface)",
  stroke = "var(--color-border)", opacity = 1,
}: { x: number; y: number; w: number; d: number; h: number; top?: string; left?: string; right?: string; stroke?: string; opacity?: number }) {
  const A = iso(x, y, 0), B = iso(x + w, y, 0), C = iso(x + w, y + d, 0), D = iso(x, y + d, 0);
  const A2 = iso(x, y, h), B2 = iso(x + w, y, h), C2 = iso(x + w, y + d, h), D2 = iso(x, y + d, h);
  return (
    <g opacity={opacity}>
      <polygon points={`${D.x},${D.y} ${C.x},${C.y} ${C2.x},${C2.y} ${D2.x},${D2.y}`} fill={right} stroke={stroke} strokeWidth="0.6" />
      <polygon points={`${A.x},${A.y} ${D.x},${D.y} ${D2.x},${D2.y} ${A2.x},${A2.y}`} fill={left} stroke={stroke} strokeWidth="0.6" />
      <polygon points={`${A2.x},${A2.y} ${B2.x},${B2.y} ${C2.x},${C2.y} ${D2.x},${D2.y}`} fill={top} stroke={stroke} strokeWidth="0.6" />
    </g>
  );
}
/** Iso disc (cylinder top) used for tanks/drums. */
function IsoCyl({ x, y, r, h, fill = "var(--color-surface-3)", side = "var(--color-surface-2)", stroke = "var(--color-border)" }:
  { x: number; y: number; r: number; h: number; fill?: string; side?: string; stroke?: string }) {
  const c0 = iso(x, y, 0), c1 = iso(x, y, h);
  return (
    <g>
      <ellipse cx={c0.x} cy={c0.y} rx={r * 1.15} ry={r * 0.6} fill={side} stroke={stroke} strokeWidth="0.6" />
      <rect x={c0.x - r * 1.15} y={c1.y} width={r * 2.3} height={c0.y - c1.y} fill={side} stroke={stroke} strokeWidth="0.6" />
      <ellipse cx={c1.x} cy={c1.y} rx={r * 1.15} ry={r * 0.6} fill={fill} stroke={stroke} strokeWidth="0.6" />
    </g>
  );
}

/* ---------- Ground plate + factory shell ---------- */
function IsoFloor() {
  return (
    <g>
      <defs>
        <pattern id="isoGrid" width="30" height="30" patternUnits="userSpaceOnUse" patternTransform="skewX(-30)">
          <path d="M 30 0 L 0 0 0 30" fill="none" stroke="var(--color-grid)" strokeWidth="0.6" />
        </pattern>
        <linearGradient id="safetyStripe" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="var(--color-warn)" stopOpacity="0.55" />
          <stop offset="1" stopColor="var(--color-warn)" stopOpacity="0.15" />
        </linearGradient>
      </defs>
      {/* concrete slab */}
      <rect x="-800" y="-100" width="1600" height="600" fill="url(#isoGrid)" opacity="0.7" />
      {/* front safety walkway (yellow lane) */}
      {(() => {
        const a = iso(-320, 130, 0), b = iso(320, 130, 0), c = iso(320, 152, 0), d = iso(-320, 152, 0);
        return <polygon points={`${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y} ${d.x},${d.y}`} fill="url(#safetyStripe)" opacity="0.85" />;
      })()}
      {(() => {
        const a = iso(-320, 141, 0), b = iso(320, 141, 0);
        return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-warn)" strokeWidth="0.8" strokeDasharray="10 8" opacity="0.7" />;
      })()}
      {/* overhead lighting rig */}
      {(() => {
        const a = iso(-320, -60, 90), b = iso(320, -60, 90);
        return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-surface-3)" strokeWidth="3" opacity="0.9" />;
      })()}
      {Array.from({ length: 9 }).map((_, i) => {
        const gx = -280 + i * 70;
        const t = iso(gx, -60, 90), lamp = iso(gx, -60, 74);
        return (
          <g key={i}>
            <line x1={t.x} y1={t.y} x2={lamp.x} y2={lamp.y} stroke="var(--color-surface-3)" strokeWidth="1" opacity="0.8" />
            <ellipse cx={lamp.x} cy={lamp.y} rx="4" ry="1.6" fill="var(--color-warn)" opacity="0.85">
              <animate attributeName="opacity" values="0.6;0.95;0.6" dur={`${3 + (i % 3) * 0.4}s`} repeatCount="indefinite" />
            </ellipse>
            <ellipse cx={lamp.x} cy={lamp.y + 1} rx="16" ry="4" fill="var(--color-warn)" opacity="0.07" />
          </g>
        );
      })}
      {/* structural columns with yellow guards */}
      {[-260, -80, 100, 280].map((cx, i) => (
        <g key={i}>
          <IsoBox x={cx} y={-58} w={6} d={6} h={92} top="var(--color-surface-3)" left="var(--color-surface-2)" right="var(--color-surface)" opacity={0.85} />
          <IsoBox x={cx - 1} y={-59} w={8} d={8} h={8} top="var(--color-warn)" opacity={0.7} />
        </g>
      ))}
    </g>
  );
}

/* ---------- Human operator (recognizable silhouette) ---------- */
function Operator({ x, y, tone = "var(--color-flow)", sitting = false }: { x: number; y: number; tone?: string; sitting?: boolean }) {
  const head = iso(x + 4, y + 4, sitting ? 22 : 28);
  return (
    <g>
      {sitting && <IsoBox x={x} y={y} w={10} d={10} h={6} top="var(--color-surface-2)" />}
      <IsoBox x={x + 1} y={y + 1} w={8} d={8} h={sitting ? 14 : 20}
        top={tone}
        left={`color-mix(in oklab, ${tone} 70%, black)`}
        right={`color-mix(in oklab, ${tone} 80%, black)`}
        opacity={0.95} />
      <circle cx={head.x} cy={head.y} r="3" fill="color-mix(in oklab, var(--color-foreground) 45%, var(--color-surface-3))" stroke="var(--color-border)" strokeWidth="0.4" />
    </g>
  );
}

/* ================================================================== */
/* Per-stage isometric dioramas                                         */
/* ================================================================== */

function IsoTwin({ stageKey }: { stageKey: StageKey }) {
  return (
    <svg viewBox="-470 -300 940 560" className="h-full w-full" preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id="beltGrad" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="var(--color-surface-3)" />
          <stop offset="0.5" stopColor="var(--color-surface-2)" />
          <stop offset="1" stopColor="var(--color-surface-3)" />
        </linearGradient>
        <radialGradient id="aiHalo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="var(--color-ai)" stopOpacity="0.45" />
          <stop offset="1" stopColor="var(--color-ai)" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="copperHalo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="var(--color-flow)" stopOpacity="0.5" />
          <stop offset="1" stopColor="var(--color-flow)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="fabricRoll" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--color-flow)" stopOpacity="0.85" />
          <stop offset="1" stopColor="var(--color-flow)" stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id="steamGrad" x1="0" x2="0" y1="1" y2="0">
          <stop offset="0" stopColor="var(--color-ai)" stopOpacity="0.5" />
          <stop offset="1" stopColor="var(--color-ai)" stopOpacity="0" />
        </linearGradient>
      </defs>

      <IsoFloor />

      {stageKey === "bonded" && <BondedDiorama />}
      {stageKey === "inspection" && <InspectionDiorama />}
      {stageKey === "cutting" && <CuttingDiorama />}
      {stageKey === "sewing" && <SewingDiorama />}
      {stageKey === "washing" && <WashingDiorama />}
      {stageKey === "finishing" && <FinishingDiorama />}
      {stageKey === "packing" && <PackingDiorama />}
      {stageKey === "ctpat" && <CtpatDiorama />}
    </svg>
  );
}

/* ---------- Bonded Warehouse ---------- */
function BondedDiorama() {
  // Storage racks with fabric rolls, forklift shuttle, loading dock w/ container
  return (
    <g>
      {/* Racks with fabric rolls */}
      {[0, 1, 2].map((row) => (
        <g key={row}>
          {/* Rack shelf frame */}
          <IsoBox x={-120} y={-40 + row * 55} w={180} d={22} h={4} top="var(--color-surface-2)" />
          <IsoBox x={-120} y={-40 + row * 55} w={4} d={22} h={40} />
          <IsoBox x={56} y={-40 + row * 55} w={4} d={22} h={40} />
          {/* Fabric rolls on shelf */}
          {[0, 1, 2, 3, 4].map((i) => {
            const cx = -110 + i * 35, cy = -30 + row * 55;
            const a = iso(cx, cy, 8), b = iso(cx + 28, cy, 8), a2 = iso(cx, cy, 22), b2 = iso(cx + 28, cy, 22);
            return (
              <g key={i}>
                <polygon points={`${a.x},${a.y} ${b.x},${b.y} ${b2.x},${b2.y} ${a2.x},${a2.y}`} fill="url(#fabricRoll)" stroke="var(--color-border)" strokeWidth="0.5" />
                <ellipse cx={a2.x} cy={a2.y - 3} rx="4" ry="7" fill="var(--color-flow)" opacity="0.9" transform={`rotate(-30 ${a2.x} ${a2.y - 3})`}>
                  <animateTransform attributeName="transform" type="rotate" from={`0 ${a2.x} ${a2.y}`} to={`360 ${a2.x} ${a2.y}`} dur={`${8 + i}s`} repeatCount="indefinite" />
                </ellipse>
              </g>
            );
          })}
        </g>
      ))}

      {/* Loading dock + container */}
      <IsoBox x={80} y={80} w={110} d={70} h={35} top="var(--color-primary)" left="color-mix(in oklab, var(--color-primary) 65%, black)" right="color-mix(in oklab, var(--color-primary) 78%, black)" />
      {/* Container corrugations */}
      {Array.from({ length: 10 }).map((_, i) => {
        const a = iso(80, 80 + i * 7, 4), b = iso(80, 80 + i * 7, 32);
        return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="color-mix(in oklab, var(--color-primary) 40%, black)" strokeWidth="0.4" />;
      })}
      {/* Dock ramp */}
      <IsoBox x={-40} y={90} w={120} d={50} h={4} top="var(--color-surface-2)" />

      {/* Pallets stack */}
      {[0, 1].map((i) => (
        <g key={i} transform={`translate(${-20 + i * 42}, 0)`}>
          <IsoBox x={-40} y={130} w={26} d={18} h={4} top="var(--color-warn)" opacity={0.85} />
          <IsoBox x={-40} y={130} w={26} d={18} h={14} top="var(--color-surface-3)" opacity={0.9} />
        </g>
      ))}

      {/* Forklift shuttling */}
      <g>
        <g transform="translate(0,0)">
          {/* body */}
          <IsoBox x={0} y={0} w={22} d={14} h={12} top="var(--color-primary)" left="color-mix(in oklab, var(--color-primary) 60%, black)" right="color-mix(in oklab, var(--color-primary) 75%, black)" />
          {/* mast */}
          <IsoBox x={20} y={2} w={2} d={10} h={26} top="var(--color-primary-foreground)" />
          {/* forks */}
          {(() => { const a = iso(22, 3, 4), b = iso(34, 3, 4); return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-primary-foreground)" strokeWidth="1.5" />; })()}
          {(() => { const a = iso(22, 11, 4), b = iso(34, 11, 4); return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-primary-foreground)" strokeWidth="1.5" />; })()}
          {/* carried pallet with fabric */}
          <IsoBox x={26} y={2} w={10} d={10} h={4} top="var(--color-warn)" opacity={0.9} />
          <IsoBox x={26} y={2} w={10} d={10} h={10} top="var(--color-flow)" opacity={0.75} />
          <animateTransform attributeName="transform" type="translate" values="-120,120; 80,120; 80,120; -120,120" keyTimes="0;0.45;0.55;1" dur="14s" repeatCount="indefinite" />
        </g>
      </g>

      {/* Scanner arch (customs inspection) */}
      <g>
        <IsoBox x={-160} y={60} w={4} d={28} h={44} top="var(--color-surface-3)" />
        <IsoBox x={-160} y={84} w={4} d={4} h={44} top="var(--color-surface-3)" />
        <IsoBox x={-160} y={60} w={4} d={4} h={44} top="var(--color-surface-3)" />
        {(() => { const a = iso(-158, 62, 44), b = iso(-158, 86, 44); return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-ai)" strokeWidth="2" opacity="0.7" className="animate-pulse-soft" />; })()}
      </g>

      {/* AI halo on rack row (fabric low) */}
      <circle cx={-40} cy={35} r="70" fill="url(#copperHalo)" />
    </g>
  );
}

/* ---------- Fabric Inspection ---------- */
function InspectionDiorama() {
  return (
    <g>
      {/* 3 inspection frames with unrolling fabric */}
      {[0, 1, 2].map((i) => {
        const ox = -180 + i * 130, oy = -10;
        return (
          <g key={i}>
            {/* Machine base */}
            <IsoBox x={ox} y={oy} w={90} d={40} h={18} top="var(--color-surface-2)" />
            {/* Feed roll */}
            <g>
              {(() => {
                const a = iso(ox + 5, oy + 5, 18), b = iso(ox + 5, oy + 35, 18);
                const a2 = iso(ox + 5, oy + 5, 34), b2 = iso(ox + 5, oy + 35, 34);
                return <polygon points={`${a.x},${a.y} ${b.x},${b.y} ${b2.x},${b2.y} ${a2.x},${a2.y}`} fill="url(#fabricRoll)" stroke="var(--color-border)" strokeWidth="0.5" />;
              })()}
            </g>
            {/* Inspection light bar */}
            <IsoBox x={ox + 20} y={oy + 8} w={4} d={26} h={38} top="var(--color-ai)" opacity={0.9} />
            {(() => {
              const a = iso(ox + 22, oy + 10, 38), b = iso(ox + 22, oy + 34, 38);
              return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-ai)" strokeWidth="3" opacity="0.85" className="animate-pulse-soft" />;
            })()}
            {/* Fabric sheet flowing across the light table */}
            {(() => {
              const a = iso(ox + 8, oy + 8, 18), b = iso(ox + 82, oy + 8, 18), c = iso(ox + 82, oy + 32, 18), d = iso(ox + 8, oy + 32, 18);
              return (
                <>
                  <polygon points={`${a.x},${a.y} ${b.x},${b.y} ${c.x},${c.y} ${d.x},${d.y}`} fill="color-mix(in oklab, var(--color-flow) 55%, var(--color-surface-2))" opacity="0.75" />
                  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-flow)" strokeWidth="1" strokeDasharray="6 4" opacity="0.9">
                    <animate attributeName="stroke-dashoffset" from="0" to="-40" dur="2s" repeatCount="indefinite" />
                  </line>
                </>
              );
            })()}
            {/* defect marks */}
            {(() => {
              const p1 = iso(ox + 30, oy + 18, 18), p2 = iso(ox + 55, oy + 26, 18), p3 = iso(ox + 68, oy + 14, 18);
              return (
                <g>
                  <circle cx={p1.x} cy={p1.y} r="2.5" fill="var(--color-crit)" opacity="0.9" />
                  <circle cx={p2.x} cy={p2.y} r="2" fill="var(--color-warn)" opacity="0.85" />
                  <circle cx={p3.x} cy={p3.y} r="2.5" fill="var(--color-crit)" opacity="0.9" />
                </g>
              );
            })()}
            {/* Take-up roll */}
            {(() => {
              const a = iso(ox + 82, oy + 5, 18), b = iso(ox + 82, oy + 35, 18);
              const a2 = iso(ox + 82, oy + 5, 30), b2 = iso(ox + 82, oy + 35, 30);
              return <polygon points={`${a.x},${a.y} ${b.x},${b.y} ${b2.x},${b2.y} ${a2.x},${a2.y}`} fill="var(--color-surface-3)" stroke="var(--color-border)" strokeWidth="0.5" />;
            })()}
            {/* Control panel */}
            <IsoBox x={ox + 60} y={oy + 42} w={26} d={6} h={16} top="var(--color-surface-3)" />
            {(() => { const p = iso(ox + 65, oy + 45, 24); return <circle cx={p.x} cy={p.y} r="1.5" fill="var(--color-ok)" className="animate-pulse-soft" />; })()}
            {(() => { const p = iso(ox + 72, oy + 45, 24); return <circle cx={p.x} cy={p.y} r="1.5" fill="var(--color-warn)" />; })()}
          </g>
        );
      })}
      {/* Reject lane (splits off) */}
      <IsoBox x={80} y={110} w={80} d={12} h={4} top="var(--color-crit)" opacity={0.55} />
      <IsoBox x={80} y={80} w={80} d={12} h={4} top="var(--color-ok)" opacity={0.55} />
    </g>
  );
}

/* ---------- Cutting ---------- */
function CuttingDiorama() {
  return (
    <g>
      {/* Long cutting table */}
      <IsoBox x={-220} y={-20} w={360} d={70} h={14} top="var(--color-surface-2)" />
      {/* Spread fabric layers on table */}
      {[0, 1, 2].map((i) => (
        <IsoBox key={i} x={-215} y={-16 + i * 2} w={350} d={62} h={2} top="color-mix(in oklab, var(--color-flow) 50%, var(--color-surface-2))" opacity={0.75 - i * 0.1} />
      ))}
      {/* Marker (paper) with pattern outlines */}
      {Array.from({ length: 22 }).map((_, i) => {
        const gx = -210 + (i % 11) * 32;
        const gy = -12 + Math.floor(i / 11) * 30;
        const p = iso(gx, gy, 22);
        return <rect key={i} x={p.x} y={p.y - 6} width="14" height="10" rx="1.5" fill="none" stroke="var(--color-ai)" strokeWidth="0.5" opacity="0.7" />;
      })}
      {/* Fabric feed roll at left */}
      {(() => {
        const a = iso(-238, -20, 14), b = iso(-238, 50, 14);
        const a2 = iso(-238, -20, 34), b2 = iso(-238, 50, 34);
        return <polygon points={`${a.x},${a.y} ${b.x},${b.y} ${b2.x},${b2.y} ${a2.x},${a2.y}`} fill="url(#fabricRoll)" stroke="var(--color-border)" strokeWidth="0.5" />;
      })()}

      {/* Auto-cutter gantry (bridge over table) */}
      <g>
        <IsoBox x={-40} y={-24} w={16} d={78} h={38} top="var(--color-primary)" left="color-mix(in oklab, var(--color-primary) 60%, black)" right="color-mix(in oklab, var(--color-primary) 75%, black)" />
        {/* cutter head */}
        <g>
          {(() => { const p = iso(-32, 12, 38); return <circle cx={p.x} cy={p.y} r="4" fill="var(--color-primary-foreground)" />; })()}
          {(() => { const p = iso(-32, 12, 38); return <circle cx={p.x} cy={p.y} r="2" fill="var(--color-flow)" className="animate-pulse-soft" />; })()}
          <animateTransform attributeName="transform" type="translate" values="0,0; 0,-20; 0,20; 0,0" dur="4s" repeatCount="indefinite" />
        </g>
        {/* whole gantry glides slowly across table */}
        <animateTransform attributeName="transform" type="translate" values="-140,0; 100,0; 100,0; -140,0" keyTimes="0;0.45;0.55;1" dur="12s" repeatCount="indefinite" />
      </g>

      {/* Bundle output cart */}
      <g>
        <IsoBox x={150} y={0} w={40} d={40} h={20} top="var(--color-surface-3)" />
        {[0, 1, 2].map((i) => (
          <IsoBox key={i} x={155 + (i % 2) * 15} y={5 + Math.floor(i / 2) * 15} w={12} d={12} h={8 + i * 3} top="var(--color-flow)" opacity={0.85} />
        ))}
      </g>

      {/* Waste bin */}
      <IsoBox x={210} y={-10} w={22} d={18} h={22} top="var(--color-warn)" opacity={0.65} />

      {/* AI copper halo on cutter */}
      <circle cx={-30} cy={-30} r="90" fill="url(#copperHalo)" />
    </g>
  );
}

/* ---------- Sewing (hero stage) ---------- */
function SewingDiorama() {
  return (
    <g>
      {/* Two long sewing lines, 6 stations each */}
      {[0, 1].map((row) => (
        <g key={row}>
          {/* Line rail */}
          <IsoBox x={-220} y={-20 + row * 70} w={440} d={6} h={3} top="var(--color-surface-3)" />
          {Array.from({ length: 8 }).map((_, i) => {
            const ox = -210 + i * 55, oy = -20 + row * 70;
            const idle = row === 0 && i === 4;
            return (
              <g key={i}>
                {/* Operator chair (small stool) */}
                <IsoBox x={ox + 6} y={oy + 26} w={12} d={12} h={6} top="var(--color-surface-2)" />
                {/* Operator body (torso) */}
                <IsoBox x={ox + 8} y={oy + 28} w={8} d={8} h={16} top={idle ? "var(--color-warn)" : "var(--color-flow)"} opacity={0.85} />
                {/* Sewing table */}
                <IsoBox x={ox} y={oy} w={38} d={26} h={16} top="var(--color-surface-2)" />
                {/* Machine head (Juki-style) */}
                <IsoBox x={ox + 6} y={oy + 6} w={22} d={8} h={14} top="var(--color-surface-3)" />
                {/* Arm curving over */}
                <IsoBox x={ox + 6} y={oy + 6} w={4} d={8} h={22} top="var(--color-surface-3)" />
                <IsoBox x={ox + 6} y={oy + 6} w={20} d={4} h={22} top="var(--color-surface-3)" />
                {/* Needle head */}
                {(() => {
                  const p = iso(ox + 22, oy + 8, 22);
                  return <circle cx={p.x} cy={p.y} r="2" fill={idle ? "var(--color-warn)" : "var(--color-flow)"} className={idle ? "" : "animate-pulse-soft"} style={{ animationDuration: `${0.3 + (i % 3) * 0.1}s`, animationDelay: `${i * 0.05}s` }} />;
                })()}
                {/* Indicator light */}
                {(() => {
                  const p = iso(ox + 30, oy + 10, 20);
                  return <circle cx={p.x} cy={p.y} r="1.5" fill={idle ? "var(--color-crit)" : "var(--color-ok)"} className="animate-pulse-soft" />;
                })()}
                {/* Garment bundle on table */}
                <IsoBox x={ox + 4} y={oy + 16} w={10} d={8} h={4} top="color-mix(in oklab, var(--color-flow) 60%, var(--color-surface))" opacity={0.9} />
              </g>
            );
          })}
        </g>
      ))}

      {/* Central bundle trolley shuttling between lines */}
      <g>
        <IsoBox x={0} y={0} w={26} d={20} h={10} top="var(--color-primary)" opacity={0.85} />
        <IsoBox x={2} y={2} w={22} d={16} h={16} top="var(--color-flow)" opacity={0.8} />
        <animateTransform attributeName="transform" type="translate" values="-200,32; 200,32; 200,32; -200,32" keyTimes="0;0.45;0.55;1" dur="18s" repeatCount="indefinite" />
      </g>

      {/* Supervisor desk end of line */}
      <g>
        <IsoBox x={230} y={0} w={36} d={26} h={12} top="var(--color-surface-2)" />
        <IsoBox x={236} y={4} w={14} d={10} h={8} top="var(--color-ai)" opacity={0.8} />
      </g>

      {/* AI halo on idle station */}
      <circle cx={-15} cy={-38} r="90" fill="url(#aiHalo)" />
    </g>
  );
}

/* ---------- Washing ---------- */
function WashingDiorama() {
  return (
    <g>
      {/* 4 industrial washer drums in a row */}
      {[0, 1, 2, 3].map((i) => {
        const ox = -180 + i * 100, oy = 0;
        return (
          <g key={i}>
            {/* Base plinth */}
            <IsoBox x={ox} y={oy} w={70} d={50} h={14} top="var(--color-surface-2)" />
            {/* Drum shell (big cylinder lying on its side is complex; use upright cylinder) */}
            <IsoCyl x={ox + 35} y={oy + 25} r={22} h={44} fill="var(--color-surface-3)" side="var(--color-surface-2)" />
            {/* Porthole with animated tumbling rings */}
            {(() => {
              const c = iso(ox + 35, oy + 25, 32);
              return (
                <g>
                  <circle cx={c.x} cy={c.y} r="12" fill="color-mix(in oklab, var(--color-ai) 25%, var(--color-surface))" stroke="var(--color-border)" />
                  <circle cx={c.x} cy={c.y} r="9" fill="none" stroke="var(--color-ai)" strokeWidth="1" strokeDasharray="4 3" opacity="0.85">
                    <animateTransform attributeName="transform" type="rotate" from={`0 ${c.x} ${c.y}`} to={`360 ${c.x} ${c.y}`} dur={`${3 + i * 0.6}s`} repeatCount="indefinite" />
                  </circle>
                  <circle cx={c.x} cy={c.y} r="5" fill="var(--color-ai)" opacity="0.55" />
                </g>
              );
            })()}
            {/* Steam plume rising */}
            {[0, 1, 2].map((k) => (
              <ellipse key={k} cx={iso(ox + 35, oy + 25, 60).x + (k - 1) * 4} cy={iso(ox + 35, oy + 25, 60).y}
                rx="8" ry="4" fill="url(#steamGrad)">
                <animate attributeName="cy" values={`${iso(ox + 35, oy + 25, 60).y};${iso(ox + 35, oy + 25, 60).y - 30}`} dur={`${2.4 + k * 0.4}s`} begin={`${-i * 0.4 - k * 0.6}s`} repeatCount="indefinite" />
                <animate attributeName="opacity" values="0;0.7;0" dur={`${2.4 + k * 0.4}s`} begin={`${-i * 0.4 - k * 0.6}s`} repeatCount="indefinite" />
              </ellipse>
            ))}
            {/* Control panel */}
            <IsoBox x={ox + 4} y={oy + 4} w={12} d={8} h={16} top="var(--color-surface-3)" />
            {(() => { const p = iso(ox + 8, oy + 6, 22); return <circle cx={p.x} cy={p.y} r="1.5" fill="var(--color-ok)" className="animate-pulse-soft" />; })()}
          </g>
        );
      })}

      {/* Chemical tank at far left */}
      <IsoCyl x={-240} y={20} r={18} h={60} fill="var(--color-ai)" side="color-mix(in oklab, var(--color-ai) 60%, var(--color-surface))" />
      {/* Steam pipe running along top */}
      {(() => {
        const a = iso(-220, 15, 74), b = iso(200, 15, 74);
        return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-surface-3)" strokeWidth="4" />;
      })()}
      {(() => {
        const a = iso(-220, 15, 74), b = iso(200, 15, 74);
        return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-ai)" strokeWidth="1" strokeDasharray="4 6" opacity="0.7">
          <animate attributeName="stroke-dashoffset" from="0" to="-40" dur="2s" repeatCount="indefinite" />
        </line>;
      })()}
    </g>
  );
}

/* ---------- Finishing ---------- */
function FinishingDiorama() {
  return (
    <g>
      {/* Row of ironing stations */}
      {[0, 1, 2, 3, 4].map((i) => {
        const ox = -200 + i * 90, oy = -10;
        return (
          <g key={i}>
            {/* Ironing board (angled top) */}
            <IsoBox x={ox} y={oy} w={60} d={26} h={18} top="var(--color-surface-2)" />
            {/* Iron */}
            <g>
              <IsoBox x={ox + 15} y={oy + 8} w={16} d={10} h={8} top="var(--color-primary)" />
              {/* steam puff */}
              <ellipse cx={iso(ox + 23, oy + 13, 24).x} cy={iso(ox + 23, oy + 13, 24).y} rx="5" ry="2.5" fill="url(#steamGrad)">
                <animate attributeName="cy" values={`${iso(ox + 23, oy + 13, 24).y};${iso(ox + 23, oy + 13, 40).y}`} dur={`${1.8 + (i % 3) * 0.4}s`} repeatCount="indefinite" />
                <animate attributeName="opacity" values="0;0.7;0" dur={`${1.8 + (i % 3) * 0.4}s`} repeatCount="indefinite" />
              </ellipse>
              {/* iron slides */}
              <animateTransform attributeName="transform" type="translate" values="0,0; 12,0; 0,0; -12,0; 0,0" dur={`${3 + (i % 2) * 0.6}s`} repeatCount="indefinite" />
            </g>
            {/* Garment on hanger stand behind */}
            <IsoBox x={ox + 44} y={oy + 2} w={2} d={2} h={40} top="var(--color-surface-3)" />
            {(() => {
              const p = iso(ox + 45, oy + 3, 36);
              return <path d={`M ${p.x - 8} ${p.y} q 8 -6 16 0 l -2 22 l -12 0 z`} fill="color-mix(in oklab, var(--color-flow) 55%, var(--color-surface-2))" opacity="0.85" stroke="var(--color-border)" strokeWidth="0.4" />;
            })()}
            {/* Operator */}
            <IsoBox x={ox + 10} y={oy + 20} w={8} d={8} h={16} top="var(--color-flow)" opacity={0.85} />
          </g>
        );
      })}
      {/* QC / measurement table at right */}
      <g>
        <IsoBox x={230} y={-10} w={50} d={40} h={14} top="var(--color-surface-2)" />
        {(() => {
          const p = iso(240, 0, 14);
          return <rect x={p.x} y={p.y - 3} width="30" height="6" fill="var(--color-ai)" opacity="0.7" />;
        })()}
      </g>
    </g>
  );
}

/* ---------- Packing ---------- */
function PackingDiorama() {
  return (
    <g>
      {/* Conveyor belt across middle */}
      <IsoBox x={-260} y={20} w={520} d={22} h={6} top="url(#beltGrad)" left="var(--color-surface-2)" right="var(--color-surface-2)" />
      {/* Belt direction dashes */}
      {(() => {
        const a = iso(-255, 31, 10), b = iso(255, 31, 10);
        return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-flow)" strokeWidth="1.5" strokeDasharray="6 8">
          <animate attributeName="stroke-dashoffset" from="0" to="-56" dur="1.8s" repeatCount="indefinite" />
        </line>;
      })()}
      {/* Cartons moving on belt */}
      {Array.from({ length: 6 }).map((_, i) => (
        <g key={i}>
          <g>
            <IsoBox x={0} y={22} w={22} d={18} h={16} top="color-mix(in oklab, var(--color-flow) 45%, var(--color-surface-2))" left="color-mix(in oklab, var(--color-flow) 35%, var(--color-surface-2))" right="color-mix(in oklab, var(--color-flow) 40%, var(--color-surface-2))" />
            {/* tape strip */}
            {(() => { const p = iso(11, 22, 22); return <rect x={p.x - 6} y={p.y - 1} width="12" height="2" fill="var(--color-warn)" opacity="0.7" />; })()}
            <animateTransform attributeName="transform" type="translate" values="-260,0; 260,0" dur="8s" begin={`${-i * 1.3}s`} repeatCount="indefinite" />
          </g>
        </g>
      ))}
      {/* Barcode scanner arch */}
      <g>
        <IsoBox x={-40} y={16} w={4} d={4} h={54} top="var(--color-surface-3)" />
        <IsoBox x={-40} y={44} w={4} d={4} h={54} top="var(--color-surface-3)" />
        <IsoBox x={-40} y={16} w={4} d={32} h={4} top="var(--color-surface-3)" />
        {(() => { const p = iso(-38, 30, 54); return <circle cx={p.x} cy={p.y} r="3" fill="var(--color-ai)" className="animate-pulse-soft" />; })()}
        {(() => { const a = iso(-38, 18, 52), b = iso(-38, 46, 52); return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-crit)" strokeWidth="1" opacity="0.7" />; })()}
      </g>
      {/* Stacked pallet with cartons at end */}
      <g>
        <IsoBox x={180} y={60} w={50} d={40} h={6} top="var(--color-warn)" opacity={0.85} />
        {[0, 1, 2, 3].map((i) => (
          <IsoBox key={i} x={182 + (i % 2) * 24} y={62 + Math.floor(i / 2) * 20} w={22} d={18} h={16} top="color-mix(in oklab, var(--color-flow) 45%, var(--color-surface-2))" />
        ))}
      </g>
      {/* Packing table with worker */}
      <g>
        <IsoBox x={-240} y={60} w={70} d={40} h={16} top="var(--color-surface-2)" />
        <IsoBox x={-215} y={70} w={8} d={8} h={18} top="var(--color-flow)" opacity={0.85} />
      </g>
    </g>
  );
}

/* ---------- C-TPAT ---------- */
function CtpatDiorama() {
  return (
    <g>
      {/* Security gate */}
      <g>
        <IsoBox x={-30} y={-30} w={6} d={6} h={54} top="var(--color-surface-3)" />
        <IsoBox x={-30} y={80} w={6} d={6} h={54} top="var(--color-surface-3)" />
        <IsoBox x={-30} y={-30} w={6} d={116} h={6} top="var(--color-primary)" opacity={0.8} />
        {/* red scanning beam */}
        {(() => { const a = iso(-27, -28, 52), b = iso(-27, 82, 52); return <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--color-crit)" strokeWidth="1.5" opacity="0.65" className="animate-pulse-soft" />; })()}
      </g>

      {/* Container on truck bed */}
      <g>
        {/* trailer */}
        <IsoBox x={30} y={0} w={140} d={40} h={10} top="var(--color-surface-3)" />
        {/* container */}
        <IsoBox x={34} y={2} w={132} d={36} h={44} top="var(--color-primary)" left="color-mix(in oklab, var(--color-primary) 60%, black)" right="color-mix(in oklab, var(--color-primary) 75%, black)" />
        {/* container ribs */}
        {Array.from({ length: 14 }).map((_, i) => {
          const a = iso(34 + i * 9, 2, 12), b = iso(34 + i * 9, 2, 44);
          return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="color-mix(in oklab, var(--color-primary) 40%, black)" strokeWidth="0.4" />;
        })}
        {/* seal indicator */}
        {(() => { const p = iso(166, 20, 24); return <circle cx={p.x} cy={p.y} r="3" fill="var(--color-crit)" className="animate-pulse-soft" />; })()}

        {/* truck cab */}
        <IsoBox x={170} y={4} w={36} d={34} h={26} top="var(--color-primary)" opacity={0.9} />
        <IsoBox x={172} y={6} w={30} d={30} h={16} top="var(--color-ai)" opacity={0.6} />
        {/* wheels */}
        {(() => { const p = iso(40, 40, 0); return <circle cx={p.x} cy={p.y} r="4" fill="var(--color-foreground)" opacity="0.7" />; })()}
        {(() => { const p = iso(80, 40, 0); return <circle cx={p.x} cy={p.y} r="4" fill="var(--color-foreground)" opacity="0.7" />; })()}
        {(() => { const p = iso(140, 40, 0); return <circle cx={p.x} cy={p.y} r="4" fill="var(--color-foreground)" opacity="0.7" />; })()}
        {(() => { const p = iso(190, 38, 0); return <circle cx={p.x} cy={p.y} r="4" fill="var(--color-foreground)" opacity="0.7" />; })()}

        <animateTransform attributeName="transform" type="translate" values="0,0; -20,0; -20,0; 260,0" keyTimes="0;0.2;0.6;1" dur="16s" repeatCount="indefinite" />
      </g>

      {/* Guard booth */}
      <g>
        <IsoBox x={-100} y={-40} w={40} d={40} h={40} top="var(--color-surface-2)" />
        <IsoBox x={-96} y={-36} w={32} d={32} h={20} top="var(--color-ai)" opacity={0.5} />
      </g>

      {/* Documentation stack */}
      <g>
        <IsoBox x={-90} y={30} w={20} d={16} h={10} top="var(--color-warn)" opacity={0.8} />
        <IsoBox x={-90} y={30} w={20} d={16} h={16} top="var(--color-flow)" opacity={0.7} />
      </g>

      {/* Copper halo on suspect container seal */}
      <circle cx={-30} cy={0} r="80" fill="url(#copperHalo)" />
    </g>
  );
}

/* ================================================================== */
/* Priority Center + Bottleneck Engine                                  */
/* ================================================================== */

function PriorityCenter() {
  return (
    <div id="bottlenecks" className="col-span-12 lg:col-span-7 rounded-2xl border border-border bg-surface">
      <SectionHead
        eyebrow="Operations Priority Center"
        title="Five things worth your attention right now"
        aside="Ranked by impact · updated 12s ago"
      />
      <ul className="divide-y divide-border">
        {PRIORITIES.map((p, i) => (
          <PriorityRow key={i} p={p} index={i + 1} />
        ))}
      </ul>
    </div>
  );
}

function PriorityRow({ p, index }: { p: (typeof PRIORITIES)[number]; index: number }) {
  const tone = p.severity === "crit" ? "text-crit" : "text-warn";
  const dot  = p.severity === "crit" ? "bg-crit" : "bg-warn";
  return (
    <motion.li
      initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.04 }}
      className="group grid grid-cols-12 items-center gap-3 px-5 py-4 hover:bg-surface-2/60 transition">
      <div className="col-span-1 flex items-center gap-2 font-mono text-xs text-muted-foreground">
        <span className={`h-2 w-2 rounded-full ${dot} animate-pulse-soft`} /> {String(index).padStart(2, "0")}
      </div>
      <div className="col-span-3">
        <div className="text-sm font-medium">{p.stage}</div>
        <div className="text-[11px] text-muted-foreground flex items-center gap-1">
          <MapPin className="h-3 w-3" /> {p.site}
        </div>
      </div>
      <div className="col-span-4">
        <div className={`text-xs uppercase tracking-widest ${tone}`}>Prediction</div>
        <div className="text-sm">{p.prediction}</div>
      </div>
      <div className="col-span-3">
        <div className="text-xs uppercase tracking-widest text-muted-foreground">Recommendation</div>
        <div className="text-sm">{p.action}</div>
      </div>
      <div className="col-span-1 text-right">
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Recovery</div>
        <div className="font-mono text-sm font-semibold text-ok">{p.recovery}</div>
      </div>
      <ChevronRight className="col-span-12 -mt-2 ml-auto h-4 w-4 text-muted-foreground opacity-0 transition group-hover:opacity-100" />
    </motion.li>
  );
}

function BottleneckEngine() {
  return (
    <div className="col-span-12 lg:col-span-5 relative overflow-hidden rounded-2xl border border-border bg-surface p-6 glow-ai">
      <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full blur-3xl opacity-40"
           style={{ background: "radial-gradient(closest-side, var(--color-ai), transparent 70%)" }} />
      <div className="relative">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
          <Cpu className="h-3 w-3 text-ai" /> AI Bottleneck Engine
        </div>
        <h3 className="mt-1 font-display text-xl font-semibold">The next bottleneck isn't here yet.</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Forward-looking prediction across all 8 stages and 5 factories.
        </p>

        <div className="mt-6 rounded-xl border border-border bg-surface-2/60 p-5">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-widest text-muted-foreground">
            <span>T + 41 min</span>
            <span className="text-ai">92% confidence</span>
          </div>
          <div className="mt-1 font-display text-lg leading-snug">
            Sewing Line 7 (Ashulia) will starve for bundles as Cutting queue tips past 65.
          </div>
          <div className="mt-3 text-sm text-muted-foreground">
            Cause chain: Cutting queue ↑ → Bundle release delayed → L-7 idle → Order 48210 slips.
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <MiniStat label="Confidence" value="92%" />
            <MiniStat label="Impact" value="-3.2%" tone="crit" />
            <MiniStat label="Window" value="41m" />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button className="inline-flex items-center gap-1.5 rounded-md bg-ai px-3 py-1.5 text-xs font-medium text-accent-foreground hover:brightness-110 transition">
              Simulate fix <Zap className="h-3 w-3" />
            </button>
            <button className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-surface-2 transition">
              Push to Line Supervisor
            </button>
          </div>
        </div>

        <ol className="mt-5 space-y-2 text-sm">
          {[
            { t: "+18m", v: "Cutting output dips 6% on shift change" },
            { t: "+2h",  v: "Washing Boiler #2 pressure decay" },
            { t: "+4h",  v: "C-TPAT documentation backlog forms" },
          ].map((r) => (
            <li key={r.t} className="flex items-start gap-3 rounded-lg border border-border/70 bg-surface p-3">
              <div className="mt-0.5 font-mono text-[11px] text-ai tabular-nums">{r.t}</div>
              <div className="text-foreground/90">{r.v}</div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/* ================================================================== */
/* Order Flow Pipeline — live MES map of every buyer order              */
/* ================================================================== */

type FlowStatus = "done" | "ok" | "warn" | "crit" | "idle";
type StageState = {
  wip: number;          // bundles in stage (drives segment width)
  thru: number;         // pcs / hr
  cycle: number;        // minutes
  delay: number;        // minutes
  status: FlowStatus;
  ai?: { note: string; rec: string; recovery: string; confidence: number };
};
type OrderRow = {
  buyer: string;
  order: string;
  factory: string;
  line: string;
  supervisor: string;
  operators: number;
  bundles: number;
  defect: number;
  completion: number;
  eta: string;
  risk: FlowStatus;
  stages: StageState[];
};

const STAGE_LABELS = ["Warehouse","Inspection","Cutting","Sewing","Washing","Finishing","Packing","C-TPAT"];

const ORDERS: OrderRow[] = [
  { buyer: "H&M", order: "48210", factory: "Apparel Village · Unit 3", line: "Line 7", supervisor: "R. Karim", operators: 62, bundles: 940, defect: 2.1, completion: 82, eta: "4h 18m", risk: "warn",
    stages: [
      { wip: 12, thru: 5200, cycle: 4, delay: 0, status: "done" },
      { wip: 18, thru: 4900, cycle: 6, delay: 0, status: "done" },
      { wip: 182, thru: 4820, cycle: 8, delay: 18, status: "ok" },
      { wip: 340, thru: 1980, cycle: 22, delay: 42, status: "crit",
        ai: { note: "Line 7 will saturate in 42 min.", rec: "Transfer 18 operators from Line 12.", recovery: "+6% throughput", confidence: 91 } },
      { wip: 60, thru: 2200, cycle: 14, delay: 4, status: "ok" },
      { wip: 44, thru: 3100, cycle: 9, delay: 0, status: "ok" },
      { wip: 22, thru: 3600, cycle: 6, delay: 0, status: "idle" },
      { wip: 10, thru: 4000, cycle: 3, delay: 0, status: "idle" },
    ]},
  { buyer: "Levi's", order: "77104", factory: "Denim Complex · Unit 1", line: "Line 3", supervisor: "S. Ahmed", operators: 54, bundles: 720, defect: 1.4, completion: 63, eta: "6h 02m", risk: "ok",
    stages: [
      { wip: 8, thru: 5000, cycle: 3, delay: 0, status: "done" },
      { wip: 14, thru: 4700, cycle: 5, delay: 0, status: "done" },
      { wip: 96, thru: 5100, cycle: 7, delay: 0, status: "ok" },
      { wip: 140, thru: 3200, cycle: 12, delay: 6, status: "ok" },
      { wip: 118, thru: 2900, cycle: 15, delay: 2, status: "ok" },
      { wip: 34, thru: 3000, cycle: 8, delay: 0, status: "ok" },
      { wip: 12, thru: 3400, cycle: 5, delay: 0, status: "idle" },
      { wip: 4,  thru: 3800, cycle: 2, delay: 0, status: "idle" },
    ]},
  { buyer: "Gap", order: "22118", factory: "Apparel Village · Unit 2", line: "Line 5", supervisor: "N. Rahman", operators: 48, bundles: 610, defect: 3.6, completion: 41, eta: "9h 40m", risk: "warn",
    stages: [
      { wip: 22, thru: 4400, cycle: 5, delay: 0, status: "done" },
      { wip: 210, thru: 2100, cycle: 18, delay: 34, status: "warn",
        ai: { note: "Defect spike on roll batch B-88.", rec: "Isolate batch, add QA inspector.", recovery: "-1.4% defect", confidence: 88 } },
      { wip: 148, thru: 3800, cycle: 9, delay: 8, status: "ok" },
      { wip: 96, thru: 2800, cycle: 14, delay: 4, status: "ok" },
      { wip: 20, thru: 2600, cycle: 10, delay: 0, status: "idle" },
      { wip: 14, thru: 2900, cycle: 7, delay: 0, status: "idle" },
      { wip: 6, thru: 3200, cycle: 4, delay: 0, status: "idle" },
      { wip: 0, thru: 0, cycle: 0, delay: 0, status: "idle" },
    ]},
  { buyer: "Zara", order: "90441", factory: "Woven Division · Unit 4", line: "Line 2", supervisor: "F. Hossain", operators: 70, bundles: 1180, defect: 1.9, completion: 74, eta: "5h 26m", risk: "ok",
    stages: [
      { wip: 6, thru: 5400, cycle: 3, delay: 0, status: "done" },
      { wip: 10, thru: 5200, cycle: 4, delay: 0, status: "done" },
      { wip: 88, thru: 5300, cycle: 6, delay: 0, status: "done" },
      { wip: 210, thru: 3400, cycle: 11, delay: 0, status: "ok" },
      { wip: 140, thru: 3100, cycle: 13, delay: 0, status: "ok" },
      { wip: 62, thru: 3300, cycle: 8, delay: 0, status: "ok" },
      { wip: 18, thru: 3500, cycle: 5, delay: 0, status: "ok" },
      { wip: 6, thru: 3900, cycle: 2, delay: 0, status: "idle" },
    ]},
  { buyer: "Uniqlo", order: "11290", factory: "Knit Division · Unit 1", line: "Line 9", supervisor: "T. Islam", operators: 58, bundles: 820, defect: 1.1, completion: 91, eta: "1h 52m", risk: "ok",
    stages: [
      { wip: 4, thru: 5600, cycle: 2, delay: 0, status: "done" },
      { wip: 8, thru: 5500, cycle: 3, delay: 0, status: "done" },
      { wip: 22, thru: 5400, cycle: 4, delay: 0, status: "done" },
      { wip: 64, thru: 4200, cycle: 8, delay: 0, status: "done" },
      { wip: 40, thru: 3800, cycle: 9, delay: 0, status: "ok" },
      { wip: 96, thru: 3600, cycle: 7, delay: 0, status: "ok" },
      { wip: 120, thru: 3900, cycle: 5, delay: 0, status: "ok" },
      { wip: 26, thru: 4100, cycle: 3, delay: 0, status: "ok" },
    ]},
  { buyer: "M&S", order: "63019", factory: "Denim Complex · Unit 2", line: "Line 11", supervisor: "A. Chowdhury", operators: 44, bundles: 540, defect: 4.8, completion: 28, eta: "14h 20m", risk: "crit",
    stages: [
      { wip: 46, thru: 3200, cycle: 6, delay: 12, status: "warn" },
      { wip: 320, thru: 900, cycle: 34, delay: 96, status: "crit",
        ai: { note: "Fabric shade mismatch — 3 rolls held.", rec: "Escalate to sourcing; swap to reserve lot.", recovery: "-72 min", confidence: 82 } },
      { wip: 40, thru: 2100, cycle: 12, delay: 6, status: "idle" },
      { wip: 8, thru: 1800, cycle: 16, delay: 0, status: "idle" },
      { wip: 0, thru: 0, cycle: 0, delay: 0, status: "idle" },
      { wip: 0, thru: 0, cycle: 0, delay: 0, status: "idle" },
      { wip: 0, thru: 0, cycle: 0, delay: 0, status: "idle" },
      { wip: 0, thru: 0, cycle: 0, delay: 0, status: "idle" },
    ]},
];

function statusColor(s: FlowStatus) {
  if (s === "ok")   return "var(--color-ok)";
  if (s === "warn") return "var(--color-warn)";
  if (s === "crit") return "var(--color-crit)";
  if (s === "done") return "var(--color-muted-foreground)";
  return "var(--color-border)";
}

function ProductionRiver() {
  const [expanded, setExpanded] = useState<string | null>(null);
  return (
    <section className="relative overflow-hidden rounded-2xl border border-border bg-surface">
      <SectionHead
        eyebrow="Order Flow · Live MES"
        title="Every buyer order, moving through the plant"
        aside="Segment width = WIP · packet speed = throughput · hover for detail"
      />
      {/* stage header */}
      <div className="hidden md:grid grid-cols-[180px_1fr_150px] items-center gap-4 border-b border-border/70 px-5 py-2 text-[10px] uppercase tracking-wider text-muted-foreground">
        <span>Buyer · Order</span>
        <div className="grid grid-cols-8 gap-px">
          {STAGE_LABELS.map((s) => <span key={s} className="text-center">{s}</span>)}
        </div>
        <span className="text-right">Completion · ETA</span>
      </div>
      <div className="divide-y divide-border/70">
        {ORDERS.map((o) => (
          <OrderLane
            key={o.order}
            order={o}
            expanded={expanded === o.order}
            onToggle={() => setExpanded(expanded === o.order ? null : o.order)}
          />
        ))}
      </div>
    </section>
  );
}

function OrderLane({ order, expanded, onToggle }: { order: OrderRow; expanded: boolean; onToggle: () => void }) {
  const [hover, setHover] = useState<number | null>(null);
  const riskColor = statusColor(order.risk);
  // segment widths: proportional to WIP with a floor so idle stages remain visible
  const totalW = order.stages.reduce((s, st) => s + Math.max(0.6, st.wip / 40), 0);
  return (
    <div className="group">
      <button
        onClick={onToggle}
        className="grid w-full grid-cols-[180px_1fr_150px] items-center gap-4 px-5 py-4 text-left hover:bg-surface-2/40"
      >
        {/* buyer */}
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-2 w-2 rounded-full" style={{ background: riskColor, boxShadow: `0 0 10px ${riskColor}` }} />
          <div className="min-w-0">
            <div className="font-display text-sm font-semibold truncate">{order.buyer}</div>
            <div className="font-mono text-[11px] text-muted-foreground">#{order.order}</div>
          </div>
        </div>

        {/* pipeline */}
        <div className="relative flex h-11 items-stretch rounded-md border border-border/60 bg-surface-2/50 overflow-hidden">
          {order.stages.map((st, i) => {
            const flex = Math.max(0.6, st.wip / 40);
            const c = statusColor(st.status);
            const isBottleneck = st.status === "crit" || st.status === "warn";
            return (
              <div
                key={i}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                className="relative border-r border-border/60 last:border-r-0 overflow-hidden"
                style={{ flex, background: `color-mix(in oklab, ${c} 12%, transparent)` }}
              >
                {/* top status bar */}
                <div className="absolute inset-x-0 top-0 h-[2px]" style={{ background: c }} />
                {/* AI pulse ring */}
                {st.ai && (
                  <div
                    className="pointer-events-none absolute inset-0 animate-pulse-soft"
                    style={{ boxShadow: `inset 0 0 0 1.5px color-mix(in oklab, ${c} 70%, transparent)` }}
                  />
                )}
                {/* packets track */}
                <PacketTrack status={st.status} wip={st.wip} color={c} />
                {/* mini label */}
                <div className="absolute inset-x-1 bottom-0.5 truncate text-center font-mono text-[9px] text-muted-foreground/80">
                  {st.wip > 0 ? `${st.wip}` : "—"}
                </div>
                {/* hover popover */}
                {hover === i && st.wip > 0 && (
                  <div className="absolute left-1/2 top-full z-30 mt-2 w-56 -translate-x-1/2 rounded-lg border border-border bg-popover p-3 text-xs shadow-xl">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-display font-semibold">{STAGE_LABELS[i]}</span>
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />
                    </div>
                    <MiniRow k="WIP"        v={`${st.wip} bundles`} />
                    <MiniRow k="Throughput" v={`${st.thru.toLocaleString()} pcs/hr`} />
                    <MiniRow k="Cycle"      v={`${st.cycle} min`} />
                    <MiniRow k="Delay"      v={st.delay > 0 ? `+${st.delay} min` : "on time"} />
                    <MiniRow k="Status"     v={st.status.toUpperCase()} />
                    {st.ai && (
                      <div className="mt-2 rounded-md border border-accent/40 bg-accent/10 p-2 text-[11px] leading-snug">
                        <div className="mb-0.5 font-medium text-accent-foreground/90">AI · {st.ai.confidence}% conf.</div>
                        <div className="text-muted-foreground">{st.ai.note}</div>
                        <div className="mt-1"><span className="text-muted-foreground">Rec: </span>{st.ai.rec}</div>
                        <div className="text-[10px] text-muted-foreground">Recovery {st.ai.recovery}</div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {/* totalW invisibly consumed to satisfy TS */}
          <span className="hidden">{totalW}</span>
        </div>

        {/* summary */}
        <div className="flex flex-col items-end">
          <div className="flex items-baseline gap-1">
            <span className="font-mono text-lg tabular-nums">{order.completion}%</span>
          </div>
          <div className="mt-1 h-1 w-full max-w-[130px] overflow-hidden rounded-full bg-surface-3">
            <div className="h-full rounded-full" style={{ width: `${order.completion}%`, background: riskColor }} />
          </div>
          <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
            <span>ETA {order.eta}</span>
            <span className="uppercase tracking-wide" style={{ color: riskColor }}>
              {order.risk === "ok" ? "healthy" : order.risk === "warn" ? "at risk" : "critical"}
            </span>
          </div>
        </div>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden border-t border-border/60 bg-surface-2/40"
          >
            <div className="grid grid-cols-2 gap-x-6 gap-y-3 px-5 py-4 text-xs md:grid-cols-4">
              <DetailKV k="Factory"     v={order.factory} />
              <DetailKV k="Line"        v={order.line} />
              <DetailKV k="Supervisor"  v={order.supervisor} />
              <DetailKV k="Operators"   v={`${order.operators}`} />
              <DetailKV k="Bundles"     v={`${order.bundles}`} />
              <DetailKV k="Defect rate" v={`${order.defect}%`} />
              <DetailKV k="Machine util." v={`${72 + (order.completion % 20)}%`} />
              <DetailKV k="Shipment ETA" v={order.eta} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PacketTrack({ status, wip, color }: { status: FlowStatus; wip: number; color: string }) {
  if (wip === 0) return null;
  const blocked = status === "crit";
  const slow    = status === "warn";
  // number of packets scales gently with WIP
  const count = Math.min(6, Math.max(2, Math.round(wip / 40)));
  const dur = blocked ? 0 : slow ? 14 : 6;
  return (
    <div className="pointer-events-none absolute inset-x-1 top-1/2 h-1.5 -translate-y-1/2">
      {Array.from({ length: count }).map((_, i) => {
        if (blocked) {
          // queue — packets stack at the left edge
          return (
            <span
              key={i}
              className="absolute top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full"
              style={{ left: `${4 + i * 7}%`, background: color, boxShadow: `0 0 6px ${color}` }}
            />
          );
        }
        return (
          <span
            key={i}
            className="absolute top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full animate-river"
            style={{
              background: color,
              boxShadow: `0 0 6px ${color}`,
              animationDuration: `${dur}s`,
              animationDelay: `${-(i * dur) / count}s`,
            }}
          />
        );
      })}
    </div>
  );
}

function MiniRow({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between py-0.5">
      <span className="text-muted-foreground">{k}</span>
      <span className="font-mono tabular-nums">{v}</span>
    </div>
  );
}

function DetailKV({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{k}</span>
      <span className="font-mono text-sm">{v}</span>
    </div>
  );
}

/* ================================================================== */
/* Factory Matrix                                                       */
/* ================================================================== */

function FactoryMatrix() {
  const [sel, setSel] = useState(0);
  return (
    <div className="col-span-12 lg:col-span-7 rounded-2xl border border-border bg-surface">
      <SectionHead eyebrow="Factory Operations Matrix" title="Five sites. One nervous system." aside="Click a site to zoom" />
      <div className="grid grid-cols-1 gap-0 md:grid-cols-5">
        {FACTORIES.map((f, i) => {
          const active = i === sel;
          const health = f.eff >= 90 ? "var(--color-ok)" : f.eff >= 86 ? "var(--color-warn)" : "var(--color-crit)";
          return (
            <button key={f.name} onClick={() => setSel(i)}
              className={`relative flex flex-col gap-2 border-border p-4 text-left transition md:border-r last:border-r-0 border-t md:border-t-0
                ${active ? "bg-surface-2" : "hover:bg-surface-2/60"}`}>
              {/* mini isometric building */}
              <svg viewBox="0 0 120 60" className="h-14 w-full">
                <path d="M 20 20 L 40 6 L 100 6 L 80 20 Z" fill="var(--color-surface-3)" stroke="var(--color-border)" strokeWidth="0.6" />
                <rect x="20" y="20" width="60" height="34" fill="var(--color-surface-2)" stroke={active ? "var(--color-primary)" : "var(--color-border)"} />
                {Array.from({ length: 4 }).map((_, w) => (
                  <rect key={w} x={26 + w*13} y={26} width="8" height="6" fill={health}>
                    <animate attributeName="opacity" values="0.25;0.85;0.25" dur={`${2.2+w*0.35}s`} repeatCount="indefinite" begin={`${w*0.3}s`} />
                  </rect>
                ))}
                <rect x="26" y="38" width="48" height="4" fill="var(--color-surface-3)" />
                <rect x="46" y="44" width="10" height="10" fill="var(--color-surface-3)" stroke="var(--color-border)" />
                <circle cx="94" cy="18" r="2.5" fill={health} className="animate-pulse-soft" />
              </svg>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <MapPin className="h-3 w-3" /> {f.city}
              </div>
              <div className="font-display text-sm font-semibold">{f.name}</div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="font-mono text-lg tabular-nums">{f.eff}%</span>
                <span className="text-[10px] text-muted-foreground">eff</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
                <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent"
                     style={{ width: `${f.eff}%` }} />
              </div>
              {active && (
                <motion.div layoutId="factory-underline"
                            className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" />
              )}
            </button>
          );
        })}
      </div>

      <div className="border-t border-border p-5">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Metric label="Capacity"  value={FACTORIES[sel].cap.toLocaleString()} />
          <Metric label="WIP"       value={FACTORIES[sel].wip.toLocaleString()} />
          <Metric label="Delay"     value={`${FACTORIES[sel].delay > 0 ? "+" : ""}${FACTORIES[sel].delay} min`} />
          <Metric label="AI score"  value={`${FACTORIES[sel].ai}`} />
        </div>
      </div>
    </div>
  );
}

/* ================================================================== */
/* Workforce Intelligence                                               */
/* ================================================================== */

function WorkforceIntelligence() {
  const dots = useMemo(() => {
    const arr: string[] = [];
    let x = 987654321 >>> 0;
    for (let i = 0; i < 300; i++) {
      x = (x * 1664525 + 1013904223) >>> 0;
      const p = (x >>> 8) % 100;
      arr.push(p < 82 ? "ok" : p < 90 ? "warn" : p < 94 ? "ai" : "crit");
    }
    return arr;
  }, []);
  return (
    <div id="workforce" className="col-span-12 lg:col-span-5 rounded-2xl border border-border bg-surface">
      <SectionHead eyebrow="Workforce Intelligence" title="18,420 operators · balanced by AI" aside="Live roster" />
      <div className="grid grid-cols-3 gap-3 px-5">
        <RosterStat label="Present"  value="17,840" tone="ok" />
        <RosterStat label="Absent"   value="412"    tone="warn" />
        <RosterStat label="Late"     value="168"    tone="warn" />
      </div>

      {/* Operator swarm — 300 dots representing the shop floor */}
      <div className="mx-5 mt-5 rounded-xl border border-border bg-surface-2/40 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[10px] uppercase tracking-widest text-muted-foreground">
          <span>Operator floor · live</span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-ok" />Working</span>
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-warn" />Idle</span>
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-ai" />Training</span>
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-crit" />Absent</span>
          </div>
        </div>
        <div className="grid gap-[3px]" style={{ gridTemplateColumns: "repeat(30, minmax(0, 1fr))" }}>
          {dots.map((k, i) => {
            const cls = k === "ok" ? "bg-ok" : k === "warn" ? "bg-warn" : k === "ai" ? "bg-ai" : "bg-crit";
            return (
              <span
                key={i}
                className={`aspect-square rounded-[2px] ${cls}`}
                style={{
                  opacity: 0.85,
                  animation: k === "ok" ? `pulse-soft ${2 + (i % 6) * 0.3}s ease-in-out ${(i % 11) * 0.1}s infinite` : undefined,
                }}
              />
            );
          })}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 px-5">
        <RosterStat label="Overtime" value="1,240" />
        <RosterStat label="On break" value="620" />
        <RosterStat label="Idle"     value="94" tone="crit" />
      </div>

      <div className="m-5 rounded-xl border border-border bg-surface-2/60 p-4">
        <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-muted-foreground">
          <Sparkles className="h-3 w-3 text-ai" /> AI Recommendation
        </div>
        <div className="mt-1 font-display text-base">
          Move <span className="text-primary font-semibold">22 operators</span> from Line 22 (Ashulia) → <span className="text-primary font-semibold">Line 7</span>.
        </div>
        <div className="mt-1 text-sm text-muted-foreground">Recover +6.0% throughput before shift change.</div>
        <div className="mt-3 flex gap-2">
          <button className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:brightness-110 transition">
            Rebalance now <Users className="h-3 w-3" />
          </button>
          <button className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-surface-2 transition">Notify supervisor</button>
        </div>
      </div>
    </div>
  );
}
function RosterStat({ label, value, tone }: { label: string; value: string; tone?: "ok" | "warn" | "crit" }) {
  const c = tone === "ok" ? "text-ok" : tone === "warn" ? "text-warn" : tone === "crit" ? "text-crit" : "";
  return (
    <div className="rounded-lg border border-border bg-surface-2/40 p-3">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className={`mt-1 font-mono text-lg font-semibold tabular-nums ${c}`}>{value}</div>
    </div>
  );
}

/* ================================================================== */
/* Machine Health                                                       */
/* ================================================================== */

function MachineHealth() {
  return (
    <div id="machines" className="col-span-12 lg:col-span-4 rounded-2xl border border-border bg-surface">
      <SectionHead eyebrow="Machine Health" title="Predictive, not reactive" aside="Failure risk · 24h" />
      <div className="grid grid-cols-4 gap-2 p-4">
        {MACHINES.map((m) => {
          const c = m.state === "run" ? "var(--color-ok)" : m.state === "warn" ? "var(--color-warn)" : "var(--color-crit)";
          return (
            <div key={m.id} className="group relative aspect-square overflow-visible rounded-lg border border-border bg-surface-2/50 p-2 transition hover:bg-surface-2">
              <div className="pointer-events-none absolute inset-0 rounded-lg opacity-40"
                   style={{ background: `radial-gradient(circle at 50% 60%, ${c}, transparent 60%)` }} />
              <svg viewBox="0 0 40 40" className="relative h-full w-full">
                <rect x="6" y="14" width="28" height="20" rx="2" fill="var(--color-surface-3)" stroke="var(--color-border)" />
                <rect x="10" y="8" width="20" height="8" rx="1" fill="var(--color-surface-3)" stroke="var(--color-border)" />
                <circle cx="20" cy="24" r="4.5" fill={c} className={m.state !== "crit" ? "animate-pulse-soft" : ""} opacity="0.95" />
                <rect x="8" y="35" width="24" height="2" fill="var(--color-border)" />
                {m.state === "crit" && (
                  <circle cx="20" cy="24" r="8" fill="none" stroke={c} strokeWidth="1.2" className="animate-ping-soft" />
                )}
              </svg>
              <div className="pointer-events-none absolute inset-x-1 bottom-1">
                <div className="truncate font-mono text-[9px] text-muted-foreground">{m.id}</div>
              </div>
              {/* hover tooltip */}
              <div className="pointer-events-none absolute left-1/2 top-0 z-20 w-44 -translate-x-1/2 -translate-y-full rounded-md border border-border bg-popover p-2 text-left text-[10px] text-popover-foreground opacity-0 shadow-lg transition group-hover:opacity-100">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{m.name}</span>
                  <span style={{ color: c }}>{m.state === "run" ? "Running" : m.state === "warn" ? "Warning" : "Critical"}</span>
                </div>
                <div className="mt-1 grid grid-cols-2 gap-1 text-muted-foreground">
                  <div>Temp<div className="font-mono text-foreground">{m.state === "crit" ? "94°C" : m.state === "warn" ? "72°C" : "58°C"}</div></div>
                  <div>Util<div className="font-mono text-foreground">{m.state === "crit" ? "22%" : m.state === "warn" ? "68%" : "88%"}</div></div>
                  <div>Life<div className="font-mono text-foreground">{m.hrs}h</div></div>
                  <div>Op<div className="font-mono text-foreground">{m.id.slice(-3)}</div></div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-3 border-t border-border px-4 py-3 text-[10px] uppercase tracking-widest text-muted-foreground">
        <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-ok" /> Healthy</span>
        <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-warn" /> Warning</span>
        <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-crit" /> Critical</span>
        <span className="ml-auto flex items-center gap-1 normal-case tracking-normal"><Wrench className="h-3 w-3" /> hover for detail</span>
      </div>
    </div>
  );
}

/* ================================================================== */
/* Buyer Order Flow                                                     */
/* ================================================================== */

function BuyerOrderFlow() {
  return (
    <div id="orders" className="col-span-12 lg:col-span-5 rounded-2xl border border-border bg-surface">
      <SectionHead eyebrow="Buyer Order Flow" title="Where each order lives right now" aside="8 stages · 6 buyers" />
      <ul className="space-y-1 px-3 pb-4">
        {BUYERS.map((b) => (
          <BuyerRow key={b.order} {...b} />
        ))}
      </ul>
    </div>
  );
}
function BuyerRow({ buyer, order, stage, health, qty, ship }:
  { buyer: string; order: string; stage: number; health: Health; qty: number; ship: string }) {
  const c = health === "ok" ? "bg-ok" : health === "warn" ? "bg-warn" : "bg-crit";
  return (
    <li className="rounded-lg px-2 py-2 hover:bg-surface-2/60 transition">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${c}`} />
            <span className="truncate text-sm font-medium">{buyer}</span>
            <span className="font-mono text-[11px] text-muted-foreground">#{order}</span>
          </div>
        </div>
        <div className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
          {qty.toLocaleString()} pcs · {ship}
        </div>
      </div>
      <div className="mt-2 flex items-center gap-1">
        {STAGES.map((s, i) => (
          <div key={s.key} className="relative flex-1">
            <div className={`h-1.5 rounded-full ${i <= stage ? "bg-primary" : "bg-surface-3"}`} />
            {i === stage && (
              <span className="absolute -top-1 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-background bg-primary shadow-[0_0_0_3px_var(--color-primary)]/20" />
            )}
          </div>
        ))}
      </div>
    </li>
  );
}

/* ================================================================== */
/* Operations Timeline                                                  */
/* ================================================================== */

function OperationsTimeline() {
  const items = [...TIMELINE, ...TIMELINE]; // for seamless loop
  return (
    <div id="timeline" className="col-span-12 lg:col-span-3 relative overflow-hidden rounded-2xl border border-border bg-surface">
      <SectionHead eyebrow="Operations Timeline" title="Everything, as it happens" />
      <div className="relative h-[420px] overflow-hidden mask-radial">
        <div className="absolute inset-x-0 top-0 animate-ticker">
          {items.map((e, i) => (
            <div key={i} className="flex items-start gap-2 border-b border-border/60 px-5 py-3">
              <div className="mt-1 font-mono text-[10px] text-muted-foreground tabular-nums">{e.t}</div>
              <div className="flex items-center gap-2">
                <span className={`mt-1 h-1.5 w-1.5 rounded-full ${
                  e.kind === "ai" ? "bg-ai" : e.kind === "flow" ? "bg-primary"
                  : e.kind === "buyer" ? "bg-ok" : e.kind === "mach" ? "bg-warn"
                  : e.kind === "ship" ? "bg-accent" : "bg-muted-foreground"
                }`} />
                <span className="text-xs">{e.text}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ================================================================== */
/* Shared bits                                                          */
/* ================================================================== */

function SectionHead({ eyebrow, title, aside }: { eyebrow: string; title: string; aside?: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 border-b border-border/70 px-5 py-4">
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">{eyebrow}</div>
        <div className="mt-0.5 font-display text-lg font-semibold truncate">{title}</div>
      </div>
      {aside && <div className="shrink-0 font-mono text-[11px] text-muted-foreground">{aside}</div>}
    </div>
  );
}

function Footer() {
  return (
    <footer className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
      <div className="flex items-center gap-2">
        <Radio className="h-3 w-3 text-ok animate-pulse-soft" />
        <span>Ha-Meem OS · Ops telemetry stream · SLA 99.98%</span>
      </div>
      <div className="font-mono">© Ha-Meem Group · COO Command Center v1.0</div>
    </footer>
  );
}

/* ================================================================== */
/* Live Production Monitoring — MES-grade line-by-line intelligence     */
/* ================================================================== */

type LineState = {
  id: string; factory: string; line: string; buyer: string; style: string;
  target: number; current: number; sam: number; cycle: number; expected: number;
  operator: string; machine: string; bottleneck: string;
  rec: string; recover: string; defect: number; rework: number;
  hourly: number[]; predicted: number; shift: number;
};

const LINES: LineState[] = [
  { id: "L-12", factory: "Industrial Park", line: "Sewing Line 12", buyer: "H&M", style: "Polo Shirt",
    target: 160, current: 121, sam: 18.2, cycle: 31, expected: 22,
    operator: "Fatema", machine: "Juki DDL-9000", bottleneck: "Collar attachment",
    rec: "Transfer operator Mizan from L-22", recover: "+17%", defect: 2.1, rework: 3.4,
    hourly: [148,152,144,138,132,128,124,121], predicted: 1180, shift: 1600 },
  { id: "L-07", factory: "Ashulia", line: "Sewing Line 07", buyer: "Levi's", style: "Slim Denim",
    target: 140, current: 132, sam: 21.4, cycle: 25, expected: 24,
    operator: "Rahima", machine: "Brother S-7250", bottleneck: "Waistband join",
    rec: "Release 4 bundles from queue B-114", recover: "+6%", defect: 1.4, rework: 2.1,
    hourly: [138,141,140,136,134,133,132,132], predicted: 1300, shift: 1400 },
  { id: "L-22", factory: "Ashulia", line: "Sewing Line 22", buyer: "Gap", style: "Basic Tee",
    target: 220, current: 231, sam: 9.8, cycle: 15, expected: 16,
    operator: "Nasrin", machine: "Juki MO-6714", bottleneck: "None — over target",
    rec: "Reassign 18 operators to L-12", recover: "hold pace", defect: 0.8, rework: 1.2,
    hourly: [214,220,224,228,230,229,231,231], predicted: 2280, shift: 2200 },
  { id: "L-04", factory: "Tongi", line: "Sewing Line 04", buyer: "Zara", style: "Blouse",
    target: 110, current: 78, sam: 24.6, cycle: 42, expected: 32,
    operator: "Salma", machine: "Juki LK-1900", bottleneck: "Placket setting",
    rec: "Rotate operator, run method study", recover: "+22%", defect: 3.6, rework: 5.8,
    hourly: [102,96,90,86,82,80,79,78], predicted: 760, shift: 1100 },
  { id: "L-18", factory: "Tangail", line: "Sewing Line 18", buyer: "Uniqlo", style: "Chino Pant",
    target: 130, current: 128, sam: 19.1, cycle: 27, expected: 26,
    operator: "Ayesha", machine: "Juki DDL-9000", bottleneck: "Hem finish",
    rec: "Preventive maintenance after batch", recover: "steady", defect: 1.1, rework: 1.7,
    hourly: [125,127,128,129,128,128,128,128], predicted: 1275, shift: 1300 },
  { id: "L-31", factory: "Dhaka HQ", line: "Sewing Line 31", buyer: "M&S", style: "Formal Shirt",
    target: 95, current: 62, sam: 26.2, cycle: 51, expected: 38,
    operator: "Halima", machine: "Juki DDL-8700", bottleneck: "Cuff attach",
    rec: "Escalate — needle wear on machine", recover: "+28%", defect: 4.2, rework: 6.1,
    hourly: [88,82,76,70,66,64,63,62], predicted: 600, shift: 950 },
];

function LiveProductionMonitoring() {
  const [selId, setSelId] = useState<string>(LINES[0].id);
  const sel = LINES.find((l) => l.id === selId)!;
  const eff = (sel.current / sel.target) * 100;
  const missBy = Math.max(0, sel.shift - sel.predicted);

  return (
    <section id="production" className="rounded-2xl border border-border bg-surface overflow-hidden">
      <SectionHead
        eyebrow="Live Production Monitoring · MES"
        title="Every line. Every operator. Every cycle."
        aside="Shift ends 18:00 · updated 3s ago"
      />

      <div className="grid grid-cols-12">
        {/* Line ledger */}
        <div className="col-span-12 lg:col-span-5 border-b lg:border-b-0 lg:border-r border-border">
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 border-b border-border/70 px-4 py-2 text-[10px] uppercase tracking-widest text-muted-foreground">
            <span className="w-8">ID</span>
            <span>Line · Buyer</span>
            <span className="text-right w-20">Cur/Tgt</span>
            <span className="text-right w-14">Eff</span>
          </div>
          <ul className="max-h-[520px] overflow-auto">
            {LINES.map((l) => {
              const e = (l.current / l.target) * 100;
              const active = l.id === selId;
              const tone = e >= 100 ? "text-ok" : e >= 90 ? "text-foreground" : e >= 75 ? "text-warn" : "text-crit";
              const bar = e >= 100 ? "bg-ok" : e >= 90 ? "bg-primary" : e >= 75 ? "bg-warn" : "bg-crit";
              return (
                <li key={l.id}>
                  <button onClick={() => setSelId(l.id)}
                    className={`w-full grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 px-4 py-2.5 text-left transition border-l-2 ${active ? "bg-surface-2 border-primary" : "border-transparent hover:bg-surface-2/60"}`}>
                    <span className="font-mono text-[10px] text-muted-foreground w-8">{l.id}</span>
                    <span className="min-w-0">
                      <span className="block text-xs font-medium truncate">{l.line}</span>
                      <span className="block text-[10px] text-muted-foreground truncate">{l.buyer} · {l.style} · {l.factory}</span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground w-20 text-right">{l.current}/{l.target}</span>
                    <span className={`font-mono text-xs tabular-nums w-14 text-right ${tone}`}>{e.toFixed(0)}%</span>
                    <span className="col-span-4 -mt-1 h-[3px] w-full overflow-hidden rounded-full bg-surface-3">
                      <span className={`block h-full ${bar}`} style={{ width: `${Math.min(100, e)}%` }} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Detail */}
        <div className="col-span-12 lg:col-span-7 p-5 space-y-5">
          <AnimatePresence mode="wait">
            <motion.div key={sel.id}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.28 }} className="space-y-5">

              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{sel.factory} · Sewing Floor</div>
                  <div className="font-display text-xl font-semibold">{sel.line} <span className="text-muted-foreground font-normal">· {sel.buyer} {sel.style}</span></div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Operator <span className="text-foreground">{sel.operator}</span> · Machine <span className="text-foreground font-mono">{sel.machine}</span>
                  </div>
                </div>
                <div className={`rounded-full border px-3 py-1 text-[11px] font-medium ${eff >= 100 ? "text-ok bg-ok/10 border-ok/30" : eff >= 90 ? "text-primary bg-primary/10 border-primary/30" : eff >= 75 ? "text-warn bg-warn/10 border-warn/30" : "text-crit bg-crit/10 border-crit/30"}`}>
                  {eff.toFixed(1)}% efficiency
                </div>
              </div>

              {/* Live counter + target */}
              <div className="rounded-xl border border-border bg-surface-2/40 p-4">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Current hour</div>
                    <div className="font-display text-3xl font-semibold tabular-nums">{sel.current}<span className="text-sm text-muted-foreground font-normal"> / {sel.target} pcs·hr</span></div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Predicted end-of-shift</div>
                    <div className={`font-display text-xl font-semibold tabular-nums ${missBy > 0 ? "text-crit" : "text-ok"}`}>
                      {sel.predicted.toLocaleString()} <span className="text-xs text-muted-foreground font-normal">/ {sel.shift.toLocaleString()}</span>
                    </div>
                    <div className={`text-[11px] ${missBy > 0 ? "text-crit" : "text-ok"}`}>
                      {missBy > 0 ? `Miss target by ${missBy}` : "On track"}
                    </div>
                  </div>
                </div>

                {/* Hourly bars */}
                <div className="mt-4 flex items-end gap-1.5 h-16">
                  {sel.hourly.map((h, i) => {
                    const pct = (h / sel.target) * 100;
                    const c = pct >= 100 ? "bg-ok" : pct >= 90 ? "bg-primary" : pct >= 75 ? "bg-warn" : "bg-crit";
                    return (
                      <div key={i} className="flex-1 flex flex-col items-center gap-1">
                        <div className="w-full flex items-end h-14">
                          <motion.div
                            initial={{ height: 0 }} animate={{ height: `${Math.min(100, pct)}%` }}
                            transition={{ delay: i * 0.04, duration: 0.4 }}
                            className={`w-full rounded-sm ${c} opacity-90`}
                          />
                        </div>
                        <span className="font-mono text-[9px] text-muted-foreground">H{i+1}</span>
                      </div>
                    );
                  })}
                  <div className="h-14 relative w-0">
                    <div className="absolute inset-y-0 -left-[128px] right-0 border-t border-dashed border-primary/40" style={{ top: "0%" }} />
                  </div>
                </div>
              </div>

              {/* Metric grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <MesMetric label="SAM" value={sel.sam.toFixed(1)} />
                <MesMetric label="Cycle" value={`${sel.cycle}s`} tone={sel.cycle > sel.expected ? "crit" : "ok"} sub={`exp ${sel.expected}s`} />
                <MesMetric label="Defect" value={`${sel.defect}%`} tone={sel.defect > 2 ? "warn" : "ok"} />
                <MesMetric label="Rework" value={`${sel.rework}%`} tone={sel.rework > 3 ? "warn" : "ok"} />
              </div>

              {/* Bottleneck + AI rec */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl border border-warn/30 bg-warn/5 p-4">
                  <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-warn">
                    <AlertTriangle className="h-3 w-3" /> Current bottleneck
                  </div>
                  <div className="mt-1 font-display text-base">{sel.bottleneck}</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    Cycle running <span className="text-warn font-mono">{sel.cycle}s</span> vs expected <span className="font-mono">{sel.expected}s</span>.
                  </div>
                </div>
                <div className="rounded-xl border border-ai/30 bg-ai/5 p-4">
                  <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-ai">
                    <Sparkles className="h-3 w-3" /> AI recommendation
                  </div>
                  <div className="mt-1 font-display text-base">{sel.rec}</div>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">Projected recovery</span>
                    <span className="font-mono text-sm font-semibold text-ok">{sel.recover}</span>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:brightness-110 transition">Apply</button>
                    <button className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-surface-2 transition">Simulate</button>
                  </div>
                </div>
              </div>

            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

function MesMetric({ label, value, tone, sub }: { label: string; value: string; tone?: "ok" | "warn" | "crit"; sub?: string }) {
  const c = tone === "ok" ? "text-ok" : tone === "warn" ? "text-warn" : tone === "crit" ? "text-crit" : "text-foreground";
  return (
    <div className="rounded-lg border border-border bg-surface-2/40 p-3">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className={`mt-0.5 font-mono text-lg font-semibold tabular-nums ${c}`}>{value}</div>
      {sub && <div className="text-[10px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

/* ================================================================== */
/* COO AI Copilot — persistent, operational personality                 */
/* ================================================================== */

type CopilotMsg = { role: "ai" | "you"; text: string; meta?: string };

const COPILOT_SUGGESTIONS = [
  "Why did production slow this hour?",
  "Which lines are underperforming?",
  "Simulate moving 22 operators to Line 7",
  "Summarize today's shift",
  "Predict H&M 48210 shipment status",
];

const BRIEF: CopilotMsg[] = [
  { role: "ai", meta: "Morning briefing · 08:00",
    text: "Production efficiency is 91%. Without intervention, H&M shipment 48210 will leave 42 min late. Cutting Line 12 is becoming the next bottleneck. Moving 18 operators from Line 22 recovers ~5.2% throughput. Want to simulate before applying?" },
];

function CooAiCopilot() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<CopilotMsg[]>(BRIEF);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, open]);

  const ask = (q: string) => {
    if (!q.trim()) return;
    const reply = simulateCopilot(q);
    setMsgs((m) => [...m, { role: "you", text: q }, { role: "ai", text: reply }]);
    setInput("");
  };

  return (
    <>
      {/* Floating launcher pill (hidden when open) */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-8 right-8 z-40 group"
          aria-label="Open COO AI Copilot"
        >
          <span className="absolute inset-0 rounded-full bg-flow/25 blur-xl group-hover:bg-flow/40 transition-all" />
          <span className="relative flex items-center gap-2.5 pl-4 pr-5 py-3.5 rounded-full bg-background/90 glass border border-flow/30 text-foreground shadow-2xl glow-flow text-[13px] font-medium">
            <span className="relative grid h-6 w-6 place-items-center rounded-full bg-ai/15 text-ai">
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.8} />
              <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-ai animate-pulse-soft" />
            </span>
            COO Copilot
            <span className="hidden sm:inline text-[10px] font-mono text-muted-foreground">⌘/</span>
          </span>
        </button>
      )}

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            {/* Backdrop */}
            <div
              onClick={() => setOpen(false)}
              className="absolute inset-0 bg-background/40 backdrop-blur-sm"
            />
            {/* Slide-in panel */}
            <motion.aside
              initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="absolute right-0 top-0 h-full w-[440px] max-w-[95vw] flex flex-col overflow-hidden glass border-l border-border shadow-2xl"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-2 border-b border-border/70 px-5 py-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative grid h-10 w-10 place-items-center rounded-xl bg-ai/15 text-ai hairline">
                    <Sparkles className="h-4 w-4" strokeWidth={1.8} />
                    <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-ai animate-pulse-soft" />
                  </div>
                  <div className="leading-tight min-w-0">
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Operational AI</div>
                    <div className="font-display text-base font-semibold truncate">COO Copilot</div>
                  </div>
                </div>
                <button onClick={() => setOpen(false)} className="rounded-lg border border-border px-3 py-1.5 text-[11px] hover:bg-surface-2 transition">
                  Close
                </button>
              </div>

              {/* Live status strip */}
              <div className="grid grid-cols-3 gap-2 border-b border-border/70 bg-surface/40 px-4 py-3 text-center">
                <div><div className="text-[9px] uppercase tracking-widest text-muted-foreground">OEE</div><div className="font-mono text-sm font-semibold text-ok tabular-nums">86.4%</div></div>
                <div><div className="text-[9px] uppercase tracking-widest text-muted-foreground">Risk</div><div className="font-mono text-sm font-semibold text-warn tabular-nums">42m</div></div>
                <div><div className="text-[9px] uppercase tracking-widest text-muted-foreground">Actions</div><div className="font-mono text-sm font-semibold text-primary tabular-nums">47</div></div>
              </div>

              {/* Messages */}
              <div ref={scrollRef} className="flex-1 space-y-3 overflow-auto p-5">
                {msgs.map((m, i) => (
                  <motion.div key={i}
                    initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                    className={`flex ${m.role === "you" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[13px] leading-relaxed ${
                      m.role === "you"
                        ? "bg-primary text-primary-foreground rounded-br-sm"
                        : "bg-surface-2/70 text-foreground rounded-bl-sm border border-border"
                    }`}>
                      {m.meta && <div className="mb-1 text-[9px] uppercase tracking-widest text-ai/80">{m.meta}</div>}
                      {m.text}
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Suggestions */}
              <div className="border-t border-border/70 px-4 py-3">
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {COPILOT_SUGGESTIONS.map((s) => (
                    <button key={s} onClick={() => ask(s)}
                      className="shrink-0 rounded-full border border-border bg-surface-2/60 px-3 py-1.5 text-[11px] hover:bg-surface-2 hover:text-foreground text-muted-foreground transition">
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Input */}
              <form onSubmit={(e) => { e.preventDefault(); ask(input); }}
                className="flex items-center gap-2 border-t border-border p-4">
                <input
                  value={input} onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask the plant…"
                  autoFocus
                  className="flex-1 rounded-lg border border-border bg-background/60 px-3 py-2.5 text-sm outline-none focus:border-ai/60 focus:ring-1 focus:ring-ai/40 transition"
                />
                <button type="submit"
                  className="grid h-10 w-10 place-items-center rounded-lg bg-ai text-accent-foreground hover:brightness-110 transition">
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function simulateCopilot(q: string): string {
  const s = q.toLowerCase();
  if (s.includes("slow")) return "Throughput dropped 6% at 14:00. Root cause: Cutting queue tipped past 65 bundles, starving Sewing L-7. Bundle release delay = 41 min. Recommend releasing queue B-114 and rebalancing 18 operators from L-22.";
  if (s.includes("underperform")) return "Bottom 3 lines: L-31 M&S Formal (65% eff, cuff attach), L-04 Zara Blouse (71%, placket setting), L-12 H&M Polo (76%, collar attach). Combined shortfall: 1,140 pcs by shift end.";
  if (s.includes("simulate")) return "Simulation complete. Moving 22 ops from L-22 → L-7: throughput +6.0%, L-22 slips from 105% to 96% (still on target), H&M 48210 recovers 34 min of the 42-min delay. Net win. Apply?";
  if (s.includes("summar")) return "Shift so far: 91.2% avg efficiency, 47 AI actions accepted, 2 critical events resolved (SM-084 restart, CN-4429 seal hold). Predicted end-of-shift output: 42,180 pcs vs 44,000 target (−4.1%). H&M 48210 at risk.";
  if (s.includes("shipment") || s.includes("h&m") || s.includes("48210")) return "H&M 48210 (42,000 pcs, Jul 28): currently at Sewing (52% complete). Predicted dispatch: 19:22 vs 18:40 target = 42 min late. Applying operator rebalance to L-7 recovers 34 min → on-time within tolerance.";
  return "Analyzing across 5 factories, 8 stages, 18,420 operators… Ask about lines, operators, machines, bottlenecks, buyers, or run a simulation.";
}

/* keep unused-imports quiet in strict builds */
void useMotionValue; void useSpring; void useTransform; void Circle;

