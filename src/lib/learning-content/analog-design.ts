import type { LearningTopic } from './types';

export const analogDesignTopics: LearningTopic[] = [
  {
    slug: 'mosfet-basics',
    name: 'MOSFET Basics',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'How NMOS and PMOS transistors behave in cutoff, triode and saturation, and the parameters that set current, gain and speed.',
    keyConcepts: ['operating regions', 'threshold voltage Vth', 'overdrive Vov', 'channel-length modulation', 'gm and capacitances'],
    body: `## Overview

The MOSFET is a voltage-controlled device: gate-to-source voltage \`Vgs\` controls the channel between drain and source. Analog design mostly uses transistors in **saturation** for amplification and current sources.

## Operating regions (NMOS)

| Region | Condition | Behaviour |
|---|---|---|
| Cutoff | \`Vgs < Vth\` | no channel, \`Id ≈ 0\` |
| Triode | \`Vgs > Vth\`, \`Vds < Vov\` | resistor-like, used as switch |
| Saturation | \`Vds ≥ Vov = Vgs − Vth\` | current source, used for amplification |

Square-law (long-channel) model:

~~~text
Id = ½ μn Cox (W/L) Vov² (1 + λ·Vds)
gm = ∂Id/∂Vgs = μn Cox (W/L) Vov = 2·Id / Vov
~~~

- **λ (channel-length modulation)** gives finite output resistance \`ro ≈ 1/(λ·Id)\`; shorter channels → larger λ → lower gain.
- **Body effect** raises \`Vth\` when the source is not at bulk potential.
- **Capacitances**: \`Cgs\`, \`Cgd\`, \`Cdb\` limit bandwidth and create the Miller effect.
- Short-channel devices deviate from square law (velocity saturation) — use \`gm/Id\` methodology or simulator models.

## PMOS vs NMOS

- PMOS needs \`Vsg > |Vth|\`; holes have lower mobility (~2–3×), so PMOS is usually wider for the same current.
- PMOS is commonly used for current mirrors tied to VDD, NMOS for tail current sinks and input pairs.

## Common pitfalls

- Using square-law equations for hand estimates at advanced nodes without checking simulator results.
- Forgetting the saturation condition (\`Vds ≥ Vov\`) when sizing stacked devices.
- Ignoring body effect when the source is not tied to the supply rail.

## Interview check

- What condition keeps a MOSFET in saturation?
- How does channel length affect output resistance and gain?
- Why is \`gm/Id\` a useful design metric?
`,
  },
  {
    slug: 'current-mirrors',
    name: 'Current Mirrors',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'Copying a reference current with matched MOSFETs — basic, cascode and Wilson mirrors, ratios and headroom trade-offs.',
    keyConcepts: ['diode-connected reference', 'mirror ratio', 'channel-length modulation', 'cascode mirror', 'headroom'],
    body: `## Overview

A current mirror copies a reference current into one or more branches by matching \`Vgs\` across transistors. It is the basic bias element of analog ICs: op-amp tails, active loads, bandgap cores and DAC current sources.

## Basic NMOS mirror

~~~text
         VDD                 VDD
          |                   |
        [Iref]              [Iout]
          |                   |
     M1 diode-connected     M2
      Vgs = Vds             Vds = Vout
          |                   |
         GND                 GND

Iout / Iref ≈ (W/L)2 / (W/L)1  × (1 + λ·Vds2) / (1 + λ·Vds1)
~~~

- M1 is diode-connected (\`Vgs = Vds\`) and sets the gate voltage.
- M2 with the same \`Vgs\` sinks \`Iout\`; the ratio comes from the W/L ratio (use multiples of a unit transistor).
- **Channel-length modulation**: if \`Vds2 ≠ Vds1\`, the current ratio shifts. Use longer L and/or cascode devices.

## Improving accuracy

- **Cascode mirror** — stack a second transistor to shield the mirror device's drain from output voltage swings; output resistance improves by roughly \`gm·ro\`, at the cost of ~1 overdrive of headroom.
- **Wilson mirror** — adds feedback to boost output resistance and reduce sensitivity to mismatches.
- **Layout** — common-centroid, dummies, same orientation; add a bias resistor or startup if needed.

## Common pitfalls

- Leaving too little output headroom for the cascode stack (transistors leave saturation).
- Using minimum-length devices where matching matters.
- Ignoring systematic mismatch from different drain voltages.

## Interview check

- How does a basic current mirror set the output current?
- What does a cascode device improve in a current mirror?
- What are the headroom trade-offs of a cascode mirror?
`,
  },
  {
    slug: 'amplifier-topologies',
    name: 'Amplifier Topologies',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'Common-source, common-gate, source follower, differential pair and cascode stages — their gains, impedances and use cases.',
    keyConcepts: ['common-source', 'common-gate', 'source follower', 'differential pair', 'cascode and Miller effect'],
    body: `## Overview

Analog amplifiers are built from a few single-transistor stages and their combinations. Choosing a topology means trading gain, bandwidth, input/output impedance, swing and noise.

| Topology | Voltage gain | Input impedance | Output impedance | Typical use |
|---|---|---|---|---|
| Common-source (CS) | High, inverting (\`−gm·(ro ∥ RL)\`) | High (gate) | Moderate (\`ro\`) | Gain stage |
| Common-gate (CG) | Positive (\`gm·RL\`) | Low (\`≈ 1/gm\`) | Moderate | Current buffer, cascode upper device, RF input |
| Source follower (CD) | ≈ 1 (slightly < 1) | High | Low (\`≈ 1/gm\`) | Output buffer, level shifter |
| Differential pair | \`gm·(ro ∥ RL)\` per side | High | Moderate | Input stage of op-amps, comparators |
| Cascode (CS + CG) | Very high (\`gm·ro²\`) | High | Very high | High-gain OTA, active loads |

## Key concepts

- **Biasing** sets \`gm\` (via \`Id\`) and headroom. A tail current source biases a differential pair; active current-source loads replace large resistors.
- **Miller effect** — the gate-drain capacitance \`Cgd\` of a CS stage is multiplied by \`(1 + |Av|)\`, creating a dominant pole and limiting bandwidth. Cascode or neutralization reduces it.
- **Differential pair** rejects common-mode noise and power-supply ripple; its \`gm\` (and gain) rises with tail current and W/L.
- **5-transistor OTA** — differential NMOS pair + PMOS current-mirror load + NMOS tail source is the classic single-stage op-amp.
- **Stability** — multi-stage amplifiers need compensation (Miller capacitor, nulling resistor) to control phase margin.

## Common pitfalls

- Sizing for gain without checking output swing and biasing headroom.
- Neglecting the Miller effect when estimating bandwidth.
- Using a source follower where the drop (\`Vgs\`) and body effect break the intended signal swing.

## Interview check

- Compare the gain and impedance of CS, CG and source-follower stages.
- What is the Miller effect and how do you reduce it?
- How does a differential pair reject common-mode noise?
`,
  },
  {
    slug: 'bandgap-references',
    name: 'Bandgap References',
    difficulty: 'advanced',
    estimatedMinutes: 18,
    summary: 'Generating a temperature-stable reference by summing a CTAT base-emitter voltage with a PTAT voltage from ΔVbe.',
    keyConcepts: ['CTAT and PTAT', 'ΔVbe = VT ln(N)', 'Brokaw cell', 'startup circuit', 'PSRR and trimming'],
    body: `## Overview

Most analog and mixed-signal blocks need a reference voltage that is stable across temperature, supply and process. A bandgap reference adds a **CTAT** (complementary-to-absolute-temperature) voltage to a **PTAT** (proportional-to-absolute-temperature) voltage so the first-order temperature coefficients cancel.

## The physics

- A diode-connected BJT (or diode) has \`Vbe ≈ 0.7 V\` with a negative tempco ≈ \`−2 mV/°C\` (CTAT).
- Two BJTs operating at a current-density ratio \`N\` have \`ΔVbe = VT · ln(N)\`, where \`VT = kT/q ≈ 26 mV\` at 300 K, which is PTAT (\`+0.085 mV/°C\` multiplied by \`ln N\`).
- Summing them with the right resistor ratio gives a temperature-independent voltage:

~~~text
Vref = Vbe + M · VT · ln(N)   ≈ 1.2 V  (silicon bandgap voltage at 0 K extrapolation)
~~~

## Common architectures

- **Brokaw cell** — two BJTs with a common base, an emitter resistor generating \`ΔVbe\`, and an amplifier forcing equal collector currents.
- **Current-mode / Banba** — generates PTAT and CTAT currents and sums them into a resistor; allows sub-1V references.
- **Op-amp based** — an op-amp forces equal voltages across the core and drives the output; the op-amp's offset directly adds to the error.

## Practical requirements

- **Startup circuit** — the core has a zero-current stable state; a startup injects current and then disables itself.
- **PSRR** — supply variation must be rejected; cascoded current sources and pre-regulation help.
- **Trimming** — resistor ratios and BJT mismatch cause spread; fuse/register trimming at test.
- **Curvature** — \`Vbe\` is not perfectly linear in T; higher-order compensation reduces drift over wide temperature ranges.

## Common pitfalls

- Forgetting the startup circuit (simulation may work due to initial conditions; silicon may sit at zero current).
- Ignoring op-amp offset and resistor mismatch, which dominate untrimmed error.
- Expecting a "constant" 1.2 V across all corners without trimming.

## Interview check

- Why does adding CTAT and PTAT voltages produce a temperature-stable reference?
- What is the purpose of a startup circuit in a bandgap?
- How do you design a sub-1V bandgap reference?
`,
  },
];
