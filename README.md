# Ha-Meem OS — COO Command Center

The COO's view of Ha-Meem OS: production flow from bonded warehouse to C-TPAT in one glance.

<!-- TODO: add docs/screenshot.png (1440x900) -->

> **Demo · simulated data.** Figures, names, orders and events in this app are simulated. Brand names are illustrative and are not client data.

## Design notes

- Isometric 3D production line (react-three-fiber): eight stages from warehouse to C-TPAT, each with live throughput and utilisation.
- Stage drill-down with an AI prediction, confidence, impact and an Apply / See reasoning action.
- Operations priority centre: the five highest-impact items, ranked, each with prediction, recommendation and recovery.
- Order-flow, factory matrix, workforce, machine-health and timeline sections built on one shared status language.

## Stack

TanStack Start (React, SSR) · TypeScript · Tailwind CSS · Radix UI · three.js / react-three-fiber · Recharts · Motion. Deploys to Vercel through Nitro.

## Run locally

```bash
bun install
bun run dev      # development server
bun run build    # production build to .vercel/output
```

## Structure

- `src/routes/`: index
- `src/components/`: UI and views
- `src/server.ts`: SSR entry with error handling

---

Built by **Tanvir Tabassum** · [TDI (The Data Island)](https://www.thedataisland.com/) · [tanvir.cc](https://tanvir.cc)
All rights reserved.
