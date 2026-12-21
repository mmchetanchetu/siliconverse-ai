import type { LearningTopic } from './types';

export const analogLayoutTopics: LearningTopic[] = [
  {
    slug: 'matching-techniques',
    name: 'Matching Techniques',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'Layout practices that make precision analog devices track each other: unit cells, interdigitation, dummies and symmetry.',
    keyConcepts: ['systematic vs random mismatch', 'unit cells', 'interdigitation', 'dummy devices', 'orientation and proximity'],
    body: `## Overview

Analog circuits like current mirrors, differential pairs and bandgap references depend on devices matching. Mismatch comes from **systematic** effects (gradients, etch, stress, routing parasitics) and **random** effects (dopant fluctuation, line-edge roughness). Good layout minimizes both.

## Techniques

- **Use identical unit cells** — build large devices from parallel fingers of the same W/L; ratio devices by integer multiples of unit cells, not by changing length.
- **Interdigitation** — interleave fingers (A B A B) so both devices see similar surroundings and gradients cancel to first order.
- **Common-centroid** — arrange devices so their centroids coincide (2D patterns) for linear gradient cancellation.
- **Dummy devices** — place dummies at array edges so edge devices have the same neighbourhood as interior ones.
- **Same orientation** — keep all matched devices oriented the same way; etching and stress are orientation dependent.
- **Minimal spacing / shared environment** — keep matched devices close, with identical neighbour structures.
- **Symmetrical routing** — route matched nets with equal length and via count; add dummies on critical nets.

## Example — interdigitated pair

~~~text
Finger order:  D  A  B  A  B  A  B  D
               ^                    ^
               dummy devices keep edge fingers matched
Each "finger" has identical width and length; A = 3 units, B = 3 units.
~~~

## Common pitfalls

- Using a single long device for one side and fingers for the other.
- Placing matched transistors at the array edge without dummies.
- Ignoring routing parasitics — different metal lengths add different series resistance to each side.

## Interview check

- Why are unit cells used for ratioed devices?
- What does interdigitation protect against?
- What is the difference between systematic and random mismatch?
`,
  },
  {
    slug: 'common-centroid',
    name: 'Common Centroid',
    difficulty: 'intermediate',
    estimatedMinutes: 16,
    summary: '2D device arrangements whose centres of mass coincide, cancelling linear process and temperature gradients across the array.',
    keyConcepts: ['centroid cancellation', '2D patterns (AB/BA, ABBA/BAAB)', 'gradient cancellation', 'routing symmetry', 'dummy ring'],
    body: `## Overview

A common-centroid layout places matched devices so that the geometric centre (centroid) of each device coincides. A linear gradient across the die (oxide thickness, doping, temperature) then affects both devices identically.

## 1D and 2D patterns

For two equal devices A and B split into four unit cells:

~~~text
1D interdigitated:   A  B  A  B
2D common centroid:  A  B      (row 1)
                     B  A      (row 2)

Centroid of A = centroid of B = centre of the 2x2 array.
~~~

For larger ratios, use an ABBA / BAAB pattern or more rows so the centroid of each device stays at the array centre. With dummy cells around the perimeter, edge effects are also equalized.

## Routing requirements

- Connections must be **symmetric**: same metal layers, same number of vias and equal lengths for corresponding nets. Otherwise parasitic resistance/capacitance reintroduces mismatch.
- Use cross-coupled routing (A to A, B to B) without crossing active areas unnecessarily.
- Terminate unused fingers / dummy gates to a defined potential.

## When to use it

- Differential input pairs, current mirrors, bandgap core transistors, precision resistor arrays and capacitors (where unit-cap arrays use the same principle).
- For very large devices, split into multiple rows/columns with common-centroid arrangement across the whole matrix.

## Common pitfalls

- Calculating the pattern only in X and ignoring Y gradients.
- Asymmetric routing from the array to the rest of the circuit — the centroid property is lost electrically.
- Forgetting dummies and proper end-cap cells, which breaks edge matching.

## Interview check

- How does a common-centroid layout cancel a linear gradient?
- Why must routing be symmetric in a common-centroid pair?
- Sketch an ABBA/BAAB placement for a 1:2 ratio?
`,
  },
  {
    slug: 'guard-rings',
    name: 'Guard Rings',
    difficulty: 'intermediate',
    estimatedMinutes: 16,
    summary: 'Substrate and well contact rings that isolate noisy blocks, prevent latch-up and provide clean local references.',
    keyConcepts: ['substrate noise isolation', 'latch-up prevention', 'p+ / n+ taps', 'triple-well / deep n-well', 'keepout distance'],
    body: `## Overview

Guard rings are continuous rings of heavily doped substrate or well contacts placed around devices or blocks. They collect injected carriers, tie local wells/substrates to a stable potential, and break the parasitic path that causes latch-up.

## Types and uses

| Ring | Surrounds | Purpose |
|---|---|---|
| p+ substrate ring / tap | NMOS devices, entire block | Low-impedance substrate (p-) bias, latch-up protection |
| n+ well ring / tap | PMOS devices in n-well | Low-impedance well (n-) bias |
| Deep n-well / triple-well | Sensitive NMOS in isolated p-well | Isolate sensitive block from noisy substrate |
| Double guard ring | Noisy/aggressive blocks (I/O, switching) | Stronger noise isolation |

## Placement rules

- Place taps frequently (follow the foundry latch-up rule: maximum distance from any device to a tap).
- Guard ring must be **continuous**, low-resistance, and connected by multiple contacts/vias to the supply net.
- Keep noisy digital/switching blocks separated from sensitive analog blocks by guard rings and distance.
- Ensure every well has a nearby tap — floating wells cause threshold shifts and latch-up.

## Common pitfalls

- Assuming DRC-clean automatically means latch-up safe — verifies rules, not injection paths.
- Guard ring placed too far from the devices it is meant to protect.
- Missing taps in dense custom blocks or breaking the ring for signal routing.

## Interview check

- How do guard rings prevent latch-up?
- When would you use a deep n-well/triple-well?
- What determines how often substrate taps are placed?
`,
  },
  {
    slug: 'drc-lvs',
    name: 'DRC & LVS',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'Design Rule Checking and Layout Versus Schematic — the two mandatory physical verification steps before a layout can be released.',
    keyConcepts: ['DRC rules', 'LVS extraction and comparison', 'device recognition', 'waivers', 'antenna checks'],
    body: `## Overview

Before a layout can be taped out or even signed off at block level, it must pass:

- **DRC (Design Rule Check)** — every polygon satisfies the foundry's geometric rules (minimum width, spacing, enclosure, area, density, antenna).
- **LVS (Layout Versus Schematic)** — the extracted layout netlist matches the schematic netlist (devices, sizes, connectivity, bulk connections).

## DRC rule categories

| Category | Example |
|---|---|
| Width / spacing | minimum metal width, metal-to-metal spacing |
| Enclosure / extension | poly over active, contact enclosure, well enclosure |
| Area / density | minimum active area, metal density windows |
| Latch-up / ESD | tap distance, guard ring rules |
| Antenna | metal area ratio to gate area on a net |

## LVS flow

1. Extract devices and connectivity from the layout (GDS/OASIS) with the foundry deck.
2. Reduce the schematic to a comparable SPICE netlist.
3. Compare (e.g., Calibre LVS): device count, types, dimensions, nets.
4. Debug mismatches — swapped pins, missing bulk connections, wrong device multipliers/fingers, unmatched parallel devices.
5. Run both DRC and LVS clean before layout review.

## Common pitfalls

- Fixing a DRC violation by cutting a connection or merging nets — verify with LVS afterwards.
- Dismissing LVS differences because "the circuit works" — merged/split fingers must still match after reduction.
- Using waivers as a habit instead of fixing real violations.
- Forgetting antenna checks (often a separate rule deck) and density fill.

## Interview check

- What does LVS check that DRC does not?
- How are multi-finger transistors represented in LVS?
- What is the antenna effect and why is it a DRC-class check?
`,
  },
  {
    slug: 'parasitic-extraction',
    name: 'Parasitic Extraction',
    difficulty: 'advanced',
    estimatedMinutes: 16,
    summary: 'Deriving resistive and capacitive parasitics from layout geometry and feeding them back into timing and analog simulation.',
    keyConcepts: ['R and C extraction', 'coupling capacitance', 'SPEF', 'RC corners', 'shielding'],
    body: `## Overview

Every wire and polygon adds resistance, capacitance to substrate and coupling capacitance to neighbours. Parasitic extraction computes these values from the layout and produces netlists (SPEF/DSPF/SPICE) used for post-layout timing and analog verification.

## What gets extracted

- **R** — sheet resistance × length / width, plus via resistance.
- **C** — area and fringe capacitance to substrate, plus **coupling capacitance** between adjacent nets.
- **Coupling caps** dominate in advanced nodes; they cause crosstalk delay, noise glitches and signal integrity issues.

## RC corners and files

| Corner | Meaning |
|---|---|
| Cmax / Cmin | Maximum / minimum capacitance |
| RCmax / RCmin | Worst RC combinations for setup/hold analysis |
| SPEF | Standard Parasitic Exchange Format used by STA tools |
| SPICE netlist | Extracted netlist for analog post-layout simulation |

Tools: StarRC, Quantus QRC, Calibre xACT, Magic/PEX for open flows.

## Layout implications

- Route critical analog nets short and wide where low resistance matters; shield sensitive nodes with quiet nets (ground/vdd) to reduce coupling.
- Long parallel buses create coupling — increase spacing or insert shields.
- Analog layout is simulated with extracted parasitics (post-layout sim) to confirm stability, bandwidth and matching still meet spec.

## Common pitfalls

- Extracting with the wrong metal stack or corner settings.
- Signing off STA with pre-layout (estimated) parasitics instead of real extraction.
- Ignoring coupling capacitance because it's invisible in single-net capacitance.

## Interview check

- What is the difference between ground capacitance and coupling capacitance?
- Why do RC corners exist?
- How does layout affect the bandwidth of an analog amplifier?
`,
  },
];
