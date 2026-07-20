import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from "motion/react";
import {
  Sun, Moon, Command, Activity, Zap, AlertTriangle, Sparkles, ArrowRight,
  Package, ScanLine, Scissors, Shirt, Droplets, WashingMachine, Boxes, Truck,
  ChevronRight, TrendingUp, TrendingDown, Users, Cpu, Wrench, Radio, MapPin,
  Play, Pause, Search, Bell, Circle,
} from "lucide-react";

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
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.classList.toggle("light", theme === "light");
  }, [theme]);

  useEffect(() => {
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
  live: boolean; onToggleLive: () => void; clock: Date;
}) {
  const t = clock.toLocaleTimeString("en-GB", { hour12: false });
  const d = clock.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" });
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
            <Activity className="h-3 w-3" /> Live Production Twin
          </div>
          <h1 className="mt-1 font-display text-2xl font-semibold leading-tight sm:text-3xl">
            Where production is flowing.<br />
            <span className="text-shimmer">And where it is slowing.</span>
          </h1>
        </div>
        <div className="hidden md:flex items-center gap-6 pt-1">
          <Stat label="Throughput" value="1,302" unit="/hr" trend={+2.4} />
          <Stat label="OEE" value="86.4" unit="%" trend={+0.6} />
          <Stat label="Delay risk" value="12" unit="min" trend={-4} inverse />
          <Stat label="AI actions" value="47" unit="today" trend={+8} />
        </div>
      </div>

      {/* Pipeline */}
      <div className="relative px-6 py-10">
        <PipelineTrack activeStage={activeStage} onSelect={onSelect} />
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

function PipelineTrack({ activeStage, onSelect }:
  { activeStage: StageKey; onSelect: (k: StageKey) => void }) {
  return (
    <div className="relative">
      {/* Connective SVG line under nodes */}
      <svg viewBox="0 0 1200 120" className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-24 w-full" preserveAspectRatio="none">
        <defs>
          <linearGradient id="pipeGrad" x1="0" x2="1">
            <stop offset="0" stopColor="var(--color-flow)" stopOpacity="0.15" />
            <stop offset="0.5" stopColor="var(--color-flow)" stopOpacity="0.7" />
            <stop offset="1" stopColor="var(--color-ai)" stopOpacity="0.15" />
          </linearGradient>
        </defs>
        <path d="M 40 60 C 300 20, 900 100, 1160 60" fill="none"
              stroke="var(--color-border)" strokeWidth="14" strokeLinecap="round" />
        <path d="M 40 60 C 300 20, 900 100, 1160 60" fill="none"
              stroke="url(#pipeGrad)" strokeWidth="2.5" strokeLinecap="round"
              className="animate-flow" />
        {/* traveling particles */}
        {[0, 0.15, 0.32, 0.55, 0.72, 0.9].map((d, i) => (
          <circle key={i} r="3" fill="var(--color-flow)">
            <animateMotion dur={`${8 + i}s`} begin={`${-i * 1.3}s`} repeatCount="indefinite"
              path="M 40 60 C 300 20, 900 100, 1160 60" />
            <animate attributeName="opacity" values="0;1;1;0" dur={`${8 + i}s`} repeatCount="indefinite" />
          </circle>
        ))}
      </svg>

      <ol className="relative grid grid-cols-4 gap-y-8 md:grid-cols-8 md:gap-y-0 md:gap-x-2">
        {STAGES.map((s, i) => (
          <StageNode key={s.key} stage={s} index={i} active={s.key === activeStage} onSelect={onSelect} />
        ))}
      </ol>
    </div>
  );
}

function StageNode({ stage, index, active, onSelect }: {
  stage: (typeof STAGES)[number]; index: number; active: boolean;
  onSelect: (k: StageKey) => void;
}) {
  const Icon = stage.icon;
  const healthColor = stage.health === "ok" ? "var(--color-ok)"
    : stage.health === "warn" ? "var(--color-warn)" : "var(--color-crit)";

  return (
    <li className="relative flex flex-col items-center">
      <motion.button
        layout
        onClick={() => onSelect(stage.key)}
        whileHover={{ y: -3 }}
        transition={{ type: "spring", stiffness: 260, damping: 22 }}
        className={`group relative grid h-24 w-24 place-items-center rounded-2xl border transition
          ${active
            ? "border-primary/70 bg-primary/10 glow-flow"
            : "border-border bg-surface hover:border-border/80 hover:bg-surface-2"}`}
      >
        {/* stacked isometric plates */}
        <span className="absolute inset-2 rounded-xl border border-border/60 bg-surface-2/60" />
        <span className="absolute inset-4 rounded-lg border border-border/60 bg-surface-3/60" />
        <Icon className={`relative h-7 w-7 ${active ? "text-primary" : "text-foreground/80"}`} />

        {/* health dot */}
        <span className="absolute right-2 top-2 flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full rounded-full opacity-60 animate-ping-soft"
                style={{ background: healthColor }} />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ background: healthColor }} />
        </span>

        {/* utilisation ring */}
        <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="46" fill="none" stroke="var(--color-border)" strokeWidth="2" />
          <circle cx="50" cy="50" r="46" fill="none" stroke={active ? "var(--color-primary)" : "var(--color-flow)"}
                  strokeWidth="2" strokeLinecap="round"
                  strokeDasharray={`${(stage.utilization / 100) * 289} 289`} opacity="0.6" />
        </svg>

        <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-border bg-background px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
          {String(index + 1).padStart(2, "0")}
        </span>
      </motion.button>

      <div className="mt-4 text-center">
        <div className={`text-[13px] font-medium ${active ? "text-foreground" : "text-foreground/85"}`}>
          {stage.short}
        </div>
        <div className="mt-1 font-mono text-[10px] text-muted-foreground tabular-nums">
          {stage.throughput}/hr · {stage.utilization}%
        </div>
      </div>
    </li>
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
          <div className="relative mt-6 h-56 rounded-xl border border-border/70 bg-surface-2/40 overflow-hidden">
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

function IsoTwin({ stageKey }: { stageKey: StageKey }) {
  return (
    <svg viewBox="0 0 800 240" className="h-full w-full">
      <defs>
        <linearGradient id="floor" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--color-surface-3)" />
          <stop offset="1" stopColor="var(--color-surface)" />
        </linearGradient>
        <linearGradient id="metal" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="var(--color-surface-3)" />
          <stop offset="1" stopColor="var(--color-surface-2)" />
        </linearGradient>
        <linearGradient id="accent" x1="0" x2="1">
          <stop offset="0" stopColor="var(--color-flow)" stopOpacity="0.9" />
          <stop offset="1" stopColor="var(--color-flow)" stopOpacity="0.4" />
        </linearGradient>
      </defs>

      {/* iso floor grid */}
      <g opacity="0.45">
        {Array.from({ length: 14 }).map((_, i) => (
          <line key={`h${i}`} x1={0} y1={40 + i * 16} x2={800} y2={40 + i * 16 - 40}
                stroke="var(--color-border)" strokeWidth="0.6" />
        ))}
        {Array.from({ length: 20 }).map((_, i) => (
          <line key={`v${i}`} x1={i * 44} y1={40} x2={i * 44 + 60} y2={220}
                stroke="var(--color-border)" strokeWidth="0.6" />
        ))}
      </g>

      {/* moving belt */}
      <g>
        <rect x="60" y="140" width="680" height="26" rx="4" fill="url(#metal)" stroke="var(--color-border)" />
        <path d="M 60 153 H 740" stroke="url(#accent)" strokeWidth="2" className="animate-flow-fast" />
      </g>

      {/* stage-specific props */}
      {stageKey === "bonded" && (
        <g>
          {[0,1,2,3,4].map((i) => (
            <g key={i} transform={`translate(${100 + i * 130}, 70)`}>
              <rect width="90" height="70" rx="6" fill="url(#metal)" stroke="var(--color-border)" />
              <rect x="8" y="12" width="74" height="6" rx="2" fill="var(--color-flow)" opacity="0.7" />
              <rect x="8" y="24" width="60" height="6" rx="2" fill="var(--color-border)" />
              <rect x="8" y="36" width="45" height="6" rx="2" fill="var(--color-border)" />
            </g>
          ))}
        </g>
      )}
      {stageKey === "inspection" && (
        <g>
          {[0,1,2].map((i) => (
            <g key={i} transform={`translate(${140 + i * 180}, 60)`}>
              <rect width="150" height="70" rx="4" fill="url(#metal)" stroke="var(--color-border)" />
              <circle cx="20" cy="35" r="10" fill="var(--color-ai)" opacity="0.7" className="animate-pulse-soft" />
              <rect x="40" y="20" width="100" height="30" rx="3" fill="var(--color-surface)" stroke="var(--color-border)" />
              <path d={`M 40 35 L 140 35`} stroke="var(--color-flow)" strokeWidth="2" className="animate-flow" />
            </g>
          ))}
        </g>
      )}
      {stageKey === "cutting" && (
        <g>
          <rect x="100" y="70" width="600" height="60" rx="4" fill="url(#metal)" stroke="var(--color-border)" />
          <path d="M 100 100 H 700" stroke="var(--color-flow)" strokeWidth="1.5" className="animate-flow" />
          <g transform="translate(360, 50)">
            <rect width="80" height="40" rx="6" fill="var(--color-primary)" opacity="0.9" />
            <rect x="10" y="45" width="60" height="6" rx="2" fill="var(--color-primary)" opacity="0.5" />
          </g>
        </g>
      )}
      {stageKey === "sewing" && (
        <g>
          {Array.from({ length: 8 }).map((_, i) => (
            <g key={i} transform={`translate(${90 + i * 82}, 60)`}>
              <rect width="60" height="60" rx="6" fill="url(#metal)" stroke="var(--color-border)" />
              <circle cx="30" cy="30" r="8" fill="var(--color-flow)" opacity={i === 4 ? "0.3" : "0.85"}
                      className={i === 4 ? "" : "animate-pulse-soft"} />
              <rect x="8" y="46" width="44" height="6" rx="2" fill="var(--color-border)" />
            </g>
          ))}
        </g>
      )}
      {stageKey === "washing" && (
        <g>
          {[0,1,2,3].map((i) => (
            <g key={i} transform={`translate(${130 + i * 150}, 55)`}>
              <rect width="110" height="80" rx="10" fill="url(#metal)" stroke="var(--color-border)" />
              <circle cx="55" cy="42" r="24" fill="none" stroke="var(--color-ai)" strokeWidth="2"
                      strokeDasharray="6 4" className="animate-flow" />
              <circle cx="55" cy="42" r="14" fill="var(--color-ai)" opacity="0.2" />
            </g>
          ))}
        </g>
      )}
      {stageKey === "finishing" && (
        <g>
          {[0,1,2,3,4,5].map((i) => (
            <g key={i} transform={`translate(${110 + i * 100}, 70)`}>
              <path d="M 0 40 L 40 0 L 80 40 L 40 60 Z" fill="url(#metal)" stroke="var(--color-border)" />
              <circle cx="40" cy="30" r="4" fill="var(--color-flow)" className="animate-pulse-soft" />
            </g>
          ))}
        </g>
      )}
      {stageKey === "packing" && (
        <g>
          {Array.from({ length: 10 }).map((_, i) => (
            <g key={i} transform={`translate(${100 + i * 62}, ${80 - (i % 2) * 20})`}>
              <rect width="52" height="52" rx="4" fill="url(#metal)" stroke="var(--color-border)" />
              <path d="M 0 26 H 52 M 26 0 V 52" stroke="var(--color-border)" strokeWidth="0.6" />
            </g>
          ))}
        </g>
      )}
      {stageKey === "ctpat" && (
        <g>
          <g transform="translate(140, 55)">
            <rect width="360" height="80" rx="6" fill="url(#metal)" stroke="var(--color-border)" />
            <rect x="10" y="10" width="340" height="60" rx="3" fill="none" stroke="var(--color-border)" />
            <circle cx="340" cy="40" r="6" fill="var(--color-crit)" className="animate-pulse-soft" />
          </g>
          <g transform="translate(520, 70)">
            <rect width="140" height="50" rx="6" fill="url(#metal)" stroke="var(--color-border)" />
            <circle cx="30" cy="60" r="10" fill="var(--color-surface-3)" stroke="var(--color-border)" />
            <circle cx="110" cy="60" r="10" fill="var(--color-surface-3)" stroke="var(--color-border)" />
          </g>
        </g>
      )}

      {/* traveling glow */}
      <g>
        <circle r="3" fill="var(--color-flow)">
          <animate attributeName="cx" from="60" to="740" dur="4s" repeatCount="indefinite" />
          <animate attributeName="cy" values="153;150;153" dur="4s" repeatCount="indefinite" />
        </circle>
        <circle r="3" fill="var(--color-ai)" opacity="0.8">
          <animate attributeName="cx" from="60" to="740" dur="6s" begin="-2s" repeatCount="indefinite" />
          <animate attributeName="cy" values="153;156;153" dur="6s" begin="-2s" repeatCount="indefinite" />
        </circle>
      </g>
    </svg>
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
/* Production River                                                     */
/* ================================================================== */

function ProductionRiver() {
  const lanes = [
    { name: "H&M · 48210",     speed: 22, tone: "warn" as const, w: 60 },
    { name: "Levi's · 77104",  speed: 14, tone: "ok"   as const, w: 40 },
    { name: "Gap · 22118",     speed: 18, tone: "ok"   as const, w: 52 },
    { name: "Zara · 90441",    speed: 26, tone: "warn" as const, w: 30 },
    { name: "Uniqlo · 11290",  speed: 12, tone: "ok"   as const, w: 68 },
    { name: "M&S · 63019",     speed: 34, tone: "crit" as const, w: 22 },
  ];
  return (
    <section className="relative overflow-hidden rounded-2xl border border-border bg-surface">
      <SectionHead
        eyebrow="Live Production River"
        title="Every order, flowing through the plant"
        aside="Wider lanes = larger WIP · slower current = delay"
      />
      <div className="relative divide-y divide-border/70">
        {lanes.map((l) => (
          <RiverLane key={l.name} {...l} />
        ))}
      </div>
    </section>
  );
}

function RiverLane({ name, speed, tone, w }:
  { name: string; speed: number; tone: "ok" | "warn" | "crit"; w: number }) {
  const color = tone === "ok" ? "var(--color-ok)" : tone === "warn" ? "var(--color-warn)" : "var(--color-crit)";
  return (
    <div className="relative h-16 overflow-hidden">
      <div className="absolute inset-y-0 left-4 flex items-center gap-2 text-xs">
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
        <span className="font-medium">{name}</span>
      </div>
      <div className="absolute inset-y-0 right-4 flex items-center font-mono text-[11px] text-muted-foreground tabular-nums">
        {speed < 20 ? "flowing" : speed < 30 ? "slowing" : "blocked"} · {100 - speed}% pace
      </div>

      {/* stream */}
      <div className="pointer-events-none absolute inset-x-32 top-1/2 h-6 -translate-y-1/2 overflow-hidden rounded-full border border-border/70 bg-surface-2/50">
        <div
          className="absolute inset-y-0 flex items-center gap-2 animate-river"
          style={{ animationDuration: `${speed}s`, opacity: 0.9 }}
        >
          {Array.from({ length: 40 }).map((_, i) => (
            <span key={i} className="block h-3 rounded-full"
                  style={{ width: `${w + (i % 3) * 8}px`, background: `linear-gradient(90deg, transparent, ${color}, transparent)` }} />
          ))}
        </div>
      </div>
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
          return (
            <button key={f.name} onClick={() => setSel(i)}
              className={`relative flex flex-col gap-2 border-border p-4 text-left transition md:border-r last:border-r-0 border-t md:border-t-0
                ${active ? "bg-surface-2" : "hover:bg-surface-2/60"}`}>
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
  return (
    <div id="workforce" className="col-span-12 lg:col-span-5 rounded-2xl border border-border bg-surface">
      <SectionHead eyebrow="Workforce Intelligence" title="18,420 operators · balanced by AI" aside="Live roster" />
      <div className="grid grid-cols-3 gap-3 px-5">
        <RosterStat label="Present"  value="17,840" tone="ok" />
        <RosterStat label="Absent"   value="412"    tone="warn" />
        <RosterStat label="Late"     value="168"    tone="warn" />
      </div>
      <div className="mt-5 grid grid-cols-3 gap-3 px-5">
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
      <SectionHead eyebrow="Machine Health" title="Predictive, not reactive" aside="Failure risk in next 24h" />
      <ul className="divide-y divide-border">
        {MACHINES.map((m) => (
          <li key={m.id} className="flex items-center gap-3 px-5 py-3">
            <div className={`grid h-8 w-8 place-items-center rounded-md border ${
              m.state === "run" ? "border-ok/40 bg-ok/10 text-ok"
              : m.state === "warn" ? "border-warn/40 bg-warn/10 text-warn"
              : "border-crit/40 bg-crit/10 text-crit"
            }`}>
              <Wrench className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{m.name}</div>
              <div className="font-mono text-[11px] text-muted-foreground">{m.id}</div>
            </div>
            <div className="text-right">
              <div className={`text-[10px] uppercase tracking-widest ${
                m.state === "run" ? "text-ok" : m.state === "warn" ? "text-warn" : "text-crit"
              }`}>
                {m.state === "run" ? "Running" : m.state === "warn" ? "Warning" : "Critical"}
              </div>
              <div className="font-mono text-xs text-muted-foreground tabular-nums">
                {m.state === "run" ? `${m.hrs}h to service` : m.state === "warn" ? `~${m.hrs}h` : `${m.hrs}h left`}
              </div>
            </div>
          </li>
        ))}
      </ul>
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

/* keep unused-imports quiet in strict builds */
void useMotionValue; void useSpring; void useTransform; void AlertTriangle; void Circle;
