import type { LearningTopic } from './types';

export const dftTopics: LearningTopic[] = [
  {
    slug: 'scan-chains',
    name: 'Scan Chains',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'Replacing flip-flops with scan cells and stitching them into shift registers so internal state is controllable and observable.',
    keyConcepts: ['scan flip-flop (mux-D)', 'scan chain stitching', 'shift and capture modes', 'scan enable', 'lockup latches'],
    body: `## Overview

Scan design is the foundation of digital DFT. Each flip-flop is replaced by a **scan cell** (a mux-D flip-flop) that can either capture functional data or shift test data. All scan cells are stitched into one or more **scan chains** between scan-in (SI) and scan-out (SO) pins.

## How it works

~~~text
Scan chain:  SI -> [FF1] -> [FF2] -> [FF3] -> ... -> SO
Each scan FF: D input mux selects functional D or scan-in from previous FF,
              controlled by scan enable (SE).
~~~

1. **Shift mode** (\`SE = 1\`): test patterns are shifted in/out through the chain (typically thousands of cycles).
2. **Capture mode** (\`SE = 0\`): the functional clock captures the combinational logic response into the flops.
3. **Shift out**: captured values are shifted out for comparison while the next pattern is shifted in.

## Why scan helps

- Turns sequential ATPG into much simpler **combinational** ATPG: the tool can set any flip-flop (controllability) and read any flip-flop (observability).
- Enables stuck-at, transition-delay and bridging fault testing from external tester pins.
- Provides a debug path to dump internal state after silicon bring-up.

## Physical and timing considerations

- **Scan stitching** — order flops to minimize routing congestion; tools can reorder physically.
- **Lockup latches** between flops driven by different clock domains/skew in the chain to avoid hold violations during shift.
- **Scan enable timing** — SE must be timed as a high-fanout signal (buffered tree) and hold on scan paths checked at shift frequency.
- **Test clocks** — shift is slow; capture can be at-speed (transition delay tests).

## Common pitfalls

- Clock domain crossings inside a chain without lockup latches → shift failures.
- High fanout of scan enable causing transition violations.
- Forgetting scan-mode hold fixing in signoff STA (the scan-shift corner).
- Not resetting or initializing non-scan storage.

## Interview check

- What is the difference between shift and capture in scan testing?
- Why do scan chains reduce ATPG complexity?
- What is the purpose of a lockup latch?
`,
  },
  {
    slug: 'atpg',
    name: 'ATPG',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'Automatic Test Pattern Generation — creating compact sets of vectors that detect modeled manufacturing faults with high coverage.',
    keyConcepts: ['fault models', 'stuck-at and transition faults', 'fault coverage vs test coverage', 'D algorithm', 'pattern compaction'],
    body: `## Overview

ATPG (Automatic Test Pattern Generation) produces test vectors that distinguish a fault-free circuit from a circuit with a manufacturing defect. Vectors are applied on automatic test equipment (ATE) using scan chains.

## Fault models

| Model | Models | Notes |
|---|---|---|
| Stuck-at | node stuck at 0 or 1 | baseline, high coverage achievable |
| Transition delay | slow-to-rise / slow-to-fall | needs at-speed capture, two patterns |
| Bridging | unintended short between nets | layout-aware, harder to cover |
| IDDQ | quiescent current | legacy, less used at advanced nodes |
| Cell-aware | defects inside standard cells | layout-driven, foundry models |

## ATPG flow

1. **Check design rules** (scan DRC): clocks, resets, X-sources, test mode constraints, \`set_dft_signal\`.
2. **Generate patterns** (e.g., TetraMAX, Tessent FastScan): deterministic ATPG + random fill + compaction.
3. **Fault simulate** to measure coverage: fault coverage = detected/total faults; test coverage excludes untestable faults.
4. **Triage undetected faults** — add constraints, improve testability (test points), or justify untestable faults (redundant logic).
5. **Hand off** patterns (STIL/WGL) to ATE; run gate-level simulation with the same patterns to verify.

## Coverage targets

- 95–99% stuck-at coverage is typical for mature designs; lower numbers usually mean X-sources or uncontrolled logic blocking capture.
- **Test points** (control/observe) can be inserted on hard-to-test nodes.

## Common pitfalls

- X-propagation from uninitialized memories/black boxes corrupting scan capture (use X-bounding or bypass).
- Unconstrained non-scan flops or asynchronous resets active during test.
- Reporting high fault coverage while ignoring test-coverage gaps on critical blocks.

## Interview check

- What is the difference between fault coverage and test coverage?
- Why are transition delay faults tested at-speed?
- What are the common reasons for low ATPG coverage?
`,
  },
  {
    slug: 'bist',
    name: 'BIST',
    difficulty: 'intermediate',
    estimatedMinutes: 16,
    summary: 'Built-In Self-Test: on-chip pattern generators and response compactors for memories (MBIST) and logic (LBIST).',
    keyConcepts: ['MBIST vs LBIST', 'March algorithms', 'MISR', 'memory repair', 'start/done handshake'],
    body: `## Overview

Built-In Self-Test moves pattern generation and response checking on-chip, reducing ATE cost and enabling at-speed, in-system testing. The two main flavours are **MBIST** for embedded memories and **LBIST** for random logic.

## MBIST (Memory BIST)

- A BIST controller wraps each memory (or shares a controller across memories via a collar/mux) and runs a **March algorithm**:
  - **March C-** classic: \`⇕(w0); ⇑(r0,w1); ⇑(r1,w0); ⇓(r0,w1); ⇓(r1,w0); ⇕(r0)\` — detects stuck-at, transition, address decoder and coupling faults.
  - March algorithms go up and down addresses so both address directions are exercised.
- **Repair**: foundry memories include redundant rows/columns; MBIST diagnostics map failing addresses to repair fuses/registers (BIRA/BISR).
- Handshake: start/busy/done/fail; bypass muxes allow normal functional access after test.

## LBIST (Logic BIST)

- **PRPG** (pseudo-random pattern generator, usually an LFSR) drives scan chains with pseudo-random patterns.
- **MISR** (multiple-input signature register) compacts responses into a signature; compare against the expected good signature.
- **Weighted random / deterministic top-up** patterns improve coverage for random-resistant logic.
- Needs careful X-bounding and scan-chain balancing; coverage is usually lower than deterministic ATPG.

## Common pitfalls

- Testing memories only at slow speed and missing delay faults → run at-speed where needed.
- Forgetting memory repair flow (fuses/registers loaded before functional mode).
- LBIST X sources corrupting the MISR signature (must bound unknown values).
- Not masking memory outputs during MBIST from functional logic.

## Interview check

- What does a March test check that a simple write/read does not?
- What is the role of a MISR in LBIST?
- How does memory repair work with MBIST?
`,
  },
  {
    slug: 'boundary-scan-jtag',
    name: 'Boundary Scan (JTAG)',
    difficulty: 'intermediate',
    estimatedMinutes: 16,
    summary: 'IEEE 1149.1 boundary scan: the TAP controller, instructions, boundary-scan register and board-level interconnect testing.',
    keyConcepts: ['IEEE 1149.1', 'TAP controller', 'instruction register', 'BSR cells', 'EXTEST / SAMPLE / BYPASS'],
    body: `## Overview

IEEE 1149.1 (commonly called JTAG) defines a standard serial test interface for chips and boards. It lets test equipment control chip pins and read pin values through a small test access port (TAP), without needing physical probes.

## The TAP signals

| Signal | Direction | Purpose |
|---|---|---|
| TCK | in | Test clock |
| TMS | in | Test mode select (drives the 16-state FSM) |
| TDI | in | Serial data in |
| TDO | out | Serial data out |
| TRST (optional) | in | Asynchronous reset of the TAP |

The TAP controller FSM moves through **Test-Logic-Reset, Run-Test/Idle, Select-DR/IR, Capture, Shift, Exit1, Pause, Exit2, Update** states, all selected by TMS on TCK edges.

## Registers and instructions

- **Instruction Register (IR)** — selects which data register is active and the operation.
- **Bypass Register** — a single flop that shortens the chain through unused chips.
- **Boundary Scan Register (BSR)** — one cell per I/O pin, placed between core logic and pads.
- **Device ID register** — reads manufacturer/part/version.

| Instruction | Purpose |
|---|---|
| \`BYPASS\` | 1-bit path through the chip |
| \`SAMPLE/PRELOAD\` | Capture pin states into the BSR / preload values |
| \`EXTEST\` | Drive pins from BSR (board interconnect test) |
| \`IDCODE\` | Read device identification |

## Board-level testing

Boards daisy-chain TDI → TDO across chips. With EXTEST, one chip drives its pins and the neighbouring chip samples them through its BSR, verifying PCB traces and solder joints. Modern SoCs add IEEE 1687 (IJTAG) and IEEE 1149.6 for high-speed differential pins.

## Common pitfalls

- Wrong TAP state transitions due to TMS timing or TRST handling.
- BSDL file mismatch with the actual device pin order (BSR chain broken).
- Forgetting to put other chips in BYPASS so the chain length matches expectations.

## Interview check

- What are the five TAP signals and their roles?
- What does the EXTEST instruction do?
- How does boundary scan detect a PCB solder open?
`,
  },
];
