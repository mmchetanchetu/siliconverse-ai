import type { LearningTopic } from './types';

export const staTopics: LearningTopic[] = [
  {
    slug: 'setup-hold-timing',
    name: 'Setup/Hold Timing',
    difficulty: 'beginner',
    estimatedMinutes: 18,
    summary: 'The two fundamental synchronous timing checks, how launch and capture paths produce slack, and the main static timing path types.',
    keyConcepts: ['launch and capture', 'setup check', 'hold check', 'slack and WNS/TNS', 'timing path types'],
    body: `## Overview

Static timing analysis (STA) checks every register-to-register path against two constraints without needing input vectors:

- **Setup**: data launched at clock edge N must arrive at the capture flop before edge N+1 (minus setup time).
- **Hold**: data launched at edge N must not change the capture flop too soon after edge N (must wait for hold time).

## The equations

~~~text
Setup slack = Tclk − (T_cq + T_comb + T_setup) − T_skew − T_uncertainty
Hold  slack = (T_cq + T_comb_min) − T_hold − T_skew − T_uncertainty_hold
~~~

- **Positive slack** = timing met; **negative slack** = violation.
- Setup improves with a slower clock or shorter combinational logic (or useful skew).
- Hold is **independent of clock period** — it depends on short paths and clock skew, fixed with delay buffers.
- **WNS** = worst negative slack; **TNS** = sum of all negative slacks.

## Path types

| Path | Start → End | Constrained by |
|---|---|---|
| reg2reg | launch FF → capture FF | clock period and internal delays |
| in2reg | input port → FF | input delay + clock |
| reg2out | FF → output port | output delay + clock |
| in2out | input → output | port delays (and combinational logic) |

- **Clock skew** = capture clock arrival − launch clock arrival.
- **Clock uncertainty** covers jitter and margins.
- **Critical path** is the path with the least setup slack; it limits the clock frequency.

## Common pitfalls

- Trying to fix a hold violation by changing the clock period — hold ignores it.
- Forgetting clock uncertainty and I/O delays when computing slack by hand.
- Assuming a clean setup report means timing is closed — check hold, max transition/capacitance and recovery/removal too.

## Interview check

- Write the setup and hold slack equations from memory.
- Why is hold timing independent of the clock period?
- What is the difference between WNS and TNS?
`,
  },
  {
    slug: 'clock-uncertainty-skew',
    name: 'Clock Uncertainty & Skew',
    difficulty: 'intermediate',
    estimatedMinutes: 16,
    summary: 'How clock arrival differences and jitter eat into timing margins, and how setup/hold uncertainty and useful skew are applied.',
    keyConcepts: ['clock skew', 'clock jitter', 'setup vs hold uncertainty', 'useful skew', 'ideal vs propagated clocks'],
    body: `## Overview

Real clocks are not ideal: the same clock edge reaches different flops at different times (**skew**) and each edge varies from cycle to cycle (**jitter**). STA models these effects as clock uncertainty or explicit clock latency.

## Definitions

- **Skew** = capture clock arrival time − launch clock arrival time at the clock pins.
  - Positive skew (capture clock arrives later) **helps setup** and **hurts hold**.
  - Negative skew does the opposite.
- **Jitter** — cycle-to-cycle variation of the clock period/edge, caused by PLL noise and supply noise. Contributes to setup uncertainty.
- **Clock latency** — insertion delay from clock source to sink; pre-CTS it is estimated, post-CTS clocks are propagated.

## Uncertainty in SDC

~~~tcl
# Before CTS: margin estimates for skew + jitter
set_clock_uncertainty -setup 0.15 [get_clocks clk]
set_clock_uncertainty -hold  0.05 [get_clocks clk]

# After CTS with propagated clocks, keep only jitter + margin
set_propagated_clock [get_clocks clk]
set_clock_uncertainty -setup 0.05 [get_clocks clk]
set_clock_uncertainty -hold  0.03 [get_clocks clk]
~~~

- Setup uncertainty is usually **larger** than hold uncertainty because it includes jitter across a full cycle.
- **Useful skew** deliberately makes the capture clock later (or launch earlier) to give a critical path extra time, while checking that short paths don't fail hold.

## Common pitfalls

- Using the same uncertainty value for setup and hold.
- Forgetting to reduce pre-CTS skew estimates after CTS is done.
- Using useful skew everywhere — it can create hold violations and setup issues on the next stage.
- Ignoring OCV/derating together with uncertainty (double counting or missing margin).

## Interview check

- Does positive skew help setup or hold?
- What is the difference between jitter and skew?
- Explain useful skew with a pipeline example.
`,
  },
  {
    slug: 'ocv-derating',
    name: 'OCV & Derating',
    difficulty: 'advanced',
    estimatedMinutes: 18,
    summary: 'Modeling on-chip process, voltage and temperature variation with derating factors, AOCV/POCV tables and early/late path analysis.',
    keyConcepts: ['OCV', 'derating factors', 'AOCV / POCV / SOCV', 'early and late paths', 'CRPR'],
    body: `## Overview

Two identical cells on the same die do not have identical delays: manufacturing variation, local voltage drop and temperature gradients cause **on-chip variation (OCV)**. STA must account for this variation so silicon does not fail timing.

## Basic OCV

Apply multiplicative derates to cell and net delays:

| Path | Derate | Used for |
|---|---|---|
| Launch data path (late) | \`+5%\` (e.g. 1.05) | Setup worst case |
| Capture clock path (early) | \`−5%\` (e.g. 0.95) | Setup worst case |
| Launch data path (early) | \`−5%\` | Hold worst case |
| Capture clock path (late) | \`+5%\` | Hold worst case |

~~~tcl
set_timing_derate -early 0.95
set_timing_derate -late  1.05
# or targeted:
set_timing_derate -late 1.05 -cell_delay [get_cells ...]
~~~

- **CRPR (Clock Reconvergence Pessimism Removal)** removes artificial pessimism when the launch and capture clock share a common path and the same physical delay cannot be both early and late.

## Advanced OCV

- **AOCV** — table-based derates indexed by logic depth and cell/Net distance; deeper paths have relatively smaller variation.
- **POCV / SOCV** — statistical modeling: each delay treated as a distribution (mean + sigma); STA combines them statistically and reports sigma-based slack. More accurate at advanced nodes.
- **Voltage/temperature corners** — SSG/FFG etc. already cover global corners; OCV covers within-die (local) variation.

## Common pitfalls

- Double-counting margin: adding large uncertainty on top of aggressive derates "just to be safe" — costs area/power or masks real violations.
- Applying a flat derate everywhere when statistical OCV is available.
- Ignoring CRPR, which makes setup/hold look worse than reality on common clock paths.
- Forgetting derates on clock network cells (they propagate through the clock tree).

## Interview check

- What problem does OCV derating solve?
- How does AOCV differ from a flat OCV derate?
- What is CRPR and why does it help?
`,
  },
  {
    slug: 'eco-basics',
    name: 'ECO Basics',
    difficulty: 'intermediate',
    estimatedMinutes: 16,
    summary: 'Engineering Change Orders — late functional or timing fixes made on the routed netlist with minimal disruption to layout.',
    keyConcepts: ['functional vs timing ECO', 'gate-level vs RTL ECO', 'metal-only ECO', 'spare cells', 'equivalence checking'],
    body: `## Overview

An **ECO (Engineering Change Order)** is a targeted change made late in the flow — after synthesis, after routing, or even after mask sets exist — to fix a bug, timing violation or specification change without redoing the entire implementation.

## Types of ECO

| Type | When | What changes |
|---|---|---|
| RTL ECO | Before/freeze or late in RTL | Edit RTL, re-synthesize (or incremental) |
| Gate-level functional ECO | After netlist/routing | Add/remove gates, rewire with spare cells |
| Timing ECO | Signoff violations | Resize cells, add buffers, swap Vt, route tweaks |
| Metal-only ECO | Mask respin | Only upper metal layers change (base layers fixed) |
| Post-silicon ECO | On actual silicon | Firmware/microcode patch or metal fix |

## Typical flow

1. **Identify** — failing test, formal counterexample, or timing violation report.
2. **Plan** — decide the minimal change; check spare cells, placement and routing resources.
3. **Implement** — apply the ECO in the netlist or RTL and run incremental place & route.
4. **Verify** — run **formal equivalence checking** (conformal/Formality) to prove only the intended function changed; re-run affected tests and STA.
5. **Sign off** — re-extract parasitics, re-run signoff STA and DRC on changed areas.

## Common pitfalls

- Forgetting formal equivalence check after a gate-level ECO → silent functional regressions.
- Using \`set_false_path\` or loosening constraints as a "timing ECO" instead of fixing the path.
- ECO changes that violate routing density/DRC or create hold violations on neighbouring paths.
- No spare cells available when a late functional ECO needs extra gates.

## Interview check

- What is the difference between a functional ECO and a timing ECO?
- Why is formal equivalence checking essential for ECOs?
- What are spare cells and why are they inserted during placement?
`,
  },
];
