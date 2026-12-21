import type { LearningTopic } from './types';

export const physicalDesignTopics: LearningTopic[] = [
  {
    slug: 'floorplanning',
    name: 'Floorplanning',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'Defining the die or block shape, placing macros, setting utilization and building the power grid before placement begins.',
    keyConcepts: ['die size and utilization', 'macro placement', 'halos and blockages', 'power plan', 'IO and pin planning'],
    body: `## Overview

Floorplanning is the first physical step: deciding the block's dimensions, aspect ratio, where macros and I/O pins sit, and how power is distributed. A bad floorplan can make timing closure and routing impossible regardless of later tool effort.

## Key decisions

| Item | Typical guidance |
|---|---|
| Utilization | ~60–70% initial target for standard cells; lower around macros |
| Aspect ratio | Near 1:1 (squares route more predictably); avoid very thin blocks |
| Macro placement | Along edges/corners, aligned, with routing channels between them |
| Halos / keepouts | Place small halos around macros to reserve pin-access routing space |
| Power plan | Core ring, vertical/horizontal straps, via stacks; follow IR-drop targets |
| Pins | Spread along edges, matching top-level connectivity to reduce congestion |

## Workflow checklist

1. Estimate cell area from synthesis and add margin for CTS, buffers and hold fixing.
2. Create the floorplan; place macros with fixed orientations and halos.
3. Block hard-to-route regions with placement blockages.
4. Build the power mesh/rings and run early IR-drop/EM sanity checks.
5. Assign IO pins by layer and edge direction (inputs left/top, outputs right/bottom is a common convention).
6. Run trial placement + global route to check congestion before investing in full P&R.

## Common pitfalls

- Over-high utilization: congestion and later timing failure.
- Macros placed in the middle of the block, fragmenting the standard-cell area and blocking pin access.
- Power straps too sparse (IR drop) or blocking signal routing completely.

## Interview check

- How do you choose block utilization at the start of a project?
- What constraints affect macro placement?
- What is the purpose of a placement halo around a macro?
`,
  },
  {
    slug: 'placement',
    name: 'Placement',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'Assigning standard-cell locations using timing- and congestion-driven placement, then optimizing for wirelength and timing.',
    keyConcepts: ['global vs detailed placement', 'timing-driven placement', 'congestion map', 'scan chain reorder', 'cell padding'],
    body: `## Overview

Placement decides the physical location of every standard cell. Modern tools optimize wirelength, timing, congestion, power and routability together; the engineer's job is to set the right constraints and read the reports.

## The placement flow

1. **Global placement** — coarse legalized positions that minimize estimated wirelength and timing cost.
2. **Detailed placement** — legalize cells onto rows and sites, refine locations.
3. **Optimization** — timing-driven sizing, buffering, useful skew, hold fixing (often iterated with CTS).
4. **Scan chain reordering** — reorder scan flops physically to cut routing without changing logic (do it before or during placement).

## What to watch

- **Congestion map** (hot spots in red) — fix with placement blockages, cell padding or density screens; don't wait for detailed route.
- **Timing (WNS/TNS)** after placement correlates with final timing; use timing-driven placement passes.
- **Pin density / cell density** — high-density regions slow routing and cause DRC.
- **Channel between macros** — ensure enough routing resources around macro pins.
- **Scan chains** — long chains routed across the block waste congestion; enable scan reorder.

## Common pitfalls

- Ignoring global route congestion because placement timing looks good.
- Forgetting to include physical-only cells, tap/endcap cells and well taps in density calculations.
- Running placement before clocks are defined/characterized — timing-driven placement needs clocks and SDC.

## Interview check

- What is the difference between global and detailed placement?
- How do you identify and fix congestion after placement?
- What is scan chain reordering and why is it useful?
`,
  },
  {
    slug: 'clock-tree-synthesis',
    name: 'Clock Tree Synthesis (CTS)',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'Building a balanced clock distribution network with controlled skew and insertion delay, including clock gating and useful skew.',
    keyConcepts: ['clock skew', 'insertion delay', 'clock buffers / inverters', 'useful skew', 'NDR and shielding'],
    body: `## Overview

CTS builds the buffer/inverter tree that distributes clock edges to every sequential element. The objectives are **low skew** (all sinks see the edge at nearly the same time), **reasonable insertion delay/latency**, and **clean transition times** without excessive power or congestion.

## Key metrics

| Metric | Meaning | Target direction |
|---|---|---|
| Skew | Max–min clock arrival across sinks | Small (ps range) |
| Insertion delay (latency) | Source-to-sink clock delay | Controlled / balanced |
| Transition (slew) | Edge rate at sink pins | Below library limit |
| Power | Clock network burns a large share of dynamic power | Minimize buffers/gating |

## What CTS must handle

- **Clock gating cells (ICGs)** must be balanced with their flip-flop loads (cloning ICGs saves skew).
- **Clock domains and generated clocks** (dividers, PLL outputs) need their own trees or defined relationships.
- **Useful skew** — deliberately delay or advance clocks to critical sinks to borrow time between pipeline stages; enabled through skew groups/targets.
- **NDR (non-default rules)** — double-width, double-spacing rules and shielding on clock nets to reduce RC delay and crosstalk.
- **Skew groups** — define sinks that must be balanced together; keep it simple.

## Flow stages

1. Create clock tree spec (clock roots, sinks, exceptions, gating, useful skew targets).
2. Build clock tree (buffer insertion, balancing).
3. Route clock nets with NDR/shielding.
4. Extract and run clock timing (skew/insertion reports), iterate.
5. Propagate clocks and fix hold violations after CTS.

## Common pitfalls

- Ignoring ICG loads or macro clock pins in the spec (they end up unbalanced).
- Targeting zero skew everywhere — costs power and area; use useful skew intentionally.
- Not shielding clocks across dense routing → crosstalk-induced jitter.

## Interview check

- What is clock skew and how does it affect setup and hold?
- When would you use useful skew?
- Why are clock nets routed on NDR rules?
`,
  },
  {
    slug: 'routing',
    name: 'Routing',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'Connecting placed cells: global and detailed routing, track and layer assignment, DRC closure, crosstalk and antenna fixes.',
    keyConcepts: ['global vs detailed routing', 'DRC violations', 'crosstalk', 'antenna effect', 'ECO routing'],
    body: `## Overview

Routing creates the metal interconnect between all placed pins. The router assigns nets to metal layers and tracks, inserts vias, and must satisfy design rules (DRC), timing and signal integrity.

## Routing stages

- **Global routing** — plans approximate paths and layer assignments for each net, balancing congestion.
- **Track assignment** — assigns nets to specific routing tracks.
- **Detailed routing** — resolves exact geometry, vias and design rules.
- **Search & repair** — fixes remaining DRC violations, timing and antenna issues.
- **ECO routing** — incremental routing for late gate/timing changes, ideally metal-only.

## Common issues and fixes

| Issue | Cause | Typical fix |
|---|---|---|
| DRC (spacing/short) | Dense local routing, pins too close | Cell padding, reroute, layer promotion |
| Crosstalk | Long parallel neighbours | Upsize victim, spacing/NDR, shielding |
| Antenna | Long metal connected to gate | Layer jumping, antenna diode, bridge |
| Open net | Unroutable blockage | Adjust floorplan/blockage, pin access fix |

## Layers and rules

- Lower metals are thin and dense — local cell connections and pins.
- Upper metals are thick and wide — long nets, clocks, power.
- Non-default rules (double width/spacing) reduce resistance and coupling for critical/clock nets.
- Via rules and multi-cut vias improve yield and reliability.

## Common pitfalls

- Treating DRC count as the only metric; crosstalk and timing degradation matter too.
- Adding metal fill without checking timing/antenna impact.
- Leaving routing to the last minute — floorplan and placement choices determine routability.

## Interview check

- What is the difference between global and detailed routing?
- What causes antenna violations and how are they fixed?
- How does crosstalk affect timing and how do you mitigate it?
`,
  },
  {
    slug: 'sta-signoff',
    name: 'STA Signoff',
    difficulty: 'advanced',
    estimatedMinutes: 18,
    summary: 'Final static timing signoff with extracted parasitics and multi-mode multi-corner analysis across all PVT corners.',
    keyConcepts: ['SPEF parasitics', 'MMMC corners', 'setup/hold signoff', 'WNS / TNS', 'DRV checks'],
    body: `## Overview

Signoff STA verifies that the routed layout meets timing across all operating conditions before tape-out. It uses real extracted parasitics (SPEF) and library timing at each process/voltage/temperature corner.

## MMMC — Multi-Mode Multi-Corner

- **Corners**: slow (SS, low voltage, high temp) for setup; fast (FF, high voltage, low temp) for hold; typical for power.
- **Modes**: functional, scan shift/capture, low-power modes, boot modes.
- **RC corners**: Cmax, Cmin, RCmax, RCmin matched to each timing corner.
- Setup is checked in slow corners, hold in fast corners, across every mode.

## Reading signoff reports

| Term | Meaning |
|---|---|
| WNS | Worst Negative Slack — worst single endpoint |
| TNS | Total Negative Slack — sum of negative slacks |
| Violating endpoints | Count of failing paths |
| DRV | Max transition / max capacitance / max fanout violations |
| Hold slack | Must be ≥ 0 after hold fixing |

1. Run signoff STA (PrimeTime / Tempus) with SPEF, SDC and library sets.
2. Review WNS/TNS and violating endpoints for setup and hold.
3. Check clock gating checks, recovery/removal, and pulse width checks.
4. Fix remaining violations via ECO (sizing, buffering, useful skew, hold buffers), re-extract, re-run.
5. Sign off when all corners and modes are clean with agreed margin.

## Common pitfalls

- Signing off with only one corner or missing a mode (scan shift exposes hold issues).
- Forgetting to propagate clocks or using ideal clocks during signoff.
- Ignoring noise/glitch or crosstalk-delay impacts on signoff timing.
- Comparing pre-layout and post-layout timing without accounting for extracted parasitics.

## Interview check

- What is MMMC and why is it necessary?
- Which corners are used for setup and hold checks?
- What do WNS and TNS tell you?
`,
  },
];
